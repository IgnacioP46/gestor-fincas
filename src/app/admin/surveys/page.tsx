// Lista de consultas con estado, fechas y respuestas (las nuevas, destacadas).
import Link from "next/link";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { card, btnPrimary, btnSecondary, input } from "@/components/ui";
import { formatDate } from "@/lib/inspections";
import { surveyState } from "@/lib/surveys";
import { SURVEY_STATE_LABELS } from "@/lib/survey-labels";

export default async function SurveysPage({
  searchParams,
}: {
  searchParams: Promise<{ communityId?: string }>;
}) {
  await requireAdminOrRedirect();
  const sp = await searchParams;

  const [communities, surveys] = await Promise.all([
    prisma.community.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.survey.findMany({
      where: sp.communityId ? { communityId: sp.communityId } : {},
      orderBy: { createdAt: "desc" },
      include: {
        community: { select: { name: true } },
        responses: { select: { seenByAdmin: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Consultas y encuestas</h1>
        <Link
          href={`/admin/surveys/new${sp.communityId ? `?communityId=${sp.communityId}` : ""}`}
          className={btnPrimary}
        >
          Nueva consulta
        </Link>
      </div>

      <form className="flex flex-wrap items-center gap-2">
        <select
          name="communityId"
          defaultValue={sp.communityId ?? ""}
          className={`${input} max-w-xs`}
        >
          <option value="">Todas las comunidades</option>
          {communities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <button className={btnSecondary}>Filtrar</button>
      </form>

      {surveys.length === 0 ? (
        <p className="text-sm text-slate-500">Todavía no hay consultas.</p>
      ) : (
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-slate-50 text-slate-600">
              <tr>
                <th className="p-3">Consulta</th>
                <th className="p-3">Comunidad</th>
                <th className="p-3">Publicación</th>
                <th className="p-3">Fin</th>
                <th className="p-3">Estado</th>
                <th className="p-3">Respuestas</th>
              </tr>
            </thead>
            <tbody>
              {surveys.map((s) => {
                const st =
                  SURVEY_STATE_LABELS[surveyState(s.publishAt, s.endsAt)];
                const fresh = s.responses.filter((r) => !r.seenByAdmin).length;
                return (
                  <tr
                    key={s.id}
                    className="border-b last:border-0 hover:bg-slate-50"
                  >
                    <td className="p-3 font-medium">
                      <Link
                        href={`/admin/surveys/${s.id}`}
                        className="underline"
                      >
                        {s.title}
                      </Link>
                    </td>
                    <td className="p-3">{s.community.name}</td>
                    <td className="p-3">{formatDate(s.publishAt)}</td>
                    <td className="p-3">{formatDate(s.endsAt)}</td>
                    <td className="p-3">
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-medium ${st.cls}`}
                      >
                        {st.label}
                      </span>
                    </td>
                    <td className="p-3">
                      {s.responses.length}
                      {fresh > 0 && (
                        <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">
                          {fresh} nueva{fresh > 1 ? "s" : ""}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
