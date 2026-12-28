// src/lib/rate-limit.ts
// Límite de intentos guardado en la base de datos (sobrevive a reinicios).
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";

export type Rule = { max: number; windowMs: number; lockMs: number };

/** IP del visitante. Detrás de nuestro propio proxy en producción es fiable; en local sale "::1". */
export async function clientIp(): Promise<string> {
  try {
    const h = await headers();
    const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
    return (fwd || h.get("x-real-ip") || "desconocida").slice(0, 64);
  } catch {
    return "desconocida";
  }
}

/** Segundos que faltan para que se desbloquee esta clave (0 = no está bloqueada). */
export async function blockedFor(key: string): Promise<number> {
  const row = await prisma.rateLimit.findUnique({ where: { key } });
  if (row?.lockedUntil && row.lockedUntil > new Date()) {
    return Math.ceil((row.lockedUntil.getTime() - Date.now()) / 1000);
  }
  return 0;
}

/** Cuenta un intento. Al llegar al máximo dentro de la ventana, bloquea la clave. */
export async function hit(key: string, rule: Rule): Promise<void> {
  const now = new Date();
  const row = await prisma.rateLimit.findUnique({ where: { key } });
  const expired =
    !row ||
    now.getTime() - row.windowStart.getTime() > rule.windowMs ||
    (row.lockedUntil !== null && row.lockedUntil <= now);
  if (expired) {
    await prisma.rateLimit.upsert({
      where: { key },
      create: { key, count: 1, windowStart: now },
      update: { count: 1, windowStart: now, lockedUntil: null },
    });
    if (rule.max <= 1)
      await prisma.rateLimit.update({
        where: { key },
        data: { lockedUntil: new Date(now.getTime() + rule.lockMs) },
      });
    return;
  }
  const updated = await prisma.rateLimit.update({
    where: { key },
    data: { count: { increment: 1 } },
  });
  if (updated.count >= rule.max) {
    await prisma.rateLimit.update({
      where: { key },
      data: { lockedUntil: new Date(now.getTime() + rule.lockMs) },
    });
  }
}

/** Borra el contador (p. ej. tras un login correcto). */
export async function clearHits(key: string): Promise<void> {
  await prisma.rateLimit.deleteMany({ where: { key } });
}
