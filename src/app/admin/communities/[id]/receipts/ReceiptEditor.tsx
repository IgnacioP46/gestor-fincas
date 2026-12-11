"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { formatEUR, parseAmount } from "@/lib/money";

// extra[k] es el valor de la columna extra número k
type Row = { date: string; concept: string; amount: string; extra: string[] };

const input =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";
const cell =
  "w-full min-w-28 border border-slate-200 bg-white px-2 py-1 text-sm text-slate-900";

export default function ReceiptEditor({
  action,
  initial,
  sections,
  units,
  visibilities,
}: {
  action: (formData: FormData) => void | Promise<void>;
  initial: {
    sectionId: string;
    visibility: string;
    unitId: string;
    extraColumns: string[];
    rows: Row[];
  };
  sections: { id: string; name: string }[];
  units: { id: string; label: string }[];
  visibilities: { value: string; label: string }[];
}) {
  const [extraColumns, setExtraColumns] = useState<string[]>(
    initial.extraColumns,
  );
  const [rows, setRows] = useState<Row[]>(initial.rows);

  // Edita una celda básica (fecha, concepto o importe)
  const setBasic = (i: number, k: "date" | "concept" | "amount", v: string) =>
    setRows((p) => p.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  // Edita una celda de columna extra
  const setExtra = (i: number, c: number, v: string) =>
    setRows((p) =>
      p.map((r, j) =>
        j === i ? { ...r, extra: r.extra.map((x, k) => (k === c ? v : x)) } : r,
      ),
    );

  // Añade una columna: nueva cabecera y una celda vacía en cada fila
  const addColumn = () => {
    setExtraColumns((p) => [...p, `Columna ${p.length + 1}`]);
    setRows((p) => p.map((r) => ({ ...r, extra: [...r.extra, ""] })));
  };

  // Elimina una columna y sus valores en todas las filas
  const removeColumn = (c: number) => {
    setExtraColumns((p) => p.filter((_, k) => k !== c));
    setRows((p) =>
      p.map((r) => ({ ...r, extra: r.extra.filter((_, k) => k !== c) })),
    );
  };

  const total = rows.reduce((a, r) => a + (parseAmount(r.amount) ?? 0), 0);

  return (
    <form action={action} className="space-y-4">
      {/* Sección, visibilidad y piso */}
      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 md:grid-cols-3">
        <label className="space-y-1">
          <span className="text-sm">Sección</span>
          <select
            name="sectionId"
            defaultValue={initial.sectionId}
            className={input}
          >
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-sm">Quién puede verlo</span>
          <select
            name="visibility"
            defaultValue={initial.visibility}
            className={input}
          >
            {visibilities.map((v) => (
              <option key={v.value} value={v.value}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-sm">Piso (si es de un piso)</span>
          <select name="unitId" defaultValue={initial.unitId} className={input}>
            <option value="">— Ninguno —</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Los datos de la tabla viajan como JSON en un campo oculto */}
      <input
        type="hidden"
        name="data"
        value={JSON.stringify({ extraColumns, rows })}
      />

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-4">
        <table className="border-collapse text-sm">
          <thead>
            <tr className="bg-slate-100 text-left">
              <th className="border border-slate-200 px-2 py-1">
                Fecha del recibo
              </th>
              <th className="border border-slate-200 px-2 py-1">Concepto</th>
              <th className="border border-slate-200 px-2 py-1 text-right">
                Importe (€)
              </th>
              {/* Cabeceras de columnas extra: editables y eliminables */}
              {extraColumns.map((name, c) => (
                <th key={c} className="border border-slate-200 p-0 align-top">
                  <input
                    value={name}
                    maxLength={100}
                    onChange={(e) =>
                      setExtraColumns((p) =>
                        p.map((x, k) => (k === c ? e.target.value : x)),
                      )
                    }
                    className={`${cell} bg-slate-100 font-semibold`}
                    aria-label={`Nombre de la columna ${c + 1}`}
                  />
                  <button
                    type="button"
                    onClick={() => removeColumn(c)}
                    className="px-2 text-xs font-normal text-red-600 hover:underline"
                  >
                    Quitar columna
                  </button>
                </th>
              ))}
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td className="p-0">
                  <input
                    type="date"
                    value={r.date}
                    onChange={(e) => setBasic(i, "date", e.target.value)}
                    className={cell}
                  />
                </td>
                <td className="p-0">
                  <input
                    value={r.concept}
                    maxLength={200}
                    onChange={(e) => setBasic(i, "concept", e.target.value)}
                    className={`${cell} min-w-48`}
                  />
                </td>
                <td className="p-0">
                  <input
                    value={r.amount}
                    inputMode="decimal"
                    placeholder="0,00"
                    onChange={(e) => setBasic(i, "amount", e.target.value)}
                    className={`${cell} text-right`}
                  />
                </td>
                {extraColumns.map((_, c) => (
                  <td key={c} className="p-0">
                    <input
                      value={r.extra[c] ?? ""}
                      maxLength={500}
                      onChange={(e) => setExtra(i, c, e.target.value)}
                      className={cell}
                    />
                  </td>
                ))}
                <td className="pl-2">
                  <button
                    type="button"
                    onClick={() => setRows((p) => p.filter((_, j) => j !== i))}
                    className="text-slate-500 hover:text-red-600"
                    aria-label="Quitar fila"
                  >
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-slate-50 font-semibold">
              <td colSpan={2} className="border border-slate-200 px-2 py-1">
                Total
              </td>
              <td className="border border-slate-200 px-2 py-1 text-right">
                {formatEUR(total)}
              </td>
              <td colSpan={extraColumns.length + 1} />
            </tr>
          </tfoot>
        </table>

        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() =>
              setRows((p) => [
                ...p,
                {
                  date: "",
                  concept: "",
                  amount: "",
                  extra: extraColumns.map(() => ""),
                },
              ])
            }
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1 text-sm hover:bg-slate-50"
          >
            <Plus size={14} /> Fila
          </button>
          <button
            type="button"
            onClick={addColumn}
            disabled={extraColumns.length >= 100}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1 text-sm hover:bg-slate-50 disabled:opacity-50"
          >
            <Plus size={14} /> Columna
          </button>
        </div>
      </div>

      <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
        Guardar cambios
      </button>
    </form>
  );
}
