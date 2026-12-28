"use server";

import nodemailer from "nodemailer";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { audit } from "@/lib/audit";
import { blockedFor, hit } from "@/lib/rate-limit";
import { SITE } from "@/lib/site";

export type MailState = {
  ok?: boolean;
  error?: string;
  message?: string;
  subject?: string; // se devuelve para no perder lo escrito si hay un error
  body?: string;
};

const RULE = { max: 6, windowMs: 60 * 60_000, lockMs: 30 * 60_000 };
const MAX_FILES = 5;
const MAX_TOTAL = 8 * 1024 * 1024;
const MAX_RECIPIENTS = 150;
const EXT = /\.(pdf|docx?|xlsx?|jpe?g|png)$/i;

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function sendMailing(
  communityId: string,
  _prev: MailState,
  fd: FormData,
): Promise<MailState> {
  await requireAdmin();
  const session = await auth();
  if (!session || session.user.role !== "ADMIN")
    return { error: "No autorizado" };

  const subject = String(fd.get("subject") ?? "")
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, 150);
  const body = String(fd.get("body") ?? "")
    .trim()
    .slice(0, 20000);
  const echo = { subject, body };

  if (!subject || !body)
    return { error: "Escribe el asunto y el mensaje.", ...echo };
  if (fd.get("ok") !== "on")
    return { error: "Marca «He revisado el mensaje» para enviar.", ...echo };

  const key = `mail:${session.user.id}`;
  const wait = await blockedFor(key);
  if (wait > 0)
    return {
      error: `Has hecho muchos envíos seguidos. Espera ${Math.ceil(wait / 60)} minuto(s).`,
      ...echo,
    };

  const community = await prisma.community.findUnique({
    where: { id: communityId },
    select: { name: true },
  });
  if (!community) return { error: "Comunidad no encontrada.", ...echo };

  // ---- Adjuntos ----
  const files = fd
    .getAll("files")
    .filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_FILES)
    return { error: `Máximo ${MAX_FILES} adjuntos.`, ...echo };
  if (files.reduce((s, f) => s + f.size, 0) > MAX_TOTAL)
    return { error: "Los adjuntos superan 8 MB en total.", ...echo };
  for (const f of files)
    if (!EXT.test(f.name))
      return { error: `Tipo de archivo no permitido: ${f.name}`, ...echo };
  const attachments = await Promise.all(
    files.map(async (f) => ({
      filename: f.name.replace(/[^\p{L}\p{N} ._-]/gu, "_").slice(0, 100),
      content: Buffer.from(await f.arrayBuffer()),
    })),
  );

  // ---- Destinatarios (se vuelven a calcular en el servidor) ----
  const units = await prisma.unit.findMany({
    where: { communityId, ownerId: { not: null } },
    select: {
      owner: {
        select: { id: true, firstName: true, lastName: true, email: true },
      },
    },
  });
  const byOwner = new Map<string, { name: string; email: string }>();
  for (const u of units) {
    const o = u.owner;
    const email = o?.email?.trim().toLowerCase();
    if (!o || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) continue;
    byOwner.set(o.id, { name: `${o.firstName} ${o.lastName}`, email });
  }
  const some = fd.get("mode") === "some";
  const picked = new Set(fd.getAll("owner").map(String));
  const seen = new Set<string>();
  const targets = [...byOwner.entries()]
    .filter(([id]) => !some || picked.has(id))
    .map(([, v]) => v)
    .filter((v) => (seen.has(v.email) ? false : (seen.add(v.email), true)));

  if (targets.length === 0)
    return { error: "No hay destinatarios con email válido.", ...echo };
  if (targets.length > MAX_RECIPIENTS)
    return {
      error: `Máximo ${MAX_RECIPIENTS} destinatarios por envío. Selecciona menos.`,
      ...echo,
    };

  await hit(key, RULE);

  // ---- Envío: un correo individual a cada propietario ----
  const port = Number(process.env.SMTP_PORT ?? 587);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  const from = process.env.MAIL_FROM ?? SITE.email;
  const footer = `Mensaje enviado por la administración de la comunidad ${community.name}. ${SITE.name} · Tel. ${SITE.phone}`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5;color:#222">${esc(body).replace(/\n/g, "<br>")}</div><hr style="margin-top:24px"><p style="font-family:Arial,sans-serif;font-size:12px;color:#777">${esc(footer)}</p>`;

  let sent = 0;
  const failed: string[] = [];
  for (const t of targets) {
    try {
      await transport.sendMail({
        from,
        to: t.email,
        replyTo: SITE.email,
        subject,
        text: `${body}\n\n--\n${footer}`,
        html,
        attachments,
      });
      sent++;
    } catch {
      failed.push(t.name);
    }
  }

  // Resumen para la administración
  if (process.env.ADMIN_COPY_EMAIL) {
    try {
      await transport.sendMail({
        from,
        to: process.env.ADMIN_COPY_EMAIL,
        subject: `Copia de envío: ${subject}`,
        text: `Enviado a ${sent} de ${targets.length} propietarios de ${community.name}.\n\nDestinatarios:\n${targets.map((t) => `- ${t.name}`).join("\n")}${failed.length ? `\n\nFallaron:\n${failed.map((n) => `- ${n}`).join("\n")}` : ""}\n\n---\n${body}`,
      });
    } catch {
      /* el resumen es opcional */
    }
  }

  await audit("MASS_MAIL", {
    userId: session.user.id,
    email: session.user.email,
    target: communityId,
    detail: `destinatarios=${targets.length}; enviados=${sent}; fallos=${failed.length}; adjuntos=${attachments.length}`,
  });

  if (sent === 0)
    return {
      error:
        "No se pudo enviar ningún correo. Revisa la configuración de correo.",
      ...echo,
    };
  return {
    ok: true,
    message: `Enviado a ${sent} propietario(s).${failed.length ? ` No se pudo enviar a: ${failed.join(", ")}.` : ""}`,
  };
}
