// src/lib/inspections.ts
// Constantes y funciones de apoyo del módulo de inspecciones (fechas, colores, avisos).
import { prisma } from "@/lib/prisma";

// Avisos: días de margen que se consideran para cada hito antes de la siguiente inspección
export const MILESTONES = [
  { key: "M6", days: 183, label: "6 meses" },
  { key: "M3", days: 91, label: "3 meses" },
  { key: "M1", days: 30, label: "1 mes" },
  { key: "W1", days: 7, label: "1 semana" },
] as const;

// Tipos que se crean la primera vez (luego se pueden añadir más desde la pantalla)
const DEFAULT_TYPES = [
  "ITE (Inspección Técnica de Edificios)",
  "OCA (Organismo de Control Autorizado)",
  "Eficiencia energética",
];

/** Devuelve los tipos de inspección; si no hay ninguno, crea los tres por defecto. */
export async function ensureDefaultTypes() {
  if ((await prisma.inspectionType.count()) === 0) {
    await prisma.inspectionType.createMany({
      data: DEFAULT_TYPES.map((name, position) => ({ name, position })),
      skipDuplicates: true,
    });
  }
  return prisma.inspectionType.findMany({
    orderBy: [{ position: "asc" }, { name: "asc" }],
  });
}

// ---------- Fechas ----------
// Las fechas se guardan a las 12:00 UTC para que ningún cambio de zona horaria las mueva de día.

/** "2027-03-15" -> Date (o null si está vacío o no es válido) */
export function parseDateInput(v: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T12:00:00Z`);
  return isNaN(d.getTime()) ? null : d;
}

/** Date -> "2027-03-15" (para <input type="date">) */
export function toDateInput(d?: Date | null): string {
  return d ? d.toISOString().slice(0, 10) : "";
}

/** Date -> "15/03/2027" */
export function formatDate(d?: Date | null): string {
  return d
    ? d.toLocaleDateString("es-ES", {
        timeZone: "UTC",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : "—";
}

/** Suma meses sin desbordar (31 enero + 1 mes = 28/29 febrero). */
export function addMonths(d: Date, n: number): Date {
  const r = new Date(d);
  const day = r.getUTCDate();
  r.setUTCDate(1);
  r.setUTCMonth(r.getUTCMonth() + n);
  const lastDay = new Date(
    Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0),
  ).getUTCDate();
  r.setUTCDate(Math.min(day, lastDay));
  return r;
}

/** Días que faltan desde hoy hasta la fecha (negativo = ya pasó). */
export function daysUntil(d: Date, now = new Date()): number {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const target = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return Math.round((target - today) / 86400000);
}

/** Etiqueta y colores según lo cerca que está la siguiente inspección. */
export function inspectionStatus(next?: Date | null) {
  if (!next)
    return {
      days: null as number | null,
      label: "Sin fecha",
      cls: "bg-slate-100 text-slate-700",
    };
  const days = daysUntil(next);
  if (days < 0)
    return {
      days,
      label: `Vencida hace ${-days} d`,
      cls: "bg-red-100 text-red-800",
    };
  if (days <= 7)
    return { days, label: `Quedan ${days} d`, cls: "bg-red-100 text-red-800" };
  if (days <= 30)
    return {
      days,
      label: `Quedan ${days} d`,
      cls: "bg-orange-100 text-orange-800",
    };
  if (days <= 91)
    return {
      days,
      label: `Quedan ${days} d`,
      cls: "bg-amber-100 text-amber-800",
    };
  if (days <= 183)
    return {
      days,
      label: `Quedan ${days} d`,
      cls: "bg-yellow-100 text-yellow-800",
    };
  return {
    days,
    label: `Quedan ${days} d`,
    cls: "bg-green-100 text-green-800",
  };
}
