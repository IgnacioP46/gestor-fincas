import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell } from "lucide-react";
import { auth, signOut } from "@/auth";
import BrandLogo from "@/components/BrandLogo";
import BrandFooter from "@/components/BrandFooter";
import { getOwnerScope } from "@/lib/surveys";
import { countPortalNews } from "@/lib/portal-news";

// Círculo rojo con número junto a un enlace del menú
function Dot({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-xs font-semibold text-white">
      {n}
    </span>
  );
}

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session) redirect("/login");

  // Novedades sin ver (solo para propietarios vinculados)
  const scope = await getOwnerScope();
  const news = scope ? await countPortalNews(scope) : null;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 px-6 py-2 text-slate-100">
        <nav className="flex flex-wrap items-center gap-6 text-sm">
          <span className="rounded-lg bg-white px-2">
            <BrandLogo className="h-12 w-auto" />
          </span>
          <Link href="/portal" className="hover:text-white">
            Documentos
          </Link>
          <Link href="/portal/receipts" className="hover:text-white">
            Cuentas
          </Link>
          <Link href="/portal/incidents" className="hover:text-white">
            Averías
          </Link>
          <Link href="/portal/works" className="hover:text-white">
            Obras
            <Dot n={news?.works ?? 0} />
          </Link>
          <Link href="/portal/quotes" className="hover:text-white">
            Presupuestos
          </Link>
          <Link href="/portal/surveys" className="hover:text-white">
            Consultas
            <Dot n={news?.surveys ?? 0} />
          </Link>
          <Link href="/portal/returns" className="hover:text-white">
            Devoluciones
          </Link>
          <Link href="/portal/asistente" className="hover:text-white">
            Asistente
          </Link>
        </nav>
        <div className="flex items-center gap-4 text-sm">
          <Link href="/account/security" className="underline hover:text-white">
            Mi seguridad
          </Link>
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
        </div>
      </header>

      {/* Franja de novedades: desaparece al entrar en cada sección */}
      {news && (news.surveys > 0 || news.works > 0) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-indigo-200 bg-indigo-50 px-6 py-2 text-sm text-indigo-900">
          <span className="flex items-center gap-2 font-medium">
            <Bell size={16} /> Tienes novedades:
          </span>
          {news.surveys > 0 && (
            <Link href="/portal/surveys" className="underline">
              {news.surveys}{" "}
              {news.surveys === 1 ? "consulta nueva" : "consultas nuevas"}
            </Link>
          )}
          {news.works > 0 && (
            <Link href="/portal/works" className="underline">
              {news.works} {news.works === 1 ? "obra nueva" : "obras nuevas"}
            </Link>
          )}
        </div>
      )}

      <main className="mx-auto w-full max-w-4xl flex-1 p-4 md:p-8">
        {children}
      </main>
      <BrandFooter />
    </div>
  );
}
