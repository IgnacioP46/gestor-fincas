import { signIn } from "@/auth";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";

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
      throw e; // necesario: el redirect correcto también se lanza como excepción
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50">
      <form
        action={login}
        className="w-full max-w-sm bg-white p-8 rounded-xl shadow space-y-4"
      >
        <h1 className="text-2xl font-semibold">Acceso</h1>
        {error && (
          <p className="text-sm text-red-600">
            Correo o contraseña incorrectos, o tu cuenta aún no está aprobada.
          </p>
        )}
        <input
          name="email"
          type="email"
          placeholder="Correo"
          required
          className="w-full border rounded-lg px-3 py-2"
        />
        <input
          name="password"
          type="password"
          placeholder="Contraseña"
          required
          className="w-full border rounded-lg px-3 py-2"
        />
        <button className="w-full bg-black text-white rounded-lg py-2">
          Entrar
        </button>
        <Link href="/register" className="block text-sm underline text-center">
          Soy propietario y quiero registrarme
        </Link>
      </form>
    </main>
  );
}
