// Detalle de una devolución: revisar lo que se leyó del recibo, editar y borrar.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import ConfirmButton from "@/components/ConfirmButton";
import { card, btnDanger } from "@/components/ui";
import { formatEuros, centsToInput } from "@/lib/work-labels";
import { toDateInput } from "@/lib/inspections";
import { loadReturnOptions } from "@/lib/returns";
import {
  RETURN_STATUS_LABELS,
  type ReturnStatus,
  type ReturnVisibility,
} from "@/lib/return-labels";
import ReturnForm from "../ReturnForm";
import { updateReturn, deleteReturn } from "../actions";

export default async function ReturnDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; returnId: string }>;
  searchParams: Promise<{ nueva?: string; avisos?: string; guardado?: string }>;
}) {
  await requireAdminOrRedirect();
  const { id, returnId } = await params;
  const sp = await searchParams;

  const r = await prisma.bankReturn.findFirst({
    where: { id: returnId, communityId: id },
  });
  if (!r) notFound();
  const opts = await loadReturnOptions(id);
  const st =
    RETURN_STATUS_LABELS[r.status as ReturnStatus] ??
    RETURN_STATUS_LABELS.PENDING;

  return (
    <div className="space-y-4">
      <Link
        href={`/admin/communities/${id}/returns`}
        className="text-sm text-indigo-600 hover:underline"
      >
        ← Devoluciones
      </Link>

      {sp.nueva && (
        <div className="rounded-lg bg-indigo-50 p-3 text-sm text-indigo-900">
          Recibo leído y guardado. Revisa los datos, elige quién puede verla y
          cambia el estado si hace falta.
        </div>
      )}
      {sp.avisos && (
        <p
          role="alert"
          className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
        >
          ⚠ {sp.avisos}
        </p>
      )}
      {sp.guardado && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          Cambios guardados.
        </p>
      )}

      <div className={`${card} space-y-3 p-6`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">
              {r.debtorName ?? "Devolución"}
            </h1>
            <p className="text-sm text-slate-500">
              Total: <b>{formatEuros(r.amountCents + r.feeCents)}</b> (
              {formatEuros(r.amountCents)} + {formatEuros(r.feeCents)} de
              gastos)
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-sm font-medium ${st.cls}`}
          >
            {st.label}
          </span>
        </div>
        {r.docPath && (
          <p className="text-sm">
            Recibo del banco (cifrado):{" "}
            <a
              href={`/api/returns/${r.id}/file`}
              target="_blank"
              className="underline"
            >
              {r.docName ?? "Ver recibo"}
            </a>
          </p>
        )}
      </div>

      <section className={`${card} space-y-4 p-6`}>
        <h2 className="font-medium">Editar</h2>
        <ReturnForm
          action={updateReturn.bind(null, r.id)}
          owners={opts.owners}
          units={opts.units}
          columns={opts.columns}
          submitLabel="Guardar cambios"
          defaults={{
            date: toDateInput(r.date),
            debtorName: r.debtorName ?? "",
            concept: r.concept ?? "",
            area: r.area ?? "",
            amount: centsToInput(r.amountCents),
            fee: r.feeCents ? centsToInput(r.feeCents) : "",
            reason: r.reason ?? "",
            status: r.status as ReturnStatus,
            visibility: r.visibility as ReturnVisibility,
            ownerId: r.ownerId ?? "",
            unitId: r.unitId ?? "",
            notes: r.notes ?? "",
            extra: (r.extra ?? {}) as Record<string, string>,
          }}
        />
      </section>

      <form action={deleteReturn.bind(null, r.id)}>
        <ConfirmButton
          message="¿Eliminar esta devolución y su recibo? No se puede deshacer."
          className={btnDanger}
        >
          Eliminar devolución
        </ConfirmButton>
      </form>
    </div>
  );
}
