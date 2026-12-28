// src/lib/agenda-labels.ts
// Constantes y utilidades de la agenda que también se usan en componentes de cliente.

// Categorías sacadas de la agenda actual (el orden es el de las listas)
export const AGENDA_CATEGORIES = [
  "Administradores y gestorías",
  "Porteros y conserjes",
  "Ascensores",
  "Calefacción y calderas",
  "Fontanería y pocería",
  "Electricidad",
  "Cerrajería y puertas",
  "Cristalería y carpintería",
  "Pintura, obras y reformas",
  "Fachadas e impermeabilización",
  "Limpieza",
  "Jardinería",
  "Desinsectación y plagas",
  "Extintores y seguridad",
  "Antenas y telefonillos",
  "Arquitectos e ITE",
  "Abogados y procuradores",
  "Notarías",
  "Seguros",
  "Suministros (luz, gas, agua)",
  "Telefonía e internet",
  "Bancos",
  "Organismos oficiales",
  "Informática y oficina",
  "Mensajería y papelería",
  "Prevención de riesgos",
  "Personal (privado)",
  "Otros",
] as const;
export type AgendaCategory = (typeof AGENDA_CATEGORIES)[number];

export const categoryRank = (c: string) => {
  const i = AGENDA_CATEGORIES.indexOf(c as AgendaCategory);
  return i === -1 ? 999 : i;
};

/** Minúsculas, sin tildes y con espacios simples (para buscar sin fallar por acentos). */
export const normText = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const digitsOf = (s: string) => s.replace(/\D/g, "");

/** Texto en el que busca el buscador. NO incluye los datos reservados (claves, cuentas). */
export function buildSearchText(c: {
  name: string;
  person?: string | null;
  category: string;
  address?: string | null;
  reference?: string | null;
  notes?: string | null;
  phones: string[];
  emails: string[];
}) {
  const parts = [
    c.name,
    c.person,
    c.category,
    c.address,
    c.reference,
    c.notes,
    ...c.phones,
    ...c.emails,
  ];
  // Los teléfonos también sin espacios, para encontrar "914463700" y "91 446 37 00"
  const compact = c.phones.map(digitsOf).filter((d) => d.length >= 6);
  return normText([...parts.filter(Boolean), ...compact].join(" "));
}

/** Términos de búsqueda: un número de teléfono es un solo término; el texto, una palabra cada uno. */
export function searchTerms(q: string): { raw: string; norm: string }[] {
  const t = q.trim().slice(0, 100);
  if (!t) return [];
  if (/^[\d\s.+()-]{3,}$/.test(t)) {
    const d = digitsOf(t);
    return d.length >= 3 ? [{ raw: d, norm: d }] : [];
  }
  return t
    .split(/\s+/)
    .slice(0, 6)
    .map((w) => ({ raw: w, norm: normText(w) }))
    .filter((x) => x.norm.length > 0);
}

/** "tel:914463700" a partir de una línea como "91 446 37 00 · Averías" (null si no hay número). */
export function telHref(line: string) {
  const m = line.match(/\+?\d[\d\s.\-()]{6,}\d/);
  return m ? `tel:${m[0].replace(/[^\d+]/g, "")}` : null;
}
