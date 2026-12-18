// Resumen económico de una obra para la ficha: presupuesto, pagado y restante (enlazan a la tabla).
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatEuros } from "@/lib/work-labels";

export default async function WorkBudgetSummary({
  workId,
  budgetCents,
}: {
  workId: string;
  budgetCents: number | null;
}) {
  const agg = await prisma.workPayment.aggregate({
    where: { workId },
    _sum: { amountCents: true },
  });
  const paid = agg._sum.amountCents ?? 0;
  const remaining = budgetCents == null ? null : budgetCents - paid;
  const href = `/admin/works/${workId}/accounts`;
  const remCls =
    remaining == null
      ? ""
      : remaining < 0
        ? "text-red-600"
        : remaining === 0
          ? "text-green-600"
          : "text-amber-600";

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
      <Link href={href} className="hover:underline">
        Presupuesto:{" "}
        <b>
          {budgetCents == null ? "sin presupuesto" : formatEuros(budgetCents)}
        </b>
      </Link>
      <span>
        Pagado: <b>{formatEuros(paid)}</b>
      </span>
      <Link href={href} className="hover:underline">
        Restante:{" "}
        <b className={remCls}>
          {remaining == null ? "—" : formatEuros(remaining)}
        </b>
      </Link>
      <Link
        href={href}
        className="rounded-lg border border-indigo-300 px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
      >
        Ver tabla de cuentas
      </Link>
    </div>
  );
}
