"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { VISIBILITIES } from "@/lib/labels";
import { parseCsv } from "@/lib/csv";

const MAX_COLS = 50;
const MAX_ROWS = 5000;
const MAX_CSV = 2 * 1024 * 1024;

const metaSchema = z.object({
  title: z.string().trim().min(1, "El título es obligatorio").max(200),
  year: z.string().trim().optional(),
  visibility: z.enum(VISIBILITIES),
  unitId: z.string().optional(),
});

const dataSchema = z.object({
  columns: z
    .array(z.string())
    .min(1, "Necesitas al menos una columna")
    .max(MAX_COLS),
  rows: z.array(z.array(z.string())).max(MAX_ROWS),
});

function normalize(columns: string[], rows: string[][]) {
  const cols = columns.map(
    (c, i) => c.trim().slice(0, 100) || `Columna ${i + 1}`,
  );
  const data = rows.map((r) => cols.map((_, i) => (r[i] ?? "").slice(0, 500)));
  return { cols, data };
}

async function checkUnit(
  communityId: string,
  visibility: string,
  unitId?: string,
) {
  if (visibility !== "UNIT") return { unit: null as string | null };
  if (!unitId) return { error: "Elige el piso al que va dirigida" };
  const u = await prisma.unit.findFirst({ where: { id: unitId, communityId } });
  return u ? { unit: u.id } : { error: "Piso no válido" };
}

function parseYear(y?: string) {
  if (!y) return null;
  const n = Number(y);
  return Number.isInteger(n) && n >= 1900 && n <= 2100 ? n : NaN;
}

export async function createSheet(communityId: string, formData: FormData) {
  await requireAdmin();
  const base = `/admin/communities/${communityId}/accounts`;
  const fail = (m: string): never =>
    redirect(`${base}?error=${encodeURIComponent(m)}`);

  const p = metaSchema.safeParse(Object.fromEntries(formData));
  if (!p.success) fail(p.error.issues[0].message);
  const d = p.data!;
  const year = parseYear(d.year);
  if (Number.isNaN(year)) fail("Año no válido");
  const unit = await checkUnit(communityId, d.visibility, d.unitId);
  if ("error" in unit) fail(unit.error!);

  const sheet = await prisma.accountSheet.create({
    data: {
      communityId,
      title: d.title,
      year,
      visibility: d.visibility,
      unitId: "unit" in unit ? unit.unit : null,
      columns: ["Fecha", "Concepto", "Importe"],
      rows: [["", "", ""]],
    },
  });
  redirect(`${base}/${sheet.id}`);
}

export async function importSheet(communityId: string, formData: FormData) {
  await requireAdmin();
  const base = `/admin/communities/${communityId}/accounts`;
  const fail = (m: string): never =>
    redirect(`${base}?error=${encodeURIComponent(m)}`);

  const p = metaSchema.safeParse(Object.fromEntries(formData));
  if (!p.success) fail(p.error.issues[0].message);
  const d = p.data!;
  const year = parseYear(d.year);
  if (Number.isNaN(year)) fail("Año no válido");
  const unit = await checkUnit(communityId, d.visibility, d.unitId);
  if ("error" in unit) fail(unit.error!);

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0)
    fail("Selecciona un archivo CSV");
  const f = file as File;
  if (!f.name.toLowerCase().endsWith(".csv"))
    fail("Solo se admiten archivos .csv");
  if (f.size > MAX_CSV) fail("El CSV supera los 2 MB");

  const parsed = parseCsv(await f.text());
  if (parsed.length < 1) fail("El CSV está vacío");
  if (parsed[0].length > MAX_COLS) fail(`Máximo ${MAX_COLS} columnas`);
  if (parsed.length - 1 > MAX_ROWS) fail(`Máximo ${MAX_ROWS} filas`);

  const { cols, data } = normalize(parsed[0], parsed.slice(1));
  const sheet = await prisma.accountSheet.create({
    data: {
      communityId,
      title: d.title,
      year,
      visibility: d.visibility,
      unitId: "unit" in unit ? unit.unit : null,
      columns: cols,
      rows: data,
    },
  });
  redirect(`${base}/${sheet.id}`);
}

export async function saveSheet(
  communityId: string,
  sheetId: string,
  formData: FormData,
) {
  await requireAdmin();
  const base = `/admin/communities/${communityId}/accounts/${sheetId}`;
  const fail = (m: string): never =>
    redirect(`${base}?error=${encodeURIComponent(m)}`);

  const p = metaSchema.safeParse(Object.fromEntries(formData));
  if (!p.success) fail(p.error.issues[0].message);
  const d = p.data!;
  const year = parseYear(d.year);
  if (Number.isNaN(year)) fail("Año no válido");
  const unit = await checkUnit(communityId, d.visibility, d.unitId);
  if ("error" in unit) fail(unit.error!);

  let json: unknown;
  try {
    json = JSON.parse(String(formData.get("data") ?? ""));
  } catch {
    fail("Datos no válidos");
  }
  const dp = dataSchema.safeParse(json);
  if (!dp.success) fail(dp.error.issues[0].message);
  const { cols, data } = normalize(dp.data!.columns, dp.data!.rows);

  const res = await prisma.accountSheet.updateMany({
    where: { id: sheetId, communityId },
    data: {
      title: d.title,
      year,
      visibility: d.visibility,
      unitId: "unit" in unit ? unit.unit : null,
      columns: cols,
      rows: data,
    },
  });
  if (res.count === 0) fail("Tabla no encontrada");

  revalidatePath(base);
  redirect(`${base}?saved=1`);
}

export async function deleteSheet(communityId: string, sheetId: string) {
  await requireAdmin();
  await prisma.accountSheet.deleteMany({ where: { id: sheetId, communityId } });
  revalidatePath(`/admin/communities/${communityId}/accounts`);
  redirect(`/admin/communities/${communityId}/accounts`);
}
