// PDF de resultados de una consulta: solo administradores.
import { auth } from "@/auth";
import { formatDate } from "@/lib/inspections";
import { loadSurveyFull, surveyState } from "@/lib/surveys";
import { SURVEY_STATE_LABELS } from "@/lib/survey-labels";
import { buildSurveyPdf } from "@/lib/survey-pdf";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN")
    return new Response("No autorizado", { status: 401 });

  const { id } = await ctx.params;
  const data = await loadSurveyFull(id);
  if (!data) return new Response("No encontrado", { status: 404 });
  const { survey, eligible, results } = data;

  const from = formatDate(survey.publishAt);
  const bytes = await buildSurveyPdf({
    title: survey.title,
    description: survey.description,
    communityName: survey.community.name,
    period: survey.endsAt
      ? `del ${from} al ${formatDate(survey.endsAt)}`
      : `desde el ${from}`,
    anonymous: survey.anonymous,
    stateLabel:
      SURVEY_STATE_LABELS[surveyState(survey.publishAt, survey.endsAt)].label,
    responses: survey.responses.length,
    eligible,
    results,
  });

  // Nombre de fichero seguro (solo letras, números y guiones)
  const slug =
    survey.title
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "consulta";

  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Resultados-${slug}.pdf"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
