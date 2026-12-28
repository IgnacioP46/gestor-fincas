// Devoluciones de una comunidad: recibos devueltos por el banco, con semáforo de estado.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import ConfirmButton from "@/components/ConfirmButton";
import { card, input, btnSecondary } from "@/components/ui";
import { formatEuros } from "@/lib/work-labels";
import { formatDate } from "@/lib/inspections";
import { unitLabel } from "@/lib/units";
import { loadReturnOptions } from "@/lib/returns";
import {
  RETURN_STATUS,
  RETURN_STATUS_LABELS,
  RETURN_VISIBILITY_LABELS,
  type ReturnStatus,
  type ReturnVisibility,
} from "@/lib/return-labels";
import ReturnForm, { EMPTY_RETURN } from "./ReturnForm";
import UploadReceiptForm from "./UploadReceiptForm";
import {
  createReturn,
  createReturnFromPdf,
  setReturnStatus,
  addReturnColumn,
  renameReturnColumn,
  deleteReturnColumn,
} from "./actions";

export default async function CommunityReturnsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ estado?: string; creadas?: string }>;
}) {
  await requireAdminOrRedirect();
  const { id } = await params;
  const sp = await searchParams;

  const community = await prisma.community.findUnique({
    where: { id },
    select: { id: true, name: true },
  });
  if (!community) notFound();

  const filter = (RETURN_STATUS as readonly string[]).includes(sp.estado ?? "")
    ? (sp.estado as ReturnStatus)
    : null;
  const [all, opts] = await Promise.all([
    prisma.bankReturn.findMany({
      where: { communityId: id },
      orderBy: { date: "desc" },
      include: {
        owner: { select: { firstName: true, lastName: true } },
        unit: { select: { floor: true, door: true } },
      },
    }),
    loadReturnOptions(id),
  ]);
  const rows = filter ? all.filter((r) => r.status === filter) : all;

  // Totales por estado (importe + gastos)
  const sum: Record<ReturnStatus, { n: number; cents: number }> = {
    PENDING: { n: 0, cents: 0 },
    CLAIMED: { n: 0, cents: 0 },
    COLLECTED: { n: 0, cents: 0 },
  };
  for (const r of all) {
    const s =
      (r.status as ReturnStatus) in sum
        ? (r.status as ReturnStatus)
        : "PENDING";
    sum[s].n++;
    sum[s].cents += r.amountCents + r.feeCents;
  }

  return (
    <div className="space-y-4">
      <Link
        href={`/admin/communities/${id}`}
        className="text-sm text-indigo-600 hover:underline"
      >
        ← {community.name}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Devoluciones</h1>
        <Link href="/admin/returns/import" className={btnSecondary}>
          Importar desde Excel
        </Link>
      </div>
      {sp.creadas && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          Se han creado {sp.creadas} devoluciones desde el recibo.
        </p>
      )}

      {/* Resumen con el semáforo */}
      <div className="grid gap-3 sm:grid-cols-3">
        {RETURN_STATUS.map((s) => (
          <Link
            key={s}
            href={
              filter === s
                ? `/admin/communities/${id}/returns`
                : `/admin/communities/${id}/returns?estado=${s}`
            }
            className={`${card} flex items-center gap-3 p-4 ${filter === s ? "ring-2 ring-indigo-400" : ""}`}
          >
            <span
              className={`h-4 w-4 shrink-0 rounded-full ${RETURN_STATUS_LABELS[s].dot}`}
            />
            <span>
              <span className="block text-xs text-slate-500">
                {RETURN_STATUS_LABELS[s].label} ({sum[s].n})
              </span>
              <b className="text-lg">{formatEuros(sum[s].cents)}</b>
            </span>
          </Link>
        ))}
      </div>

      {/* Subir recibo */}
      <section className={`${card} space-y-3 p-6`}>
        <h2 className="font-medium">Subir recibo del banco</h2>
        <p className="text-sm text-slate-500">
          Sube el PDF de &quot;Adeudos directos impagados&quot; y se rellena
          solo: fecha, importe, gastos, nombre y motivo. Después podrás
          revisarlo y completarlo.
        </p>
        <UploadReceiptForm action={createReturnFromPdf.bind(null, id)} />
      </section>

      {/* Añadir a mano */}
      <details className={`${card} p-6`}>
        <summary className="cursor-pointer font-medium">
          Añadir una devolución a mano
        </summary>
        <div className="mt-4">
          <ReturnForm
            action={createReturn.bind(null, id)}
            defaults={EMPTY_RETURN}
            owners={opts.owners}
            units={opts.units}
            columns={opts.columns}
            submitLabel="Guardar devolución"
          />
        </div>
      </details>

      {/* Tabla */}
      <section className={`${card} space-y-3 p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-medium">
            {filter ? RETURN_STATUS_LABELS[filter].label : "Todas"} (
            {rows.length})
          </h2>
          {filter && (
            <Link
              href={`/admin/communities/${id}/returns`}
              className="text-sm underline"
            >
              Quitar filtro
            </Link>
          )}
        </div>
        {rows.length === 0 ? (
          <p className="text-sm text-slate-500">No hay devoluciones.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b text-xs text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Fecha</th>
                  <th className="pr-3">Nombre / piso</th>
                  <th className="pr-3 text-right">Importe</th>
                  <th className="pr-3 text-right">Gastos</th>
                  <th className="pr-3 text-right">Total</th>
                  <th className="pr-3">Motivo</th>
                  {opts.columns.map((c) => (
                    <th key={c.id} className="pr-3">
                      {c.label}
                    </th>
                  ))}
                  <th className="pr-3">Visible para</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((r) => {
                  const extra = (r.extra ?? {}) as Record<string, string>;
                  const vis = r.visibility as ReturnVisibility;
                  const who =
                    vis === "OWNER"
                      ? r.owner
                        ? `${r.owner.firstName} ${r.owner.lastName}`
                        : "Propietario"
                      : vis === "UNIT"
                        ? r.unit
                          ? `Piso ${unitLabel(r.unit.floor, r.unit.door)}`
                          : "Piso"
                        : null;
                  return (
                    <tr key={r.id} className="align-top">
                      <td className="whitespace-nowrap py-2 pr-3">
                        {formatDate(r.date)}
                      </td>
                      <td className="pr-3">
                        <Link
                          href={`/admin/communities/${id}/returns/${r.id}`}
                          className="font-medium underline"
                        >
                          {r.debtorName ?? "Sin nombre"}
                        </Link>
                        {(r.area || r.concept) && (
                          <span className="block text-xs text-slate-500">
                            {[r.area, r.concept].filter(Boolean).join(" · ")}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap pr-3 text-right">
                        {formatEuros(r.amountCents)}
                      </td>
                      <td className="whitespace-nowrap pr-3 text-right">
                        {formatEuros(r.feeCents)}
                      </td>
                      <td className="whitespace-nowrap pr-3 text-right font-medium">
                        {formatEuros(r.amountCents + r.feeCents)}
                      </td>
                      <td className="pr-3">{r.reason ?? "—"}</td>
                      {opts.columns.map((c) => (
                        <td key={c.id} className="pr-3">
                          {extra[c.id] ?? "—"}
                        </td>
                      ))}
                      <td className="pr-3 text-xs text-slate-500">
                        {who ?? RETURN_VISIBILITY_LABELS.ADMIN}
                      </td>
                      <td>
                        {/* Tres botones: el del estado actual va marcado */}
                        <div className="flex items-center gap-1">
                          {RETURN_STATUS.map((s) => (
                            <form
                              key={s}
                              action={setReturnStatus.bind(null, r.id, s)}
                            >
                              <button
                                title={RETURN_STATUS_LABELS[s].label}
                                aria-label={RETURN_STATUS_LABELS[s].label}
                                className={`h-5 w-5 rounded-full ${RETURN_STATUS_LABELS[s].dot} ${r.status === s ? "ring-2 ring-slate-700 ring-offset-1" : "opacity-30 hover:opacity-70"}`}
                              />
                            </form>
                          ))}
                        </div>
                        <span className="mt-1 block text-xs text-slate-500">
                          {
                            RETURN_STATUS_LABELS[r.status as ReturnStatus]
                              ?.label
                          }
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Columnas personalizadas */}
      <details className={`${card} p-6`}>
        <summary className="cursor-pointer font-medium">
          Columnas personalizadas ({opts.columns.length})
        </summary>
        <div className="mt-4 space-y-3 text-sm">
          <p className="text-slate-500">
            Añade columnas extra a la tabla de esta comunidad (por ejemplo
            &quot;Nº de reclamación&quot; o &quot;Abogado&quot;). Máximo 12.
          </p>
          {opts.columns.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center gap-2">
              <form
                action={renameReturnColumn.bind(null, c.id)}
                className="flex items-center gap-2"
              >
                <input
                  name="label"
                  defaultValue={c.label}
                  maxLength={40}
                  className={input}
                />
                <button className={btnSecondary}>Renombrar</button>
              </form>
              <form action={deleteReturnColumn.bind(null, c.id)}>
                <ConfirmButton
                  message={`¿Quitar la columna "${c.label}"? Se borrarán sus valores en todas las filas.`}
                  className="text-red-700 underline"
                >
                  Quitar
                </ConfirmButton>
              </form>
            </div>
          ))}
          <form
            action={addReturnColumn.bind(null, id)}
            className="flex items-center gap-2"
          >
            <input
              name="label"
              placeholder="Nombre de la nueva columna"
              maxLength={40}
              required
              className={input}
            />
            <button className={btnSecondary}>Añadir columna</button>
          </form>
        </div>
      </details>
    </div>
  );
}
