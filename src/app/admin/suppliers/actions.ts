"use server";

import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { readList, phoneError, emailError } from "@/lib/lists";
import type { FormState } from "@/lib/form-state";

const MAX_ITEMS = 10; // teléfonos y correos máximos por ficha
const MAX_COMMUNITIES = 200; // comunidades máximas por comercial

type Errors = Record<string, string>;

const companySchema = z.object({
  name: z.string().trim().min(2, "Indica el nombre de la empresa").max(120),
  activity: z.string().trim().min(2, "Indica a qué se dedica").max(80),
  agentName: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(1000).optional(),
});

const repSchema = z.object({
  name: z.string().trim().min(2, "Indica el nombre del comercial").max(120),
});

// ---------- Utilidades de validación ----------

// Estado de error: mantiene lo escrito y marca los campos que fallan
const failState = (
  fe: Errors,
  formData: FormData,
  keys: string[],
): FormState => ({
  error: "No se ha guardado nada. Corrige los campos marcados en rojo.",
  fieldErrors: fe,
  values: Object.fromEntries(
    keys.map((k) => [k, String(formData.get(k) ?? "")]),
  ),
});

// Valida cada teléfono y correo por separado.
// La posición coincide con la de la pantalla (los vacíos también cuentan).
function validateContacts(formData: FormData, fe: Errors) {
  const checks = [
    ["phones", phoneError],
    ["emails", emailError],
  ] as const;
  for (const [key, check] of checks) {
    formData.getAll(key).forEach((raw, i) => {
      const v = String(raw).trim();
      if (!v) return;
      const msg = check(v);
      if (msg) fe[`${key}.${i}`] = msg;
    });
  }
  const phones = readList(formData, "phones");
  const emails = readList(formData, "emails");
  if (phones.length > MAX_ITEMS) fe.phones = `Máximo ${MAX_ITEMS} teléfonos`;
  if (emails.length > MAX_ITEMS) fe.emails = `Máximo ${MAX_ITEMS} correos`;
  return { phones, emails };
}

function validateCompany(formData: FormData) {
  const fe: Errors = {};
  const p = companySchema.safeParse(Object.fromEntries(formData));
  if (!p.success)
    for (const i of p.error.issues) fe[String(i.path[0])] ??= i.message;
  const { phones, emails } = validateContacts(formData, fe);
  if (!p.success || Object.keys(fe).length > 0) {
    return {
      ok: false as const,
      state: failState(fe, formData, [
        "name",
        "activity",
        "agentName",
        "notes",
      ]),
    };
  }
  return { ok: true as const, data: p.data, phones, emails };
}

async function validateRep(formData: FormData) {
  const fe: Errors = {};
  const p = repSchema.safeParse(Object.fromEntries(formData));
  if (!p.success)
    for (const i of p.error.issues) fe[String(i.path[0])] ??= i.message;
  const { phones, emails } = validateContacts(formData, fe);

  const ids = [
    ...new Set(formData.getAll("communityIds").map(String).filter(Boolean)),
  ];
  if (ids.length > MAX_COMMUNITIES) fe.communityIds = "Demasiadas comunidades";
  else if (
    (await prisma.community.count({ where: { id: { in: ids } } })) !==
    ids.length
  )
    fe.communityIds = "Alguna comunidad ya no existe";

  if (!p.success || Object.keys(fe).length > 0) {
    return { ok: false as const, state: failState(fe, formData, ["name"]) };
  }
  return { ok: true as const, data: p.data, phones, emails, ids };
}

// Para las acciones simples (vincular, desvincular...) que siguen usando ?error=
const back = (path: string, msg: string): never =>
  redirect(`${path}?error=${encodeURIComponent(msg)}`);

// ---------- Empresa ----------
export async function createSupplier(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();
  const v = validateCompany(formData);
  if (!v.ok) return v.state; // no se guarda nada y se conserva lo escrito

  const s = await prisma.supplier.create({
    data: {
      name: v.data.name,
      activity: v.data.activity,
      agentName: v.data.agentName || null,
      notes: v.data.notes || null,
      phones: v.phones,
      emails: v.emails,
    },
  });
  revalidatePath("/admin/suppliers");
  redirect(`/admin/suppliers/${s.id}`);
}

export async function updateSupplier(
  id: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();
  const v = validateCompany(formData);
  if (!v.ok) return v.state;

  await prisma.supplier.update({
    where: { id },
    data: {
      name: v.data.name,
      activity: v.data.activity,
      agentName: v.data.agentName || null,
      notes: v.data.notes || null,
      phones: v.phones,
      emails: v.emails,
    },
  });
  revalidatePath("/admin/suppliers");
  redirect(`/admin/suppliers/${id}?saved=1`);
}

export async function deleteSupplier(id: string) {
  await requireAdmin();
  await prisma.supplier.deleteMany({ where: { id } }); // en cascada: comerciales y vínculos
  revalidatePath("/admin/suppliers");
  redirect("/admin/suppliers");
}

// ---------- Comerciales ----------

// Deja al comercial atendiendo EXACTAMENTE las comunidades indicadas:
// - las nuevas se vinculan a la empresa (si no lo estaban) con este comercial
// - las que ya no están pierden el comercial, pero siguen vinculadas a la empresa
async function applyRepCommunities(
  tx: Prisma.TransactionClient,
  supplierId: string,
  repId: string,
  ids: string[],
) {
  await tx.supplierCommunity.updateMany({
    where: { supplierId, repId, communityId: { notIn: ids } },
    data: { repId: null },
  });
  for (const communityId of ids) {
    await tx.supplierCommunity.upsert({
      where: { supplierId_communityId: { supplierId, communityId } },
      update: { repId },
      create: { supplierId, communityId, repId },
    });
  }
}

export async function addRep(
  supplierId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();
  const v = await validateRep(formData);
  if (!v.ok) return v.state;

  await prisma.$transaction(async (tx) => {
    const rep = await tx.supplierRep.create({
      data: {
        supplierId,
        name: v.data.name,
        phones: v.phones,
        emails: v.emails,
      },
    });
    await applyRepCommunities(tx, supplierId, rep.id, v.ids);
  });
  revalidatePath(`/admin/suppliers/${supplierId}`);
  redirect(`/admin/suppliers/${supplierId}?saved=1`);
}

export async function updateRep(
  supplierId: string,
  repId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();
  const v = await validateRep(formData);
  if (!v.ok) return v.state;

  // El comercial debe ser de esta empresa
  const rep = await prisma.supplierRep.findFirst({
    where: { id: repId, supplierId },
    select: { id: true },
  });
  if (!rep) return { error: "Este comercial ya no existe. Recarga la página." };

  await prisma.$transaction(async (tx) => {
    await tx.supplierRep.update({
      where: { id: repId },
      data: { name: v.data.name, phones: v.phones, emails: v.emails },
    });
    await applyRepCommunities(tx, supplierId, repId, v.ids);
  });
  revalidatePath(`/admin/suppliers/${supplierId}`);
  redirect(`/admin/suppliers/${supplierId}?saved=1`);
}

export async function deleteRep(supplierId: string, repId: string) {
  await requireAdmin();
  // Los vínculos que lo usaban quedan sin comercial (onDelete: SetNull)
  await prisma.supplierRep.deleteMany({ where: { id: repId, supplierId } });
  revalidatePath(`/admin/suppliers/${supplierId}`);
  redirect(`/admin/suppliers/${supplierId}?saved=1`);
}

// ---------- Vínculo con comunidades (sin cambios) ----------
export async function linkCommunity(supplierId: string, formData: FormData) {
  await requireAdmin();
  const base = `/admin/suppliers/${supplierId}`;

  const communityId = String(formData.get("communityId") ?? "");
  const repId = String(formData.get("repId") ?? "") || null;
  if (!communityId) return back(base, "Elige una comunidad");

  const community = await prisma.community.findUnique({
    where: { id: communityId },
    select: { id: true },
  });
  if (!community) return back(base, "Comunidad no válida");

  if (repId) {
    const rep = await prisma.supplierRep.findFirst({
      where: { id: repId, supplierId },
      select: { id: true },
    });
    if (!rep) return back(base, "Comercial no válido");
  }

  await prisma.supplierCommunity.upsert({
    where: { supplierId_communityId: { supplierId, communityId } },
    update: { repId },
    create: { supplierId, communityId, repId },
  });
  revalidatePath(base);
  redirect(`${base}?saved=1`);
}

export async function unlinkCommunity(supplierId: string, communityId: string) {
  await requireAdmin();
  await prisma.supplierCommunity.deleteMany({
    where: { supplierId, communityId },
  });
  revalidatePath(`/admin/suppliers/${supplierId}`);
  redirect(`/admin/suppliers/${supplierId}?saved=1`);
}
