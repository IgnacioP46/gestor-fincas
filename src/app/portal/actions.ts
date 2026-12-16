"use server";
// Marca una sección del portal como vista por el propietario.
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getOwnerScope } from "@/lib/surveys";
import { NEWS_SECTIONS, type NewsSection } from "@/lib/portal-news";

export async function markSectionSeen(section: string) {
  if (!NEWS_SECTIONS.includes(section as NewsSection)) return; // solo secciones conocidas
  const scope = await getOwnerScope();
  if (!scope) return; // administradores u otros: nada que marcar

  const now = new Date();
  await prisma.portalSeen.upsert({
    where: { ownerId_section: { ownerId: scope.ownerId, section } },
    create: { ownerId: scope.ownerId, section, seenAt: now },
    update: { seenAt: now },
  });
  revalidatePath("/portal", "layout"); // refresca círculos y franja de aviso
}
