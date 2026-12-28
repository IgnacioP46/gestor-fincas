// src/lib/audit.ts
// Registro de seguridad. Nunca debe romper la acción que se está registrando.
import { prisma } from "@/lib/prisma";
import { clientIp } from "@/lib/rate-limit";

export async function audit(
  action: string,
  o: {
    userId?: string | null;
    email?: string | null;
    target?: string;
    detail?: string;
  } = {},
) {
  try {
    await prisma.auditLog.create({
      data: {
        action,
        userId: o.userId ?? null,
        email: o.email?.slice(0, 200) ?? null,
        target: o.target?.slice(0, 200) ?? null,
        detail: o.detail?.slice(0, 500) ?? null,
        ip: await clientIp(),
      },
    });
  } catch {
    // si falla el registro, la acción sigue
  }
}
