import Link from "next/link";
import { card, input, btnPrimary } from "@/components/ui";
import BrandLogo from "@/components/BrandLogo";
import BrandFooter from "@/components/BrandFooter";
import { requestReset } from "./actions";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string }>;
}) {
  const { sent } = await searchParams;

  return (
    <div className="flex min-h-screen flex-col">
      <main className="flex flex-1 items-center justify-center p-4">
        <div className={`${card} w-full max-w-sm space-y-5 p-8`}>
          <div className="text-center">
            <span className="mb-3 inline-block rounded-lg bg-black px-4 py-2">
              <BrandLogo className="h-20 w-auto" />
            </span>
            <p className="text-sm text-slate-500">Restablecer contraseña</p>
          </div>

          {sent ? (
            <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
              Si el correo está registrado, te hemos enviado un enlace para
              crear una contraseña nueva. Revisa también la carpeta de spam. El
              enlace vale 1 hora.
            </p>
          ) : (
            <form action={requestReset} className="space-y-3">
              <input
                name="email"
                type="email"
                placeholder="Tu correo"
                required
                className={input}
              />
              <button className={`${btnPrimary} w-full`}>Enviar enlace</button>
            </form>
          )}

          <Link
            href="/login"
            className="block text-center text-sm text-indigo-600 hover:underline"
          >
            Volver a entrar
          </Link>
        </div>
      </main>
      <BrandFooter />
    </div>
  );
}
