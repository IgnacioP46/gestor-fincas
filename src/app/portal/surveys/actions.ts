"use server";
// El propietario responde una consulta. Se valida todo en el servidor.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getOwnerScope, surveyState } from "@/lib/surveys";
import {
  appUrl,
  escapeHtml,
  sendSurveyMail,
  surveyMailReady,
} from "@/lib/survey-mail";

export async function submitSurvey(surveyId: string, formData: FormData) {
  const url = `/portal/surveys/${surveyId}`;
  const fail = (m: string): never =>
    redirect(`${url}?error=${encodeURIComponent(m)}`);

  const scope = await getOwnerScope();
  if (!scope) return redirect("/portal/surveys");

  // Solo consultas de sus comunidades
  const survey = await prisma.survey.findFirst({
    where: { id: surveyId, communityId: { in: scope.communityIds } },
    include: {
      questions: { orderBy: { position: "asc" } },
      community: { select: { name: true } },
    },
  });
  if (!survey) return redirect("/portal/surveys");

  const state = surveyState(survey.publishAt, survey.endsAt);
  if (state === "SCHEDULED") return redirect("/portal/surveys");
  if (state === "CLOSED") return fail("La consulta ya está cerrada");

  const already = await prisma.surveyResponse.findUnique({
    where: { surveyId_ownerId: { surveyId, ownerId: scope.ownerId } },
    select: { id: true },
  });
  if (already) return fail("Ya has respondido a esta consulta");

  // Cada respuesta se valida contra las opciones reales de la pregunta
  const answers: { questionId: string; values: string[] }[] = [];
  for (const q of survey.questions) {
    const key = `q_${q.id}`;
    let values: string[] = [];

    if (q.type === "SINGLE") {
      const v = String(formData.get(key) ?? "");
      if (v) {
        if (!q.options.includes(v))
          return fail("Una de las respuestas no es válida");
        values = [v];
      }
    } else if (q.type === "MULTIPLE") {
      values = [...new Set(formData.getAll(key).map(String))];
      if (values.some((v) => !q.options.includes(v)))
        return fail("Una de las respuestas no es válida");
    } else if (q.type === "RATING") {
      const v = String(formData.get(key) ?? "");
      if (v) {
        if (!/^[1-5]$/.test(v)) return fail("Una valoración no es válida");
        values = [v];
      }
    } else {
      const v = String(formData.get(key) ?? "").trim();
      if (v.length > 1000)
        return fail("Un comentario supera los 1000 caracteres");
      if (v) values = [v];
    }

    if (q.required && values.length === 0)
      return fail(`Falta responder: «${q.text}»`);
    if (values.length > 0) answers.push({ questionId: q.id, values });
  }

  try {
    await prisma.surveyResponse.create({
      data: { surveyId, ownerId: scope.ownerId, answers: { create: answers } },
    });
  } catch (e) {
    // Dos envíos a la vez: el segundo choca con la restricción de unicidad
    if (
      typeof e === "object" &&
      e &&
      "code" in e &&
      (e as { code: string }).code === "P2002"
    )
      return fail("Ya has respondido a esta consulta");
    return fail("No se pudo guardar tu respuesta");
  }

  // Aviso a la administración (no bloquea el voto si el correo falla). Sin datos del propietario.
  const notify = process.env.ADMIN_COPY_EMAIL;
  if (
    notify &&
    surveyMailReady() &&
    process.env.SURVEY_NOTIFY_EMAIL !== "false"
  ) {
    try {
      const link = `${appUrl()}/admin/surveys/${surveyId}`;
      await sendSurveyMail({
        to: notify,
        subject: `Nueva respuesta: ${survey.title}`,
        text: `Hay una nueva respuesta en la consulta «${survey.title}» (${survey.community.name}).\n${link}`,
        html: `<p>Hay una nueva respuesta en la consulta <b>«${escapeHtml(survey.title)}»</b> (${escapeHtml(survey.community.name)}).</p><p><a href="${link}">Ver resultados</a></p>`,
      });
    } catch (e) {
      console.error("No se pudo avisar de la nueva respuesta:", e);
    }
  }

  revalidatePath("/admin", "layout"); // enciende el círculo del menú de administración
  redirect(`${url}?done=1`);
}
