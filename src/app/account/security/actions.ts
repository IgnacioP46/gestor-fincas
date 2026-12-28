"use server";
// Mi seguridad: cambiar contraseña y activar o desactivar la doble verificación.
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { encrypt, decrypt } from "@/lib/crypto";
import { audit } from "@/lib/audit";
import { checkPassword } from "@/lib/password-policy";
import { blockedFor, hit, clearHits, type Rule } from "@/lib/rate-limit";
import {
  generateSecret,
  verifyTotp,
  newRecoveryCodes,
  hashRecovery,
} from "@/lib/totp";

const RULE: Rule = { max: 5, windowMs: 15 * 60_000, lockMs: 15 * 60_000 };
const go = (q: string): never => redirect(`/account/security?${q}`);
const err = (m: string): never => go(`error=${encodeURIComponent(m)}`);

/** Usuario que tiene la sesión abierta (si no, al login). */
async function me() {
  const s = await auth();
  if (!s?.user?.id) redirect("/login");
  const u = await prisma.user.findUnique({ where: { id: s.user.id } });
  if (!u || u.status !== "ACTIVE") redirect("/login");
  return u;
}

// ---------- Cambiar contraseña ----------
export async function changePassword(formData: FormData) {
  const u = await me();
  const key = `pwchange:${u.id}`;
  if (await blockedFor(key)) err("Demasiados intentos. Espera unos minutos.");

  const cur = String(formData.get("current") ?? "");
  const pw = String(formData.get("password") ?? "");
  const pw2 = String(formData.get("confirm") ?? "");

  if (!(await bcrypt.compare(cur, u.passwordHash))) {
    await hit(key, RULE);
    await audit("PASSWORD_CHANGE_FAIL", { userId: u.id, email: u.email });
    err("La contraseña actual no es correcta");
  }
  if (pw !== pw2) err("Las contraseñas nuevas no coinciden");
  if (pw === cur) err("La contraseña nueva debe ser distinta de la actual");
  const weak = checkPassword(pw, u.email);
  if (weak) err(weak);

  await prisma.user.update({
    where: { id: u.id },
    data: {
      passwordHash: await bcrypt.hash(pw, 12),
      sessionVersion: { increment: 1 },
    }, // cierra todas las sesiones
  });
  await clearHits(key);
  await audit("PASSWORD_CHANGED", { userId: u.id, email: u.email });
  redirect("/login?reset=1");
}

// ---------- Doble verificación ----------
/** Paso 1: crea un secreto (aún sin activar) y enseña el QR. */
export async function startSetup() {
  const u = await me();
  if (u.totpEnabled) go("");
  await prisma.user.update({
    where: { id: u.id },
    data: { totpSecretEnc: encrypt(generateSecret()) },
  });
  go("");
}

export async function cancelSetup() {
  const u = await me();
  if (!u.totpEnabled)
    await prisma.user.update({
      where: { id: u.id },
      data: { totpSecretEnc: null },
    });
  go("");
}

export type EnableState = { error?: string; codes?: string[] };

/** Paso 2: el usuario escribe el código de su móvil; si es correcto se activa y se dan los códigos de emergencia. */
export async function enableTotp(
  _prev: EnableState,
  formData: FormData,
): Promise<EnableState> {
  const u = await me();
  if (u.totpEnabled || !u.totpSecretEnc)
    return { error: "Empieza de nuevo la activación" };
  const key = `2fa-setup:${u.id}`;
  if (await blockedFor(key))
    return { error: "Demasiados intentos. Espera unos minutos." };

  const step = verifyTotp(
    decrypt(u.totpSecretEnc),
    String(formData.get("code") ?? ""),
    0,
  );
  if (step === null) {
    await hit(key, RULE);
    return {
      error:
        "El código no es correcto. Comprueba la hora del móvil e inténtalo de nuevo.",
    };
  }
  const { plain, hashes } = newRecoveryCodes();
  await prisma.user.update({
    where: { id: u.id },
    data: { totpEnabled: true, recoveryHashes: hashes, totpLastStep: step },
  });
  await clearHits(key);
  await audit("2FA_ENABLED", { userId: u.id, email: u.email });
  return { codes: plain }; // se muestran una sola vez
}

/** Desactivar: pide la contraseña y un código (o uno de emergencia). */
export async function disableTotp(formData: FormData) {
  const u = await me();
  const key = `2fa-off:${u.id}`;
  if (await blockedFor(key)) err("Demasiados intentos. Espera unos minutos.");
  if (!u.totpEnabled) go("");

  const pw = String(formData.get("password") ?? "");
  const code = String(formData.get("code") ?? "").trim();
  let okCode = false;
  try {
    okCode =
      (!!u.totpSecretEnc &&
        verifyTotp(decrypt(u.totpSecretEnc), code, u.totpLastStep) !== null) ||
      u.recoveryHashes.includes(hashRecovery(code));
  } catch {}
  if (!(await bcrypt.compare(pw, u.passwordHash)) || !okCode) {
    await hit(key, RULE);
    err("Contraseña o código incorrectos");
  }
  await prisma.user.update({
    where: { id: u.id },
    data: {
      totpEnabled: false,
      totpSecretEnc: null,
      recoveryHashes: [],
      totpLastStep: 0,
    },
  });
  await clearHits(key);
  await audit("2FA_DISABLED", { userId: u.id, email: u.email });
  go("ok=off");
}
