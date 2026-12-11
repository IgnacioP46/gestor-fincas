import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { card } from "@/components/ui";

// Punto de entrada a las cuentas: lista de comunidades con su nº de recibos.
export default async function ReceiptsIndex() {
  const communities = await prisma.community.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { receipts: true } } },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Cuentas</h1>
      <p className="text-sm text-slate-500">
        Elige una comunidad para ver o subir sus recibos.
      </p>

      {communities.length === 0 ? (
        <p className="text-sm text-slate-500">Todavía no hay comunidades.</p>
      ) : (
        <div className={`${card} divide-y`}>
          {communities.map((c) => (
            <Link
              key={c.id}
              href={`/admin/communities/${c.id}/receipts`}
              className="flex items-center justify-between px-4 py-3 hover:bg-slate-50"
            >
              <span className="font-medium">{c.name}</span>
              <span className="text-sm text-slate-500">
                {c._count.receipts} recibos
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
