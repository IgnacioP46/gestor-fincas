import Link from "next/link";
import { prisma } from "@/lib/prisma";
import type { IncidentStatus } from "@prisma/client";
import { card, btnPrimary } from "@/components/ui";
import StatusBadge from "@/components/StatusBadge";
import { formatDateTime } from "@/lib/labels";
import { unitLabel } from "@/lib/units";
import { Paperclip } from "lucide-react";

// Vistas del listado: qué estados se ven en cada pestaña
const VIEWS = {
  active: { label: "Abiertas y en curso", statuses: ["OPEN", "IN_PROGRESS"] },
  closed: { label: "Cerradas", statuses: ["CLOSED"] },
  rejected: { label: "Rechazadas", statuses: ["REJECTED"] },
} as const;

export default async function IncidentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    view?: string;
    approved?: string;
    rejected?: string;
  }>;
}) {
  const sp = await searchParams;
  const view =
    sp.view === "closed" || sp.view === "rejected" ? sp.view : "active";
  const statuses: IncidentStatus[] = [...VIEWS[view].statuses];

  const [pending, incidents] = await Promise.all([
    // Pendientes de revisión (las más antiguas primero)
    prisma.incident.findMany({
      where: { status: "PENDING_REVIEW" },
      orderBy: { createdAt: "asc" },
      include: {
        community: { select: { name: true } },
        unit: { select: { floor: true, door: true } },
        reportedBy: { select: { email: true } },
        _count: { select: { attachments: true } },
      },
    }),
    // Averías de la vista elegida, con su proveedor (solo administración)
    prisma.incident.findMany({
      where: { status: { in: statuses } },
      orderBy: { createdAt: "desc" },
      include: {
        community: { select: { name: true } },
        unit: { select: { floor: true, door: true } },
        supplier: { select: { name: true } },
        _count: { select: { attachments: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Averías</h1>
        <Link href="/admin/incidents/new" className={btnPrimary}>
          Nueva avería
        </Link>
      </div>

      {sp.approved && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          Avería aprobada y publicada.
        </p>
      )}
      {sp.rejected && (
        <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700">
          Avería rechazada.
        </p>
      )}

      {/* Pendientes de revisión */}
      <section className="space-y-3">
        <h2 className="font-medium">
          Pendientes de revisión ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <p className="text-sm text-slate-500">No hay averías pendientes.</p>
        ) : (
          <div className={`${card} divide-y border-amber-300`}>
            {pending.map((i) => (
              <Link
                key={i.id}
                href={`/admin/incidents/${i.id}`}
                className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-amber-50"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{i.title}</p>
                  <p className="text-sm text-slate-500">
                    {i.community.name} ·{" "}
                    {i.unit
                      ? `Piso ${unitLabel(i.unit.floor, i.unit.door)}`
                      : "Zona común"}{" "}
                    · {i.reportedBy?.email ?? "usuario eliminado"} ·{" "}
                    {i.createdAt.toLocaleDateString("es-ES")}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {i._count.attachments > 0 && (
                    <span className="flex items-center gap-1 text-xs text-slate-500">
                      <Paperclip size={14} />
                      {i._count.attachments}
                    </span>
                  )}
                  <span className="text-sm font-medium text-amber-700">
                    Revisar
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Averías confirmadas, por vista */}
      <section className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((k) => (
            <Link
              key={k}
              href={`/admin/incidents?view=${k}`}
              className={`rounded-full px-3 py-1 text-sm ${
                view === k
                  ? "bg-indigo-600 text-white"
                  : "bg-white text-slate-700 hover:bg-slate-50 border border-slate-200"
              }`}
            >
              {VIEWS[k].label}
            </Link>
          ))}
        </div>

        {incidents.length === 0 ? (
          <p className="text-sm text-slate-500">
            No hay averías en esta vista.
          </p>
        ) : (
          <div className={`${card} divide-y`}>
            {incidents.map((i) => (
              <Link
                key={i.id}
                href={`/admin/incidents/${i.id}`}
                className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{i.title}</p>
                  <p className="text-sm text-slate-500">
                    {i.community.name} ·{" "}
                    {i.unit
                      ? `Piso ${unitLabel(i.unit.floor, i.unit.door)}`
                      : "Zona común"}{" "}
                    ·{" "}
                    {i.updatedAt.getTime() - i.createdAt.getTime() > 1000
                      ? `modificada ${formatDateTime(i.updatedAt)}`
                      : formatDateTime(i.createdAt)}
                    {i.supplier && ` · Proveedor: ${i.supplier.name}`}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {i._count.attachments > 0 && (
                    <span className="flex items-center gap-1 text-xs text-slate-500">
                      <Paperclip size={14} />
                      {i._count.attachments}
                    </span>
                  )}
                  <StatusBadge status={i.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
