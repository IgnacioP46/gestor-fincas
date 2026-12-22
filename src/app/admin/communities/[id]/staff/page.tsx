// Personal de una comunidad: lista con puesto, horario, contacto, estado de hoy y aviso de contrato.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { card, btnPrimary } from "@/components/ui";
import { ABSENCE_LABELS, statusToday } from "@/lib/staff";
import { contractStatus } from "@/lib/contracts";

export default async function StaffPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  await requireAdminOrRedirect();
  const { id } = await params;
  const sp = await searchParams;

  const community = await prisma.community.findUnique({
    where: { id },
    select: { id: true, name: true },
  });
  if (!community) notFound();

  // Sin IBAN ni sueldos: aquí solo lo necesario para la lista
  const employees = await prisma.employee.findMany({
    where: { communityId: id },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    select: {
      id: true,
      firstName: true,
      lastName: true,
      position: true,
      phones: true,
      emails: true,
      schedule: true,
      absences: { select: { type: true, startDate: true, endDate: true } },
      contracts: { select: { startDate: true, endDate: true } },
      _count: { select: { documents: true } },
    },
  });

  return (
    <div className="space-y-6">
      <Link
        href={`/admin/communities/${id}`}
        className="text-sm text-indigo-600 hover:underline"
      >
        ← {community.name}
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Personal · {community.name}</h1>
        <Link
          href={`/admin/communities/${id}/staff/new`}
          className={btnPrimary}
        >
          Añadir empleado
        </Link>
      </div>

      {sp.saved && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          Guardado.
        </p>
      )}

      {employees.length === 0 ? (
        <p className="text-sm text-slate-500">
          Todavía no hay personal en esta comunidad.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {employees.map((e) => {
            const st = statusToday(e.absences);
            const badge = st
              ? ABSENCE_LABELS[st]
              : { label: "En activo", cls: "bg-green-100 text-green-800" };

            // Solo cuenta el contrato más reciente: uno antiguo ya sustituido no avisa
            const latest = [...e.contracts].sort(
              (a, b) => b.startDate.getTime() - a.startDate.getTime(),
            )[0];
            const cst = latest ? contractStatus(latest.endDate) : null;

            return (
              <Link
                key={e.id}
                href={`/admin/communities/${id}/staff/${e.id}`}
                className={`${card} space-y-2 p-4 hover:bg-slate-50 ${cst?.alert ? "border-red-300 ring-1 ring-red-200" : ""}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">
                      {e.firstName} {e.lastName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {e.position ?? "Sin puesto indicado"}
                    </p>
                  </div>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-medium ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                    {cst?.alert && (
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-medium ${cst.cls}`}
                      >
                        Contrato: {cst.label}
                      </span>
                    )}
                  </span>
                </div>
                {e.schedule && (
                  <p className="whitespace-pre-line text-xs text-slate-600">
                    {e.schedule}
                  </p>
                )}
                <p className="text-xs text-slate-500">
                  {e.phones.length ? e.phones.join(" · ") : "Sin teléfono"}
                  {e.emails.length > 0 && (
                    <>
                      <br />
                      {e.emails.join(" · ")}
                    </>
                  )}
                </p>
                <p className="text-xs text-slate-400">
                  {e._count.documents} documentos
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
