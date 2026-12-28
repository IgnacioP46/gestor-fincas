import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { requireAdminOrRedirect } from "@/lib/guards";
import { countUnsentInspectionAlerts } from "@/lib/inspection-alerts";
import { isSuperEmail } from "@/lib/admin-tasks";
import BrandLogo from "@/components/BrandLogo";
import BrandFooter from "@/components/BrandFooter";
import AdminNav from "./AdminNav";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdminOrRedirect();

  // Contadores del menú lateral
  const [
    pendingRequests,
    pendingIncidents,
    workGroups,
    urgentInspections,
    unseenSurveyResponses,
    unreadTeamNotifications,
    me,
  ] = await Promise.all([
    prisma.user.count({ where: { role: "OWNER", status: "PENDING" } }),
    prisma.incident.count({ where: { status: "PENDING_REVIEW" } }),
    // obras sin finalizar, agrupadas por color (solo rojo, amarillo y morado)
    prisma.work.groupBy({
      by: ["flag"],
      where: {
        status: { not: "FINISHED" },
        flag: { in: ["URGENT", "PENDING", "REVIEW"] },
      },
      _count: { _all: true },
    }),
    // inspecciones dentro de una franja de aviso sin correo enviado
    countUnsentInspectionAlerts(),
    // respuestas de consultas/encuestas que el administrador aún no ha visto
    prisma.surveyResponse.count({ where: { seenByAdmin: false } }),
    // avisos del equipo (tareas asignadas, quitadas, cambiadas...) sin leer
    prisma.adminNotification.count({
      where: { userId: session.user.id, readAt: null },
    }),
    // ¿tiene activada la doble verificación?
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { totpEnabled: true },
    }),
  ]);

  // Si se exige la doble verificación a los administradores, hay que activarla para trabajar
  if (process.env.REQUIRE_ADMIN_2FA === "true" && !me?.totpEnabled) {
    redirect(
      `/account/security?error=${encodeURIComponent("Para usar la administración debes activar la doble verificación")}`,
    );
  }

  const countOf = (flag: string) =>
    workGroups.find((g) => g.flag === flag)?._count._all ?? 0;
  const works = {
    urgent: countOf("URGENT"), // rojo
    pending: countOf("PENDING"), // amarillo
    review: countOf("REVIEW"), // morado
  };

  return (
    <div className="min-h-screen md:flex">
      <aside className="flex flex-col bg-slate-900 text-slate-100 md:sticky md:top-0 md:h-dvh md:w-64 md:shrink-0">
        {/* Fondo negro para que se lean las letras del logo */}
        <div className="m-3 flex shrink-0 justify-center rounded-xl bg-black p-2">
          <BrandLogo />
        </div>
        <AdminNav
          pendingRequests={pendingRequests}
          pendingIncidents={pendingIncidents}
          urgentInspections={urgentInspections}
          works={works}
          surveyResponses={unseenSurveyResponses}
          isSuper={isSuperEmail(session.user.email)}
          teamNotifications={unreadTeamNotifications}
        />
        {/* Pie siempre visible (también en pantallas pequeñas) */}
        <div className="shrink-0 border-t border-slate-800 p-3 text-sm md:p-4">
          <p className="truncate text-slate-300">{session.user.email}</p>
          <Link
            href="/account/security"
            className="mt-1 block text-slate-100 underline hover:text-white md:mt-2"
          >
            Mi seguridad
          </Link>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <button className="mt-1 text-slate-100 underline hover:text-white">
              Cerrar sesión
            </button>
          </form>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <div className="flex-1 p-4 md:p-8">
          <div className="mx-auto max-w-5xl space-y-4">
            {!me?.totpEnabled && (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                Tu cuenta aún no tiene la doble verificación.{" "}
                <Link
                  href="/account/security"
                  className="font-medium underline"
                >
                  Actívala ahora
                </Link>{" "}
                para proteger los datos de las comunidades.
              </p>
            )}
            {children}
          </div>
        </div>
        <BrandFooter />
      </main>
    </div>
  );
}
