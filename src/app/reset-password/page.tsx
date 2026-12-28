import Link from "next/link";
import { card, input, btnPrimary } from "@/components/ui";
import BrandLogo from "@/components/BrandLogo";
import BrandFooter from "@/components/BrandFooter";
import { findValidReset } from "@/lib/password-reset";
import { resetPassword } from "./actions";

const MESSAGES: Record<string, string> = {
  distinta: "Las dos contraseñas no coinciden.",
  debil:
    "La contraseña debe tener al menos 10 caracteres, con letras y números, sin palabras muy comunes y sin tu correo.",
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const { token = "", error } = await searchParams;
  const valid = token ? !!(await findValidReset(token)) : false;

  return (
    <div className="flex min-h-screen flex-col">
      <main className="flex flex-1 items-center justify-center p-4">
        <div className={`${card} w-full max-w-sm space-y-5 p-8`}>
          <div className="text-center">
            <span className="mb-3 inline-block rounded-lg bg-black px-4 py-2">
              <BrandLogo className="h-20 w-auto" />
            </span>
            <p className="text-sm text-slate-500">Crea tu contraseña nueva</p>
          </div>

          {!valid ? (
            <div className="space-y-3 text-sm">
              <p className="rounded-lg bg-red-50 p-3 text-red-700">
                Este enlace no es válido o ha caducado.
              </p>
              <Link
                href="/forgot-password"
                className="block text-center text-indigo-600 hover:underline"
              >
                Pedir un enlace nuevo
              </Link>
            </div>
          ) : (
            <form action={resetPassword} className="space-y-3">
              {error && MESSAGES[error] && (
                <p
                  role="alert"
                  className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
                >
                  {MESSAGES[error]}
                </p>
              )}
              <input type="hidden" name="token" value={token} />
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
                placeholder="Repite la contraseña"
                required
                minLength={10}
                autoComplete="new-password"
                className={input}
              />
              <p className="text-xs text-slate-500">
                Mínimo 10 caracteres, con letras y números.
              </p>
              <button className={`${btnPrimary} w-full`}>
                Guardar contraseña
              </button>
            </form>
          )}
        </div>
      </main>
      <BrandFooter />
    </div>
  );
}
