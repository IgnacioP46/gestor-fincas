// src/lib/security-mail.ts
// Envío de correos de seguridad por el SMTP de la empresa.
import nodemailer from "nodemailer";

export async function sendSecurityMail(
  to: string,
  subject: string,
  text: string,
) {
  const port = Number(process.env.SMTP_PORT ?? 587);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transport.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
  });
}
