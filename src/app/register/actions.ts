"use server";

import { z } from "zod";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Correo no válido"),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres"),
  communityId: z.string().min(1, "Elige una comunidad"),
  unitId: z.string().min(1, "Elige un piso"),
});

export async function registerOwner(formData: FormData) {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    redirect(
      `/register?error=${encodeURIComponent(parsed.error.issues[0].message)}`,
    );
  }
  const { email, password, communityId, unitId } = parsed.data;

  // El piso debe existir y pertenecer a la comunidad elegida
  const unit = await prisma.unit.findFirst({
    where: { id: unitId, communityId },
  });
  if (!unit)
    redirect(`/register?error=${encodeURIComponent("Piso no válido")}`);

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists)
    redirect(
      `/register?error=${encodeURIComponent("Ya existe una cuenta con ese correo")}`,
    );

  await prisma.user.create({
    data: {
      email,
      passwordHash: await bcrypt.hash(password, 12),
      role: "OWNER",
      status: "PENDING",
      requestedUnitId: unit.id,
    },
  });

  redirect("/register?done=1");
}
