import { prisma } from "@/lib/prisma";

const DEFAULTS = [
  "Cuotas",
  "Agua",
  "Derramas",
  "Calefacción",
  "Liquidación de saldos",
  "Derrama de liquidación",
];

// Crea las secciones iniciales la primera vez
export async function ensureSections() {
  if ((await prisma.accountSection.count()) > 0) return;
  await prisma.accountSection.createMany({
    data: DEFAULTS.map((name, sortOrder) => ({ name, sortOrder })),
    skipDuplicates: true,
  });
}
