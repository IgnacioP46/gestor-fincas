// src/lib/quote-labels.ts
// Constantes de presupuestos que se pueden usar también en componentes de cliente.

export const QUOTE_STATUS = [
  "REQUESTED",
  "RECEIVED",
  "ACCEPTED",
  "REJECTED",
] as const;
export type QuoteStatus = (typeof QUOTE_STATUS)[number];

export const QUOTE_STATUS_LABELS: Record<
  QuoteStatus,
  { label: string; cls: string }
> = {
  REQUESTED: { label: "Solicitado", cls: "bg-amber-100 text-amber-800" },
  RECEIVED: { label: "Recibido", cls: "bg-blue-100 text-blue-800" },
  ACCEPTED: { label: "Aceptado", cls: "bg-green-100 text-green-800" },
  REJECTED: { label: "Descartado", cls: "bg-slate-200 text-slate-700" },
};

export const QUOTE_VISIBILITY = [
  "ADMIN",
  "COMMUNITY",
  "PRESIDENT",
  "OWNERS",
] as const;
export type QuoteVisibility = (typeof QUOTE_VISIBILITY)[number];

export const QUOTE_VISIBILITY_LABELS: Record<QuoteVisibility, string> = {
  ADMIN: "Solo administración",
  COMMUNITY: "Toda la comunidad",
  PRESIDENT: "Solo el presidente",
  OWNERS: "Propietarios concretos",
};

export const DURATION_UNITS = {
  DAYS: ["día", "días"],
  WEEKS: ["semana", "semanas"],
  MONTHS: ["mes", "meses"],
} as const;
export type DurationUnit = keyof typeof DURATION_UNITS;

/** "3 semanas", "1 mes"... (vacío si no hay duración). */
export function durationText(value: number | null, unit: string) {
  if (!value) return "—";
  const [one, many] =
    DURATION_UNITS[
      (unit as DurationUnit) in DURATION_UNITS ? (unit as DurationUnit) : "DAYS"
    ];
  return `${value} ${value === 1 ? one : many}`;
}
