import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import ConfirmButton from "@/components/ConfirmButton";
import StatusBadge from "@/components/StatusBadge";
import AttachmentList from "@/components/AttachmentList";
import { card, input, btnPrimary, btnDanger } from "@/components/ui";
import {
  VISIBILITIES,
  VISIBILITY_LABELS,
  CONFIRMED_STATUSES,
  INCIDENT_STATUS_LABELS,
} from "@/lib/labels";
import {
  approveIncident,
  rejectIncident,
  updateIncident,
  deleteIncident,
} from "../actions";

export default async function AdminIncidentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const { id } = await params;
  const { error, saved } = await searchParams;

  const inc = await prisma.incident.findUnique({
    where: { id },
    include: {
      community: true,
      unit: true,
      attachments: { orderBy: { createdAt: "asc" } },
      reportedBy: { include: { owner: true } },
    },
  });
  if (!inc) notFound();

  const pending = inc.status === "PENDING_REVIEW";
  const editable = (CONFIRMED_STATUSES as readonly string[]).includes(
    inc.status,
  );

  // Posibles duplicados: averías activas en la misma ubicación
  const similar = pending
    ? await prisma.incident.findMany({
        where: {
          id: { not: id },
          communityId: inc.communityId,
          unitId: inc.unitId,
          status: { in: ["OPEN", "IN_PROGRESS"] },
        },
        select: { id: true, title: true, status: true },
        take: 5,
      })
    : [];

  const reporter = inc.reportedBy?.owner
    ? `${inc.reportedBy.owner.firstName} ${inc.reportedBy.owner.lastName} (${inc.reportedBy.email})`
    : (inc.reportedBy?.email ?? "Usuario eliminado");

  const defaultVisibility = inc.unitId ? "UNIT" : "COMMUNITY";

  return (
    <div className="space-y-4">
      <Link
        href="/admin/incidents"
        className="text-sm text-indigo-600 hover:underline"
      >
        ← Averías
      </Link>
      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}
      {saved && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          Cambios guardados.
        </p>
      )}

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
            <p className="text-sm text-slate-500">Reportada por: {reporter}</p>
          </div>
          <StatusBadge status={inc.status} />
        </div>
        <p className="whitespace-pre-wrap text-sm">{inc.description}</p>
        <AttachmentList incidentId={inc.id} files={inc.attachments} />
        {inc.reviewNote && (
          <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700">
            Nota: {inc.reviewNote}
          </p>
        )}
      </div>

      {pending && (
        <>
          {similar.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm">
              <p className="font-medium text-amber-800">
                Posibles duplicados (misma ubicación, ya abiertas)
              </p>
              <ul className="mt-1 list-disc pl-5">
                {similar.map((s) => (
                  <li key={s.id}>
                    <Link
                      href={`/admin/incidents/${s.id}`}
                      className="underline"
                    >
                      {s.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <form
            action={approveIncident.bind(null, id)}
            className={`${card} grid gap-4 p-6 md:grid-cols-2`}
          >
            <h2 className="font-medium md:col-span-2">Aprobar y publicar</h2>
            <label className="space-y-1">
              <span className="text-sm">Estado</span>
              <select name="status" defaultValue="OPEN" className={input}>
                {CONFIRMED_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {INCIDENT_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-sm">Quién puede verla</span>
              <select
                name="visibility"
                defaultValue={defaultVisibility}
                className={input}
              >
                {VISIBILITIES.map((v) => (
                  <option key={v} value={v}>
                    {VISIBILITY_LABELS[v]}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 md:col-span-2">
              <span className="text-sm">Nota para el vecino (opcional)</span>
              <input name="note" maxLength={500} className={input} />
            </label>
            <div className="md:col-span-2">
              <button className={btnPrimary}>Aprobar</button>
            </div>
          </form>

          <form
            action={rejectIncident.bind(null, id)}
            className={`${card} grid gap-4 p-6`}
          >
            <h2 className="font-medium">Rechazar</h2>
            <label className="space-y-1">
              <span className="text-sm">Motivo (lo verá el vecino)</span>
              <input
                name="note"
                required
                minLength={3}
                maxLength={500}
                className={input}
                placeholder="Duplicada, no es una avería, ya está en reparación..."
              />
            </label>
            <div>
              <button className={btnDanger}>Rechazar avería</button>
            </div>
          </form>
        </>
      )}

      {editable && (
        <form
          action={updateIncident.bind(null, id)}
          className={`${card} grid gap-4 p-6 md:grid-cols-2`}
        >
          <h2 className="font-medium md:col-span-2">Editar</h2>
          <label className="space-y-1 md:col-span-2">
            <span className="text-sm">Título</span>
            <input
              name="title"
              defaultValue={inc.title}
              required
              className={input}
            />
          </label>
          <label className="space-y-1 md:col-span-2">
            <span className="text-sm">Descripción</span>
            <textarea
              name="description"
              defaultValue={inc.description}
              required
              rows={4}
              className={input}
            />
          </label>
          <label className="space-y-1">
            <span className="text-sm">Estado</span>
            <select name="status" defaultValue={inc.status} className={input}>
              {CONFIRMED_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {INCIDENT_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-sm">Quién puede verla</span>
            <select
              name="visibility"
              defaultValue={inc.visibility}
              className={input}
            >
              {VISIBILITIES.map((v) => (
                <option key={v} value={v}>
                  {VISIBILITY_LABELS[v]}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 md:col-span-2">
            <span className="text-sm">Nota para el vecino (opcional)</span>
            <input
              name="note"
              defaultValue={inc.reviewNote ?? ""}
              maxLength={500}
              className={input}
            />
          </label>
          <div className="md:col-span-2">
            <button className={btnPrimary}>Guardar cambios</button>
          </div>
        </form>
      )}

      <form action={deleteIncident.bind(null, id)}>
        <ConfirmButton
          message="¿Eliminar esta avería y sus archivos? No se puede deshacer."
          className={btnDanger}
        >
          Eliminar avería
        </ConfirmButton>
      </form>
    </div>
  );
}
