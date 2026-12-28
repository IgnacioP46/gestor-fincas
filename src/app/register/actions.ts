"use server";

import { z } from "zod";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { blockedFor, hit, clientIp, type Rule } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import { checkPassword } from "@/lib/password-policy";

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Correo no válido").max(200),
  password: z.string().min(1, "Escribe una contraseña").max(128),
  communityId: z.string().min(1, "Elige una comunidad"),
  unitId: z.string().min(1, "Elige un piso"),
});

// 5 solicitudes por hora y por IP (evita registros masivos)
const PER_IP: Rule = { max: 5, windowMs: 3_600_000, lockMs: 3_600_000 };

export async function registerOwner(formData: FormData) {
  const fail = (m: string): never =>
    redirect(`/register?error=${encodeURIComponent(m)}`);

  const ipKey = `register:ip:${await clientIp()}`;
  if (await blockedFor(ipKey))
    fail("Demasiados intentos. Inténtalo de nuevo más tarde.");
  await hit(ipKey, PER_IP);

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { email, password, communityId, unitId } = parsed.data;

  const weak = checkPassword(password, email);
  if (weak) fail(weak);

  // El piso debe existir y pertenecer a la comunidad elegida
  const unit = await prisma.unit.findFirst({
    where: { id: unitId, communityId },
  });
  if (!unit) fail("Piso no válido");

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) fail("Ya existe una cuenta con ese correo");

  await prisma.user.create({
    data: {
      email,
      passwordHash: await bcrypt.hash(password, 12),
      role: "OWNER",
      status: "PENDING",
      requestedUnitId: unit!.id,
    },
  });
  await audit("REGISTER_REQUEST", { email });

  redirect("/register?done=1");
}
