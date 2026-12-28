"use client";

import { useState } from "react";

const input = "w-full border rounded-lg px-3 py-2";
const cell = "border px-2 py-1 text-sm w-full min-w-28 bg-transparent";

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  initial: {
    title: string;
    year: string;
    visibility: string;
    unitId: string;
    columns: string[];
    rows: string[][];
  };
  units: { id: string; label: string }[];
  visibilities: { value: string; label: string }[];
};

export default function SheetEditor({
  action,
  initial,
  units,
  visibilities,
}: Props) {
  const [columns, setColumns] = useState(initial.columns);
  const [rows, setRows] = useState(initial.rows);

  const setCell = (r: number, c: number, v: string) =>
    setRows((prev) =>
      prev.map((row, i) =>
        i === r ? row.map((x, j) => (j === c ? v : x)) : row,
      ),
    );
  const setHead = (c: number, v: string) =>
    setColumns((prev) => prev.map((x, j) => (j === c ? v : x)));
  const addRow = () => setRows((p) => [...p, columns.map(() => "")]);
  const addCol = () => {
    setColumns((p) => [...p, `Columna ${p.length + 1}`]);
    setRows((p) => p.map((r) => [...r, ""]));
  };
  const delRow = (r: number) => setRows((p) => p.filter((_, i) => i !== r));
  const delCol = (c: number) => {
    if (columns.length <= 1) return;
    setColumns((p) => p.filter((_, j) => j !== c));
    setRows((p) => p.map((r) => r.filter((_, j) => j !== c)));
  };

  return (
    <form action={action} className="space-y-4">
      <div className="bg-white p-6 rounded-xl shadow grid grid-cols-2 gap-4">
        <label className="space-y-1 col-span-2">
          <span className="text-sm">Título</span>
          <input
            name="title"
            defaultValue={initial.title}
            required
            className={input}
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm">Año</span>
          <input
            name="year"
            defaultValue={initial.year}
            inputMode="numeric"
            maxLength={4}
            className={input}
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm">Quién puede verla</span>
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
        <label className="space-y-1 col-span-2">
          <span className="text-sm">
            Piso (obligatorio si es &quot;Solo el propietario de un piso&quot;)
          </span>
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

      <input
        type="hidden"
        name="data"
        value={JSON.stringify({ columns, rows })}
      />

      <div className="bg-white p-4 rounded-xl shadow overflow-x-auto">
        <table className="border-collapse">
          <thead>
            <tr>
              <th />
              {columns.map((c, j) => (
                <th key={j} className="p-0 align-top">
                  <input
                    value={c}
                    onChange={(e) => setHead(j, e.target.value)}
                    className={`${cell} font-semibold bg-gray-100`}
                    aria-label={`Cabecera ${j + 1}`}
                  />
                  <button
                    type="button"
                    onClick={() => delCol(j)}
                    className="text-xs text-red-600 underline"
                  >
                    Quitar columna
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                <td className="pr-2">
                  <button
                    type="button"
                    onClick={() => delRow(i)}
                    className="text-xs text-red-600"
                    title="Quitar fila"
                  >
                    ✕
                  </button>
                </td>
                {row.map((v, j) => (
                  <td key={j} className="p-0">
                    <input
                      value={v}
                      onChange={(e) => setCell(i, j, e.target.value)}
                      className={cell}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex gap-2 mt-3">
          <button
            type="button"
            onClick={addRow}
            className="border rounded-lg px-3 py-1 text-sm"
          >
            + Fila
          </button>
          <button
            type="button"
            onClick={addCol}
            className="border rounded-lg px-3 py-1 text-sm"
          >
            + Columna
          </button>
        </div>
      </div>

      <button className="bg-black text-white rounded-lg px-4 py-2 text-sm">
        Guardar tabla
      </button>
    </form>
  );
}
