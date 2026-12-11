import Link from "next/link";
import { Download, Pencil } from "lucide-react";
import { card } from "@/components/ui";
import { formatEUR, formatDay } from "@/lib/money";

export type SectionGroup = {
  id: string;
  name: string;
  receipts: {
    id: string;
    createdAt: Date;
    label?: string;
    extraColumns: string[]; // nombres de las columnas extra de este recibo
    entries: {
      id: string;
      date: Date | null;
      concept: string;
      cents: number;
      extra: string[]; // valores, en el orden de extraColumns
    }[];
  }[];
};

const th = "border border-slate-200 px-3 py-2 font-semibold";
const td = "border border-slate-200 px-3 py-1.5";

export default function ReceiptSections({
  groups,
  editBase,
}: {
  groups: SectionGroup[];
  editBase?: string; // si se indica, se muestra el enlace «Editar» (solo admin)
}) {
  if (groups.length === 0)
    return <p className="text-sm text-slate-500">No hay recibos todavía.</p>;

  return (
    <div className="space-y-6">
      {groups.map((g) => {
        const total = g.receipts.reduce(
          (a, r) => a + r.entries.reduce((b, e) => b + e.cents, 0),
          0,
        );
        // Unión de los nombres de columnas extra de todos los recibos de la sección
        const headers = [...new Set(g.receipts.flatMap((r) => r.extraColumns))];

        return (
          <section key={g.id} className={`${card} overflow-hidden`}>
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <h2 className="font-semibold">{g.name}</h2>
              <span className="text-sm text-slate-600">
                Total sección:{" "}
                <strong className="text-slate-900">{formatEUR(total)}</strong>
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-100 text-left">
                    <th className={th}>Subida</th>
                    <th className={th}>Fecha del recibo</th>
                    <th className={th}>Concepto</th>
                    <th className={`${th} text-right`}>Importe</th>
                    {headers.map((h) => (
                      <th key={h} className={th}>
                        {h}
                      </th>
                    ))}
                    <th className={th}>Archivo</th>
                  </tr>
                </thead>
                <tbody>
                  {g.receipts.flatMap((r) =>
                    (r.entries.length ? r.entries : [null]).map((e, i) => (
                      <tr
                        key={`${r.id}-${e?.id ?? "vacio"}`}
                        className="hover:bg-slate-50"
                      >
                        <td className={td}>
                          {r.createdAt.toLocaleDateString("es-ES")}
                        </td>
                        <td className={td}>{e ? formatDay(e.date) : "—"}</td>
                        <td className={td}>{e?.concept ?? "Sin datos"}</td>
                        <td className={`${td} text-right tabular-nums`}>
                          {e ? formatEUR(e.cents) : "—"}
                        </td>
                        {/* Cada columna extra se busca por nombre en este recibo */}
                        {headers.map((h) => {
                          const idx = r.extraColumns.indexOf(h);
                          return (
                            <td key={h} className={td}>
                              {e && idx >= 0 ? (e.extra[idx] ?? "") : ""}
                            </td>
                          );
                        })}
                        <td className={td}>
                          {i === 0 && (
                            <span className="flex items-center gap-3">
                              <a
                                href={`/api/receipts/${r.id}`}
                                target="_blank"
                                className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                              >
                                <Download size={14} /> Ver
                              </a>
                              {editBase && (
                                <Link
                                  href={`${editBase}/${r.id}`}
                                  className="inline-flex items-center gap-1 text-slate-600 hover:underline"
                                >
                                  <Pencil size={14} /> Editar
                                </Link>
                              )}
                              {r.label && (
                                <span className="text-xs text-slate-500">
                                  {r.label}
                                </span>
                              )}
                            </span>
                          )}
                        </td>
                      </tr>
                    )),
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 font-semibold">
                    <td className={td} colSpan={3}>
                      Total {g.name}
                    </td>
                    <td className={`${td} text-right tabular-nums`}>
                      {formatEUR(total)}
                    </td>
                    <td className={td} colSpan={headers.length + 1} />
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}
