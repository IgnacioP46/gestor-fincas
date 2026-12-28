"use server";
// Gestión del equipo de administración. SOLO administradores principales (SUPER_ADMIN_EMAILS).
import bcrypt from "bcryptjs";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { adminContext, isSuperEmail } from "@/lib/admin-tasks";
import { checkPassword } from "@/lib/password-policy";
import { audit } from "@/lib/audit";

export type TeamFormState = { error?: string };

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Correo no válido")
  .max(200, "Correo demasiado largo");
const passSchema = z
  .string()
  .min(10, "La contraseña debe tener al menos 10 caracteres")
  .max(100, "Contraseña demasiado larga");

/** Exige ser administrador principal; si no, fuera. */
async function requireSuper() {
  const ctx = await adminContext();
  if (!ctx.isSuper) redirect("/admin");
  return ctx;
}

const done = (msg: string): never =>
  redirect(`/admin/team?ok=${encodeURIComponent(msg)}`);
const fail = (msg: string): never =>
  redirect(`/admin/team?error=${encodeURIComponent(msg)}`);

// ---------- Crear administrador ----------
export async function createAdmin(
  _prev: TeamFormState,
  formData: FormData,
): Promise<TeamFormState> {
  const me = await requireSuper();

  const email = emailSchema.safeParse(formData.get("email"));
  if (!email.success) return { error: email.error.issues[0].message };
  const pass = passSchema.safeParse(formData.get("password"));
  if (!pass.success) return { error: pass.error.issues[0].message };
  const weak = checkPassword(pass.data, email.data);
  if (weak) return { error: weak };

  const exists = await prisma.user.findUnique({
    where: { email: email.data },
    select: { id: true },
  });
  if (exists) return { error: "Ya existe una cuenta con ese correo" };

  await prisma.user.create({
    data: {
      email: email.data,
      passwordHash: await bcrypt.hash(pass.data, 12),
      role: "ADMIN",
      status: "ACTIVE",
    },
  });
  await audit("ADMIN_CREATED", { userId: me.userId, target: email.data });
  revalidatePath("/admin/team");
  return done(
    "Administrador creado. Comunícale su contraseña inicial por un medio seguro.",
  );
}

/** Carga un administrador y comprueba que se puede tocar (no principal ni uno mismo). */
async function loadTarget(
  id: string,
  meId: string,
  opts: { allowSelf?: boolean } = {},
) {
  const t = await prisma.user.findFirst({
    where: { id, role: "ADMIN" },
    select: { id: true, email: true },
  });
  if (!t) return fail("El administrador ya no existe");
  if (isSuperEmail(t.email))
    return fail(
      "Los administradores principales no se pueden modificar desde aquí",
    );
  if (!opts.allowSelf && t.id === meId)
    return fail("No puedes hacerlo con tu propia cuenta");
  return t;
}

// ---------- Desactivar / reactivar ----------
export async function setAdminStatus(
  id: string,
  status: "ACTIVE" | "DISABLED",
) {
  const me = await requireSuper();
  const t = await loadTarget(id, me.userId);
  await prisma.user.update({ where: { id: t.id }, data: { status } });
  await audit(status === "DISABLED" ? "ADMIN_DISABLED" : "ADMIN_ENABLED", {
    userId: me.userId,
    target: t.email,
  });
  revalidatePath("/admin/team");
  done(status === "DISABLED" ? "Cuenta desactivada" : "Cuenta reactivada");
}

// ---------- Cambiar contraseña de un administrador ----------
export async function resetAdminPassword(id: string, formData: FormData) {
  const me = await requireSuper();
  const t = await loadTarget(id, me.userId);
  const pass = passSchema.safeParse(formData.get("password"));
  if (!pass.success) return fail(pass.error.issues[0].message);
  const weak = checkPassword(pass.data, t.email);
  if (weak) return fail(weak);
  await prisma.user.update({
    where: { id: t.id },
    data: {
      passwordHash: await bcrypt.hash(pass.data, 12),
      sessionVersion: { increment: 1 }, // cierra sus sesiones abiertas
    },
  });
  await audit("ADMIN_PASSWORD_RESET", { userId: me.userId, target: t.email });
  done("Contraseña cambiada");
}

// ---------- Quitar la doble verificación (p. ej. si pierde el móvil) ----------
export async function resetAdminTotp(id: string) {
  const me = await requireSuper();
  const t = await loadTarget(id, me.userId);
  await prisma.user.update({
    where: { id: t.id },
    data: {
      totpEnabled: false,
      totpSecretEnc: null,
      recoveryHashes: [],
      totpLastStep: 0,
      sessionVersion: { increment: 1 },
    },
  });
  await audit("ADMIN_2FA_RESET", { userId: me.userId, target: t.email });
  done("Doble verificación quitada. Deberá activarla de nuevo.");
}

// ---------- Eliminar ----------
export async function deleteAdmin(id: string) {
  const me = await requireSuper();
  const t = await loadTarget(id, me.userId);
  try {
    await prisma.user.delete({ where: { id: t.id } }); // sus tareas se borran con él
  } catch {
    // Tiene documentos subidos u otros datos asociados
    return fail(
      "No se puede eliminar: tiene documentos o datos asociados. Desactívalo en su lugar.",
    );
  }
  await audit("ADMIN_DELETED", { userId: me.userId, target: t.email });
  revalidatePath("/admin/team");
  done("Administrador eliminado");
}
