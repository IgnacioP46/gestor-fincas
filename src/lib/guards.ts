import { auth } from "@/auth";
import { redirect } from "next/navigation";

// Se llama al inicio de CADA server action de administrador.
export async function requireAdmin() {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    throw new Error("No autorizado");
  }
  return session;
}

export async function requireAdminOrRedirect() {
  const session = await auth();
  if (!session) redirect("/login");
  if (session.user.role !== "ADMIN") redirect("/portal");
  return session;
}
