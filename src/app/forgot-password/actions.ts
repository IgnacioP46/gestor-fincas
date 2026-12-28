"use server";
// Pedir un enlace para restablecer la contraseña. Siempre responde igual, exista o no el correo.
import { randomBytes } from "crypto";
import { z } from "zod";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { blockedFor, hit, clientIp, type Rule } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import { sendSecurityMail } from "@/lib/security-mail";
import { hashToken } from "@/lib/password-reset";

const PER_IP: Rule = { max: 5, windowMs: 3_600_000, lockMs: 3_600_000 }; // 5 solicitudes por hora y IP
const PER_MAIL: Rule = { max: 3, windowMs: 3_600_000, lockMs: 3_600_000 }; // 3 por hora y correo

export async function requestReset(formData: FormData) {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase()
    .slice(0, 200);
  const ip = await clientIp();
  const ipKey = `reset:ip:${ip}`;
  const mailKey = `reset:mail:${email}`;

  // Si está bloqueado no se hace nada, pero la respuesta es idéntica
  if ((await blockedFor(ipKey)) || (await blockedFor(mailKey)))
    redirect("/forgot-password?sent=1");
  await hit(ipKey, PER_IP);
  await hit(mailKey, PER_MAIL);

  if (z.string().email().safeParse(email).success) {
    const user = await prisma.user.findFirst({
      where: {
        email: { equals: email, mode: "insensitive" },
        status: "ACTIVE",
      },
      select: { id: true, email: true },
    });
    if (user) {
      const token = randomBytes(32).toString("base64url");
      await prisma.passwordReset.deleteMany({ where: { userId: user.id } }); // el enlace anterior deja de valer
      await prisma.passwordReset.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(token),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });
      const base = (process.env.APP_URL ?? "http://localhost:3000").replace(
        /\/+$/,
        "",
      );
      try {
        await sendSecurityMail(
          user.email,
          "Restablecer tu contraseña – ADGES",
          `Hola,\n\nHas pedido restablecer tu contraseña. Entra en este enlace (vale 1 hora y solo se puede usar una vez):\n\n${base}/reset-password?token=${token}\n\nSi no lo has pedido tú, ignora este correo: tu contraseña no cambia.\n\nADGES Administración de Fincas`,
        );
      } catch {
        // no se avisa del fallo para no revelar si el correo existe
      }
    }
  }
  await audit("PASSWORD_RESET_REQUEST", { email });
  redirect("/forgot-password?sent=1");
}
