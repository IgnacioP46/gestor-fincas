// src/lib/contracts.ts
// Parte de servidor del módulo de contratos: carpeta cifrada, estado de vencimiento y aviso.
import path from "path";
import { prisma } from "@/lib/prisma";
import { daysUntil } from "@/lib/inspections";
import { STORAGE_ROOT } from "@/lib/storage-root";

// Se avisa cuando faltan estos días o menos para que termine el contrato
export const CONTRACT_ALERT_DAYS = 30;

export const CONTRACT_DIR = path.join(STORAGE_ROOT, "contracts");

// path.basename evita que un nombre manipulado salga de la carpeta
export function contractFilePath(storagePath: string) {
  return path.join(CONTRACT_DIR, path.basename(storagePath));
}

/** Etiqueta y color según lo cerca que esté el fin del contrato. */
export function contractStatus(end: Date | null) {
  if (!end)
    return {
      label: "Sin fecha de fin",
      cls: "bg-slate-100 text-slate-700",
      alert: false,
    };
  const d = daysUntil(end);
  if (d < 0)
    return {
      label: `Vencido hace ${-d} d`,
      cls: "bg-red-100 text-red-800",
      alert: true,
    };
  if (d <= 7)
    return {
      label: `Vence en ${d} d`,
      cls: "bg-red-100 text-red-800",
      alert: true,
    };
  if (d <= CONTRACT_ALERT_DAYS)
    return {
      label: `Vence en ${d} d`,
      cls: "bg-amber-100 text-amber-800",
      alert: true,
    };
  return { label: "Vigente", cls: "bg-green-100 text-green-800", alert: false };
}

/** Contratos que vencen en CONTRACT_ALERT_DAYS días o menos (incluye los ya vencidos). */
export async function countExpiringContracts(
  communityId?: string,
): Promise<number> {
  const n = new Date();
  // hasta el final del último día de margen
  const cutoff = new Date(
    Date.UTC(
      n.getFullYear(),
      n.getMonth(),
      n.getDate() + CONTRACT_ALERT_DAYS,
      23,
      59,
      59,
    ),
  );
  return prisma.contract.count({
    where: {
      ...(communityId ? { communityId } : {}),
      endDate: { lte: cutoff },
    }, // lte excluye los que no tienen fecha
  });
}
