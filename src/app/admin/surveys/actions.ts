"use server";
// Acciones de consultas (administración). Todas exigen ser administrador.
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { parseDateInput, formatDate } from "@/lib/inspections";
import { surveyState, getSurveyRecipients } from "@/lib/surveys";
import { MAX_QUESTIONS, MAX_OPTIONS } from "@/lib/survey-labels";
import {
  appUrl,
  escapeHtml,
  sendSurveyMail,
  surveyMailReady,
} from "@/lib/survey-mail";

export type SurveyFormState = { error?: string };

// ---------- Validación ----------
const generalSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "El título es demasiado corto")
    .max(150, "El título es demasiado largo"),
  description: z.string().trim().max(2000, "La descripción es demasiado larga"),
  communityId: z.string().trim().min(1, "Elige la comunidad destinataria"),
  publishAt: z.string().trim(),
  endsAt: z.string().trim(),
});

function parseGeneral(formData: FormData) {
  const p = generalSchema.safeParse(Object.fromEntries(formData));
  if (!p.success) return { error: p.error.issues[0].message };

  const publishAt = parseDateInput(p.data.publishAt);
  if (!publishAt) return { error: "Indica la fecha de publicación" };
  const endsAt = parseDateInput(p.data.endsAt);
  if (p.data.endsAt && !endsAt) return { error: "Fecha de fin no válida" };
  if (endsAt && endsAt < publishAt)
    return {
      error: "La fecha de fin no puede ser anterior a la de publicación",
    };

  return {
    data: {
      title: p.data.title,
      description: p.data.description || null,
      communityId: p.data.communityId,
      publishAt,
      endsAt,
      anonymous: formData.get("anonymous") === "on",
    },
  };
}

const questionSchema = z.object({
  text: z
    .string()
    .trim()
    .min(3, "Cada pregunta necesita un texto (mínimo 3 letras)")
    .max(300, "Una pregunta es demasiado larga"),
  type: z.enum(["SINGLE", "MULTIPLE", "TEXT", "RATING"]),
  required: z.boolean(),
  options: z
    .array(z.string())
    .max(MAX_OPTIONS, `Máximo ${MAX_OPTIONS} opciones por pregunta`),
});

function parseQuestions(raw: string) {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { error: "Las preguntas no son válidas" };
  }
  const p = z
    .array(questionSchema)
    .min(1, "Añade al menos una pregunta")
    .max(MAX_QUESTIONS, `Máximo ${MAX_QUESTIONS} preguntas`)
    .safeParse(json);
  if (!p.success) return { error: p.error.issues[0].message };

  const questions: {
    text: string;
    type: string;
    required: boolean;
    options: string[];
  }[] = [];
  for (const [i, q] of p.data.entries()) {
    if (q.type === "SINGLE" || q.type === "MULTIPLE") {
      const opts = q.options.map((o) => o.trim()).filter(Boolean);
      if (opts.length < 2)
        return { error: `La pregunta ${i + 1} necesita al menos 2 opciones` };
      if (opts.some((o) => o.length > 200))
        return {
          error: `Una opción de la pregunta ${i + 1} es demasiado larga`,
        };
      if (new Set(opts.map((o) => o.toLowerCase())).size !== opts.length)
        return { error: `La pregunta ${i + 1} tiene opciones repetidas` };
      questions.push({
        text: q.text,
        type: q.type,
        required: q.required,
        options: opts,
      });
    } else {
      questions.push({
        text: q.text,
        type: q.type,
        required: q.required,
        options: [],
      });
    }
  }
  return { questions };
}

// ---------- Crear ----------
export async function createSurvey(
  _prev: SurveyFormState,
  formData: FormData,
): Promise<SurveyFormState> {
  await requireAdmin();
  const g = parseGeneral(formData);
  if ("error" in g) return { error: g.error };
  const q = parseQuestions(String(formData.get("questions") ?? ""));
  if ("error" in q) return { error: q.error };

  const community = await prisma.community.findUnique({
    where: { id: g.data.communityId },
    select: { id: true },
  });
  if (!community) return { error: "La comunidad ya no existe" };

  const survey = await prisma.survey.create({
    data: {
      ...g.data,
      questions: { create: q.questions.map((x, i) => ({ ...x, position: i })) },
    },
  });
  revalidatePath("/admin/surveys");
  redirect(`/admin/surveys/${survey.id}?saved=1`);
}

// ---------- Editar ----------
// Con respuestas recibidas solo se editan título, descripción y fechas
// (así los resultados no cambian de significado).
export async function updateSurvey(
  id: string,
  _prev: SurveyFormState,
  formData: FormData,
): Promise<SurveyFormState> {
  await requireAdmin();
  const s = await prisma.survey.findUnique({
    where: { id },
    select: { id: true, _count: { select: { responses: true } } },
  });
  if (!s) return { error: "La consulta ya no existe" };
  const locked = s._count.responses > 0;

  const g = parseGeneral(formData);
  if ("error" in g) return { error: g.error };

  let questions: {
    text: string;
    type: string;
    required: boolean;
    options: string[];
  }[] = [];
  if (!locked) {
    const q = parseQuestions(String(formData.get("questions") ?? ""));
    if ("error" in q) return { error: q.error };
    questions = q.questions;
    const community = await prisma.community.findUnique({
      where: { id: g.data.communityId },
      select: { id: true },
    });
    if (!community) return { error: "La comunidad ya no existe" };
  }

  await prisma.$transaction(async (tx) => {
    await tx.survey.update({
      where: { id },
      data: {
        title: g.data.title,
        description: g.data.description,
        publishAt: g.data.publishAt,
        endsAt: g.data.endsAt,
        ...(locked
          ? {}
          : { communityId: g.data.communityId, anonymous: g.data.anonymous }),
      },
    });
    if (!locked) {
      await tx.surveyQuestion.deleteMany({ where: { surveyId: id } });
      await tx.surveyQuestion.createMany({
        data: questions.map((x, i) => ({ ...x, position: i, surveyId: id })),
      });
    }
  });

  revalidatePath("/admin/surveys");
  revalidatePath(`/admin/surveys/${id}`);
  redirect(`/admin/surveys/${id}?saved=1`);
}

// ---------- Borrar ----------
export async function deleteSurvey(id: string) {
  await requireAdmin();
  await prisma.survey.deleteMany({ where: { id } });
  revalidatePath("/admin", "layout"); // refresca el círculo del menú
  redirect("/admin/surveys");
}

// ---------- Marcar respuestas como vistas (apaga el círculo del menú) ----------
export async function markSeen(id: string) {
  await requireAdmin();
  await prisma.surveyResponse.updateMany({
    where: { surveyId: id, seenByAdmin: false },
    data: { seenByAdmin: true },
  });
  revalidatePath("/admin", "layout");
}

// ---------- Avisar por correo a los propietarios ----------
export async function sendSurveyEmails(id: string) {
  await requireAdmin();
  const url = `/admin/surveys/${id}`;
  const fail = (m: string): never =>
    redirect(`${url}?error=${encodeURIComponent(m)}`);

  if (!surveyMailReady())
    return fail("El correo no está configurado (variables SMTP_* del .env)");
  const s = await prisma.survey.findUnique({
    where: { id },
    include: { community: { select: { name: true } } },
  });
  if (!s) return fail("La consulta ya no existe");
  if (surveyState(s.publishAt, s.endsAt) === "CLOSED")
    return fail("La consulta está cerrada: no tiene sentido avisar");

  const recipients = await getSurveyRecipients(s.communityId);
  if (recipients.length === 0)
    return fail("Ningún propietario de esta comunidad tiene correo");

  const link = `${appUrl()}/portal/surveys/${s.id}`;
  const from = formatDate(s.publishAt);
  const until = s.endsAt ? formatDate(s.endsAt) : null;
  const period = until ? `del ${from} al ${until}` : `desde el ${from}`;

  const text = [
    "Estimado/a propietario/a:",
    "",
    `Hemos publicado una nueva consulta para la comunidad ${s.community.name}:`,
    `«${s.title}»`,
    `Disponible ${period}.`,
    "",
    `Puede responder entrando en su área de propietario: ${link}`,
    "",
    "ADGES Administración de Fincas",
  ].join("\n");

  const html = `<p>Estimado/a propietario/a:</p>
<p>Hemos publicado una nueva consulta para la comunidad <b>${escapeHtml(s.community.name)}</b>:</p>
<p style="font-size:16px"><b>«${escapeHtml(s.title)}»</b><br/>Disponible ${escapeHtml(period)}.</p>
<p><a href="${link}" style="background:#4f46e5;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Responder en la web</a></p>
<p style="color:#64748b;font-size:12px">ADGES Administración de Fincas</p>`;

  // Un correo individual a cada propietario: nadie ve las direcciones de los demás
  let sent = 0,
    failed = 0;
  for (const to of recipients) {
    try {
      await sendSurveyMail({
        to,
        subject: `Nueva consulta: ${s.title}`,
        text,
        html,
      });
      sent++;
    } catch (e) {
      failed++;
      console.error("Error enviando aviso de consulta:", e);
    }
  }
  if (sent > 0)
    await prisma.survey.update({
      where: { id },
      data: { emailSentAt: new Date() },
    });

  revalidatePath(url);
  redirect(`${url}?mail=1&sent=${sent}&failed=${failed}`);
}
