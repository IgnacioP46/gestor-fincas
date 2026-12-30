import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { blockedFor, hit } from "@/lib/rate-limit";
import { generate, cloudEnabled } from "@/lib/ai/llm";
import {
  DRAFT_TYPES,
  DRAFT_SYSTEM,
  buildDraftPrompt,
  fillPlaceholders,
} from "@/lib/ai/drafts";

export const maxDuration = 120;

const bodySchema = z.object({
  type: z.string().min(1),
  communityId: z.string().min(1),
  fields: z.record(z.string(), z.string().max(4000)),
  useCloud: z.boolean().optional(),
});

const RULE = { max: 20, windowMs: 10 * 60_000, lockMs: 5 * 60_000 };

export async function POST(req: Request) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    return Response.json({ error: "No autorizado" }, { status: 403 });
  }

  const key = `ai-draft:${session.user.id}`;
  const wait = await blockedFor(key);
  if (wait > 0) {
    return Response.json(
      {
        error: `Demasiadas peticiones seguidas. Espera ${Math.ceil(wait / 60)} minuto(s).`,
      },
      { status: 429 },
    );
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Datos no válidos" }, { status: 400 });
  }
  const { type, communityId, fields, useCloud } = parsed.data;

  const t = DRAFT_TYPES.find((x) => x.id === type);
  if (!t)
    return Response.json(
      { error: "Tipo de borrador desconocido" },
      { status: 400 },
    );

  for (const f of t.fields) {
    if (f.required && !(fields[f.key] ?? "").trim()) {
      return Response.json(
        { error: `Falta el campo: ${f.label}` },
        { status: 400 },
      );
    }
  }

  const community = await prisma.community.findUnique({
    where: { id: communityId },
    select: { name: true },
  });
  if (!community)
    return Response.json({ error: "Comunidad no encontrada" }, { status: 404 });

  // La nube solo se usa si está activada, el tipo lo permite y el administrador lo ha pedido
  const cloud = !!useCloud && t.cloudOk && cloudEnabled();

  await hit(key, RULE);
  await audit("AI_DRAFT", {
    userId: session.user.id,
    email: session.user.email,
    target: communityId,
    detail: `tipo=${t.id}; ${cloud ? "nube" : "local"}`,
  });

  const today = new Intl.DateTimeFormat("es-ES", {
    dateStyle: "long",
    timeZone: "Europe/Madrid",
  }).format(new Date());

  try {
    const raw = await generate(
      DRAFT_SYSTEM,
      buildDraftPrompt(t, fields, community.name, cloud, today),
      { sensitivity: cloud ? "public" : "private", maxTokens: 2000 },
    );
    const text = fillPlaceholders(raw, t, fields, community.name, cloud);
    return Response.json({ text, cloud });
  } catch (e) {
    console.error("Error de IA (borrador):", e);
    return Response.json(
      { error: "No se pudo generar el borrador. Inténtalo de nuevo." },
      { status: 502 },
    );
  }
}
