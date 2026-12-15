// Panel general de inspecciones: vista rápida de todas las comunidades.
import Link from "next/link";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import {
  ensureDefaultTypes,
  formatDate,
  inspectionStatus,
} from "@/lib/inspections";
import { createType, deleteType } from "./actions";
import { getAlertRows } from "@/lib/inspection-alerts";
import ConfirmSubmit from "./ConfirmSubmit";

const field = "rounded border border-gray-300 px-3 py-2 text-sm";
const btn =
  "rounded bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800";

export default async function InspectionsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; msg?: string; type?: string }>;
}) {
  await requireAdminOrRedirect();
  const sp = await searchParams;
  const types = await ensureDefaultTypes();
  const pendingAlerts = (await getAlertRows()).filter(
    (r) => r.state === "PENDING",
  ).length;

  const [inspections, communities] = await Promise.all([
    prisma.inspection.findMany({
      where: sp.type ? { typeId: sp.type } : undefined,
      include: { community: true, type: true, supplier: true },
      orderBy: { nextDate: { sort: "asc", nulls: "last" } }, // las más urgentes primero
    }),
    prisma.community.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        _count: { select: { inspections: true } },
      },
    }),
  ]);

  // Resumen superior
  const days = inspections.map((i) => inspectionStatus(i.nextDate).days);
  const overdue = days.filter((d) => d !== null && d < 0).length;
  const in30 = days.filter((d) => d !== null && d >= 0 && d <= 30).length;
  const in90 = days.filter((d) => d !== null && d > 30 && d <= 91).length;
  const noDate = days.filter((d) => d === null).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Inspecciones</h1>
        <Link href="/admin/inspections/avisos" className={btn}>
          Avisos{pendingAlerts > 0 ? ` (${pendingAlerts} pendientes)` : ""}
        </Link>
      </div>

      {sp.error && (
        <p className="rounded bg-red-50 p-3 text-sm text-red-800">{sp.error}</p>
      )}
      {sp.msg && (
        <p className="rounded bg-green-50 p-3 text-sm text-green-800">
          {sp.msg}
        </p>
      )}

      {/* Resumen */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded border bg-red-50 p-3">
          <p className="text-2xl font-semibold text-red-800">{overdue}</p>
          <p className="text-sm text-red-800">Vencidas</p>
        </div>
        <div className="rounded border bg-orange-50 p-3">
          <p className="text-2xl font-semibold text-orange-800">{in30}</p>
          <p className="text-sm text-orange-800">En menos de 1 mes</p>
        </div>
        <div className="rounded border bg-amber-50 p-3">
          <p className="text-2xl font-semibold text-amber-800">{in90}</p>
          <p className="text-sm text-amber-800">En 1-3 meses</p>
        </div>
        <div className="rounded border bg-slate-50 p-3">
          <p className="text-2xl font-semibold text-slate-700">{noDate}</p>
          <p className="text-sm text-slate-700">Sin fecha</p>
        </div>
      </div>

      {/* Filtro por tipo */}
      <div className="flex flex-wrap gap-2 text-sm">
        <Link
          href="/admin/inspections"
          className={`rounded-full border px-3 py-1 ${!sp.type ? "bg-sky-700 text-white" : "bg-white"}`}
        >
          Todas
        </Link>
        {types.map((t) => (
          <Link
            key={t.id}
            href={`/admin/inspections?type=${t.id}`}
            className={`rounded-full border px-3 py-1 ${sp.type === t.id ? "bg-sky-700 text-white" : "bg-white"}`}
          >
            {t.name}
          </Link>
        ))}
      </div>

      {/* Listado ordenado por fecha */}
      <div className="overflow-x-auto rounded border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-gray-50 text-gray-600">
            <tr>
              <th className="p-3">Comunidad</th>
              <th className="p-3">Inspección</th>
              <th className="p-3">Última</th>
              <th className="p-3">Siguiente</th>
              <th className="p-3">Estado</th>
              <th className="p-3">Empresa</th>
            </tr>
          </thead>
          <tbody>
            {inspections.length === 0 && (
              <tr>
                <td colSpan={6} className="p-4 text-gray-500">
                  Aún no hay inspecciones. Entra en una comunidad (abajo) para
                  activar sus inspecciones.
                </td>
              </tr>
            )}
            {inspections.map((i) => {
              const st = inspectionStatus(i.nextDate);
              const s = i.supplier;
              return (
                <tr key={i.id} className="border-b align-top">
                  <td className="p-3">
                    <Link
                      href={`/admin/inspections/${i.communityId}`}
                      className="font-medium underline"
                    >
                      {i.community.name}
                    </Link>
                  </td>
                  <td className="p-3">{i.type.name}</td>
                  <td className="p-3">{formatDate(i.lastDate)}</td>
                  <td className="p-3 font-medium">{formatDate(i.nextDate)}</td>
                  <td className="p-3">
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-medium ${st.cls}`}
                    >
                      {st.label}
                    </span>
                  </td>
                  <td className="p-3">
                    {s ? (
                      <div className="space-y-0.5">
                        <p className="font-medium">{s.name}</p>
                        {s.phones[0] && (
                          <a
                            className="block underline"
                            href={`tel:${s.phones[0]}`}
                          >
                            {s.phones[0]}
                          </a>
                        )}
                        {s.emails[0] && (
                          <a
                            className="block underline"
                            href={`mailto:${s.emails[0]}`}
                          >
                            {s.emails[0]}
                          </a>
                        )}
                      </div>
                    ) : (
                      <span className="text-red-700">Sin empresa asignada</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Acceso por comunidad */}
      <section className="space-y-2">
        <h2 className="font-semibold">Gestionar por comunidad</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {communities.map((c) => (
            <Link
              key={c.id}
              href={`/admin/inspections/${c.id}`}
              className="flex items-center justify-between rounded border bg-white p-3 hover:bg-gray-50"
            >
              <span className="font-medium">{c.name}</span>
              <span className="text-sm text-gray-500">
                {c._count.inspections} inspección(es)
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Tipos de inspección */}
      <section className="space-y-3 rounded border bg-white p-4">
        <h2 className="font-semibold">Tipos de inspección</h2>
        <ul className="divide-y text-sm">
          {types.map((t) => (
            <li key={t.id} className="flex items-center justify-between py-2">
              <span>
                {t.name}
                {t.intervalMonths ? (
                  <span className="text-gray-500">
                    {" "}
                    · cada {t.intervalMonths} meses
                  </span>
                ) : null}
              </span>
              <form action={deleteType.bind(null, t.id)}>
                <ConfirmSubmit
                  message={`¿Borrar el tipo "${t.name}"?`}
                  className="text-red-700 underline"
                >
                  Borrar
                </ConfirmSubmit>
              </form>
            </li>
          ))}
        </ul>
        <form action={createType} className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            Nuevo tipo
            <input
              name="name"
              required
              placeholder="Ej.: Ascensor, Instalación de gas..."
              className={`${field} block w-72`}
            />
          </label>
          <label className="text-sm">
            Cada (meses, opcional)
            <input
              name="intervalMonths"
              inputMode="numeric"
              placeholder="120"
              className={`${field} block w-40`}
            />
          </label>
          <button className={btn}>Añadir tipo</button>
        </form>
        <p className="text-xs text-gray-500">
          Si indicas la periodicidad, al guardar la última inspección la
          siguiente se calcula sola.
        </p>
      </section>
    </div>
  );
}
