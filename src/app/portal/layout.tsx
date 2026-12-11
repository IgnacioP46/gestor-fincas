import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import BrandLogo from "@/components/BrandLogo";
import BrandFooter from "@/components/BrandFooter";

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session) redirect("/login");

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 px-6 py-2 text-slate-100">
        <nav className="flex flex-wrap items-center gap-6 text-sm">
          <BrandLogo className="h-10 w-auto" />
          <Link href="/portal" className="hover:text-white">
            Documentos
          </Link>
          <Link href="/portal/receipts" className="hover:text-white">
            Cuentas
          </Link>
          <Link href="/portal/incidents" className="hover:text-white">
            Averías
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
      <main className="mx-auto w-full max-w-4xl flex-1 p-4 md:p-8">
        {children}
      </main>
      <BrandFooter />
    </div>
  );
}
