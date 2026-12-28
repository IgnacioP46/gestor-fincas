"use server";
// Acciones de devoluciones. Todas exigen ser administrador.
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { parseDateInput } from "@/lib/inspections";
import { parseEuros } from "@/lib/work-labels";
import { prepareFiles } from "@/lib/staff";
import {
  RETURN_STATUS,
  RETURN_VISIBILITY,
  type ReturnStatus,
} from "@/lib/return-labels";
import { extractPdfText, parseBankText, parseWithAI } from "@/lib/return-parse";
import {
  RETURN_FILE_EXTS,
  loadReturnOptions,
  matchOwner,
  removeReturnFile,
  writeReturnFile,
} from "@/lib/returns";

export type ReturnFormState = { error?: string };

const listPath = (communityId: string) =>
  `/admin/communities/${communityId}/returns`;
function refresh(communityId: string) {
  revalidatePath(listPath(communityId));
  revalidatePath("/portal/returns");
}

const schema = z.object({
  date: z.string().trim(),
  amount: z.string().trim(),
  fee: z.string().trim(),
  concept: z.string().trim().max(200, "El concepto es demasiado largo"),
  debtorName: z.string().trim().max(150, "El nombre es demasiado largo"),
  area: z.string().trim().max(80, "La zona es demasiado larga"),
  reason: z.string().trim().max(200, "El motivo es demasiado largo"),
  status: z.enum(RETURN_STATUS),
  visibility: z.enum(RETURN_VISIBILITY),
  ownerId: z.string().trim(),
  unitId: z.string().trim(),
  notes: z.string().trim().max(3000, "Las notas son demasiado largas"),
});

/** Valida el formulario (crear y editar), incluidas las columnas personalizadas. */
async function readForm(communityId: string, formData: FormData) {
  const p = schema.safeParse(Object.fromEntries(formData));
  if (!p.success) return { error: p.error.issues[0].message };
  const d = p.data;

  const date = parseDateInput(d.date);
  if (!date) return { error: "Indica una fecha válida" };
  const amount = parseEuros(d.amount);
  if ("error" in amount) return { error: amount.error };
  if (!amount.cents || amount.cents <= 0)
    return { error: "El importe debe ser mayor que 0" };
  const fee = parseEuros(d.fee);
  if ("error" in fee) return { error: fee.error };

  // Propietario y piso deben ser de esta comunidad
  if (
    d.ownerId &&
    !(await prisma.unit.findFirst({
      where: { communityId, ownerId: d.ownerId },
      select: { id: true },
    }))
  ) {
    return { error: "El propietario no es de esta comunidad" };
  }
  if (
    d.unitId &&
    !(await prisma.unit.findFirst({
      where: { id: d.unitId, communityId },
      select: { id: true },
    }))
  ) {
    return { error: "El piso no es de esta comunidad" };
  }
  if (d.visibility === "OWNER" && !d.ownerId)
    return { error: "Elige el propietario que podrá verla" };
  if (d.visibility === "UNIT" && !d.unitId)
    return { error: "Elige el piso que podrá verla" };

  // Columnas personalizadas
  const columns = await prisma.returnColumn.findMany({
    where: { communityId },
    select: { id: true },
  });
  const extra: Record<string, string> = {};
  for (const c of columns) {
    const v = String(formData.get(`col_${c.id}`) ?? "")
      .trim()
      .slice(0, 200);
    if (v) extra[c.id] = v;
  }

  return {
    data: {
      date,
      amountCents: amount.cents,
      feeCents: fee.cents ?? 0,
      concept: d.concept || null,
      debtorName: d.debtorName || null,
      area: d.area || null,
      reason: d.reason || null,
      status: d.status,
      visibility: d.visibility,
      ownerId: d.ownerId || null,
      unitId: d.unitId || null,
      notes: d.notes || null,
      extra: Object.keys(extra).length ? extra : Prisma.DbNull,
    },
  };
}

/** Archivo opcional del formulario (recibo del banco): PDF o imagen, uno solo. */
async function readFile(formData: FormData) {
  const prep = await prepareFiles(formData);
  if ("error" in prep) return { error: prep.error };
  if (prep.files.length > 1) return { error: "Adjunta un solo archivo" };
  const f = prep.files[0];
  if (f && !RETURN_FILE_EXTS.includes(f.ext))
    return { error: "El recibo debe ser un PDF o una imagen (JPG o PNG)" };
  return { file: f ?? null };
}

// ---------- Subir el recibo del banco y rellenar solo ----------
export async function createReturnFromPdf(
  communityId: string,
  _prev: ReturnFormState,
  formData: FormData,
): Promise<ReturnFormState> {
  await requireAdmin();
  const community = await prisma.community.findUnique({
    where: { id: communityId },
    select: { id: true },
  });
  if (!community) return { error: "La comunidad ya no existe" };

  const f = await readFile(formData);
  if ("error" in f) return { error: f.error };
  if (!f.file || f.file.ext !== ".pdf")
    return { error: "Selecciona el recibo del banco en PDF" };

  // 1) Texto del PDF
  let text = "";
  try {
    text = await extractPdfText(f.file.buf);
  } catch {
    return { error: "No se pudo leer el PDF" };
  }
  if (text.trim().length < 30) {
    return {
      error:
        "Este PDF es una imagen escaneada, sin texto, y no se puede leer solo. Añade la devolución a mano.",
    };
  }

  // 2) Lectura exacta por reglas; si no se reconoce el formato, la IA local
  let items = parseBankText(text);
  if (items.length === 0) {
    try {
      items = await parseWithAI(text);
    } catch {
      return {
        error:
          "No reconozco este formato y la IA local no responde. Comprueba que Ollama está en marcha o añade la devolución a mano.",
      };
    }
  }
  if (items.length === 0)
    return { error: "No he podido leer los datos del recibo. Añádela a mano." };

  // 3) Guardar (se salta lo que ya estaba guardado)
  const opts = await loadReturnOptions(communityId);
  const createdIds: string[] = [];
  let duplicates = 0;
  let warnings: string[] = [];
  for (const it of items) {
    const date = parseDateInput(it.date);
    if (!date) continue;
    const exists = await prisma.bankReturn.findFirst({
      where: {
        communityId,
        date,
        amountCents: it.amountCents,
        debtorName: it.debtorName,
      },
      select: { id: true },
    });
    if (exists) {
      duplicates++;
      continue;
    }

    let stored = null;
    try {
      stored = await writeReturnFile(f.file); // una copia cifrada por devolución
    } catch {
      return { error: "No se pudo guardar el archivo" };
    }
    try {
      const row = await prisma.bankReturn.create({
        data: {
          communityId,
          date,
          amountCents: it.amountCents,
          feeCents: it.feeCents,
          debtorName: it.debtorName,
          reason: it.reason,
          ownerId: matchOwner(it.debtorName, opts.owners), // se vincula, pero sigue visible solo para administración
          status: "PENDING",
          visibility: "ADMIN",
          docName: stored.originalName,
          docMime: stored.mimeType,
          docPath: stored.storagePath,
        },
        select: { id: true },
      });
      createdIds.push(row.id);
      warnings = [...warnings, ...it.warnings];
    } catch {
      await removeReturnFile(stored.storagePath);
      return { error: "No se pudo guardar la devolución" };
    }
  }
  if (createdIds.length === 0)
    return {
      error: duplicates
        ? "Esta devolución ya estaba guardada"
        : "No se pudo guardar nada",
    };

  refresh(communityId);
  if (createdIds.length === 1) {
    const q = new URLSearchParams({ nueva: "1" });
    if (warnings.length) q.set("avisos", [...new Set(warnings)].join(" | "));
    redirect(`${listPath(communityId)}/${createdIds[0]}?${q}`);
  }
  redirect(`${listPath(communityId)}?creadas=${createdIds.length}`);
}

// ---------- Añadir a mano ----------
export async function createReturn(
  communityId: string,
  _prev: ReturnFormState,
  formData: FormData,
): Promise<ReturnFormState> {
  await requireAdmin();
  const r = await readForm(communityId, formData);
  if ("error" in r) return { error: r.error };
  const f = await readFile(formData);
  if ("error" in f) return { error: f.error };

  let stored = null;
  if (f.file) {
    try {
      stored = await writeReturnFile(f.file);
    } catch {
      return { error: "No se pudo guardar el archivo" };
    }
  }
  try {
    await prisma.bankReturn.create({
      data: {
        ...r.data,
        communityId,
        docName: stored?.originalName ?? null,
        docMime: stored?.mimeType ?? null,
        docPath: stored?.storagePath ?? null,
      },
    });
  } catch {
    await removeReturnFile(stored?.storagePath);
    return { error: "No se pudo guardar la devolución" };
  }
  refresh(communityId);
  redirect(listPath(communityId));
}

// ---------- Editar ----------
export async function updateReturn(
  returnId: string,
  _prev: ReturnFormState,
  formData: FormData,
): Promise<ReturnFormState> {
  await requireAdmin();
  const cur = await prisma.bankReturn.findUnique({
    where: { id: returnId },
    select: { communityId: true, docPath: true },
  });
  if (!cur) return { error: "La devolución ya no existe" };

  const r = await readForm(cur.communityId, formData);
  if ("error" in r) return { error: r.error };
  const f = await readFile(formData);
  if ("error" in f) return { error: f.error };

  let stored = null;
  if (f.file) {
    try {
      stored = await writeReturnFile(f.file);
    } catch {
      return { error: "No se pudo guardar el archivo" };
    }
  }
  try {
    await prisma.bankReturn.update({
      where: { id: returnId },
      data: {
        ...r.data,
        ...(stored
          ? {
              docName: stored.originalName,
              docMime: stored.mimeType,
              docPath: stored.storagePath,
            }
          : {}),
      },
    });
  } catch {
    await removeReturnFile(stored?.storagePath);
    return { error: "No se pudieron guardar los cambios" };
  }
  if (stored) await removeReturnFile(cur.docPath); // el recibo anterior ya no hace falta
  refresh(cur.communityId);
  redirect(`${listPath(cur.communityId)}/${returnId}?guardado=1`);
}

// ---------- Cambiar de estado con un clic (rojo / amarillo / verde) ----------
export async function setReturnStatus(returnId: string, status: ReturnStatus) {
  await requireAdmin();
  if (!RETURN_STATUS.includes(status)) return;
  const r = await prisma.bankReturn
    .update({
      where: { id: returnId },
      data: { status },
      select: { communityId: true },
    })
    .catch(() => null);
  if (r) refresh(r.communityId);
}

// ---------- Borrar ----------
export async function deleteReturn(returnId: string) {
  await requireAdmin();
  const r = await prisma.bankReturn.findUnique({
    where: { id: returnId },
    select: { communityId: true, docPath: true },
  });
  if (!r) return;
  await prisma.bankReturn.delete({ where: { id: returnId } });
  await removeReturnFile(r.docPath);
  refresh(r.communityId);
  redirect(listPath(r.communityId));
}

// ---------- Columnas personalizadas ----------
export async function addReturnColumn(communityId: string, formData: FormData) {
  await requireAdmin();
  const label = String(formData.get("label") ?? "")
    .trim()
    .slice(0, 40);
  if (label.length < 2) return;
  const cols = await prisma.returnColumn.findMany({
    where: { communityId },
    select: { label: true },
  });
  if (
    cols.length >= 12 ||
    cols.some((c) => c.label.toLowerCase() === label.toLowerCase())
  )
    return;
  await prisma.returnColumn.create({
    data: { communityId, label, position: cols.length },
  });
  refresh(communityId);
}

export async function renameReturnColumn(columnId: string, formData: FormData) {
  await requireAdmin();
  const label = String(formData.get("label") ?? "")
    .trim()
    .slice(0, 40);
  if (label.length < 2) return;
  const c = await prisma.returnColumn
    .update({ where: { id: columnId }, data: { label } })
    .catch(() => null);
  if (c) refresh(c.communityId);
}

export async function deleteReturnColumn(columnId: string) {
  await requireAdmin();
  const col = await prisma.returnColumn.findUnique({
    where: { id: columnId },
    select: { communityId: true },
  });
  if (!col) return;
  // Se quitan también los valores de esa columna en las filas
  const rows = await prisma.bankReturn.findMany({
    where: { communityId: col.communityId, extra: { not: Prisma.DbNull } },
    select: { id: true, extra: true },
  });
  for (const r of rows) {
    const extra = { ...(r.extra as Record<string, string>) };
    if (!(columnId in extra)) continue;
    delete extra[columnId];
    await prisma.bankReturn.update({
      where: { id: r.id },
      data: { extra: Object.keys(extra).length ? extra : Prisma.DbNull },
    });
  }
  await prisma.returnColumn.delete({ where: { id: columnId } });
  refresh(col.communityId);
}
