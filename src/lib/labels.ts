export const CATEGORIES = [
  "ACCOUNTS",
  "MINUTES",
  "BYLAWS",
  "CONTRACT",
  "LAW",
  "INCIDENT",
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
  OTHER: "Otros",
};

export const VISIBILITY_LABELS: Record<(typeof VISIBILITIES)[number], string> =
  {
    ADMIN_ONLY: "Solo administrador",
    UNIT: "Solo el propietario de un piso",
    COMMUNITY: "Todos los vecinos de la comunidad",
  };
