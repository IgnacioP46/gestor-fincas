import type { Prisma, IncidentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

async function ownerScope(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, status: true, ownerId: true },
  });
  if (
    !user ||
    user.role !== "OWNER" ||
    user.status !== "ACTIVE" ||
    !user.ownerId
  )
    return null;

  const units = await prisma.unit.findMany({
    where: { ownerId: user.ownerId },
    select: { id: true, communityId: true },
  });
  return {
    communityIds: [...new Set(units.map((u) => u.communityId))],
    unitIds: units.map((u) => u.id),
  };
}

export async function ownerDocumentFilter(
  userId: string,
): Promise<Prisma.DocumentWhereInput | null> {
  const s = await ownerScope(userId);
  if (!s) return null;
  return {
    OR: [
      { visibility: "COMMUNITY", communityId: { in: s.communityIds } },
      { visibility: "UNIT", unitId: { in: s.unitIds } },
    ],
  };
}

export async function ownerSheetFilter(
  userId: string,
): Promise<Prisma.AccountSheetWhereInput | null> {
  const s = await ownerScope(userId);
  if (!s) return null;
  return {
    OR: [
      { visibility: "COMMUNITY", communityId: { in: s.communityIds } },
      { visibility: "UNIT", unitId: { in: s.unitIds } },
    ],
  };
}

const CONFIRMED: IncidentStatus[] = ["OPEN", "IN_PROGRESS", "CLOSED"];

// El propietario ve: lo que él mismo reportó (en cualquier estado)
// y las averías confirmadas que le corresponden por visibilidad.
export async function ownerIncidentFilter(
  userId: string,
): Promise<Prisma.IncidentWhereInput | null> {
  const s = await ownerScope(userId);
  if (!s) return null;
  return {
    OR: [
      { reportedById: userId },
      {
        status: { in: CONFIRMED },
        visibility: "COMMUNITY",
        communityId: { in: s.communityIds },
      },
      {
        status: { in: CONFIRMED },
        visibility: "UNIT",
        unitId: { in: s.unitIds },
      },
    ],
  };
}

export async function ownerReceiptFilter(
  userId: string,
): Promise<Prisma.ReceiptWhereInput | null> {
  const s = await ownerScope(userId);
  if (!s) return null;
  return {
    OR: [
      { visibility: "COMMUNITY", communityId: { in: s.communityIds } },
      { visibility: "UNIT", unitId: { in: s.unitIds } },
    ],
  };
}
