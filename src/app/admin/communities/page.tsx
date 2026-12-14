import Link from "next/link";
import { prisma } from "@/lib/prisma";

export default async function CommunitiesPage() {
  const communities = await prisma.community.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { units: true } } },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Comunidades</h1>
        <Link
          href="/admin/communities/new"
          className="bg-black text-white rounded-lg px-4 py-2 text-sm"
        >
          Nueva comunidad
        </Link>
        <Link
          href="/admin/communities/import"
          className="rounded border px-4 py-2 text-sm"
        >
          Importar desde fichero
        </Link>
      </div>

      {communities.length === 0 ? (
        <p className="text-gray-500">Todavía no hay comunidades.</p>
      ) : (
        <div className="bg-white rounded-xl shadow divide-y">
          {communities.map((c) => (
            <Link
              key={c.id}
              href={`/admin/communities/${c.id}`}
              className="flex items-center justify-between px-4 py-3 hover:bg-gray-50"
            >
              <div>
                <p className="font-medium">{c.name}</p>
                <p className="text-sm text-gray-500">
                  {c.code} · {c.street} {c.number}, {c.postalCode}
                </p>
              </div>
              <span className="text-sm text-gray-500">
                {c._count.units} pisos
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
