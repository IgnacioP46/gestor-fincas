"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";

const communitySchema = z.object({
  code: z.string().trim().min(1, "Código obligatorio").max(30),
  name: z.string().trim().min(1, "Nombre obligatorio").max(120),
  cif: z.string().trim().toUpperCase().min(8, "CIF/NIF no válido").max(12),
  street: z.string().trim().min(1, "Calle obligatoria"),
  number: z.string().trim().min(1, "Número obligatorio"),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{5}$/, "El C.P. debe tener 5 dígitos"),
});

export async function createCommunity(formData: FormData) {
  await requireAdmin();

  const parsed = communitySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const msg = parsed.error.issues[0].message;
    redirect(`/admin/communities/new?error=${encodeURIComponent(msg)}`);
  }

  try {
    const c = await prisma.community.create({ data: parsed.data });
    revalidatePath("/admin/communities");
    redirect(`/admin/communities/${c.id}`);
  } catch (e: unknown) {
    // P2002 = valor único repetido (código o CIF)
    if (
      typeof e === "object" &&
      e &&
      "code" in e &&
      (e as { code: string }).code === "P2002"
    ) {
      redirect(
        `/admin/communities/new?error=${encodeURIComponent("Ya existe una comunidad con ese código o CIF")}`,
      );
    }
    throw e; // incluye el redirect correcto, que también es una excepción
  }
}

export async function updateCommunity(id: string, formData: FormData) {
  await requireAdmin();

  const parsed = communitySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const msg = parsed.error.issues[0].message;
    redirect(`/admin/communities/${id}?error=${encodeURIComponent(msg)}`);
  }

  try {
    await prisma.community.update({ where: { id }, data: parsed.data });
  } catch (e: unknown) {
    if (
      typeof e === "object" &&
      e &&
      "code" in e &&
      (e as { code: string }).code === "P2002"
    ) {
      redirect(
        `/admin/communities/${id}?error=${encodeURIComponent("Código o CIF ya en uso")}`,
      );
    }
    throw e;
  }
  revalidatePath(`/admin/communities/${id}`);
  redirect(`/admin/communities/${id}?saved=1`);
}

export async function deleteCommunity(id: string) {
  await requireAdmin();
  // Borra también sus pisos y documentos (onDelete: Cascade)
  await prisma.community.delete({ where: { id } });
  revalidatePath("/admin/communities");
  redirect("/admin/communities");
}
