// src/lib/return-labels.ts
// Constantes de devoluciones (recibos devueltos) que también se usan en componentes de cliente.

export const RETURN_STATUS = ["PENDING", "CLAIMED", "COLLECTED"] as const;
export type ReturnStatus = (typeof RETURN_STATUS)[number];

// Semáforo: rojo = pendiente de reclamar, amarillo = reclamado, verde = cobrado
export const RETURN_STATUS_LABELS: Record<
  ReturnStatus,
  { label: string; cls: string; dot: string }
> = {
  PENDING: {
    label: "Pendiente de reclamar",
    cls: "bg-red-100 text-red-800",
    dot: "bg-red-500",
  },
  CLAIMED: {
    label: "Reclamado",
    cls: "bg-amber-100 text-amber-800",
    dot: "bg-amber-400",
  },
  COLLECTED: {
    label: "Cobrado",
    cls: "bg-green-100 text-green-800",
    dot: "bg-green-500",
  },
};

export const RETURN_VISIBILITY = ["ADMIN", "OWNER", "UNIT"] as const;
export type ReturnVisibility = (typeof RETURN_VISIBILITY)[number];
export const RETURN_VISIBILITY_LABELS: Record<ReturnVisibility, string> = {
  ADMIN: "Nadie, solo administración",
  OWNER: "Un propietario",
  UNIT: "Un piso",
};

// Códigos de motivo del banco (los que aparecen en el recibo de adeudos impagados)
export const REASON_CODES: Record<string, string> = {
  AC01: "IBAN no válido",
  AC04: "Cuenta cancelada",
  AC06: "Cuenta bloqueada",
  AG01: "Cuenta no admite adeudos directos",
  AG02: "Código de operación incorrecto",
  AM04: "Falta de fondos",
  AM05: "Adeudo duplicado",
  MD01: "Mandato no válido / operación no autorizada",
  MD02: "Faltan datos del mandato o es incorrecto",
  MD03: "Formato de fichero erróneo",
  MD06: "Operación autorizada disputada",
  MD07: "Deudor fallecido",
  MS02: "Deudor no detalla",
  MS03: "Banco no detalla",
};

/** "AM04 · Falta de fondos" a partir del código (o el propio código si no lo conocemos). */
export function reasonFromCode(code: string) {
  const c = code.trim().toUpperCase();
  return REASON_CODES[c] ? `${c} · ${REASON_CODES[c]}` : c;
}

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Textos que se usan en el Excel de la oficina → código del banco
const REASON_ALIASES: Record<string, string> = {
  "IBAN NO VALIDO": "AC01",
  "CUENTA CANCELADA": "AC04",
  "CUENTA BLOQUEADA": "AC06",
  "CUENTA NO ADMITE": "AG01",
  "FALTA DE FONDOS": "AM04",
  "MANDATO NO VALIDO": "MD01",
  "OPER AUTORIZADA DISPUTADA": "MD06",
  "OPERACION AUTORIZADA DISPUTADA": "MD06",
  "DEUDOR NO DETALLA": "MS02",
  "BANCO NO DETALLA": "MS03",
};

/** Convierte el motivo escrito a mano en el formato "AM04 · Falta de fondos" si lo reconoce. */
export function normalizeReason(
  text: string | null | undefined,
): string | null {
  const t = (text ?? "").trim();
  if (!t) return null;
  const n = norm(t);
  if (REASON_ALIASES[n]) return reasonFromCode(REASON_ALIASES[n]);
  for (const [code, label] of Object.entries(REASON_CODES))
    if (norm(label) === n) return reasonFromCode(code);
  return t.slice(0, 200);
}

/** Estado según las dos columnas del Excel: cobrado manda sobre reclamado. */
export function statusFromFlags(
  claimed: boolean,
  collected: boolean,
): ReturnStatus {
  return collected ? "COLLECTED" : claimed ? "CLAIMED" : "PENDING";
}

// Palabras que no cuentan al sacar las iniciales del nombre de una comunidad
const STOP = new Set([
  "DE",
  "DEL",
  "LA",
  "LAS",
  "LOS",
  "EL",
  "Y",
  "C",
  "P",
  "CP",
  "CALLE",
  "COMUNIDAD",
  "PROPIETARIOS",
  "EDIFICIO",
]);

/** "C.P. CONDE DE XIQUENA, 2" → "CX2" (así se llaman las hojas del Excel). */
function codeOf(name: string) {
  const words = norm(name).split(" ").filter(Boolean);
  const letters = words
    .filter((w) => !STOP.has(w) && /^[A-Z]/.test(w))
    .map((w) => w[0])
    .join("");
  return letters + words.filter((w) => /^\d+$/.test(w)).join("");
}

/** Sugiere la comunidad que corresponde a una hoja del Excel (o null si no hay coincidencia clara). */
export function suggestCommunityId(
  sheetName: string,
  communities: { id: string; name: string }[],
): string | null {
  const key = norm(sheetName).replace(/ /g, "");
  if (!key) return null;
  const hits = communities.filter(
    (c) =>
      codeOf(c.name) === key || norm(c.name).replace(/ /g, "").includes(key),
  );
  return hits.length === 1 ? hits[0].id : null;
}
