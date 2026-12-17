// src/lib/admin-tasks.ts
// Tareas de administración y administradores principales ("modo dios").
import { auth } from "@/auth";
import { requireAdmin } from "@/lib/guards";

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
