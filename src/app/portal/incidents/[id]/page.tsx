import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ownerIncidentFilter } from "@/lib/documents";
import { card } from "@/components/ui";
import StatusBadge from "@/components/StatusBadge";
import AttachmentList from "@/components/AttachmentList";
import { formatDateTime } from "@/lib/labels";

export default async function PortalIncident({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  if (!session) redirect("/login");
  if (session.user.role === "ADMIN") redirect(`/admin/incidents/${id}`);

  const filter = await ownerIncidentFilter(session.user.id);
  if (!filter) notFound();

  const inc = await prisma.incident.findFirst({
    where: { AND: [{ id }, filter] },
    include: {
      community: { select: { name: true } },
      unit: { select: { floor: true, door: true } },
      attachments: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!inc) notFound();

  return (
    <div className="space-y-4">
      <Link
        href="/portal/incidents"
        className="text-sm text-indigo-600 hover:underline"
      >
        ← Averías
      </Link>

      <div className={`${card} space-y-4 p-6`}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold">{inc.title}</h1>
            <p className="text-sm text-slate-500">
              {inc.community.name} ·{" "}
              {inc.unit
                ? `Piso ${inc.unit.floor}${inc.unit.door}`
                : "Zona común"}{" "}
              · {inc.createdAt.toLocaleDateString("es-ES")}
            </p>
          </div>
          <StatusBadge status={inc.status} />
        </div>

        {inc.status === "PENDING_REVIEW" && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            Pendiente de revisión. Solo tú la ves hasta que el administrador la
            confirme.
          </p>
        )}
        {inc.status === "REJECTED" && (
          <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700">
            Rechazada{inc.reviewNote ? `: ${inc.reviewNote}` : "."}
          </p>
        )}
        {inc.reviewNote && inc.status !== "REJECTED" && (
          <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700">
            Nota del administrador: {inc.reviewNote}
          </p>
        )}

        <p className="whitespace-pre-wrap text-sm">{inc.description}</p>
        <AttachmentList incidentId={inc.id} files={inc.attachments} />
        <p className="text-xs text-slate-500">
          Creada el {formatDateTime(inc.createdAt)}
          {inc.updatedAt.getTime() - inc.createdAt.getTime() > 1000 &&
            ` · Última modificación: ${formatDateTime(inc.updatedAt)}`}
        </p>
      </div>
    </div>
  );
}
