import Link from "next/link";
import { signOut } from "@/auth";
import { requireAdminOrRedirect } from "@/lib/guards";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdminOrRedirect();

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="flex items-center justify-between px-6 py-3 border-b bg-white">
        <nav className="flex items-center gap-6">
          <Link href="/admin" className="font-semibold">
            Administración de fincas
          </Link>
          <Link href="/admin/communities" className="text-sm hover:underline">
            Comunidades
          </Link>
          <Link href="/admin/requests" className="text-sm hover:underline">
            Solicitudes
          </Link>
          <Link href="/admin/ai" className="text-sm hover:underline">
            Asistente IA
          </Link>
        </nav>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/login" });
          }}
        >
          <button className="text-sm underline">
            Salir ({session.user.email})
          </button>
        </form>
      </header>
      <div className="p-6 max-w-5xl mx-auto">{children}</div>
    </div>
  );
}
