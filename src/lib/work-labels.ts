// src/lib/work-labels.ts
// Etiquetas, colores e importes de las obras. Sin dependencias de servidor (se usa también en el navegador).

// ---- Color de aviso ----
export const WORK_FLAGS = [
  "URGENT",
  "PENDING",
  "DONE",
  "IN_PROCESS",
  "REVIEW",
  "NONE",
] as const;
export type WorkFlagKey = (typeof WORK_FLAGS)[number];

export const WORK_FLAG_LABELS: Record<WorkFlagKey, string> = {
  URGENT: "Rojo · URGENTE",
  PENDING: "Amarillo · Pendiente",
  DONE: "Verde · Terminada",
  IN_PROCESS: "Azul · En trámite",
  REVIEW: "Morado · Revisar problemas",
  NONE: "Negro · Nada",
};

// Color del círculo (clases literales para que Tailwind las detecte)
export const WORK_FLAG_DOT: Record<WorkFlagKey, string> = {
  URGENT: "bg-red-500",
  PENDING: "bg-yellow-400",
  DONE: "bg-green-500",
  IN_PROCESS: "bg-blue-500",
  REVIEW: "bg-purple-500",
  NONE: "bg-slate-900",
};

// Orden en el listado: lo más importante primero
export const WORK_FLAG_PRIORITY: Record<WorkFlagKey, number> = {
  URGENT: 0,
  REVIEW: 1,
  PENDING: 2,
  IN_PROCESS: 3,
  NONE: 4,
  DONE: 5,
};

// ---- Estado ----
export const WORK_STATUSES = [
  "PENDING_EXECUTION",
  "PENDING_PAYMENT",
  "DISPUTE",
  "FINISHED",
] as const;
export type WorkStatusKey = (typeof WORK_STATUSES)[number];

export const WORK_STATUS_LABELS: Record<WorkStatusKey, string> = {
  PENDING_EXECUTION: "Pendiente de ejecución",
  PENDING_PAYMENT: "Pendiente de pago",
  DISPUTE: "Desacuerdo",
  FINISHED: "Finalizado",
};

export const WORK_STATUS_PILL: Record<WorkStatusKey, string> = {
  PENDING_EXECUTION: "bg-blue-100 text-blue-800",
  PENDING_PAYMENT: "bg-amber-100 text-amber-800",
  DISPUTE: "bg-red-100 text-red-800",
  FINISHED: "bg-green-100 text-green-800",
};

// ---- Importes (se guardan en céntimos) ----
/** 125050 -> "1.250,50 €" (o "—" si no hay importe) */
export function formatEuros(cents: number | null | undefined): string {
  if (cents == null) return "—";
  return (cents / 100).toLocaleString("es-ES", {
    style: "currency",
    currency: "EUR",
  });
}

/** 125050 -> "1250,50" (para el campo del formulario) */
export function centsToInput(cents: number | null | undefined): string {
  return cents == null ? "" : (cents / 100).toFixed(2).replace(".", ",");
}

/** "1.250,50" o "1250.5" -> céntimos. Vacío -> sin importe. */
export function parseEuros(
  input: string,
): { cents: number | null } | { error: string } {
  const t = input.replace(/[€\s]/g, "");
  if (!t) return { cents: null };
  const norm = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  if (!/^\d+(\.\d{1,2})?$/.test(norm))
    return { error: "Importe no válido (ejemplo: 1250,50)" };
  const cents = Math.round(parseFloat(norm) * 100);
  if (cents > 2_000_000_000) return { error: "El importe es demasiado grande" };
  return { cents };
}
