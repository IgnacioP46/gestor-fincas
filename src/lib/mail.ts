// src/lib/mail.ts
// Envío de correo por SMTP con nodemailer. Los datos vienen del .env.
import nodemailer from "nodemailer";

/** ¿Está configurado el correo? Si no, los avisos quedan pendientes. */
export function mailConfigured() {
  return !!process.env.SMTP_HOST && !!process.env.MAIL_FROM;
}

export async function sendMail(opts: {
  to: string[];
  bcc?: string;
  subject: string;
  text: string;
}) {
  const port = Number(process.env.SMTP_PORT || 587);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465, // 465 = TLS directo; 587 = STARTTLS
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });
  await transport.sendMail({
    from: process.env.MAIL_FROM,
    to: opts.to,
    bcc: opts.bcc || undefined,
    subject: opts.subject,
    text: opts.text,
  });
}
