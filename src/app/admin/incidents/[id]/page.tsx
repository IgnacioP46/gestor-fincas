import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdminOrRedirect } from "@/lib/guards";
import ConfirmButton from "@/components/ConfirmButton";
import StatusBadge from "@/components/StatusBadge";
import AttachmentList from "@/components/AttachmentList";
import QuotesSection from "@/app/admin/quotes/QuotesSection";
import { card, input, btnPrimary, btnDanger } from "@/components/ui";
import {
  VISIBILITIES,
  VISIBILITY_LABELS,
  CONFIRMED_STATUSES,
  INCIDENT_STATUS_LABELS,
  formatDateTime,
} from "@/lib/labels";
import { unitLabel } from "@/lib/units";
import {
  approveIncident,
  rejectIncident,
  updateIncident,
  deleteIncident,
} from "../actions";
import SupplierSelect from "../SupplierSelect";

export default async function AdminIncidentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  await requireAdminOrRedirect();
  const { id } = await params;
  const { error, saved } = await searchParams;

  // La avería con todo lo que se muestra (adjuntos, quién la reportó, historial y proveedor)
  const inc = await prisma.incident.findUnique({
    where: { id },
    include: {
      community: true,
      unit: true,
      attachments: { orderBy: { createdAt: "asc" } },
      reportedBy: { include: { owner: true } },
      events: { orderBy: { createdAt: "asc" } },
      supplier: true,
    },
  });
  if (!inc) notFound();

  // Proveedores para el desplegable (los vinculados a esta comunidad salen primero)
  const supplierRows = await prisma.supplier.findMany({
    orderBy: { name: "asc" },
    include: {
      communities: {
        where: { communityId: inc.communityId },
        select: { communityId: true },
      },
    },
  });
  const supplierOptions = supplierRows.map((s) => ({
    id: s.id,
    name: s.name,
    activity: s.activity,
    linked: s.communities.length > 0,
  }));

  // Comercial de ese proveedor asignado a esta comunidad (si lo hay)
  const rep = inc.supplierId
    ? ((
        await prisma.supplierCommunity.findUnique({
          where: {
            supplierId_communityId: {
              supplierId: inc.supplierId,
              communityId: inc.communityId,
            },
          },
          include: { rep: true },
        })
      )?.rep ?? null)
    : null;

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

      {/* Resumen de la avería */}
      <div className={`${card} space-y-4 p-6`}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold">{inc.title}</h1>
            <p className="text-sm text-slate-500">
              {inc.community.name} ·{" "}
              {inc.unit
                ? `Piso ${unitLabel(inc.unit.floor, inc.unit.door)}`
                : "Zona común"}
            </p>
            <p className="text-sm text-slate-500">Reportada por: {reporter}</p>
            {inc.supplier && (
              <p className="text-sm text-slate-500">
                Proveedor: {inc.supplier.name} · {inc.supplier.activity}
              </p>
            )}
          </div>
          <StatusBadge status={inc.status} />
        </div>
        <p className="whitespace-pre-wrap text-sm">{inc.description}</p>
        <AttachmentList incidentId={inc.id} files={inc.attachments} />

        {/* Fechas */}
        <p className="text-xs text-slate-500">
          Creada el {formatDateTime(inc.createdAt)}
          {inc.updatedAt.getTime() - inc.createdAt.getTime() > 1000 &&
            ` · Última modificación: ${formatDateTime(inc.updatedAt)}`}
        </p>

        {/* Historial de cambios */}
        {inc.events.length > 0 && (
          <div className="space-y-2 border-t border-slate-200 pt-4">
            <h2 className="text-sm font-medium">Historial</h2>
            <ul className="space-y-1 text-sm">
              {inc.events.map((e) => (
                <li key={e.id} className="flex gap-3">
                  <span className="shrink-0 text-slate-500">
                    {formatDateTime(e.createdAt)}
                  </span>
                  <span>{e.text}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {inc.reviewNote && (
          <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700">
            Nota: {inc.reviewNote}
          </p>
        )}
      </div>

      {/* Proveedor: solo lo ve la administración */}
      <div className={`${card} space-y-2 p-6`}>
        <div className="flex items-center justify-between">
          <h2 className="font-medium">Proveedor (solo administración)</h2>
          {inc.supplier && (
            <Link
              href={`/admin/suppliers/${inc.supplier.id}`}
              className="text-sm text-indigo-600 hover:underline"
            >
              Ver ficha
            </Link>
          )}
        </div>
        {inc.supplier ? (
          <div className="space-y-1 text-sm">
            <p className="font-medium">
              {inc.supplier.name}{" "}
              <span className="font-normal text-slate-500">
                · {inc.supplier.activity}
              </span>
            </p>
            {inc.supplier.agentName && (
              <p>Contacto: {inc.supplier.agentName}</p>
            )}
            <p className="flex flex-wrap gap-x-4">
              {inc.supplier.phones.map((p) => (
                <a key={p} href={`tel:${p}`} className="underline">
                  {p}
                </a>
              ))}
              {inc.supplier.emails.map((e) => (
                <a key={e} href={`mailto:${e}`} className="underline">
                  {e}
                </a>
              ))}
            </p>
            {rep && (
              <p className="text-slate-600">
                Comercial de esta comunidad: <b>{rep.name}</b>
                {rep.zone ? ` (${rep.zone})` : ""}{" "}
                {rep.phones.map((p) => (
                  <a key={p} href={`tel:${p}`} className="ml-2 underline">
                    {p}
                  </a>
                ))}
                {rep.emails.map((e) => (
                  <a key={e} href={`mailto:${e}`} className="ml-2 underline">
                    {e}
                  </a>
                ))}
              </p>
            )}
            {inc.supplier.notes && (
              <p className="text-slate-500">{inc.supplier.notes}</p>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-500">
            Sin proveedor asignado. Puedes elegirlo al aprobar o en
            &quot;Editar&quot;.
          </p>
        )}
      </div>

      {/* Presupuestos pedidos para esta avería (solo administración, salvo que se compartan) */}
      <QuotesSection
        kind="incident"
        id={inc.id}
        communityId={inc.communityId}
      />

      {/* Averías pendientes: aprobar o rechazar */}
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
            <SupplierSelect
              suppliers={supplierOptions}
              defaultValue={inc.supplierId}
            />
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

      {/* Averías confirmadas: editar */}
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
          <SupplierSelect
            suppliers={supplierOptions}
            defaultValue={inc.supplierId}
          />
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
