import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/crypto";
import {
  blockedFor,
  hit,
  clearHits,
  clientIp,
  type Rule,
} from "@/lib/rate-limit";
import { audit } from "@/lib/audit";
import { verifyTotp, hashRecovery } from "@/lib/totp";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
  code: z.string().max(30).optional().nullable(),
});

// 5 fallos por correo en 15 min bloquean ese correo 15 min; 20 fallos por IP bloquean la IP 30 min
const PER_EMAIL: Rule = { max: 5, windowMs: 15 * 60_000, lockMs: 15 * 60_000 };
const PER_IP: Rule = { max: 20, windowMs: 15 * 60_000, lockMs: 30 * 60_000 };

// Hash falso: si el correo no existe se compara igualmente, para que tarde lo mismo
let dummy: string | null = null;
const dummyHash = () => (dummy ??= bcrypt.hashSync("adges-no-existe-0000", 12));

export const { handlers, auth, signIn, signOut } = NextAuth({
  // La sesión caduca tras 40 min sin actividad; mientras usas la web se renueva cada 5 min
  session: { strategy: "jwt", maxAge: 60 * 60, updateAge: 5 * 60 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {}, code: {} },
      async authorize(raw) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) return null;

        const email = parsed.data.email.toLowerCase();
        const ip = await clientIp();
        const emailKey = `login:email:${email}`;
        const ipKey = `login:ip:${ip}`;

        // Si está bloqueado, ni se mira la contraseña
        if ((await blockedFor(emailKey)) || (await blockedFor(ipKey))) {
          await audit("LOGIN_LOCKED", { email });
          return null;
        }

        const user = await prisma.user.findUnique({ where: { email } });
        const ok = await bcrypt.compare(
          parsed.data.password,
          user?.passwordHash ?? dummyHash(),
        );

        // Solo entran usuarios aprobados y con la contraseña correcta
        if (!user || !ok || user.status !== "ACTIVE") {
          await hit(emailKey, PER_EMAIL);
          await hit(ipKey, PER_IP);
          await audit("LOGIN_FAIL", {
            email,
            userId: user?.id,
            detail: user && ok ? `cuenta ${user.status}` : undefined,
          });
          return null;
        }

        // Doble verificación (si el usuario la tiene activada)
        if (user.totpEnabled && user.totpSecretEnc) {
          const code = (parsed.data.code ?? "").trim();
          let pass = false;
          if (code) {
            try {
              const step = verifyTotp(
                decrypt(user.totpSecretEnc),
                code,
                user.totpLastStep,
              );
              if (step !== null) {
                pass = true;
                await prisma.user.update({
                  where: { id: user.id },
                  data: { totpLastStep: step },
                });
              }
            } catch {
              // secreto ilegible: se trata como fallo
            }
            if (!pass) {
              // ¿Es un código de emergencia? Vale una sola vez
              const h = hashRecovery(code);
              if (user.recoveryHashes.includes(h)) {
                pass = true;
                await prisma.user.update({
                  where: { id: user.id },
                  data: {
                    recoveryHashes: user.recoveryHashes.filter((x) => x !== h),
                  },
                });
                await audit("LOGIN_RECOVERY_CODE", { email, userId: user.id });
              }
            }
          }
          if (!pass) {
            await hit(emailKey, PER_EMAIL);
            await hit(ipKey, PER_IP);
            await audit("LOGIN_2FA_FAIL", { email, userId: user.id });
            return null;
          }
        }

        await clearHits(emailKey);
        await audit("LOGIN_OK", { email, userId: user.id });
        return { id: user.id, email: user.email, role: user.role };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        // Al entrar: guardamos la "versión de sesión" actual del usuario
        token.uid = user.id;
        token.role = user.role;
        const u = await prisma.user.findUnique({
          where: { id: user.id as string },
          select: { sessionVersion: true },
        });
        token.sv = u?.sessionVersion ?? 0;
        return token;
      }
      // En cada comprobación: el usuario sigue activo y su sesión no fue invalidada
      const u = await prisma.user.findUnique({
        where: { id: token.uid as string },
        select: { status: true, role: true, sessionVersion: true },
      });
      if (
        !u ||
        u.status !== "ACTIVE" ||
        u.sessionVersion !== ((token.sv as number | undefined) ?? 0)
      ) {
        return null; // sesión cerrada
      }
      token.role = u.role;
      return token;
    },
    session({ session, token }) {
      session.user.id = token.uid as string;
      session.user.role = token.role as "ADMIN" | "OWNER";
      return session;
    },
  },
});
