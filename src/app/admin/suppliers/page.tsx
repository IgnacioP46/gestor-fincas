import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { card, input, btnPrimary, btnSecondary } from "@/components/ui";

export default async function SuppliersPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    activity?: string;
    communityId?: string;
  }>;
}) {
  const { q = "", activity = "", communityId = "" } = await searchParams;

  // Construye los filtros: todos los indicados deben cumplirse
  const filters: Prisma.SupplierWhereInput[] = [];
  if (q.trim()) {
    const t = q.trim();
    filters.push({
      OR: [
        { name: { contains: t, mode: "insensitive" } },
        { activity: { contains: t, mode: "insensitive" } },
        { agentName: { contains: t, mode: "insensitive" } },
        {
          communities: {
            some: { community: { name: { contains: t, mode: "insensitive" } } },
          },
        },
      ],
    });
  }
  if (activity)
    filters.push({ activity: { equals: activity, mode: "insensitive" } });
  if (communityId) filters.push({ communities: { some: { communityId } } });

  const [suppliers, communities, activityRows] = await Promise.all([
    prisma.supplier.findMany({
      where: filters.length ? { AND: filters } : undefined,
      orderBy: { name: "asc" },
      include: {
        communities: { include: { community: { select: { name: true } } } },
        _count: { select: { reps: true } },
      },
    }),
    prisma.community.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.supplier.findMany({
      distinct: ["activity"],
      select: { activity: true },
      orderBy: { activity: "asc" },
    }),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Proveedores</h1>
        <Link href="/admin/suppliers/new" className={btnPrimary}>
          Nuevo proveedor
        </Link>
      </div>

      {/* Buscador: método GET, así los filtros quedan en la dirección */}
      <form className={`${card} grid gap-3 p-4 md:grid-cols-4`}>
        <input
          name="q"
          defaultValue={q}
          placeholder="Buscar empresa, actividad, agente o comunidad"
          className={`${input} md:col-span-2`}
        />
        <select name="activity" defaultValue={activity} className={input}>
          <option value="">Todas las actividades</option>
          {activityRows.map((a) => (
            <option key={a.activity} value={a.activity}>
              {a.activity}
            </option>
          ))}
        </select>
        <select name="communityId" defaultValue={communityId} className={input}>
          <option value="">Todas las comunidades</option>
          {communities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="flex gap-2 md:col-span-4">
          <button className={btnPrimary}>Buscar</button>
          <Link href="/admin/suppliers" className={btnSecondary}>
            Limpiar
          </Link>
        </div>
      </form>

      {suppliers.length === 0 ? (
        <p className="text-sm text-slate-500">
          No hay proveedores con esos criterios.
        </p>
      ) : (
        <div className={`${card} divide-y`}>
          {suppliers.map((s) => (
            <Link
              key={s.id}
              href={`/admin/suppliers/${s.id}`}
              className="block px-4 py-3 hover:bg-slate-50"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="font-medium">{s.name}</p>
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs text-indigo-700">
                  {s.activity}
                </span>
              </div>
              <p className="text-sm text-slate-500">
                {s.phones[0] ?? "Sin teléfono"} · {s.emails[0] ?? "Sin correo"}{" "}
                · {s._count.reps} comerciales
              </p>
              <p className="text-xs text-slate-500">
                {s.communities.length === 0
                  ? "Sin comunidades asignadas"
                  : s.communities.map((c) => c.community.name).join(", ")}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
