// Tabla de cuentas de una obra: presupuesto, pagos, lo que queda por pagar y notas.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import ConfirmButton from "@/components/ConfirmButton";
import { card, input, btnPrimary, btnSecondary } from "@/components/ui";
import { formatEuros, centsToInput } from "@/lib/work-labels";
import { formatDate } from "@/lib/inspections";
import { todayKey } from "@/lib/surveys";
import { adminLabel } from "@/lib/admin-tasks";
import {
  setWorkBudget,
  addPayment,
  deletePayment,
  addWorkNote,
  deleteWorkNote,
} from "./actions";

export default async function WorkAccountsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  await requireAdminOrRedirect();
  const { id } = await params;
  const sp = await searchParams;

  const work = await prisma.work.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      amountCents: true,
      community: { select: { name: true } },
      payments: { orderBy: [{ date: "asc" }, { createdAt: "asc" }] },
      workNotes: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!work) notFound();

  const budget = work.amountCents; // null = sin presupuesto
  const paid = work.payments.reduce((s, p) => s + p.amountCents, 0);
  const remaining = budget == null ? null : budget - paid;

  // Lo que queda tras cada pago, en orden de fecha
  const rows = work.payments.map((p, i) => {
    // saldo acumulado hasta este pago
    const acc = work.payments
      .slice(0, i + 1)
      .reduce((sum, x) => sum + x.amountCents, 0);
    return { ...p, left: budget == null ? null : budget - acc };
  });

  const remainingCls =
    remaining == null
      ? ""
      : remaining < 0
        ? "text-red-600"
        : remaining === 0
          ? "text-green-600"
          : "text-amber-600";

  return (
    <div className="space-y-4">
      <Link
        href={`/admin/works/${id}`}
        className="text-sm text-indigo-600 hover:underline"
      >
        ← {work.title}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Cuentas de la obra</h1>
          <p className="text-sm text-slate-500">
            {work.title} · {work.community.name}
          </p>
        </div>
        <div className="flex gap-2">
          <a href={`/api/works/${id}/accounts/pdf`} className={btnSecondary}>
            Descargar PDF
          </a>
          <a href={`/api/works/${id}/accounts/xlsx`} className={btnSecondary}>
            Descargar Excel
          </a>
        </div>
      </div>

      {sp.error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {sp.error}
        </p>
      )}
      {sp.saved && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          Guardado.
        </p>
      )}

      {/* Resumen */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className={`${card} p-4`}>
          <p className="text-xs text-slate-500">Presupuesto</p>
          <p className="text-2xl font-semibold">
            {budget == null ? "Sin presupuesto" : formatEuros(budget)}
          </p>
        </div>
        <div className={`${card} p-4`}>
          <p className="text-xs text-slate-500">
            Pagado ({work.payments.length} pagos)
          </p>
          <p className="text-2xl font-semibold">{formatEuros(paid)}</p>
        </div>
        <div className={`${card} p-4`}>
          <p className="text-xs text-slate-500">Restante por pagar</p>
          <p className={`text-2xl font-semibold ${remainingCls}`}>
            {remaining == null ? "—" : formatEuros(remaining)}
          </p>
          {remaining != null && remaining < 0 && (
            <p className="text-xs text-red-600">
              Se ha pagado más que el presupuesto.
            </p>
          )}
        </div>
      </div>

      {/* Presupuesto */}
      <form
        action={setWorkBudget.bind(null, id)}
        className={`${card} flex flex-wrap items-end gap-3 p-4`}
      >
        <label className="space-y-1">
          <span className="text-sm">Presupuesto de la obra (€)</span>
          <input
            name="budget"
            defaultValue={centsToInput(budget)}
            inputMode="decimal"
            placeholder="12500,00"
            className={input}
          />
        </label>
        <button className={btnPrimary}>Guardar presupuesto</button>
      </form>

      {/* Tabla de pagos */}
      <section className={`${card} overflow-x-auto`}>
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-slate-50 text-slate-600">
            <tr>
              <th className="p-3">Fecha</th>
              <th className="p-3">Concepto</th>
              <th className="p-3 text-right">Pago</th>
              <th className="p-3 text-right">Queda por pagar</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            <tr className="border-b bg-slate-50/50">
              <td className="p-3 text-slate-500" colSpan={3}>
                Presupuesto inicial
              </td>
              <td className="p-3 text-right font-medium">
                {budget == null ? "—" : formatEuros(budget)}
              </td>
              <td />
            </tr>
            {rows.length === 0 && (
              <tr>
                <td className="p-3 text-slate-500" colSpan={5}>
                  Todavía no hay pagos.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="border-b last:border-0">
                <td className="p-3">{formatDate(r.date)}</td>
                <td className="p-3">{r.concept ?? "—"}</td>
                <td className="p-3 text-right">
                  − {formatEuros(r.amountCents)}
                </td>
                <td
                  className={`p-3 text-right font-medium ${r.left != null && r.left < 0 ? "text-red-600" : ""}`}
                >
                  {r.left == null ? "—" : formatEuros(r.left)}
                </td>
                <td className="p-3 text-right">
                  <form action={deletePayment.bind(null, id, r.id)}>
                    <ConfirmButton
                      message="¿Borrar este pago?"
                      className="text-red-700 underline"
                    >
                      Borrar
                    </ConfirmButton>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t bg-slate-50 font-medium">
            <tr>
              <td className="p-3" colSpan={2}>
                Totales
              </td>
              <td className="p-3 text-right">{formatEuros(paid)}</td>
              <td className={`p-3 text-right ${remainingCls}`}>
                {remaining == null ? "—" : formatEuros(remaining)}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </section>

      {/* Nuevo pago */}
      <form
        action={addPayment.bind(null, id)}
        className={`${card} grid items-end gap-3 p-4 sm:grid-cols-4`}
      >
        <label className="space-y-1">
          <span className="text-sm">Fecha del pago</span>
          <input
            type="date"
            name="date"
            defaultValue={todayKey()}
            required
            className={input}
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm">Importe (€)</span>
          <input
            name="amount"
            required
            inputMode="decimal"
            placeholder="3000,00"
            className={input}
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm">Concepto (opcional)</span>
          <input
            name="concept"
            maxLength={200}
            placeholder="1.º plazo, factura 23..."
            className={input}
          />
        </label>
        <button className={btnPrimary}>Añadir pago</button>
      </form>

      {/* Notas */}
      <section className={`${card} space-y-3 p-6`}>
        <h2 className="font-medium">Notas</h2>
        <form action={addWorkNote.bind(null, id)} className="space-y-2">
          <textarea
            name="text"
            required
            rows={3}
            maxLength={2000}
            placeholder="Anotación sobre la obra, acuerdos con la empresa..."
            className={input}
          />
          <button className={btnPrimary}>Añadir nota</button>
        </form>
        {work.workNotes.length === 0 ? (
          <p className="text-sm text-slate-500">Sin notas.</p>
        ) : (
          <ul className="divide-y text-sm">
            {work.workNotes.map((n) => (
              <li key={n.id} className="space-y-1 py-3">
                <p className="whitespace-pre-line">{n.text}</p>
                <p className="flex items-center gap-3 text-xs text-slate-500">
                  {n.authorEmail ? adminLabel(n.authorEmail) : "—"} ·{" "}
                  {n.createdAt.toLocaleString("es-ES", {
                    dateStyle: "short",
                    timeStyle: "short",
                    timeZone: "Europe/Madrid",
                  })}
                  <form action={deleteWorkNote.bind(null, id, n.id)}>
                    <ConfirmButton
                      message="¿Borrar esta nota?"
                      className="text-red-700 underline"
                    >
                      Borrar
                    </ConfirmButton>
                  </form>
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
