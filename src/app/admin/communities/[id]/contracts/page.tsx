// Contratos de una comunidad: botón de añadir y lista con nombre, precio, fechas y estado.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { card, btnPrimary } from "@/components/ui";
import { formatEuros } from "@/lib/work-labels";
import { formatDate } from "@/lib/inspections";
import { contractStatus } from "@/lib/contracts";

export default async function ContractsPage({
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

  // Los que antes vencen, primero; los indefinidos al final
  const contracts = await prisma.contract.findMany({
    where: { communityId: id },
    orderBy: [{ endDate: { sort: "asc", nulls: "last" } }, { name: "asc" }],
    include: { _count: { select: { documents: true } } },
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
        <h1 className="text-2xl font-semibold">Contratos · {community.name}</h1>
        <Link
          href={`/admin/communities/${id}/contracts/new`}
          className={btnPrimary}
        >
          Añadir nuevo contrato
        </Link>
      </div>

      {sp.saved && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          Contrato guardado.
        </p>
      )}

      {contracts.length === 0 ? (
        <p className="text-sm text-slate-500">
          Todavía no hay contratos en esta comunidad.
        </p>
      ) : (
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-slate-50 text-slate-600">
              <tr>
                <th className="p-3">Nombre</th>
                <th className="p-3">Precio</th>
                <th className="p-3">Inicio</th>
                <th className="p-3">Fin</th>
                <th className="p-3">Estado</th>
                <th className="p-3">Docs</th>
              </tr>
            </thead>
            <tbody>
              {contracts.map((c) => {
                const st = contractStatus(c.endDate);
                return (
                  <tr
                    key={c.id}
                    className="border-b last:border-0 hover:bg-slate-50"
                  >
                    <td className="p-3 font-medium">
                      <Link
                        href={`/admin/communities/${id}/contracts/${c.id}`}
                        className="underline"
                      >
                        {c.name}
                      </Link>
                    </td>
                    <td className="p-3">{formatEuros(c.priceCents)}</td>
                    <td className="p-3">{formatDate(c.startDate)}</td>
                    <td className="p-3">{formatDate(c.endDate)}</td>
                    <td className="p-3">
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-medium ${st.cls}`}
                      >
                        {st.label}
                      </span>
                    </td>
                    <td className="p-3 text-slate-500">{c._count.documents}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
