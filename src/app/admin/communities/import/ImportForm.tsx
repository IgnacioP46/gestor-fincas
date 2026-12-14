"use client";
// Pantalla en dos pasos: subir fichero -> vista previa editable -> crear comunidad.
import { useActionState } from "react";
import {
  previewImport,
  confirmImport,
  type PreviewState,
  type ConfirmState,
} from "./actions";
import { unitLabel } from "@/lib/units";

const field = "w-full rounded border border-gray-300 px-3 py-2 text-sm";
const btn =
  "rounded bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-50";

export default function ImportForm() {
  const [preview, previewAction, previewing] = useActionState<
    PreviewState,
    FormData
  >(previewImport, {});
  const [confirm, confirmAction, creating] = useActionState<
    ConfirmState,
    FormData
  >(confirmImport, {});
  const d = preview.data;

  return (
    <div className="space-y-6">
      {/* Paso 1: subir el fichero */}
      <form
        action={previewAction}
        className="space-y-3 rounded border bg-white p-4"
      >
        <p className="text-sm text-gray-700">
          Sube el <b>Listado de propietarios</b> en formato CSV, PDF, XLS o
          XLSX. Verás una vista previa antes de crear nada.
        </p>
        <input
          type="file"
          name="file"
          accept=".csv,.pdf,.xls,.xlsx"
          required
          className="block text-sm"
        />
        <button className={btn} disabled={previewing}>
          {previewing ? "Leyendo…" : "Leer fichero"}
        </button>
        {preview.error && (
          <p className="text-sm text-red-700">{preview.error}</p>
        )}
      </form>

      {/* Paso 2: vista previa + confirmación */}
      {d && (
        <form
          action={confirmAction}
          className="space-y-4 rounded border bg-white p-4"
        >
          <h2 className="font-semibold">Vista previa: {d.name}</h2>

          {preview.exists && (
            <p className="rounded bg-red-50 p-3 text-sm text-red-800">
              Ya existe una comunidad con el código {d.code}. Cambia el código o
              no la importes.
            </p>
          )}
          <ul className="list-disc space-y-1 pl-5 text-sm text-amber-800">
            {d.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>

          {/* Datos de la comunidad (editables antes de crear) */}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              Código
              <input name="code" defaultValue={d.code} className={field} />
            </label>
            <label className="text-sm">
              Nombre
              <input name="name" defaultValue={d.name} className={field} />
            </label>
            <label className="text-sm">
              CIF (provisional)
              <input name="cif" defaultValue={d.cif} className={field} />
            </label>
            <label className="text-sm">
              Código postal
              <input
                name="postalCode"
                defaultValue={d.postalCode}
                className={field}
              />
            </label>
            <label className="text-sm">
              Calle
              <input name="street" defaultValue={d.street} className={field} />
            </label>
            <label className="text-sm">
              Número
              <input name="number" defaultValue={d.number} className={field} />
            </label>
          </div>

          {/* Los pisos y propietarios viajan en un campo oculto; el servidor los vuelve a validar */}
          <input
            type="hidden"
            name="payload"
            value={JSON.stringify({ owners: d.owners, units: d.units })}
          />

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b text-gray-600">
                  <th className="py-1 pr-3">Piso</th>
                  <th className="pr-3">Coef.</th>
                  <th className="pr-3">Propietario</th>
                  <th className="pr-3">DNI/NIF</th>
                  <th className="pr-3">E-mail</th>
                  <th>Teléfono</th>
                </tr>
              </thead>
              <tbody>
                {d.units.map((u, i) => {
                  const o = d.owners.find((x) => x.key === u.ownerKey);
                  return (
                    <tr key={i} className="border-b">
                      <td className="py-1 pr-3 font-medium">
                        {unitLabel(u.floor, u.door)}
                      </td>
                      <td className="pr-3">{u.coefficient}</td>
                      <td className="pr-3">
                        {o?.firstName} {o?.lastName}
                      </td>
                      <td className="pr-3">{o?.dni}</td>
                      <td className="pr-3">{o?.email}</td>
                      <td>{o?.phone}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-gray-500">
            Los propietarios que ya existan (mismo DNI/NIF) se reutilizan. Los
            nombres se separan automáticamente en nombre y apellidos y se pueden
            corregir después.
          </p>

          {confirm.error && (
            <p className="text-sm text-red-700">{confirm.error}</p>
          )}
          <button className={btn} disabled={creating || preview.exists}>
            {creating ? "Creando…" : "Crear comunidad con estos datos"}
          </button>
        </form>
      )}
    </div>
  );
}
