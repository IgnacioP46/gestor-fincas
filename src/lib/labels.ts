export const CATEGORIES = [
  "ACCOUNTS",
  "MINUTES",
  "BYLAWS",
  "CONTRACT",
  "LAW",
  "INCIDENT",
  "NOTICE",
  "OTHER",
] as const;
export const VISIBILITIES = ["ADMIN_ONLY", "UNIT", "COMMUNITY"] as const;

export const CATEGORY_LABELS: Record<(typeof CATEGORIES)[number], string> = {
  ACCOUNTS: "Cuentas",
  MINUTES: "Actas",
  BYLAWS: "Estatutos",
  CONTRACT: "Contratos",
  LAW: "Leyes",
  INCIDENT: "Averías",
  NOTICE: "Convocatorias y poderes",
  OTHER: "Otros",
};

export const VISIBILITY_LABELS: Record<(typeof VISIBILITIES)[number], string> =
  {
    ADMIN_ONLY: "Solo administrador",
    UNIT: "Solo el propietario de un piso",
    COMMUNITY: "Todos los vecinos de la comunidad",
  };

export const INCIDENT_STATUS_LABELS = {
  PENDING_REVIEW: "Pendiente de revisión",
  OPEN: "Abierta",
  IN_PROGRESS: "En curso",
  CLOSED: "Cerrada",
  REJECTED: "Rechazada",
} as const;

export const INCIDENT_STATUS_STYLES: Record<
  keyof typeof INCIDENT_STATUS_LABELS,
  string
> = {
  PENDING_REVIEW: "bg-amber-100 text-amber-800",
  OPEN: "bg-red-100 text-red-700",
  IN_PROGRESS: "bg-blue-100 text-blue-700",
  CLOSED: "bg-emerald-100 text-emerald-700",
  REJECTED: "bg-slate-200 text-slate-600",
};

export const CONFIRMED_STATUSES = ["OPEN", "IN_PROGRESS", "CLOSED"] as const;

export function formatDateTime(d: Date) {
  return d.toLocaleString("es-ES", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Madrid",
  });
}
