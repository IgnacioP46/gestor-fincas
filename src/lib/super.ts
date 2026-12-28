// src/lib/super.ts
// Funciones solo para administradores principales (SUPER_ADMIN_EMAILS).
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { requireAdmin, requireAdminOrRedirect } from "@/lib/guards";

export function isSuperEmail(email?: string | null) {
  const supers = (process.env.SUPER_ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return !!email && supers.includes(email.toLowerCase());
}

/** Para páginas: si no eres principal te lleva al panel. */
export async function requireSuperOrRedirect() {
  await requireAdminOrRedirect();
  const session = await auth();
  if (!isSuperEmail(session?.user?.email)) redirect("/admin");
}

/** Para acciones de servidor: si no eres principal, falla. */
export async function requireSuper() {
  const session = await requireAdmin();
  if (!isSuperEmail(session.user.email)) throw new Error("No autorizado");
  return session;
}
