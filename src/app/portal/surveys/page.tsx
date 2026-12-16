// Consultas publicadas para las comunidades del propietario (las nuevas, con etiqueta).
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { card } from "@/components/ui";
import { formatDate } from "@/lib/inspections";
import { getOwnerScope, surveyState, todayKey } from "@/lib/surveys";
import { getSeenAt, surveyNewAt } from "@/lib/portal-news";
import { SURVEY_STATE_LABELS } from "@/lib/survey-labels";
import SeenTracker from "../SeenTracker";
import NewBadge from "../NewBadge";

export default async function PortalSurveysPage() {
  const scope = await getOwnerScope();
  if (!scope)
    return (
      <p className="text-sm text-slate-500">
        Tu cuenta aún no está vinculada a un propietario.
      </p>
    );

  // Solo las ya publicadas (las programadas no se ven hasta su día)
  const today = new Date(`${todayKey()}T12:00:00Z`);
  const [seenAt, surveys] = await Promise.all([
    getSeenAt(scope.ownerId, "surveys"),
    prisma.survey.findMany({
      where: {
        communityId: { in: scope.communityIds },
        publishAt: { lte: today },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        createdAt: true,
        publishAt: true,
        endsAt: true,
        community: { select: { name: true } },
        responses: { where: { ownerId: scope.ownerId }, select: { id: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <SeenTracker section="surveys" />
      <h1 className="text-2xl font-semibold">Consultas</h1>
      {surveys.length === 0 ? (
        <p className="text-sm text-slate-500">No hay consultas disponibles.</p>
      ) : (
        <div className="space-y-3">
          {surveys.map((s) => {
            const state = surveyState(s.publishAt, s.endsAt);
            const answered = s.responses.length > 0;
            const isNew =
              state === "OPEN" &&
              !answered &&
              surveyNewAt(s.createdAt, s.publishAt) > seenAt;
            const st = SURVEY_STATE_LABELS[state];
            return (
              <Link
                key={s.id}
                href={`/portal/surveys/${s.id}`}
                className={`${card} flex items-center justify-between gap-4 p-4 hover:bg-slate-50`}
              >
                <div>
                  <p className="flex items-center gap-2 font-medium">
                    {s.title} <NewBadge isNew={isNew} />
                  </p>
                  <p className="text-xs text-slate-500">
                    {s.community.name} · {formatDate(s.publishAt)}{" "}
                    {s.endsAt
                      ? `→ ${formatDate(s.endsAt)}`
                      : "(sin fecha límite)"}
                  </p>
                </div>
                <span className="flex shrink-0 gap-2">
                  {answered ? (
                    <span className="rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-800">
                      Respondida
                    </span>
                  ) : (
                    state === "OPEN" && (
                      <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-800">
                        Pendiente de responder
                      </span>
                    )
                  )}
                  <span
                    className={`rounded-full px-2 py-1 text-xs font-medium ${st.cls}`}
                  >
                    {st.label}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
