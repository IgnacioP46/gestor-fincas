// src/lib/works.ts
// Parte de servidor del módulo de obras: carpeta de documentos cifrados y qué comunidades ve un propietario.
import path from "path";
import { prisma } from "@/lib/prisma";
import { STORAGE_ROOT } from "@/lib/storage-root";

export const WORK_DIR = path.join(STORAGE_ROOT, "works");

// path.basename evita que un nombre manipulado salga de la carpeta
export function workFilePath(storagePath: string) {
  return path.join(WORK_DIR, path.basename(storagePath));
}

/** Comunidades en las que el propietario tiene algún piso (null si no es un propietario activo). */
export async function ownerWorkCommunityIds(
  userId: string,
): Promise<string[] | null> {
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
    select: { communityId: true },
  });
  return [...new Set(units.map((u) => u.communityId))];
}
