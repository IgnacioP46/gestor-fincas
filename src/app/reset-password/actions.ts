"use server";
// Guardar la contraseña nueva a partir de un enlace válido.
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { blockedFor, hit, clearHits, clientIp } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import { checkPassword } from "@/lib/password-policy";
import { findValidReset } from "@/lib/password-reset";

export async function resetPassword(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const pw = String(formData.get("password") ?? "");
  const pw2 = String(formData.get("confirm") ?? "");

  // Freno a quien pruebe enlaces al azar
  const key = `reset-try:${await clientIp()}`;
  if (await blockedFor(key)) redirect("/forgot-password");
  await hit(key, { max: 20, windowMs: 3_600_000, lockMs: 3_600_000 });

  const r = await findValidReset(token);
  if (!r) redirect("/reset-password?error=invalido");

  const back = (e: string) =>
    `/reset-password?token=${encodeURIComponent(token)}&error=${e}`;
  if (pw !== pw2) redirect(back("distinta"));
  if (checkPassword(pw, r.user.email)) redirect(back("debil"));

  const passwordHash = await bcrypt.hash(pw, 12);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: r.userId },
      data: { passwordHash, sessionVersion: { increment: 1 } },
    }),
    prisma.passwordReset.deleteMany({ where: { userId: r.userId } }), // el enlace ya no se puede reutilizar
  ]);
  await clearHits(`login:email:${r.user.email.toLowerCase()}`); // desbloquea el login si estaba bloqueado
  await audit("PASSWORD_RESET_DONE", { userId: r.userId, email: r.user.email });
  redirect("/login?reset=1");
}
