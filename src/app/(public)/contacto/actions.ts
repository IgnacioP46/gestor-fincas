"use server";
import { headers } from "next/headers";
import nodemailer from "nodemailer";
import { SITE } from "@/lib/site";

export type ContactState = { ok?: boolean; error?: string };

// Límite sencillo en memoria: 5 envíos por hora y por IP.
const hits = new Map<string, number[]>();

const clean = (v: FormDataEntryValue | null, max: number) =>
  String(v ?? "")
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, max);

export async function sendContact(
  _: ContactState,
  fd: FormData,
): Promise<ContactState> {
  // Campo trampa para bots: un humano no lo ve ni lo rellena
  if (clean(fd.get("web"), 50)) return { ok: true };

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "desconocida").split(",")[0].trim();
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 3600_000);
  if (recent.length >= 5)
    return {
      error: "Has enviado demasiados mensajes. Inténtalo más tarde o llámanos.",
    };

  const nombre = clean(fd.get("nombre"), 100);
  const email = clean(fd.get("email"), 150);
  const telefono = clean(fd.get("telefono"), 30);
  const direccion = clean(fd.get("direccion"), 200);
  const asunto = clean(fd.get("asunto"), 60);
  const mensaje = String(fd.get("mensaje") ?? "")
    .trim()
    .slice(0, 3000);

  if (!nombre || !mensaje) return { error: "Escribe tu nombre y un mensaje." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return { error: "El email no parece válido." };
  if (fd.get("acepto") !== "on")
    return { error: "Debes aceptar la política de privacidad." };

  try {
    const port = Number(process.env.SMTP_PORT ?? 587);
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    await transport.sendMail({
      from: process.env.MAIL_FROM ?? SITE.email,
      to: SITE.email,
      replyTo: email,
      subject: `Web ADGES: ${asunto || "Consulta"} - ${nombre}`,
      text: `Nombre: ${nombre}\nEmail: ${email}\nTeléfono: ${telefono}\nDirección de la comunidad: ${direccion}\nAsunto: ${asunto}\n\n${mensaje}`,
    });
    hits.set(ip, [...recent, now]);
    return { ok: true };
  } catch {
    return {
      error: `No se pudo enviar el mensaje. Llámanos al ${SITE.phone}.`,
    };
  }
}
