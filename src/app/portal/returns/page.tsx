// Devoluciones compartidas con el propietario o con alguno de sus pisos.
// Nunca se piden nombre del deudor, notas, columnas personalizadas ni el recibo del banco.
import { prisma } from "@/lib/prisma";
import { card } from "@/components/ui";
import { formatEuros } from "@/lib/work-labels";
import { formatDate } from "@/lib/inspections";
import { unitLabel } from "@/lib/units";
import { getOwnerScope } from "@/lib/surveys";
import { ownerReturnWhere } from "@/lib/returns";
import { RETURN_STATUS_LABELS, type ReturnStatus } from "@/lib/return-labels";

export default async function PortalReturnsPage() {
  const scope = await getOwnerScope();
  if (!scope)
    return (
      <p className="text-sm text-slate-500">
        Tu cuenta aún no está vinculada a un propietario.
      </p>
    );

  const rows = await prisma.bankReturn.findMany({
    where: ownerReturnWhere(scope),
    orderBy: { date: "desc" },
    select: {
      id: true,
      date: true,
      amountCents: true,
      feeCents: true,
      concept: true,
      reason: true,
      status: true,
      community: { select: { name: true } },
      unit: { select: { floor: true, door: true } },
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Devoluciones</h1>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-500">No tienes recibos devueltos.</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {rows.map((r) => {
            const st =
              RETURN_STATUS_LABELS[r.status as ReturnStatus] ??
              RETURN_STATUS_LABELS.PENDING;
            return (
              <div key={r.id} className={`${card} space-y-2 p-4 text-sm`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{formatDate(r.date)}</p>
                    <p className="text-xs text-slate-500">
                      {r.community.name}
                      {r.unit
                        ? ` · Piso ${unitLabel(r.unit.floor, r.unit.door)}`
                        : ""}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-1 text-xs font-medium ${st.cls}`}
                  >
                    {st.label}
                  </span>
                </div>
                <p className="text-xl font-semibold">
                  {formatEuros(r.amountCents + r.feeCents)}
                </p>
                <p className="text-slate-600">
                  Recibo {formatEuros(r.amountCents)} + gastos{" "}
                  {formatEuros(r.feeCents)}
                </p>
                {r.concept && <p className="text-slate-600">{r.concept}</p>}
                {r.reason && (
                  <p className="text-xs text-slate-500">Motivo: {r.reason}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
