// Lee una lista de campos con el mismo nombre (un input por teléfono o correo).
// Quita vacíos y repetidos.
export function readList(formData: FormData, key: string): string[] {
  const items = formData
    .getAll(key)
    .map((v) => String(v).trim())
    .filter(Boolean);
  return [...new Set(items)];
}

// Validan UN valor: devuelven el mensaje de error o null si es correcto
export const phoneError = (p: string) =>
  /^\+?\d([ .-]?\d){8,14}$/.test(p)
    ? null
    : "Teléfono no válido (de 9 a 15 dígitos)";

export const emailError = (e: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? null : "Correo no válido";

export function checkPhones(list: string[]): string | null {
  // 9 a 15 dígitos, "+" inicial opcional y un separador simple entre dígitos
  const bad = list.find((p) => !/^\+?\d([ .-]?\d){8,14}$/.test(p));
  return bad ? `Teléfono no válido: ${bad} (9 a 15 dígitos)` : null;
}
