"use server";
// Acciones del módulo de inspecciones. Todas exigen ser administrador.
import { randomUUID } from "crypto";
import { mkdir, writeFile, unlink } from "fs/promises";
import path from "path";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { encryptBuffer } from "@/lib/crypto";
import { INSPECTION_DIR, inspectionFilePath } from "@/lib/inspection-storage";
import { addMonths, parseDateInput } from "@/lib/inspections";
import { sendAlerts } from "@/lib/inspection-alerts";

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

const home = "/admin/inspections";
const back = (communityId: string) => `${home}/${communityId}`;
const fail = (url: string, m: string): never =>
  redirect(`${url}?error=${encodeURIComponent(m)}`);

// ---------- Tipos de inspección (globales) ----------
export async function createType(formData: FormData) {
  await requireAdmin();
  const p = z
    .object({
      name: z.string().trim().min(2, "Pon un nombre (mínimo 2 letras)").max(80),
      intervalMonths: z.string().trim().optional(),
    })
    .safeParse(Object.fromEntries(formData));
  if (!p.success) return fail(home, p.error.issues[0].message);

  let interval: number | null = null;
  if (p.data.intervalMonths) {
    interval = Number(p.data.intervalMonths);
    if (!Number.isInteger(interval) || interval < 1 || interval > 600)
      return fail(
        home,
        "La periodicidad son meses (número entero entre 1 y 600)",
      );
  }
  const count = await prisma.inspectionType.count();
  try {
    await prisma.inspectionType.create({
      data: { name: p.data.name, intervalMonths: interval, position: count },
    });
  } catch {
    return fail(home, "Ya existe un tipo con ese nombre");
  }
  revalidatePath(home);
  redirect(home);
}

export async function deleteType(typeId: string) {
  await requireAdmin();
  if ((await prisma.inspection.count({ where: { typeId } })) > 0)
    return fail(
      home,
      "Hay comunidades con este tipo: quítalo primero de cada una",
    );
  await prisma.inspectionType.delete({ where: { id: typeId } });
  revalidatePath(home);
  redirect(home);
}

// ---------- Inspección de una comunidad ----------
/** Activa un tipo en la comunidad (crea la ficha vacía). */
export async function enableInspection(communityId: string, typeId: string) {
  await requireAdmin();
  await prisma.inspection.upsert({
    where: { communityId_typeId: { communityId, typeId } },
    update: {},
    create: { communityId, typeId },
  });
  revalidatePath(back(communityId));
  redirect(back(communityId));
}

export async function saveInspection(
  communityId: string,
  inspectionId: string,
  formData: FormData,
) {
  await requireAdmin();
  const url = back(communityId);
  const p = z
    .object({
      lastDate: z.string().trim(),
      nextDate: z.string().trim(),
      supplierId: z.string().trim(),
      notes: z.string().trim().max(2000, "Notas: máximo 2000 caracteres"),
    })
    .safeParse(Object.fromEntries(formData));
  if (!p.success) return fail(url, p.error.issues[0].message);

  const insp = await prisma.inspection.findFirst({
    where: { id: inspectionId, communityId },
    include: { type: true },
  });
  if (!insp) return fail(url, "Inspección no encontrada");

  const last = parseDateInput(p.data.lastDate);
  let next = parseDateInput(p.data.nextDate);
  if (p.data.lastDate && !last)
    return fail(url, "Fecha de la última inspección no válida");
  if (p.data.nextDate && !next)
    return fail(url, "Fecha de la siguiente inspección no válida");

  // Si hay periodicidad y no se puso la siguiente, se calcula sola
  if (!next && last && insp.type.intervalMonths)
    next = addMonths(last, insp.type.intervalMonths);
  if (last && next && next < last)
    return fail(
      url,
      "La siguiente inspección no puede ser anterior a la última",
    );

  let supplierId: string | null = null;
  if (p.data.supplierId) {
    const s = await prisma.supplier.findUnique({
      where: { id: p.data.supplierId },
    });
    if (!s) return fail(url, "Proveedor no válido");
    supplierId = s.id;
  }

  await prisma.inspection.update({
    where: { id: inspectionId },
    data: {
      lastDate: last,
      nextDate: next,
      supplierId,
      notes: p.data.notes || null,
    },
  });
  revalidatePath(url);
  redirect(`${url}?saved=1`);
}

/** Quita el tipo de la comunidad: borra la ficha y sus documentos (también del disco). */
export async function removeInspection(
  communityId: string,
  inspectionId: string,
) {
  await requireAdmin();
  const docs = await prisma.inspectionDocument.findMany({
    where: { inspectionId },
  });
  await prisma.inspection.deleteMany({
    where: { id: inspectionId, communityId },
  });
  await Promise.all(
    docs.map((d) => unlink(inspectionFilePath(d.storagePath)).catch(() => {})),
  );
  revalidatePath(back(communityId));
  redirect(back(communityId));
}

// ---------- Documentos (cifrados en disco) ----------
export async function uploadInspectionDocs(
  communityId: string,
  inspectionId: string,
  formData: FormData,
) {
  await requireAdmin();
  const url = back(communityId);
  const insp = await prisma.inspection.findFirst({
    where: { id: inspectionId, communityId },
  });
  if (!insp) return fail(url, "Inspección no encontrada");

  const files = formData
    .getAll("files")
    .filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) return fail(url, "Selecciona al menos un archivo");
  if (files.length > MAX_FILES)
    return fail(url, `Máximo ${MAX_FILES} archivos de una vez`);

  // 1) Validar todo antes de escribir nada
  const prepared: { name: string; ext: string; size: number; buf: Buffer }[] =
    [];
  for (const f of files) {
    if (f.size > MAX_SIZE) return fail(url, `"${f.name}" supera los 15 MB`);
    const ext = path.extname(f.name).toLowerCase();
    if (!MIME[ext])
      return fail(
        url,
        `"${f.name}": formato no admitido (PDF, imágenes, Word o Excel)`,
      );
    const buf = Buffer.from(await f.arrayBuffer());
    if (ext === ".pdf" && buf.subarray(0, 5).toString("latin1") !== "%PDF-")
      return fail(url, `"${f.name}" no es un PDF válido`);
    if (ext === ".png" && buf[0] !== 0x89)
      return fail(url, `"${f.name}" no es un PNG válido`);
    if ((ext === ".jpg" || ext === ".jpeg") && buf[0] !== 0xff)
      return fail(url, `"${f.name}" no es una imagen JPG válida`);
    prepared.push({ name: f.name.slice(0, 200), ext, size: f.size, buf });
  }

  // 2) Guardar cifrados; si algo falla se borra lo escrito
  await mkdir(INSPECTION_DIR, { recursive: true });
  const written: string[] = [];
  try {
    for (const p of prepared) {
      const storagePath = `${randomUUID()}${p.ext}`;
      await writeFile(inspectionFilePath(storagePath), encryptBuffer(p.buf));
      written.push(storagePath);
      await prisma.inspectionDocument.create({
        data: {
          inspectionId,
          originalName: p.name,
          mimeType: MIME[p.ext],
          size: p.size,
          storagePath,
        },
      });
    }
  } catch {
    await Promise.all(
      written.map((w) => unlink(inspectionFilePath(w)).catch(() => {})),
    );
    return fail(url, "No se pudieron guardar los archivos");
  }
  revalidatePath(url);
  redirect(`${url}?saved=1`);
}

export async function deleteInspectionDoc(communityId: string, docId: string) {
  await requireAdmin();
  const doc = await prisma.inspectionDocument.findFirst({
    where: { id: docId, inspection: { communityId } },
  });
  if (doc) {
    await prisma.inspectionDocument.delete({ where: { id: doc.id } });
    await unlink(inspectionFilePath(doc.storagePath)).catch(() => {});
  }
  revalidatePath(back(communityId));
  redirect(back(communityId));
}

// ---------- Avisos ----------
/** Envía los avisos marcados en la pantalla de avisos (un correo por empresa). */
export async function sendSelectedAlerts(formData: FormData) {
  await requireAdmin();
  const avisos = "/admin/inspections/avisos";
  const ids = formData.getAll("ids").map(String); // pendientes marcados
  const resend = formData.getAll("resend").map(String); // ya avisadas que se reenvían a propósito
  if (ids.length === 0 && resend.length === 0)
    return fail(avisos, "Marca al menos una inspección");

  const r = await sendAlerts(ids, resend);
  const parts = [
    `${r.sent} correo(s) enviado(s) con ${r.items} inspección(es)`,
  ];
  if (r.waitingSmtp)
    parts.push(
      `${r.waitingSmtp} sin enviar: el correo (SMTP) no está configurado en .env`,
    );
  if (r.errors)
    parts.push(
      `${r.errors} con error de envío (míralo en la terminal y reintenta)`,
    );
  revalidatePath(avisos);
  redirect(`${avisos}?msg=${encodeURIComponent(parts.join(" · "))}`);
}
