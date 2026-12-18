"use client";
// Formulario de contrato (crear y editar). Si el servidor da un error, lo escrito se conserva.
import { useActionState, useState } from "react";
import { card, input, btnPrimary } from "@/components/ui";
import type { ContractFormState } from "./actions";

export type ContractDefaults = {
  name: string;
  price: string; // en euros, p. ej. "1250,50"
  startDate: string; // aaaa-mm-dd
  endDate: string; // aaaa-mm-dd
  notes: string;
};

export default function ContractForm({
  action,
  defaults,
  heading,
  submitLabel,
  withFiles = false,
}: {
  action: (
    prev: ContractFormState,
    formData: FormData,
  ) => Promise<ContractFormState>;
  defaults: ContractDefaults;
  heading: string;
  submitLabel: string;
  withFiles?: boolean; // solo al crear: permite adjuntar documentos
}) {
  const [state, formAction, pending] = useActionState<
    ContractFormState,
    FormData
  >(action, {});
  const [v, setV] = useState(defaults); // valores controlados: no se pierden si hay un error
  const set = (k: keyof ContractDefaults, val: string) =>
    setV((p) => ({ ...p, [k]: val }));

  return (
    <form
      action={formAction}
      className={`${card} grid gap-4 p-6 md:grid-cols-3`}
    >
      <h2 className="font-medium md:col-span-3">{heading}</h2>

      <label className="space-y-1 md:col-span-3">
        <span className="text-sm">Nombre del contrato</span>
        <input
          name="name"
          value={v.name}
          onChange={(e) => set("name", e.target.value)}
          maxLength={150}
          placeholder="Mantenimiento ascensor, limpieza, seguro..."
          className={input}
        />
      </label>

      <label className="space-y-1">
        <span className="text-sm">Precio (€)</span>
        <input
          name="price"
          value={v.price}
          onChange={(e) => set("price", e.target.value)}
          inputMode="decimal"
          placeholder="1250,50"
          className={input}
        />
      </label>

      <label className="space-y-1">
        <span className="text-sm">Fecha de inicio</span>
        <input
          type="date"
          name="startDate"
          value={v.startDate}
          onChange={(e) => set("startDate", e.target.value)}
          className={input}
        />
      </label>

      <label className="space-y-1">
        <span className="text-sm">Fecha de fin</span>
        <input
          type="date"
          name="endDate"
          value={v.endDate}
          onChange={(e) => set("endDate", e.target.value)}
          className={input}
        />
        <span className="block text-xs text-slate-500">
          Si la dejas vacía, el contrato es indefinido y no avisa.
        </span>
      </label>

      <label className="space-y-1 md:col-span-3">
        <span className="text-sm">Notas (solo administración)</span>
        <textarea
          name="notes"
          value={v.notes}
          onChange={(e) => set("notes", e.target.value)}
          rows={4}
          maxLength={5000}
          placeholder="Condiciones, persona de contacto, renovación automática, incidencias..."
          className={input}
        />
      </label>

      {/* Documentos al crear (se guardan cifrados) */}
      {withFiles && (
        <label className="space-y-1 md:col-span-3">
          <span className="text-sm">
            Documentación (opcional, se guarda cifrada)
          </span>
          <input
            type="file"
            name="files"
            multiple
            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx"
            className="block text-sm"
          />
          <span className="block text-xs text-slate-500">
            Hasta 10 archivos de 15 MB (PDF, imágenes, Word o Excel). Si hay un
            error al guardar, tendrás que volver a seleccionarlos.
          </span>
        </label>
      )}

      <div className="space-y-2 md:col-span-3">
        {state.error && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {state.error}
          </p>
        )}
        <button className={btnPrimary} disabled={pending}>
          {pending ? "Guardando…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
