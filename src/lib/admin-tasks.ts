// src/lib/admin-tasks.ts
// Tareas de administración, administradores principales ("modo dios") y avisos del equipo.
import { auth } from "@/auth";
import { requireAdmin } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const TASK_STATUS = ["TODO", "IN_PROGRESS", "REVIEW", "DONE"] as const;
export type TaskStatus = (typeof TASK_STATUS)[number];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  TODO: "Pendiente",
  IN_PROGRESS: "En proceso",
  REVIEW: "Pendiente de revisión",
  DONE: "Hecha",
};

// Texto corto para los botones de mover
export const TASK_STATUS_SHORT: Record<TaskStatus, string> = {
  TODO: "Pendiente",
  IN_PROGRESS: "En proceso",
  REVIEW: "A revisión",
  DONE: "Hecha ✓",
};

/** Correos de los administradores principales (SUPER_ADMIN_EMAILS en el .env). */
export function superAdminEmails(): string[] {
  return (process.env.SUPER_ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export const isSuperEmail = (email?: string | null) =>
  !!email && superAdminEmails().includes(email.toLowerCase());

/** Nombre legible sacado del correo: ignacio9046@x.com → "Ignacio"; carmen.perez@x.com → "Carmen Perez". */
export function adminLabel(email: string) {
  const local = email.split("@")[0] ?? email;
  const words = local
    .replace(/\d+/g, " ")
    .split(/[._\-\s]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
  return words.length ? words.join(" ") : email;
}

/** Crea un aviso para un administrador (si falla, no rompe la acción principal). */
export async function notifyAdmin(userId: string, message: string) {
  try {
    await prisma.adminNotification.create({
      data: { userId, message: message.slice(0, 300) },
    });
  } catch (e) {
    console.error("No se pudo crear el aviso:", e);
  }
}

/** Administrador conectado (sin comprobar el rol: úsalo tras requireAdmin*). */
export async function currentAdmin() {
  const session = await auth();
  if (!session?.user) throw new Error("No autorizado");
  return {
    userId: session.user.id,
    email: session.user.email ?? "",
    isSuper: isSuperEmail(session.user.email),
  };
}

/** Para las acciones de servidor: exige ser administrador y devuelve sus datos. */
export async function adminContext() {
  await requireAdmin();
  return currentAdmin();
}
