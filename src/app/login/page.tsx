import Link from "next/link";
import { signIn } from "@/auth";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { card, input, btnPrimary } from "@/components/ui";
import BrandLogo from "@/components/BrandLogo";
import BrandFooter from "@/components/BrandFooter";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; reset?: string }>;
}) {
  const { error, reset } = await searchParams;

  async function login(formData: FormData) {
    "use server";
    try {
      await signIn("credentials", {
        email: formData.get("email"),
        password: formData.get("password"),
        code: formData.get("code"),
        redirectTo: "/dashboard",
      });
    } catch (e) {
      if (e instanceof AuthError) redirect("/login?error=1");
      throw e;
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <main className="flex flex-1 items-center justify-center p-4">
        <div className={`${card} w-full max-w-sm space-y-5 p-8`}>
          <div className="text-center">
            {/* Logo sobre fondo negro para que se lean las letras */}
            <span className="mb-3 inline-block rounded-lg bg-black px-4 py-2">
              <BrandLogo className="h-20 w-auto" />
            </span>
            <p className="text-sm text-slate-500">Accede a tu cuenta</p>
          </div>

          {reset && (
            <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
              Contraseña actualizada. Ya puedes entrar.
            </p>
          )}
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              Datos incorrectos, cuenta sin aprobar, código de verificación
              erróneo o demasiados intentos (espera 15 minutos).
            </p>
          )}

          <form action={login} className="space-y-3">
            <input
              name="email"
              type="email"
              placeholder="Correo"
              required
              autoComplete="username"
              className={input}
            />
            <input
              name="password"
              type="password"
              placeholder="Contraseña"
              required
              autoComplete="current-password"
              className={input}
            />
            <input
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={12}
              placeholder="Código de verificación (si lo tienes activado)"
              className={input}
            />
            <button className={`${btnPrimary} w-full`}>Entrar</button>
          </form>

          <Link
            href="/forgot-password"
            className="block text-center text-sm text-slate-600 hover:underline"
          >
            ¿Has olvidado tu contraseña?
          </Link>
          <Link
            href="/register"
            className="block text-center text-sm text-indigo-600 hover:underline"
          >
            Soy propietario y quiero registrarme
          </Link>
        </div>
      </main>
      <BrandFooter />
    </div>
  );
}
