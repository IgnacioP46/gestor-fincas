"use server";
// Acciones de contratos. Todas exigen ser administrador.
import { randomUUID } from "crypto";
import { mkdir, writeFile, unlink } from "fs/promises";
import path from "path";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { encryptBuffer } from "@/lib/crypto";
import { CONTRACT_DIR, contractFilePath } from "@/lib/contracts";
import { parseDateInput } from "@/lib/inspections";
import { parseEuros } from "@/lib/work-labels";

export type ContractFormState = { error?: string };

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
  name: z
    .string()
    .trim()
    .min(3, "El nombre es demasiado corto")
    .max(150, "El nombre es demasiado largo"),
  price: z.string().trim(),
  startDate: z.string().trim(),
  endDate: z.string().trim(),
  notes: z.string().trim().max(5000, "Las notas son demasiado largas"),
});

// Refresca las pantallas que muestran contratos (incluida la tarjeta de la comunidad)
function refresh(communityId: string, contractId?: string) {
  revalidatePath(`/admin/communities/${communityId}`);
  revalidatePath(`/admin/communities/${communityId}/contracts`);
  if (contractId)
    revalidatePath(`/admin/communities/${communityId}/contracts/${contractId}`);
}

/** Valida nombre, precio y fechas (crear y editar). */
function parseContractForm(formData: FormData) {
  const p = schema.safeParse(Object.fromEntries(formData));
  if (!p.success) return { error: p.error.issues[0].message };

  const money = parseEuros(p.data.price);
  if ("error" in money) return { error: money.error };

  const start = parseDateInput(p.data.startDate);
  const end = parseDateInput(p.data.endDate);
  if (p.data.startDate && !start) return { error: "Fecha de inicio no válida" };
  if (p.data.endDate && !end) return { error: "Fecha de fin no válida" };
  if (start && end && end < start)
    return { error: "La fecha de fin no puede ser anterior a la de inicio" };

  return {
    data: {
      name: p.data.name,
      priceCents: money.cents,
      startDate: start,
      endDate: end,
      notes: p.data.notes || null,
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

async function removeStored(stored: Stored[]) {
  await Promise.all(
    stored.map((s) => unlink(contractFilePath(s.storagePath)).catch(() => {})),
  );
}

/** Escribe los archivos cifrados en disco. Si uno falla, borra los ya escritos. */
async function writeFiles(prepared: Prepared[]): Promise<Stored[]> {
  await mkdir(CONTRACT_DIR, { recursive: true });
  const stored: Stored[] = [];
  try {
    for (const p of prepared) {
      const storagePath = `${randomUUID()}${p.ext}`;
      await writeFile(contractFilePath(storagePath), encryptBuffer(p.buf));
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

// ---------- Crear (con documentos opcionales) ----------
export async function createContract(
  communityId: string,
  _prev: ContractFormState,
  formData: FormData,
): Promise<ContractFormState> {
  await requireAdmin();
  const community = await prisma.community.findUnique({
    where: { id: communityId },
    select: { id: true },
  });
  if (!community) return { error: "La comunidad ya no existe" };

  const r = parseContractForm(formData);
  if ("error" in r) return { error: r.error };

  // Los archivos se validan antes de crear nada: si uno falla, no se crea el contrato
  const prep = await prepareFiles(formData);
  if ("error" in prep) return { error: prep.error };

  let stored: Stored[] = [];
  try {
    stored = await writeFiles(prep.files);
  } catch {
    return { error: "No se pudieron guardar los archivos" };
  }
  try {
    await prisma.contract.create({
      data: { ...r.data, communityId, documents: { create: stored } },
    });
  } catch {
    await removeStored(stored); // sin contrato no deben quedar archivos sueltos
    return { error: "No se pudo crear el contrato" };
  }

  refresh(communityId);
  redirect(`/admin/communities/${communityId}/contracts?saved=1`);
}

// ---------- Editar ----------
export async function updateContract(
  communityId: string,
  contractId: string,
  _prev: ContractFormState,
  formData: FormData,
): Promise<ContractFormState> {
  await requireAdmin();
  const exists = await prisma.contract.findFirst({
    where: { id: contractId, communityId },
    select: { id: true },
  });
  if (!exists) return { error: "El contrato ya no existe" };

  const r = parseContractForm(formData);
  if ("error" in r) return { error: r.error };

  await prisma.contract.update({ where: { id: contractId }, data: r.data });
  refresh(communityId, contractId);
  redirect(`/admin/communities/${communityId}/contracts/${contractId}?saved=1`);
}

// ---------- Borrar (también sus documentos del disco) ----------
export async function deleteContract(communityId: string, contractId: string) {
  await requireAdmin();
  const docs = await prisma.contractDocument.findMany({
    where: { contractId, contract: { communityId } },
  });
  await prisma.contract.deleteMany({ where: { id: contractId, communityId } });
  await Promise.all(
    docs.map((d) => unlink(contractFilePath(d.storagePath)).catch(() => {})),
  );
  refresh(communityId);
  redirect(`/admin/communities/${communityId}/contracts`);
}

// ---------- Añadir documentos a un contrato que ya existe ----------
export async function uploadContractDocs(
  communityId: string,
  contractId: string,
  formData: FormData,
) {
  await requireAdmin();
  const url = `/admin/communities/${communityId}/contracts/${contractId}`;
  const fail = (m: string): never =>
    redirect(`${url}?error=${encodeURIComponent(m)}`);

  const c = await prisma.contract.findFirst({
    where: { id: contractId, communityId },
    select: { id: true },
  });
  if (!c) return fail("El contrato ya no existe");

  const prep = await prepareFiles(formData);
  if ("error" in prep) return fail(prep.error);
  if (prep.files.length === 0) return fail("Selecciona al menos un archivo");

  let stored: Stored[] = [];
  try {
    stored = await writeFiles(prep.files);
    await prisma.contractDocument.createMany({
      data: stored.map((s) => ({ contractId, ...s })),
    });
  } catch {
    await removeStored(stored);
    return fail("No se pudieron guardar los archivos");
  }
  refresh(communityId, contractId);
  redirect(`${url}?saved=1`);
}

export async function deleteContractDoc(
  communityId: string,
  contractId: string,
  docId: string,
) {
  await requireAdmin();
  const doc = await prisma.contractDocument.findFirst({
    where: { id: docId, contractId, contract: { communityId } },
  });
  if (doc) {
    await prisma.contractDocument.delete({ where: { id: doc.id } });
    await unlink(contractFilePath(doc.storagePath)).catch(() => {});
  }
  refresh(communityId, contractId);
  redirect(`/admin/communities/${communityId}/contracts/${contractId}`);
}
