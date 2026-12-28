// Mi seguridad: cambiar contraseña y doble verificación. Para cualquier usuario con sesión.
import Link from "next/link";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/crypto";
import { otpauthUrl } from "@/lib/totp";
import {
  card,
  input,
  btnPrimary,
  btnSecondary,
  btnDanger,
} from "@/components/ui";
import BrandFooter from "@/components/BrandFooter";
import EnableForm from "./EnableForm";
import {
  changePassword,
  startSetup,
  cancelSetup,
  disableTotp,
} from "./actions";

export default async function SecurityPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { error, ok } = await searchParams;

  const u = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      email: true,
      totpEnabled: true,
      totpSecretEnc: true,
      recoveryHashes: true,
    },
  });
  if (!u) redirect("/login");

  // Con la activación a medias: QR del secreto pendiente
  let qr: string | null = null;
  let secret = "";
  if (!u.totpEnabled && u.totpSecretEnc) {
    secret = decrypt(u.totpSecretEnc);
    qr = await QRCode.toDataURL(otpauthUrl(u.email, secret), {
      margin: 1,
      width: 220,
    });
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <main className="mx-auto w-full max-w-xl flex-1 space-y-4 p-4">
        <Link
          href="/dashboard"
          className="text-sm text-indigo-600 hover:underline"
        >
          ← Volver
        </Link>
        <h1 className="text-2xl font-semibold">Mi seguridad</h1>
        <p className="text-sm text-slate-500">{u.email}</p>

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}
        {ok === "off" && (
          <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
            Doble verificación desactivada.
          </p>
        )}

        {/* Cambiar contraseña */}
        <section className={`${card} space-y-3 p-6`}>
          <h2 className="font-medium">Cambiar contraseña</h2>
          <form action={changePassword} className="space-y-3">
            <input
              name="current"
              type="password"
              placeholder="Contraseña actual"
              required
              autoComplete="current-password"
              className={input}
            />
            <input
              name="password"
              type="password"
              placeholder="Contraseña nueva"
              required
              minLength={10}
              autoComplete="new-password"
              className={input}
            />
            <input
              name="confirm"
              type="password"
              placeholder="Repite la contraseña nueva"
              required
              minLength={10}
              autoComplete="new-password"
              className={input}
            />
            <p className="text-xs text-slate-500">
              Mínimo 10 caracteres, con letras y números. Al cambiarla se
              cierran todas tus sesiones y tendrás que entrar de nuevo.
            </p>
            <button className={btnPrimary}>Cambiar contraseña</button>
          </form>
        </section>

        {/* Doble verificación */}
        <section className={`${card} space-y-3 p-6`}>
          <h2 className="font-medium">Doble verificación</h2>

          {u.totpEnabled ? (
            <>
              <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
                Activada. Te quedan {u.recoveryHashes.length} código(s) de
                emergencia.
              </p>
              <form action={disableTotp} className="space-y-2">
                <p className="text-sm text-slate-600">
                  Para desactivarla, confirma con tu contraseña y un código:
                </p>
                <input
                  name="password"
                  type="password"
                  placeholder="Contraseña"
                  required
                  className={input}
                />
                <input
                  name="code"
                  placeholder="Código de 6 cifras o de emergencia"
                  required
                  className={input}
                />
                <button className={btnDanger}>Desactivar</button>
              </form>
            </>
          ) : qr ? (
            <div className="space-y-3 text-sm">
              <ol className="list-decimal space-y-1 pl-5 text-slate-600">
                <li>
                  Abre Google Authenticator, Microsoft Authenticator u otra app
                  parecida en tu móvil.
                </li>
                <li>Añade una cuenta escaneando este QR.</li>
                <li>Escribe aquí el código de 6 cifras que te muestre.</li>
              </ol>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qr}
                alt="QR para la app de verificación"
                width={220}
                height={220}
                className="rounded-lg border"
              />
              <p className="text-xs text-slate-500">
                Si no puedes escanear, escribe esta clave a mano:{" "}
                <span className="font-mono">{secret}</span>
              </p>
              <EnableForm />
              <form action={cancelSetup}>
                <button className={btnSecondary}>Cancelar</button>
              </form>
            </div>
          ) : (
            <>
              <p className="text-sm text-slate-600">
                Añade una segunda barrera: además de la contraseña, se pide un
                código de tu móvil. Muy recomendable para administradores.
              </p>
              <form action={startSetup}>
                <button className={btnPrimary}>
                  Activar doble verificación
                </button>
              </form>
            </>
          )}
        </section>
      </main>
      <BrandFooter />
    </div>
  );
}
