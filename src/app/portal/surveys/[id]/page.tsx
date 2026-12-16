// Una consulta para el propietario: formulario si está abierta, su respuesta si ya votó.
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { card, btnPrimary } from "@/components/ui";
import { formatDate } from "@/lib/inspections";
import { getOwnerScope, surveyState } from "@/lib/surveys";
import { SURVEY_STATE_LABELS } from "@/lib/survey-labels";
import { submitSurvey } from "../actions";

export default async function PortalSurveyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; done?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const scope = await getOwnerScope();
  if (!scope) notFound();

  // select: solo los campos que el propietario puede ver
  const survey = await prisma.survey.findFirst({
    where: { id, communityId: { in: scope.communityIds } },
    select: {
      id: true,
      title: true,
      description: true,
      publishAt: true,
      endsAt: true,
      anonymous: true,
      community: { select: { name: true } },
      questions: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          text: true,
          type: true,
          required: true,
          options: true,
        },
      },
      responses: {
        where: { ownerId: scope.ownerId },
        select: {
          createdAt: true,
          answers: { select: { questionId: true, values: true } },
        },
      },
    },
  });
  if (!survey) notFound();

  const state = surveyState(survey.publishAt, survey.endsAt);
  if (state === "SCHEDULED") notFound(); // aún no publicada

  const mine = survey.responses[0];
  const st = SURVEY_STATE_LABELS[state];

  return (
    <div className="space-y-4">
      <Link
        href="/portal/surveys"
        className="text-sm text-indigo-600 hover:underline"
      >
        ← Consultas
      </Link>

      {sp.done && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          ¡Gracias! Tu respuesta se ha registrado.
        </p>
      )}
      {sp.error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {sp.error}
        </p>
      )}

      <div className={`${card} space-y-2 p-6`}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold">{survey.title}</h1>
            <p className="text-sm text-slate-500">{survey.community.name}</p>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-sm font-medium ${st.cls}`}
          >
            {st.label}
          </span>
        </div>
        <p className="text-sm text-slate-600">
          Desde el {formatDate(survey.publishAt)}{" "}
          {survey.endsAt
            ? `hasta el ${formatDate(survey.endsAt)} (incluido)`
            : "· sin fecha límite"}
        </p>
        {survey.description && (
          <p className="whitespace-pre-line text-sm text-slate-700">
            {survey.description}
          </p>
        )}
        {survey.anonymous && (
          <p className="text-xs text-slate-500">
            Consulta anónima: la administración no verá qué has respondido tú.
          </p>
        )}
      </div>

      {mine ? (
        // Ya ha respondido: solo lectura
        <section className={`${card} space-y-3 p-6`}>
          <h2 className="font-medium">
            Tu respuesta ({mine.createdAt.toLocaleDateString("es-ES")})
          </h2>
          <ul className="space-y-2 text-sm">
            {survey.questions.map((q) => {
              const a = mine.answers.find((x) => x.questionId === q.id);
              return (
                <li key={q.id}>
                  <p className="text-slate-500">{q.text}</p>
                  <p>{a && a.values.length ? a.values.join(", ") : "—"}</p>
                </li>
              );
            })}
          </ul>
        </section>
      ) : state === "CLOSED" ? (
        <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700">
          Esta consulta ya está cerrada.
        </p>
      ) : (
        <form
          action={submitSurvey.bind(null, survey.id)}
          className={`${card} space-y-6 p-6`}
        >
          {survey.questions.map((q, i) => (
            <fieldset key={q.id} className="space-y-2">
              <legend className="font-medium">
                {i + 1}. {q.text}{" "}
                {q.required && <span className="text-red-600">*</span>}
              </legend>

              {q.type === "SINGLE" &&
                q.options.map((o) => (
                  <label key={o} className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name={`q_${q.id}`}
                      value={o}
                      required={q.required}
                    />{" "}
                    {o}
                  </label>
                ))}

              {q.type === "MULTIPLE" && (
                <>
                  {q.options.map((o) => (
                    <label key={o} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name={`q_${q.id}`} value={o} /> {o}
                    </label>
                  ))}
                  <p className="text-xs text-slate-500">
                    Puedes marcar varias.
                  </p>
                </>
              )}

              {q.type === "RATING" && (
                <div className="flex flex-wrap items-center gap-4 text-sm">
                  <span className="text-xs text-slate-500">1 = muy mal</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <label key={n} className="flex items-center gap-1">
                      <input
                        type="radio"
                        name={`q_${q.id}`}
                        value={String(n)}
                        required={q.required}
                      />{" "}
                      {n}
                    </label>
                  ))}
                  <span className="text-xs text-slate-500">5 = muy bien</span>
                </div>
              )}

              {q.type === "TEXT" && (
                <textarea
                  name={`q_${q.id}`}
                  rows={3}
                  maxLength={1000}
                  required={q.required}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              )}
            </fieldset>
          ))}

          <p className="text-xs text-slate-500">
            Solo puedes responder una vez y no podrás cambiar la respuesta
            después.
          </p>
          <button className={btnPrimary}>Enviar respuesta</button>
        </form>
      )}
    </div>
  );
}
