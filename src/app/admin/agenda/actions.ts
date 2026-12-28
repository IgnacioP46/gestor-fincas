"use server";
// Acciones de la agenda. Todas exigen ser administrador y respetan los contactos privados.
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { encrypt } from "@/lib/crypto";
import { AGENDA_CATEGORIES, buildSearchText } from "@/lib/agenda-labels";
import { getViewer, visibleWhere } from "@/lib/agenda";

export type ContactFormState = { error?: string };

const schema = z.object({
  category: z.enum(AGENDA_CATEGORIES),
  name: z
    .string()
    .trim()
    .min(2, "Indica el nombre")
    .max(150, "El nombre es demasiado largo"),
  person: z
    .string()
    .trim()
    .max(150, "La persona de contacto es demasiado larga"),
  communityId: z.string().trim(),
  phones: z.string().max(3000),
  emails: z.string().max(3000),
  address: z.string().trim().max(200, "La dirección es demasiado larga"),
  reference: z.string().trim().max(200, "La referencia es demasiado larga"),
  notes: z.string().trim().max(3000, "Las notas son demasiado largas"),
  secret: z.string().max(2000, "Los datos reservados son demasiado largos"),
  isPrivate: z.string().optional(),
});

async function parse(formData: FormData) {
  const p = schema.safeParse(Object.fromEntries(formData));
  if (!p.success) return { error: p.error.issues[0].message };
  const d = p.data;

  if (
    d.communityId &&
    !(await prisma.community.findUnique({
      where: { id: d.communityId },
      select: { id: true },
    }))
  ) {
    return { error: "La comunidad ya no existe" };
  }

  // Teléfonos: uno por línea, con etiqueta opcional
  const phones = [
    ...new Set(
      d.phones
        .split(/\r?\n|;/)
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  ];
  if (phones.length > 15) return { error: "Máximo 15 teléfonos" };
  if (phones.some((t) => t.length > 80 || !/\d{3}/.test(t)))
    return {
      error:
        "Cada línea de teléfono debe llevar un número (máx. 80 caracteres)",
    };

  const emails = [
    ...new Set(
      d.emails
        .split(/[\s,;]+/)
        .map((x) => x.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
  if (emails.length > 10) return { error: "Máximo 10 correos" };
  if (emails.some((e) => !z.string().email().max(200).safeParse(e).success))
    return { error: "Hay un correo con formato no válido" };

  const base = {
    category: d.category,
    name: d.name,
    person: d.person || null,
    phones,
    emails,
    address: d.address || null,
    reference: d.reference || null,
    notes: d.notes || null,
  };
  return {
    data: {
      ...base,
      communityId: d.communityId || null,
      secretEnc: d.secret.trim() ? encrypt(d.secret.trim()) : null,
      searchText: buildSearchText(base),
    },
    wantsPrivate: d.isPrivate === "on",
  };
}

const backTo = (communityId: string | null) =>
  communityId ? `/admin/communities/${communityId}/agenda` : "/admin/agenda";

function refresh() {
  revalidatePath("/admin", "layout"); // listas y contadores de las tarjetas
}

// ---------- Crear ----------
export async function createContact(
  _prev: ContactFormState,
  formData: FormData,
): Promise<ContactFormState> {
  await requireAdmin();
  const viewer = await getViewer();
  const r = await parse(formData);
  if ("error" in r) return { error: r.error };

  await prisma.contact.create({
    data: {
      ...r.data,
      isPrivate: r.wantsPrivate,
      createdById: viewer.userId || null,
    },
  });
  refresh();
  redirect(backTo(r.data.communityId));
}

// ---------- Editar ----------
export async function updateContact(
  contactId: string,
  _prev: ContactFormState,
  formData: FormData,
): Promise<ContactFormState> {
  await requireAdmin();
  const viewer = await getViewer();
  const cur = await prisma.contact.findFirst({
    where: { AND: [{ id: contactId }, visibleWhere(viewer)] },
    select: { createdById: true, isPrivate: true },
  });
  if (!cur) return { error: "El contacto ya no existe" };

  const r = await parse(formData);
  if ("error" in r) return { error: r.error };

  // Solo quien lo creó (o un super admin) puede cambiar si es privado
  const canPrivacy = viewer.isSuper || cur.createdById === viewer.userId;
  await prisma.contact.update({
    where: { id: contactId },
    data: { ...r.data, isPrivate: canPrivacy ? r.wantsPrivate : cur.isPrivate },
  });
  refresh();
  redirect(backTo(r.data.communityId));
}

// ---------- Borrar ----------
export async function deleteContact(contactId: string) {
  await requireAdmin();
  const viewer = await getViewer();
  const cur = await prisma.contact.findFirst({
    where: { AND: [{ id: contactId }, visibleWhere(viewer)] },
    select: { communityId: true },
  });
  if (!cur) return;
  await prisma.contact.delete({ where: { id: contactId } });
  refresh();
  redirect(backTo(cur.communityId));
}
