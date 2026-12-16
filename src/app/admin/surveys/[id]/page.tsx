// Ficha de una consulta: estado, aviso por correo, PDF, resultados, respuestas y edición.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import ConfirmButton from "@/components/ConfirmButton";
import { card, btnPrimary, btnSecondary, btnDanger } from "@/components/ui";
import { formatDate, toDateInput } from "@/lib/inspections";
import {
  loadSurveyFull,
  surveyState,
  getSurveyRecipients,
} from "@/lib/surveys";
import { surveyMailReady } from "@/lib/survey-mail";
import { SURVEY_STATE_LABELS, type QuestionType } from "@/lib/survey-labels";
import SurveyForm from "../SurveyForm";
import MarkSeen from "./MarkSeen";
import { updateSurvey, deleteSurvey, sendSurveyEmails } from "../actions";

export default async function SurveyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    saved?: string;
    error?: string;
    mail?: string;
    sent?: string;
    failed?: string;
  }>;
}) {
  await requireAdminOrRedirect();
  const { id } = await params;
  const sp = await searchParams;

  const data = await loadSurveyFull(id);
  if (!data) notFound();
  const { survey, eligible, results } = data;

  const [communities, recipients] = await Promise.all([
    prisma.community.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    getSurveyRecipients(survey.communityId),
  ]);

  const st = SURVEY_STATE_LABELS[surveyState(survey.publishAt, survey.endsAt)];
  const total = survey.responses.length;
  const fresh = survey.responses.filter((r) => !r.seenByAdmin).length;
  const pct = eligible > 0 ? Math.round((total / eligible) * 100) : 0;
  const locked = total > 0;
  const mailOk = surveyMailReady();

  return (
    <div className="space-y-4">
      {fresh > 0 && <MarkSeen surveyId={survey.id} />}
      <Link
        href="/admin/surveys"
        className="text-sm text-indigo-600 hover:underline"
      >
        ← Consultas
      </Link>

      {sp.error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {sp.error}
        </p>
      )}
      {sp.saved && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          Cambios guardados.
        </p>
      )}
      {sp.mail && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          Aviso enviado a {sp.sent} propietario(s)
          {Number(sp.failed) > 0
            ? `; ${sp.failed} envío(s) fallaron (mira la consola del servidor)`
            : ""}
          .
        </p>
      )}

      {/* Resumen */}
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
        {survey.description && (
          <p className="whitespace-pre-line text-sm text-slate-700">
            {survey.description}
          </p>
        )}
        <p className="text-sm">
          Publicación: <b>{formatDate(survey.publishAt)}</b> · Fin:{" "}
          <b>{formatDate(survey.endsAt)}</b>
          {survey.anonymous && " · Anónima"}
        </p>
        <p className="text-sm">
          Participación: <b>{total}</b> de {eligible} propietarios ({pct} %)
        </p>
      </div>

      {/* Acciones: PDF y correo */}
      <div className={`${card} space-y-3 p-6`}>
        <h2 className="font-medium">Acciones</h2>
        <div className="flex flex-wrap items-center gap-3">
          <a href={`/api/surveys/${survey.id}/pdf`} className={btnSecondary}>
            Descargar resultados (PDF)
          </a>
          <form action={sendSurveyEmails.bind(null, survey.id)}>
            <ConfirmButton
              message={`Se enviará un correo a ${recipients.length} propietario(s) de ${survey.community.name}. ¿Continuar?`}
              className={btnPrimary}
            >
              {survey.emailSentAt
                ? "Volver a avisar por correo"
                : "Avisar por correo a los propietarios"}
            </ConfirmButton>
          </form>
        </div>
        <p className="text-xs text-slate-500">
          {recipients.length} propietario(s) con correo.{" "}
          {survey.emailSentAt
            ? `Último aviso: ${survey.emailSentAt.toLocaleString("es-ES")}.`
            : "Aún no se ha avisado por correo."}
          {!mailOk && " El correo no está configurado en el .env."}
        </p>
      </div>

      {/* Resultados */}
      <section className={`${card} space-y-5 p-6`}>
        <h2 className="font-medium">Resultados</h2>
        {total === 0 && (
          <p className="text-sm text-slate-500">Todavía no hay respuestas.</p>
        )}
        {results.map((r, i) => (
          <div key={r.question.id} className="space-y-2">
            <p className="font-medium">
              {i + 1}. {r.question.text}
            </p>
            <p className="text-xs text-slate-500">
              {r.answered} respuestas{r.question.required ? "" : " · opcional"}
            </p>

            {r.question.type === "TEXT" ? (
              <ul className="space-y-1 text-sm">
                {r.texts.length === 0 && (
                  <li className="text-slate-500">Sin comentarios.</li>
                )}
                {r.texts.map((t, k) => (
                  <li key={k} className="rounded bg-slate-50 p-2">
                    {t}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="space-y-2">
                {r.average !== null && (
                  <p className="text-sm">
                    Nota media: <b>{r.average}</b> / 5
                  </p>
                )}
                {r.counts.map((c) => {
                  const share =
                    r.answered > 0
                      ? Math.round((c.count / r.answered) * 100)
                      : 0;
                  return (
                    <div key={c.label} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span>{c.label}</span>
                        <span className="text-slate-500">
                          {c.count} ({share} %)
                        </span>
                      </div>
                      <div className="h-2 rounded bg-slate-100">
                        <div
                          className="h-2 rounded bg-indigo-500"
                          style={{ width: `${share}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </section>

      {/* Quién ha respondido */}
      {total > 0 && (
        <section className={`${card} space-y-2 p-6`}>
          <h2 className="font-medium">Respuestas recibidas</h2>
          {survey.anonymous && (
            <p className="text-xs text-slate-500">
              Consulta anónima: no se muestra quién respondió.
            </p>
          )}
          <ul className="divide-y text-sm">
            {survey.responses.map((r) => (
              <li key={r.id} className="py-2">
                <details>
                  <summary className="flex cursor-pointer items-center gap-2">
                    <span className="font-medium">
                      {survey.anonymous
                        ? "Respuesta anónima"
                        : `${r.owner.firstName} ${r.owner.lastName} (${r.owner.code})`}
                    </span>
                    <span className="text-slate-500">
                      {r.createdAt.toLocaleDateString("es-ES")}
                    </span>
                    {!r.seenByAdmin && (
                      <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">
                        Nueva
                      </span>
                    )}
                  </summary>
                  <ul className="mt-2 space-y-1 pl-4 text-slate-700">
                    {survey.questions.map((q) => {
                      const a = r.answers.find((x) => x.questionId === q.id);
                      return (
                        <li key={q.id}>
                          <span className="text-slate-500">{q.text}:</span>{" "}
                          {a && a.values.length ? a.values.join(", ") : "—"}
                        </li>
                      );
                    })}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Edición */}
      <SurveyForm
        action={updateSurvey.bind(null, survey.id)}
        communities={communities}
        heading="Editar consulta"
        submitLabel="Guardar cambios"
        locked={locked}
        defaults={{
          title: survey.title,
          description: survey.description ?? "",
          communityId: survey.communityId,
          publishAt: toDateInput(survey.publishAt),
          endsAt: toDateInput(survey.endsAt),
          anonymous: survey.anonymous,
          questions: survey.questions.map((q) => ({
            text: q.text,
            type: q.type as QuestionType,
            required: q.required,
            options: q.options,
          })),
        }}
      />

      <form action={deleteSurvey.bind(null, survey.id)}>
        <ConfirmButton
          message="¿Eliminar esta consulta con todas sus respuestas? No se puede deshacer."
          className={btnDanger}
        >
          Eliminar consulta
        </ConfirmButton>
      </form>
    </div>
  );
}
