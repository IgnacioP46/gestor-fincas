"use server";

import { randomUUID } from "crypto";
import { mkdir, writeFile, unlink } from "fs/promises";
import path from "path";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { VISIBILITIES } from "@/lib/labels";
import { encryptBuffer } from "@/lib/crypto";
import { extractFileText } from "@/lib/extract";
import { RECEIPT_DIR, receiptFilePath } from "@/lib/storage";
import { parseAmount, parseIsoDate } from "@/lib/money";
import {
  parseCsvEntries,
  parsePdfEntries,
  MAX_EXTRA_COLS,
  type ParsedEntry,
} from "@/lib/receipt-parse";

// ---------- Límites y tipos admitidos ----------
const MAX_FILES = 10; // archivos por subida
const MAX_SIZE = 10 * 1024 * 1024; // 10 MB por archivo
const MAX_ROWS = 1000; // filas máximas por recibo

const MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".csv": "text/csv",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

// ---------- Datos comunes: sección, visibilidad y piso ----------
const metaSchema = z.object({
  sectionId: z.string().min(1, "Elige la sección"),
  visibility: z.enum(VISIBILITIES),
  unitId: z.string().optional(),
});

async function resolveMeta(
  communityId: string,
  raw: Record<string, FormDataEntryValue>,
) {
  const p = metaSchema.safeParse(raw);
  if (!p.success) return { error: p.error.issues[0].message };
  const { sectionId, visibility, unitId } = p.data;

  const section = await prisma.accountSection.findUnique({
    where: { id: sectionId },
  });
  if (!section) return { error: "Sección no válida" };

  let unit: string | null = null;
  if (visibility === "UNIT") {
    if (!unitId) return { error: "Elige el piso al que va dirigido" };
    const u = await prisma.unit.findFirst({
      where: { id: unitId, communityId },
    });
    if (!u) return { error: "Piso no válido" };
    unit = u.id;
  }
  return { sectionId, visibility, unitId: unit };
}

// ---------- Subir recibos (PDF, CSV o Excel) ----------
export async function uploadReceipts(communityId: string, formData: FormData) {
  const session = await requireAdmin();
  const base = `/admin/communities/${communityId}/receipts`;
  const fail = (m: string): never =>
    redirect(`${base}?error=${encodeURIComponent(m)}`);

  const meta = await resolveMeta(communityId, Object.fromEntries(formData));
  if ("error" in meta) return fail(meta.error ?? "Datos no válidos");

  const raw = formData
    .getAll("files")
    .filter((f): f is File => f instanceof File && f.size > 0);
  if (raw.length === 0) return fail("Selecciona al menos un archivo");
  if (raw.length > MAX_FILES)
    return fail(`Máximo ${MAX_FILES} archivos de una vez`);

  // 1) Validar y extraer datos de todos los archivos ANTES de escribir nada
  const prepared: {
    name: string;
    ext: string;
    mime: string;
    size: number;
    buf: Buffer;
    extraColumns: string[];
    entries: ParsedEntry[];
  }[] = [];

  for (const f of raw) {
    if (f.size > MAX_SIZE) return fail(`"${f.name}" supera los 10 MB`);

    const ext = path.extname(f.name).toLowerCase();
    if (!MIME[ext])
      return fail(`"${f.name}": solo se admiten PDF, CSV o Excel (.xlsx)`);

    const buf = Buffer.from(await f.arrayBuffer());

    // Se comprueba el contenido real, no solo la extensión
    if (ext === ".pdf" && buf.subarray(0, 5).toString("latin1") !== "%PDF-")
      return fail(`"${f.name}" no es un PDF válido`);
    if (ext === ".csv" && buf.includes(0))
      return fail(`"${f.name}" no es un CSV de texto válido`);
    if (ext === ".xlsx" && buf.subarray(0, 2).toString("latin1") !== "PK")
      return fail(`"${f.name}" no es un Excel (.xlsx) válido`);

    const fallback = f.name.replace(/\.[^.]+$/, "").slice(0, 200);
    const text = await extractFileText(buf, ext);

    // CSV y Excel se leen por columnas (con extras); el PDF, con reglas sobre el texto
    let extraColumns: string[] = [];
    let entries: ParsedEntry[];
    if (ext === ".pdf") {
      entries = parsePdfEntries(text, fallback);
    } else {
      const sheet = parseCsvEntries(text);
      extraColumns = sheet.extraColumns;
      entries = sheet.entries;
    }
    // Si no se detecta nada, se crea una fila vacía para rellenar a mano
    if (entries.length === 0)
      entries = [
        {
          date: null,
          concept: fallback,
          cents: 0,
          extra: extraColumns.map(() => ""),
        },
      ];

    prepared.push({
      name: f.name.slice(0, 200),
      ext,
      mime: MIME[ext],
      size: f.size,
      buf,
      extraColumns,
      entries: entries.slice(0, MAX_ROWS),
    });
  }

  // 2) Guardar archivos cifrados y crear los registros
  await mkdir(RECEIPT_DIR, { recursive: true });
  const written: string[] = [];
  const ids: string[] = [];
  try {
    for (const p of prepared) {
      const storagePath = `${randomUUID()}${p.ext}`;
      await writeFile(receiptFilePath(storagePath), encryptBuffer(p.buf));
      written.push(storagePath);

      const r = await prisma.receipt.create({
        data: {
          communityId,
          sectionId: meta.sectionId,
          unitId: meta.unitId,
          visibility: meta.visibility,
          originalName: p.name,
          mimeType: p.mime,
          size: p.size,
          storagePath,
          extraColumns: p.extraColumns,
          uploadedById: session.user.id,
          entries: {
            create: p.entries.map((e, i) => ({
              date: e.date,
              concept: e.concept.slice(0, 200),
              cents: e.cents,
              extra: e.extra,
              position: i,
            })),
          },
        },
      });
      ids.push(r.id);
    }
  } catch (e) {
    // Si algo falla, se borra todo lo creado para no dejar datos a medias
    await Promise.all(
      written.map((w) => unlink(receiptFilePath(w)).catch(() => {})),
    );
    if (ids.length)
      await prisma.receipt.deleteMany({ where: { id: { in: ids } } });
    throw e;
  }

  revalidatePath(base);
  revalidatePath("/portal/receipts");
  if (ids.length === 1) redirect(`${base}/${ids[0]}?new=1`);
  redirect(`${base}?uploaded=${ids.length}`);
}

// ---------- Guardar cambios de un recibo ----------
// El editor envía: { extraColumns: [nombres], rows: [{date, concept, amount, extra: [valores]}] }
const rowSchema = z.object({
  date: z.string(),
  concept: z.string(),
  amount: z.string(),
  extra: z.array(z.string().max(500)).max(MAX_EXTRA_COLS),
});
const dataSchema = z.object({
  extraColumns: z.array(z.string().max(100)).max(MAX_EXTRA_COLS),
  rows: z.array(rowSchema).max(MAX_ROWS),
});

export async function saveReceipt(
  communityId: string,
  receiptId: string,
  formData: FormData,
) {
  await requireAdmin();
  const base = `/admin/communities/${communityId}/receipts/${receiptId}`;
  const fail = (m: string): never =>
    redirect(`${base}?error=${encodeURIComponent(m)}`);

  const meta = await resolveMeta(communityId, Object.fromEntries(formData));
  if ("error" in meta) return fail(meta.error ?? "Datos no válidos");

  let json: unknown;
  try {
    json = JSON.parse(String(formData.get("data") ?? ""));
  } catch {
    return fail("Datos no válidos");
  }
  const parsed = dataSchema.safeParse(json);
  if (!parsed.success)
    return fail(
      `Datos no válidos (máx. ${MAX_ROWS} filas y ${MAX_EXTRA_COLS} columnas extra)`,
    );

  const extraColumns = parsed.data.extraColumns.map(
    (c, i) => c.trim().slice(0, 100) || `Columna ${i + 1}`,
  );

  const entries: {
    date: Date | null;
    concept: string;
    cents: number;
    extra: string[];
    position: number;
  }[] = [];
  for (const [i, r] of parsed.data.rows.entries()) {
    const empty =
      !r.date.trim() &&
      !r.concept.trim() &&
      !r.amount.trim() &&
      r.extra.every((x) => !x.trim());
    if (empty) continue;

    const cents = parseAmount(r.amount);
    if (cents === null) return fail(`Importe no válido en la fila ${i + 1}`);
    const date = r.date.trim() ? parseIsoDate(r.date) : null;
    if (r.date.trim() && !date)
      return fail(`Fecha no válida en la fila ${i + 1}`);

    entries.push({
      date,
      concept: r.concept.trim().slice(0, 200) || "Sin concepto",
      cents,
      extra: extraColumns.map((_, k) => (r.extra[k] ?? "").trim()),
      position: entries.length,
    });
  }

  const exists = await prisma.receipt.findFirst({
    where: { id: receiptId, communityId },
    select: { id: true },
  });
  if (!exists) return fail("Recibo no encontrado");

  await prisma.$transaction([
    prisma.receipt.update({
      where: { id: receiptId },
      data: {
        sectionId: meta.sectionId,
        visibility: meta.visibility,
        unitId: meta.unitId,
        extraColumns,
      },
    }),
    prisma.receiptEntry.deleteMany({ where: { receiptId } }),
    prisma.receiptEntry.createMany({
      data: entries.map((e) => ({ ...e, receiptId })),
    }),
  ]);

  revalidatePath(`/admin/communities/${communityId}/receipts`);
  revalidatePath("/portal/receipts");
  redirect(`${base}?saved=1`);
}

// ---------- Eliminar un recibo y su archivo ----------
export async function deleteReceipt(communityId: string, receiptId: string) {
  await requireAdmin();
  const r = await prisma.receipt.findFirst({
    where: { id: receiptId, communityId },
  });
  if (r) {
    await prisma.receipt.delete({ where: { id: r.id } });
    await unlink(receiptFilePath(r.storagePath)).catch(() => {});
  }
  revalidatePath(`/admin/communities/${communityId}/receipts`);
  revalidatePath("/portal/receipts");
  redirect(`/admin/communities/${communityId}/receipts`);
}

// ---------- Secciones (Cuotas, Agua, ...) ----------
export async function createSection(communityId: string, formData: FormData) {
  await requireAdmin();
  const base = `/admin/communities/${communityId}/receipts`;
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 60) {
    redirect(
      `${base}?error=${encodeURIComponent("El nombre debe tener entre 2 y 60 caracteres")}`,
    );
  }
  const last = await prisma.accountSection.findFirst({
    orderBy: { sortOrder: "desc" },
  });
  try {
    await prisma.accountSection.create({
      data: { name, sortOrder: (last?.sortOrder ?? 0) + 1 },
    });
  } catch (e) {
    if (
      typeof e === "object" &&
      e &&
      "code" in e &&
      (e as { code: string }).code === "P2002"
    ) {
      redirect(
        `${base}?error=${encodeURIComponent("Ya existe una sección con ese nombre")}`,
      );
    }
    throw e;
  }
  revalidatePath(base);
  redirect(`${base}?saved=1`);
}

export async function deleteSection(communityId: string, sectionId: string) {
  await requireAdmin();
  const base = `/admin/communities/${communityId}/receipts`;
  const n = await prisma.receipt.count({ where: { sectionId } });
  if (n > 0) {
    redirect(
      `${base}?error=${encodeURIComponent("La sección tiene recibos; muévelos o bórralos antes")}`,
    );
  }
  await prisma.accountSection.deleteMany({ where: { id: sectionId } });
  revalidatePath(base);
  redirect(base);
}
