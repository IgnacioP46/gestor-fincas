// src/lib/units.ts
// Utilidades para nombrar pisos. Se usan al crear pisos, al importar y al mostrarlos.

/**
 * Normaliza el "piso" que escribe el usuario o trae un fichero.
 *  - "0", "00", "B", "BJ", "PB", "planta baja"  -> "bajo"
 *  - cualquier cosa que empiece por "local"      -> "local"
 *  - "01" -> "1" (quita ceros a la izquierda)
 *  - el resto se deja igual
 */
export function normalizeFloor(input: string): string {
  const t = input.trim().toLowerCase();
  if (["0", "00", "b", "bj", "bjo", "bajo", "pb", "planta baja"].includes(t))
    return "bajo";
  if (t.startsWith("local")) return "local";
  if (/^\d+$/.test(t)) return String(parseInt(t, 10)); // "01" -> "1"
  return t;
}

/** Texto para mostrar un piso: "2B", "Bajo A", "Local". */
export function unitLabel(floor: string, door: string): string {
  const d = door ? ` ${door}` : "";
  if (floor === "bajo") return `Bajo${d}`;
  if (floor === "local") return `Local${d}`;
  return `${floor}${door}`;
}

/**
 * Separa una etiqueta como "1A", "3", "LOCAL", "BAJO B", "0A" en piso y puerta.
 *  "1A" -> {1, A} · "3" -> {3, ""} · "LOCAL" -> {local, ""} · "0A" -> {bajo, A}
 */
export function splitUnitLabel(label: string): { floor: string; door: string } {
  const t = label.trim().toUpperCase();
  const local = t.match(/^LOCAL\s*(.*)$/);
  if (local) return { floor: "local", door: local[1].trim() };
  const bajo = t.match(/^(BAJO|BJO?|PB)[\s.ºª-]*(.*)$/);
  if (bajo) return { floor: "bajo", door: bajo[2].trim() };
  const num = t.match(/^(\d{1,2})[\s.ºª°-]*(.*)$/);
  if (num) return { floor: normalizeFloor(num[1]), door: num[2].trim() };
  return { floor: t.toLowerCase(), door: "" }; // formato raro: se guarda tal cual
}
