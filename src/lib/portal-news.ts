// src/lib/portal-news.ts
// Novedades del portal del propietario: qué se ha publicado desde su última visita.
import { prisma } from "@/lib/prisma";
import { surveyState, todayKey } from "@/lib/surveys";

export type NewsSection = "surveys" | "works";
export const NEWS_SECTIONS: NewsSection[] = ["surveys", "works"];

// Si el propietario nunca ha entrado en una sección, se cuentan los últimos 14 días
const FIRST_VISIT_DAYS = 14;

/** Última visita del propietario a una sección. */
export async function getSeenAt(
  ownerId: string,
  section: NewsSection,
): Promise<Date> {
  const row = await prisma.portalSeen.findUnique({
    where: { ownerId_section: { ownerId, section } },
  });
  return (
    row?.seenAt ?? new Date(Date.now() - FIRST_VISIT_DAYS * 24 * 60 * 60 * 1000)
  );
}

/** Momento en que una consulta pasó a ser visible: lo más tardío entre su creación y su fecha de publicación. */
export const surveyNewAt = (createdAt: Date, publishAt: Date) =>
  createdAt > publishAt ? createdAt : publishAt;

/** Número de novedades por sección para el menú y la franja de aviso. */
export async function countPortalNews(scope: {
  ownerId: string;
  communityIds: string[];
}) {
  const [surveysSeen, worksSeen] = await Promise.all([
    getSeenAt(scope.ownerId, "surveys"),
    getSeenAt(scope.ownerId, "works"),
  ]);
  const today12 = new Date(`${todayKey()}T12:00:00Z`); // las fechas de publicación se guardan a las 12:00 UTC

  const [surveys, works] = await Promise.all([
    prisma.survey.findMany({
      where: {
        communityId: { in: scope.communityIds },
        publishAt: { lte: today12 },
      },
      select: {
        createdAt: true,
        publishAt: true,
        endsAt: true,
        responses: { where: { ownerId: scope.ownerId }, select: { id: true } },
      },
    }),
    // solo las obras que la administración ha marcado como visibles para propietarios
    prisma.work.count({
      where: {
        communityId: { in: scope.communityIds },
        visibleToOwners: true,
        createdAt: { gt: worksSeen },
      },
    }),
  ]);

  const newSurveys = surveys.filter(
    (s) =>
      surveyState(s.publishAt, s.endsAt) === "OPEN" && // abierta
      s.responses.length === 0 && // aún sin responder
      surveyNewAt(s.createdAt, s.publishAt) > surveysSeen, // publicada tras su última visita
  ).length;

  return { surveys: newSurveys, works };
}
