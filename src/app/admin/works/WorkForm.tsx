"use client";
// Formulario de obra (sirve para crear y para editar). Si el servidor da un error,
// todo lo escrito se conserva y el error se muestra encima del botón.
import { useActionState, useState } from "react";
import { card, input, btnPrimary } from "@/components/ui";
import {
  WORK_FLAGS,
  WORK_FLAG_LABELS,
  WORK_FLAG_DOT,
  WORK_STATUSES,
  WORK_STATUS_LABELS,
  type WorkFlagKey,
  type WorkStatusKey,
} from "@/lib/work-labels";
import type { WorkFormState } from "./actions";

export type WorkDefaults = {
  communityId: string;
  title: string;
  flag: WorkFlagKey;
  status: WorkStatusKey;
  summary: string;
  supplierId: string;
  amount: string;
  notes: string;
  visibleToOwners: boolean;
};

export default function WorkForm({
  action,
  defaults,
  communities,
  suppliers,
  heading,
  submitLabel,
  withFiles = false,
}: {
  action: (prev: WorkFormState, formData: FormData) => Promise<WorkFormState>;
  defaults: WorkDefaults;
  communities?: { id: string; name: string }[]; // solo al crear: elegir comunidad
  suppliers: {
    id: string;
    name: string;
    activity: string;
    communityIds: string[];
  }[];
  heading: string;
  submitLabel: string;
  withFiles?: boolean; // solo al crear: permite adjuntar documentos
}) {
  const [state, formAction, pending] = useActionState<WorkFormState, FormData>(
    action,
    {},
  );
  const [v, setV] = useState(defaults); // valores controlados: no se pierden si hay un error
  const set = <K extends keyof WorkDefaults>(k: K, val: WorkDefaults[K]) =>
    setV((p) => ({ ...p, [k]: val }));

  // Proveedores vinculados a la comunidad elegida, primero
  const linked = suppliers.filter((s) =>
    s.communityIds.includes(v.communityId),
  );
  const others = suppliers.filter(
    (s) => !s.communityIds.includes(v.communityId),
  );

  return (
    <form
      action={formAction}
      className={`${card} grid gap-4 p-6 md:grid-cols-2`}
    >
      <h2 className="font-medium md:col-span-2">{heading}</h2>

      {communities ? (
        <label className="space-y-1 md:col-span-2">
          <span className="text-sm">Comunidad</span>
          <select
            name="communityId"
            value={v.communityId}
            onChange={(e) => set("communityId", e.target.value)}
            className={input}
          >
            <option value="">— Elige la comunidad —</option>
            {communities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <input type="hidden" name="communityId" value={v.communityId} />
      )}

      <label className="space-y-1 md:col-span-2">
        <span className="text-sm">Título o nombre de la obra</span>
        <input
          name="title"
          value={v.title}
          onChange={(e) => set("title", e.target.value)}
          maxLength={150}
          className={input}
        />
      </label>

      {/* Color de aviso */}
      <fieldset className="space-y-2 md:col-span-2">
        <legend className="text-sm">Aviso de color</legend>
        <div className="flex flex-wrap gap-2">
          {WORK_FLAGS.map((f) => (
            <label
              key={f}
              className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${
                v.flag === f
                  ? "border-indigo-600 bg-indigo-50 font-medium"
                  : "border-slate-300 bg-white"
              }`}
            >
              <input
                type="radio"
                name="flag"
                value={f}
                checked={v.flag === f}
                onChange={() => set("flag", f)}
                className="sr-only"
              />
              <span
                className={`inline-block h-3 w-3 rounded-full ${WORK_FLAG_DOT[f]}`}
              />
              {WORK_FLAG_LABELS[f].split(" · ")[1]}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="space-y-1">
        <span className="text-sm">Estado</span>
        <select
          name="status"
          value={v.status}
          onChange={(e) => set("status", e.target.value as WorkStatusKey)}
          className={input}
        >
          {WORK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {WORK_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </label>

      <label className="space-y-1">
        <span className="text-sm">Importe de la obra (€)</span>
        <input
          name="amount"
          value={v.amount}
          onChange={(e) => set("amount", e.target.value)}
          inputMode="decimal"
          placeholder="1250,50"
          className={input}
        />
      </label>

      <label className="space-y-1 md:col-span-2">
        <span className="text-sm">Proveedor que se encarga</span>
        <select
          name="supplierId"
          value={v.supplierId}
          onChange={(e) => set("supplierId", e.target.value)}
          className={input}
        >
          <option value="">— Sin asignar —</option>
          {linked.length > 0 && (
            <optgroup label="Vinculados a esta comunidad">
              {linked.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · {s.activity}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label="Otros proveedores">
            {others.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {s.activity}
              </option>
            ))}
          </optgroup>
        </select>
      </label>

      <label className="space-y-1 md:col-span-2">
        <span className="text-sm">Resumen: de qué va la obra</span>
        <textarea
          name="summary"
          value={v.summary}
          onChange={(e) => set("summary", e.target.value)}
          rows={4}
          className={input}
        />
      </label>

      <label className="space-y-1 md:col-span-2">
        <span className="text-sm">Notas (solo administración)</span>
        <textarea
          name="notes"
          value={v.notes}
          onChange={(e) => set("notes", e.target.value)}
          rows={3}
          className={input}
        />
      </label>

      {/* Documentos al crear (se guardan cifrados) */}
      {withFiles && (
        <label className="space-y-1 md:col-span-2">
          <span className="text-sm">
            Documentos (opcional, se guardan cifrados)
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

      <label className="flex items-start gap-2 text-sm md:col-span-2">
        <input
          type="checkbox"
          name="visibleToOwners"
          checked={v.visibleToOwners}
          onChange={(e) => set("visibleToOwners", e.target.checked)}
          className="mt-1"
        />
        <span>Visible para los vecinos (solo verán el título y el estado)</span>
      </label>

      <div className="space-y-2 md:col-span-2">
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
