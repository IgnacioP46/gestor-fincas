// src/lib/password-policy.ts
// Reglas de contraseña. Devuelve el motivo del rechazo o null si es válida.
const COMMON = [
  "password",
  "contrasena",
  "contraseña",
  "12345678",
  "123456789",
  "qwerty",
  "abcdef",
  "adges",
  "admin",
  "letmein",
  "iloveyou",
  "fincas",
  "comunidad",
];

export function checkPassword(
  pw: string,
  email?: string | null,
): string | null {
  if (pw.length < 10) return "La contraseña debe tener al menos 10 caracteres";
  if (pw.length > 128) return "La contraseña es demasiado larga";
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw))
    return "Debe incluir letras y números";
  const low = pw.toLowerCase();
  if (COMMON.some((w) => low.includes(w)))
    return "Evita palabras o secuencias muy comunes";
  const local = email?.split("@")[0]?.toLowerCase();
  if (local && local.length >= 4 && low.includes(local))
    return "No debe contener tu correo";
  return null;
}
