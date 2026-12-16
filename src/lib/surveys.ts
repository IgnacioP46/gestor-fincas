// src/lib/surveys.ts
// Lógica de servidor de las consultas: estado, resultados, ámbito del propietario y destinatarios.
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import type { SurveyState } from "@/lib/survey-labels";

// Las fechas se guardan a las 12:00 UTC, así que la parte "aaaa-mm-dd" identifica el día
export const dayKey = (d: Date) => d.toISOString().slice(0, 10);

/** Fecha de hoy en España (aaaa-mm-dd), para que el cambio de día sea a medianoche local. */
export function todayKey() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(
    new Date(),
  );
}

/** Programada (aún no visible), abierta o cerrada. El último día de plazo cuenta entero. */
export function surveyState(publishAt: Date, endsAt: Date | null): SurveyState {
  const t = todayKey();
  if (dayKey(publishAt) > t) return "SCHEDULED";
  if (endsAt && dayKey(endsAt) < t) return "CLOSED";
  return "OPEN";
}

/** Propietario conectado y comunidades donde tiene pisos (null si no es propietario). */
export async function getOwnerScope() {
  const session = await auth();
  if (!session?.user) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { ownerId: true },
  });
  if (!user?.ownerId) return null;
  const units = await prisma.unit.findMany({
    where: { ownerId: user.ownerId },
    select: { communityId: true },
  });
  return {
    ownerId: user.ownerId,
    communityIds: [...new Set(units.map((u) => u.communityId))],
  };
}

/** Correos distintos de los propietarios de la comunidad (los que tengan correo válido). */
export async function getSurveyRecipients(
  communityId: string,
): Promise<string[]> {
  const units = await prisma.unit.findMany({
    where: { communityId, ownerId: { not: null } },
    select: { owner: { select: { email: true } } },
  });
  const set = new Set<string>();
  for (const u of units) {
    const e = u.owner?.email?.trim().toLowerCase();
    if (e && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) set.add(e);
  }
  return [...set];
}

type Q = {
  id: string;
  text: string;
  type: string;
  required: boolean;
  options: string[];
};
type R = { answers: { questionId: string; values: string[] }[] };

/** Resultados por pregunta: recuento por opción, media (valoraciones) y textos libres. */
export function computeResults(questions: Q[], responses: R[]) {
  return questions.map((q) => {
    const answered = responses
      .flatMap((r) => r.answers.filter((a) => a.questionId === q.id))
      .filter((a) => a.values.some((v) => v.trim() !== ""));

    if (q.type === "TEXT") {
      return {
        question: q,
        answered: answered.length,
        counts: [],
        average: null as number | null,
        texts: answered.map((a) => a.values[0]),
      };
    }

    const labels = q.type === "RATING" ? ["1", "2", "3", "4", "5"] : q.options;
    const counts = labels.map((label) => ({
      label,
      count: answered.filter((a) => a.values.includes(label)).length,
    }));

    let average: number | null = null;
    if (q.type === "RATING" && answered.length > 0) {
      const sum = answered.reduce((s, a) => s + Number(a.values[0] ?? 0), 0);
      average = Math.round((sum / answered.length) * 10) / 10;
    }
    return {
      question: q,
      answered: answered.length,
      counts,
      average,
      texts: [] as string[],
    };
  });
}

/** Consulta completa con respuestas y resultados (la usan la ficha y el PDF). */
export async function loadSurveyFull(id: string) {
  const survey = await prisma.survey.findUnique({
    where: { id },
    include: {
      community: { select: { id: true, name: true } },
      questions: { orderBy: { position: "asc" } },
      responses: {
        orderBy: { createdAt: "desc" },
        include: {
          owner: { select: { firstName: true, lastName: true, code: true } },
          answers: true,
        },
      },
    },
  });
  if (!survey) return null;

  // Propietarios con voto posible = propietarios distintos con piso en la comunidad
  const owners = await prisma.unit.findMany({
    where: { communityId: survey.communityId, ownerId: { not: null } },
    select: { ownerId: true },
    distinct: ["ownerId"],
  });

  return {
    survey,
    eligible: owners.length,
    results: computeResults(survey.questions, survey.responses),
  };
}
