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
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  async function login(formData: FormData) {
    "use server";
    try {
      await signIn("credentials", {
        email: formData.get("email"),
        password: formData.get("password"),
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
            <BrandLogo className="mx-auto h-24 w-auto" />
            <p className="text-sm text-slate-500">Accede a tu cuenta</p>
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              Correo o contraseña incorrectos, o tu cuenta aún no está aprobada.
            </p>
          )}

          <form action={login} className="space-y-3">
            <input
              name="email"
              type="email"
              placeholder="Correo"
              required
              className={input}
            />
            <input
              name="password"
              type="password"
              placeholder="Contraseña"
              required
              className={input}
            />
            <button className={`${btnPrimary} w-full`}>Entrar</button>
          </form>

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
