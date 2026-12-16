"use server";
// Acciones de obras. Todas exigen ser administrador.
import { randomUUID } from "crypto";
import { mkdir, writeFile, unlink } from "fs/promises";
import path from "path";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { encryptBuffer } from "@/lib/crypto";
import { WORK_DIR, workFilePath } from "@/lib/works";
import { WORK_FLAGS, WORK_STATUSES, parseEuros } from "@/lib/work-labels";

export type WorkFormState = { error?: string };

const MAX_FILES = 10;
const MAX_SIZE = 15 * 1024 * 1024; // 15 MB por archivo
const MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".doc": "application/msword",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

const schema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "El título es demasiado corto")
    .max(150, "El título es demasiado largo"),
  flag: z.enum(WORK_FLAGS),
  status: z.enum(WORK_STATUSES),
  summary: z.string().trim().max(5000, "El resumen es demasiado largo"),
  supplierId: z.string().trim(),
  amount: z.string().trim(),
  notes: z.string().trim().max(5000, "Las notas son demasiado largas"),
});

// Refresca todo lo que muestra obras (incluidos los avisos del menú lateral)
function refresh(id?: string) {
  revalidatePath("/admin", "layout");
  revalidatePath("/admin/works");
  revalidatePath("/portal/works");
  if (id) revalidatePath(`/admin/works/${id}`);
}

/** Valida los campos comunes del formulario (crear y editar). */
async function parseWorkForm(formData: FormData) {
  const p = schema.safeParse(Object.fromEntries(formData));
  if (!p.success) return { error: p.error.issues[0].message };

  const money = parseEuros(p.data.amount);
  if ("error" in money) return { error: money.error };

  let supplierId: string | null = null;
  if (p.data.supplierId) {
    const s = await prisma.supplier.findUnique({
      where: { id: p.data.supplierId },
      select: { id: true },
    });
    if (!s) return { error: "Proveedor no válido" };
    supplierId = s.id;
  }
  return {
    data: {
      title: p.data.title,
      flag: p.data.flag,
      status: p.data.status,
      summary: p.data.summary || null,
      supplierId,
      amountCents: money.cents,
      notes: p.data.notes || null,
      visibleToOwners: formData.get("visibleToOwners") === "on", // casilla marcada
    },
  };
}

// ---------- Archivos: validar y guardar cifrados ----------
type Prepared = { name: string; ext: string; size: number; buf: Buffer };
type Stored = {
  originalName: string;
  mimeType: string;
  size: number;
  storagePath: string;
};

/** Valida los archivos del formulario ANTES de guardar nada (tamaño, tipo y contenido real). */
async function prepareFiles(
  formData: FormData,
): Promise<{ error: string } | { files: Prepared[] }> {
  const files = formData
    .getAll("files")
    .filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_FILES)
    return { error: `Máximo ${MAX_FILES} archivos de una vez` };

  const out: Prepared[] = [];
  for (const f of files) {
    if (f.size > MAX_SIZE) return { error: `"${f.name}" supera los 15 MB` };
    const ext = path.extname(f.name).toLowerCase();
    if (!MIME[ext])
      return {
        error: `"${f.name}": formato no admitido (PDF, imágenes, Word o Excel)`,
      };
    const buf = Buffer.from(await f.arrayBuffer());
    if (ext === ".pdf" && buf.subarray(0, 5).toString("latin1") !== "%PDF-")
      return { error: `"${f.name}" no es un PDF válido` };
    if (ext === ".png" && buf[0] !== 0x89)
      return { error: `"${f.name}" no es un PNG válido` };
    if ((ext === ".jpg" || ext === ".jpeg") && buf[0] !== 0xff)
      return { error: `"${f.name}" no es una imagen JPG válida` };
    out.push({ name: f.name.slice(0, 200), ext, size: f.size, buf });
  }
  return { files: out };
}

/** Escribe los archivos cifrados en disco. Si uno falla, borra los ya escritos. */
async function writeFiles(prepared: Prepared[]): Promise<Stored[]> {
  await mkdir(WORK_DIR, { recursive: true });
  const stored: Stored[] = [];
  try {
    for (const p of prepared) {
      const storagePath = `${randomUUID()}${p.ext}`;
      await writeFile(workFilePath(storagePath), encryptBuffer(p.buf));
      stored.push({
        originalName: p.name,
        mimeType: MIME[p.ext],
        size: p.size,
        storagePath,
      });
    }
  } catch (e) {
    await removeStored(stored);
    throw e;
  }
  return stored;
}

async function removeStored(stored: Stored[]) {
  await Promise.all(
    stored.map((s) => unlink(workFilePath(s.storagePath)).catch(() => {})),
  );
}

// ---------- Crear (con documentos opcionales) ----------
export async function createWork(
  _prev: WorkFormState,
  formData: FormData,
): Promise<WorkFormState> {
  await requireAdmin();
  const communityId = String(formData.get("communityId") ?? "");
  const community = communityId
    ? await prisma.community.findUnique({
        where: { id: communityId },
        select: { id: true },
      })
    : null;
  if (!community) return { error: "Elige la comunidad" };

  const r = await parseWorkForm(formData);
  if ("error" in r) return { error: r.error };

  // Los archivos se validan antes de crear nada: si uno falla, no se crea la obra
  const prep = await prepareFiles(formData);
  if ("error" in prep) return { error: prep.error };

  let stored: Stored[] = [];
  try {
    stored = await writeFiles(prep.files);
  } catch {
    return { error: "No se pudieron guardar los archivos" };
  }

  let id: string;
  try {
    const work = await prisma.work.create({
      data: {
        ...r.data,
        communityId: community.id,
        documents: { create: stored },
      },
    });
    id = work.id;
  } catch {
    await removeStored(stored); // sin obra no deben quedar archivos sueltos
    return { error: "No se pudo crear la obra" };
  }

  refresh();
  redirect(`/admin/works/${id}`);
}

// ---------- Editar ----------
export async function updateWork(
  id: string,
  _prev: WorkFormState,
  formData: FormData,
): Promise<WorkFormState> {
  await requireAdmin();
  const exists = await prisma.work.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!exists) return { error: "La obra ya no existe" };

  const r = await parseWorkForm(formData);
  if ("error" in r) return { error: r.error };

  await prisma.work.update({ where: { id }, data: r.data });
  refresh(id);
  redirect(`/admin/works/${id}?saved=1`);
}

// ---------- Borrar (también sus documentos del disco) ----------
export async function deleteWork(id: string) {
  await requireAdmin();
  const docs = await prisma.workDocument.findMany({ where: { workId: id } });
  await prisma.work.deleteMany({ where: { id } });
  await Promise.all(
    docs.map((d) => unlink(workFilePath(d.storagePath)).catch(() => {})),
  );
  refresh();
  redirect("/admin/works");
}

// ---------- Añadir documentos a una obra que ya existe ----------
export async function uploadWorkDocs(workId: string, formData: FormData) {
  await requireAdmin();
  const url = `/admin/works/${workId}`;
  const fail = (m: string): never =>
    redirect(`${url}?error=${encodeURIComponent(m)}`);

  const work = await prisma.work.findUnique({
    where: { id: workId },
    select: { id: true },
  });
  if (!work) return fail("La obra ya no existe");

  const prep = await prepareFiles(formData);
  if ("error" in prep) return fail(prep.error);
  if (prep.files.length === 0) return fail("Selecciona al menos un archivo");

  let stored: Stored[] = [];
  try {
    stored = await writeFiles(prep.files);
    await prisma.workDocument.createMany({
      data: stored.map((s) => ({ workId, ...s })),
    });
  } catch {
    await removeStored(stored);
    return fail("No se pudieron guardar los archivos");
  }
  refresh(workId);
  redirect(`${url}?saved=1`);
}

export async function deleteWorkDoc(workId: string, docId: string) {
  await requireAdmin();
  const doc = await prisma.workDocument.findFirst({
    where: { id: docId, workId },
  });
  if (doc) {
    await prisma.workDocument.delete({ where: { id: doc.id } });
    await unlink(workFilePath(doc.storagePath)).catch(() => {});
  }
  refresh(workId);
  redirect(`/admin/works/${workId}`);
}
