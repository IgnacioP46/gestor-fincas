import { signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { requireAdminOrRedirect } from "@/lib/guards";
import { Building } from "lucide-react";
import AdminNav from "./AdminNav";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdminOrRedirect();
  const [pendingRequests, pendingIncidents] = await Promise.all([
    prisma.user.count({ where: { role: "OWNER", status: "PENDING" } }),
    prisma.incident.count({ where: { status: "PENDING_REVIEW" } }),
  ]);

  return (
    <div className="min-h-screen md:flex">
      <aside className="flex flex-col bg-slate-900 text-slate-100 md:sticky md:top-0 md:h-screen md:w-64 md:shrink-0">
        <div className="flex items-center gap-2 px-5 py-4 text-lg font-semibold">
          <Building size={22} className="text-indigo-400" />
          Gestión de fincas
        </div>
        <AdminNav
          pendingRequests={pendingRequests}
          pendingIncidents={pendingIncidents}
        />
        <div className="mt-auto hidden border-t border-slate-800 p-4 text-sm md:block">
          <p className="truncate text-slate-300">{session.user.email}</p>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <button className="mt-2 text-slate-100 underline hover:text-white">
              Cerrar sesión
            </button>
          </form>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-4 md:p-8">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>
    </div>
  );
}
