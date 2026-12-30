"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { texto, codigoPrisma } from "@/lib/validation";

const communitySchema = z.object({
  code: texto("Código", 30),
  name: texto("Nombre", 120),
  cif: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z0-9-]{8,12}$/,
      "CIF/NIF no válido (de 8 a 12 letras o números)",
    ),
  street: texto("Calle", 120),
  number: texto("Número", 10),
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

  let id = "";
  try {
    const c = await prisma.community.create({ data: parsed.data });
    id = c.id;
  } catch (e: unknown) {
    // P2002 = valor único repetido (código o CIF)
    if (codigoPrisma(e) === "P2002") {
      redirect(
        `/admin/communities/new?error=${encodeURIComponent("Ya existe una comunidad con ese código o CIF")}`,
      );
    }
    throw e;
  }
  revalidatePath("/admin/communities");
  redirect(`/admin/communities/${id}`); // fuera del try: redirect lanza una excepción interna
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
    const c = codigoPrisma(e);
    if (c === "P2002") {
      redirect(
        `/admin/communities/${id}?error=${encodeURIComponent("Código o CIF ya en uso")}`,
      );
    }
    if (c === "P2025") redirect("/admin/communities"); // ya no existe
    throw e;
  }
  revalidatePath(`/admin/communities/${id}`);
  redirect(`/admin/communities/${id}?saved=1`);
}

export async function deleteCommunity(id: string) {
  await requireAdmin();
  try {
    // Borra también sus pisos y documentos (onDelete: Cascade)
    await prisma.community.delete({ where: { id } });
  } catch (e: unknown) {
    if (codigoPrisma(e) !== "P2025") throw e; // si ya no existe, seguimos
  }
  revalidatePath("/admin/communities");
  redirect("/admin/communities");
}
