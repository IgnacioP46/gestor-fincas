"use server";
// Acciones de presupuestos de obras y averías. Todas exigen ser administrador.
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { parseDateInput } from "@/lib/inspections";
import { parseEuros } from "@/lib/work-labels";
import { prepareFiles, type StoredFile } from "@/lib/staff";
import { removeQuoteFiles, writeQuoteFiles } from "@/lib/quotes";
import { QUOTE_STATUS, QUOTE_VISIBILITY } from "@/lib/quote-labels";

export type QuoteFormState = { error?: string };
export type QuoteTarget = { kind: "work" | "incident"; id: string };

// Obra o avería a la que pertenece el presupuesto, con la página a la que volver
async function resolveTarget(t: QuoteTarget) {
  if (t.kind === "work") {
    const w = await prisma.work.findUnique({
      where: { id: t.id },
      select: { communityId: true },
    });
    return w
      ? { communityId: w.communityId, back: `/admin/works/${t.id}` }
      : null;
  }
  const i = await prisma.incident.findUnique({
    where: { id: t.id },
    select: { communityId: true },
  });
  return i
    ? { communityId: i.communityId, back: `/admin/incidents/${t.id}` }
    : null;
}

function refresh(back: string) {
  revalidatePath(back);
  revalidatePath("/portal/quotes");
}

const schema = z.object({
  supplierId: z.string().trim(),
  companyName: z
    .string()
    .trim()
    .max(150, "El nombre de la empresa es demasiado largo"),
  contactName: z
    .string()
    .trim()
    .max(150, "El nombre de contacto es demasiado largo"),
  phones: z.string(),
  emails: z.string(),
  startDate: z.string().trim(),
  durationValue: z.string().trim(),
  durationUnit: z.enum(["DAYS", "WEEKS", "MONTHS"]),
  amount: z.string().trim(),
  status: z.enum(QUOTE_STATUS),
  notes: z.string().trim().max(3000, "Las notas son demasiado largas"),
  visibility: z.enum(QUOTE_VISIBILITY),
});

const splitList = (s: string) => [
  ...new Set(
    s
      .split(/[\n;,]+/)
      .map((x) => x.trim())
      .filter(Boolean),
  ),
];

/** Valida el formulario (crear y editar). */
async function parseQuote(formData: FormData, communityId: string) {
  const p = schema.safeParse(Object.fromEntries(formData));
  if (!p.success) return { error: p.error.issues[0].message };
  const d = p.data;

  // Empresa: proveedor nuestro o empresa nueva
  let supplierId: string | null = null;
  let companyName: string;
  if (d.supplierId) {
    const s = await prisma.supplier.findUnique({
      where: { id: d.supplierId },
      select: { id: true, name: true },
    });
    if (!s) return { error: "El proveedor ya no existe" };
    supplierId = s.id;
    companyName = s.name;
  } else {
    if (d.companyName.length < 2)
      return { error: "Indica el nombre de la empresa o elige un proveedor" };
    companyName = d.companyName;
  }

  // Contacto propio solo si NO es proveedor (si lo es, se lee de su ficha)
  const phones = supplierId ? [] : splitList(d.phones);
  const emails = supplierId
    ? []
    : splitList(d.emails).map((e) => e.toLowerCase());
  if (phones.length > 10 || emails.length > 10)
    return { error: "Máximo 10 teléfonos o correos" };
  if (phones.some((t) => !/^[+()\d\s.-]{6,20}$/.test(t)))
    return { error: "Hay un teléfono con formato no válido" };
  if (emails.some((e) => !z.string().email().max(200).safeParse(e).success))
    return { error: "Hay un correo con formato no válido" };

  const start = parseDateInput(d.startDate);
  if (d.startDate && !start) return { error: "Fecha de inicio no válida" };

  let durationValue: number | null = null;
  if (d.durationValue) {
    if (
      !/^\d{1,4}$/.test(d.durationValue) ||
      Number(d.durationValue) < 1 ||
      Number(d.durationValue) > 3650
    ) {
      return { error: "La duración debe ser un número entero mayor que 0" };
    }
    durationValue = Number(d.durationValue);
  }

  const money = parseEuros(d.amount);
  if ("error" in money) return { error: money.error };

  // Propietarios concretos: deben ser de esta comunidad
  const ownerIds = [...new Set(formData.getAll("ownerIds").map(String))];
  if (d.visibility === "OWNERS") {
    if (ownerIds.length === 0)
      return { error: "Elige al menos un propietario con quien compartirlo" };
    const found = await prisma.unit.findMany({
      where: { communityId, ownerId: { in: ownerIds } },
      select: { ownerId: true },
      distinct: ["ownerId"],
    });
    if (found.length !== ownerIds.length)
      return { error: "Alguno de los propietarios no es de esta comunidad" };
  }

  return {
    ownerIds: d.visibility === "OWNERS" ? ownerIds : [],
    data: {
      supplierId,
      companyName,
      contactName: supplierId ? null : d.contactName || null,
      phones,
      emails,
      startDate: start,
      durationValue,
      durationUnit: d.durationUnit,
      amountCents: money.cents,
      status: d.status,
      notes: d.notes || null,
      visibility: d.visibility,
    },
  };
}

// ---------- Crear (con documentos opcionales) ----------
export async function createQuote(
  target: QuoteTarget,
  _prev: QuoteFormState,
  formData: FormData,
): Promise<QuoteFormState> {
  await requireAdmin();
  const t = await resolveTarget(target);
  if (!t) return { error: "La obra o avería ya no existe" };

  const r = await parseQuote(formData, t.communityId);
  if ("error" in r) return { error: r.error };
  const prep = await prepareFiles(formData); // se validan antes de crear nada
  if ("error" in prep) return { error: prep.error };

  let stored: StoredFile[] = [];
  try {
    stored = await writeQuoteFiles(prep.files);
  } catch {
    return { error: "No se pudieron guardar los archivos" };
  }
  try {
    await prisma.quote.create({
      data: {
        ...r.data,
        communityId: t.communityId,
        workId: target.kind === "work" ? target.id : null,
        incidentId: target.kind === "incident" ? target.id : null,
        owners: { connect: r.ownerIds.map((id) => ({ id })) },
        documents: { create: stored },
      },
    });
  } catch {
    await removeQuoteFiles(stored);
    return { error: "No se pudo guardar el presupuesto" };
  }
  refresh(t.back);
  redirect(`${t.back}#presupuestos`);
}

// ---------- Editar ----------
export async function updateQuote(
  quoteId: string,
  _prev: QuoteFormState,
  formData: FormData,
): Promise<QuoteFormState> {
  await requireAdmin();
  const q = await prisma.quote.findUnique({
    where: { id: quoteId },
    select: { communityId: true, workId: true, incidentId: true },
  });
  if (!q) return { error: "El presupuesto ya no existe" };
  const back = q.workId
    ? `/admin/works/${q.workId}`
    : `/admin/incidents/${q.incidentId}`;

  const r = await parseQuote(formData, q.communityId);
  if ("error" in r) return { error: r.error };

  await prisma.quote.update({
    where: { id: quoteId },
    data: { ...r.data, owners: { set: r.ownerIds.map((id) => ({ id })) } },
  });
  refresh(back);
  redirect(`${back}#presupuestos`);
}

// ---------- Borrar (también sus documentos del disco) ----------
export async function deleteQuote(quoteId: string) {
  await requireAdmin();
  const q = await prisma.quote.findUnique({
    where: { id: quoteId },
    select: {
      workId: true,
      incidentId: true,
      documents: { select: { storagePath: true } },
    },
  });
  if (!q) return;
  const back = q.workId
    ? `/admin/works/${q.workId}`
    : `/admin/incidents/${q.incidentId}`;
  await prisma.quote.delete({ where: { id: quoteId } });
  await removeQuoteFiles(q.documents);
  refresh(back);
  redirect(`${back}#presupuestos`);
}

// ---------- Documentos de un presupuesto que ya existe ----------
export async function uploadQuoteDocs(
  quoteId: string,
  _prev: QuoteFormState,
  formData: FormData,
): Promise<QuoteFormState> {
  await requireAdmin();
  const q = await prisma.quote.findUnique({
    where: { id: quoteId },
    select: { workId: true, incidentId: true },
  });
  if (!q) return { error: "El presupuesto ya no existe" };
  const back = q.workId
    ? `/admin/works/${q.workId}`
    : `/admin/incidents/${q.incidentId}`;

  const prep = await prepareFiles(formData);
  if ("error" in prep) return { error: prep.error };
  if (prep.files.length === 0)
    return { error: "Selecciona al menos un archivo" };

  let stored: StoredFile[] = [];
  try {
    stored = await writeQuoteFiles(prep.files);
    await prisma.quoteDocument.createMany({
      data: stored.map((s) => ({ ...s, quoteId })),
    });
  } catch {
    await removeQuoteFiles(stored);
    return { error: "No se pudieron guardar los archivos" };
  }
  refresh(back);
  return {};
}

export async function deleteQuoteDoc(quoteId: string, docId: string) {
  await requireAdmin();
  const doc = await prisma.quoteDocument.findFirst({
    where: { id: docId, quoteId },
    include: { quote: { select: { workId: true, incidentId: true } } },
  });
  if (!doc) return;
  await prisma.quoteDocument.delete({ where: { id: doc.id } });
  await removeQuoteFiles([doc]);
  refresh(
    doc.quote.workId
      ? `/admin/works/${doc.quote.workId}`
      : `/admin/incidents/${doc.quote.incidentId}`,
  );
}
