// Registro de seguridad: quién hizo qué y desde dónde. Solo super administradores.
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireSuperOrRedirect } from "@/lib/super";
import { card, input, btnPrimary, btnSecondary } from "@/components/ui";

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ accion?: string; q?: string }>;
}) {
  await requireSuperOrRedirect();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const accion = sp.accion ?? "";

  const [rows, actions] = await Promise.all([
    prisma.auditLog.findMany({
      where: {
        ...(accion ? { action: accion } : {}),
        ...(q
          ? {
              OR: [
                { email: { contains: q, mode: "insensitive" } },
                { ip: { contains: q } },
                { target: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { at: "desc" },
      take: 300,
    }),
    prisma.auditLog.groupBy({
      by: ["action"],
      _count: { _all: true },
      orderBy: { action: "asc" },
    }),
  ]);

  const bad = (a: string) => /FAIL|LOCK|DENIED/.test(a);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">
        Seguridad: registro de actividad
      </h1>

      <form className={`${card} grid gap-3 p-4 sm:grid-cols-4`}>
        <input
          name="q"
          defaultValue={q}
          placeholder="Correo, IP o dato…"
          className={`${input} sm:col-span-2`}
        />
        <select name="accion" defaultValue={accion} className={input}>
          <option value="">Todas las acciones</option>
          {actions.map((a) => (
            <option key={a.action} value={a.action}>
              {a.action} ({a._count._all})
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <button className={btnPrimary}>Filtrar</button>
          {(q || accion) && (
            <Link href="/admin/audit" className={btnSecondary}>
              Limpiar
            </Link>
          )}
        </div>
      </form>

      <section className={`${card} overflow-x-auto p-4`}>
        {rows.length === 0 ? (
          <p className="text-sm text-slate-500">No hay registros.</p>
        ) : (
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="border-b text-xs text-slate-500">
              <tr>
                <th className="py-2 pr-3">Fecha</th>
                <th className="pr-3">Usuario</th>
                <th className="pr-3">Acción</th>
                <th className="pr-3">Detalle</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="whitespace-nowrap py-2 pr-3">
                    {r.at.toLocaleString("es-ES", {
                      timeZone: "Europe/Madrid",
                    })}
                  </td>
                  <td className="pr-3">{r.email ?? "—"}</td>
                  <td className="pr-3">
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-medium ${bad(r.action) ? "bg-red-100 text-red-800" : "bg-slate-100 text-slate-700"}`}
                    >
                      {r.action}
                    </span>
                  </td>
                  <td className="pr-3 text-slate-600">
                    {[r.target, r.detail].filter(Boolean).join(" · ") || "—"}
                  </td>
                  <td className="text-slate-500">{r.ip ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="pt-3 text-xs text-slate-400">
          Se muestran los últimos 300 registros.
        </p>
      </section>
    </div>
  );
}
