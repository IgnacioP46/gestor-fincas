// src/lib/password-reset.ts
// Comprobación de enlaces de recuperación (solo servidor).
import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";

export const hashToken = (t: string) =>
  createHash("sha256").update(t).digest("hex");

/** El enlace de recuperación si es válido (existe, sin usar, sin caducar y de un usuario activo). */
export async function findValidReset(token: string) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const r = await prisma.passwordReset.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, email: true, status: true } } },
  });
  if (!r || r.usedAt || r.expiresAt < new Date() || r.user.status !== "ACTIVE")
    return null;
  return r;
}
