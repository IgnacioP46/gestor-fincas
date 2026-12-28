"use server";
// Importar el Excel de devoluciones: primero se lee y se enseña, después se guarda lo que confirmes.
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { parseDateInput } from "@/lib/inspections";
import { RETURN_STATUS } from "@/lib/return-labels";
import { parseReturnsWorkbook, type SheetPreview } from "@/lib/return-parse";
import { loadReturnOptions, matchOwner } from "@/lib/returns";

export type PreviewState = { error?: string; sheets?: SheetPreview[] };
export type CommitState = {
  error?: string;
  done?: { created: number; skipped: number };
};

// ---------- Paso 1: leer el Excel ----------
export async function previewReturnsImport(
  _prev: PreviewState,
  formData: FormData,
): Promise<PreviewState> {
  await requireAdmin();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0)
    return { error: "Selecciona el Excel (.xlsx)" };
  if (!file.name.toLowerCase().endsWith(".xlsx"))
    return { error: "El archivo debe ser un Excel .xlsx" };
  if (file.size > 10 * 1024 * 1024)
    return { error: "El Excel pesa más de 10 MB" };

  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.subarray(0, 2).toString() !== "PK")
    return { error: "El archivo no es un Excel válido" };

  try {
    const sheets = await parseReturnsWorkbook(buf);
    if (sheets.length === 0)
      return {
        error: "No he encontrado hojas con las columnas FECHA e IMPORTE",
      };
    return { sheets };
  } catch {
    return { error: "No se pudo leer el Excel" };
  }
}

// ---------- Paso 2: guardar lo confirmado ----------
const rowSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amountCents: z.number().int().min(1).max(100_000_000),
  feeCents: z.number().int().min(0).max(100_000_000),
  concept: z.string().max(200).nullable(),
  debtorName: z.string().max(150).nullable(),
  reason: z.string().max(200).nullable(),
  status: z.enum(RETURN_STATUS),
});
const payloadSchema = z.object({
  sheets: z
    .array(
      z.object({
        communityId: z.string().min(1),
        area: z.string().trim().max(80),
        rows: z.array(rowSchema).max(3000),
      }),
    )
    .max(60),
});

export async function commitReturnsImport(
  _prev: CommitState,
  formData: FormData,
): Promise<CommitState> {
  await requireAdmin();
  let payload;
  try {
    payload = payloadSchema.safeParse(
      JSON.parse(String(formData.get("payload") ?? "")),
    );
  } catch {
    return { error: "Datos no válidos" };
  }
  if (!payload.success) return { error: "Datos no válidos" };

  let created = 0;
  let skipped = 0;
  for (const sheet of payload.data.sheets) {
    const community = await prisma.community.findUnique({
      where: { id: sheet.communityId },
      select: { id: true },
    });
    if (!community) return { error: "Alguna comunidad ya no existe" };
    const opts = await loadReturnOptions(community.id);

    // Lo que ya estaba guardado no se repite (así se puede importar dos veces sin duplicar)
    const existing = await prisma.bankReturn.findMany({
      where: { communityId: community.id },
      select: { date: true, amountCents: true, debtorName: true },
    });
    const keyOf = (d: Date, c: number, n: string | null) =>
      `${d.toISOString().slice(0, 10)}|${c}|${(n ?? "").toUpperCase()}`;
    const have = new Set(
      existing.map((e) => keyOf(e.date, e.amountCents, e.debtorName)),
    );

    const data = [];
    for (const r of sheet.rows) {
      const date = parseDateInput(r.date);
      if (!date) {
        skipped++;
        continue;
      }
      if (have.has(keyOf(date, r.amountCents, r.debtorName))) {
        skipped++;
        continue;
      }
      data.push({
        communityId: community.id,
        date,
        amountCents: r.amountCents,
        feeCents: r.feeCents,
        concept: r.concept,
        debtorName: r.debtorName,
        area: sheet.area || null,
        reason: r.reason,
        status: r.status,
        ownerId: matchOwner(r.debtorName, opts.owners), // se vincula, pero sigue solo para administración
        visibility: "ADMIN",
      });
    }
    if (data.length) {
      await prisma.bankReturn.createMany({ data });
      created += data.length;
    }
    revalidatePath(`/admin/communities/${community.id}/returns`);
  }
  revalidatePath("/portal/returns");
  return { done: { created, skipped } };
}
