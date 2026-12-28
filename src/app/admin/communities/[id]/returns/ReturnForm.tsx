"use client";
// Formulario de devolución (crear y editar). Si el servidor da un error, lo escrito se conserva.
import { useActionState, useState } from "react";
import { input, btnPrimary } from "@/components/ui";
import {
  RETURN_STATUS,
  RETURN_STATUS_LABELS,
  RETURN_VISIBILITY,
  RETURN_VISIBILITY_LABELS,
  REASON_CODES,
  reasonFromCode,
  type ReturnStatus,
  type ReturnVisibility,
} from "@/lib/return-labels";
import type { ReturnFormState } from "./actions";

export type ReturnDefaults = {
  date: string; // aaaa-mm-dd
  debtorName: string;
  concept: string;
  area: string;
  amount: string; // euros
  fee: string; // euros
  reason: string;
  status: ReturnStatus;
  visibility: ReturnVisibility;
  ownerId: string;
  unitId: string;
  notes: string;
  extra: Record<string, string>; // valores de las columnas personalizadas
};

export const EMPTY_RETURN: ReturnDefaults = {
  date: "",
  debtorName: "",
  concept: "",
  area: "",
  amount: "",
  fee: "",
  reason: "",
  status: "PENDING",
  visibility: "ADMIN",
  ownerId: "",
  unitId: "",
  notes: "",
  extra: {},
};

export default function ReturnForm({
  action,
  defaults,
  owners,
  units,
  columns,
  submitLabel,
}: {
  action: (
    prev: ReturnFormState,
    formData: FormData,
  ) => Promise<ReturnFormState>;
  defaults: ReturnDefaults;
  owners: { id: string; label: string }[];
  units: { id: string; label: string }[];
  columns: { id: string; label: string }[];
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState<
    ReturnFormState,
    FormData
  >(action, {});
  const [v, setV] = useState(defaults);
  const set = <K extends keyof ReturnDefaults>(k: K, val: ReturnDefaults[K]) =>
    setV((p) => ({ ...p, [k]: val }));

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-3">
      <label className="space-y-1">
        <span className="text-sm">Fecha</span>
        <input
          type="date"
          name="date"
          value={v.date}
          onChange={(e) => set("date", e.target.value)}
          required
          className={input}
        />
      </label>
      <label className="space-y-1 sm:col-span-2">
        <span className="text-sm">Nombre o piso (como viene en el recibo)</span>
        <input
          name="debtorName"
          value={v.debtorName}
          onChange={(e) => set("debtorName", e.target.value)}
          maxLength={150}
          className={input}
        />
      </label>

      <label className="space-y-1">
        <span className="text-sm">Importe del recibo (€)</span>
        <input
          name="amount"
          value={v.amount}
          onChange={(e) => set("amount", e.target.value)}
          inputMode="decimal"
          placeholder="1141,90"
          required
          className={input}
        />
      </label>
      <label className="space-y-1">
        <span className="text-sm">Gastos de la devolución (€)</span>
        <input
          name="fee"
          value={v.fee}
          onChange={(e) => set("fee", e.target.value)}
          inputMode="decimal"
          placeholder="14,48"
          className={input}
        />
      </label>
      <p className="self-end pb-2 text-xs text-slate-500">
        El total se calcula solo: importe + gastos.
      </p>

      <label className="space-y-1 sm:col-span-2">
        <span className="text-sm">Motivo</span>
        <input
          name="reason"
          value={v.reason}
          onChange={(e) => set("reason", e.target.value)}
          list="return-reasons"
          maxLength={200}
          className={input}
        />
        <datalist id="return-reasons">
          {Object.keys(REASON_CODES).map((c) => (
            <option key={c} value={reasonFromCode(c)} />
          ))}
        </datalist>
      </label>
      <label className="space-y-1">
        <span className="text-sm">Zona (opcional)</span>
        <input
          name="area"
          value={v.area}
          onChange={(e) => set("area", e.target.value)}
          placeholder="Garaje, locales…"
          maxLength={80}
          className={input}
        />
      </label>
      <label className="space-y-1 sm:col-span-3">
        <span className="text-sm">Concepto (opcional)</span>
        <input
          name="concept"
          value={v.concept}
          onChange={(e) => set("concept", e.target.value)}
          placeholder="Renta de marzo…"
          maxLength={200}
          className={input}
        />
      </label>

      {/* Estado con su color */}
      <label className="space-y-1">
        <span className="text-sm">Estado</span>
        <select
          name="status"
          value={v.status}
          onChange={(e) => set("status", e.target.value as ReturnStatus)}
          className={input}
        >
          {RETURN_STATUS.map((s) => (
            <option key={s} value={s}>
              {RETURN_STATUS_LABELS[s].label}
            </option>
          ))}
        </select>
      </label>

      {/* Columnas personalizadas de esta comunidad */}
      {columns.map((c) => (
        <label key={c.id} className="space-y-1">
          <span className="text-sm">{c.label}</span>
          <input
            name={`col_${c.id}`}
            value={v.extra[c.id] ?? ""}
            onChange={(e) =>
              set("extra", { ...v.extra, [c.id]: e.target.value })
            }
            maxLength={200}
            className={input}
          />
        </label>
      ))}

      {/* Quién la ve */}
      <div className="space-y-3 rounded-lg border border-slate-200 p-3 sm:col-span-3">
        <label className="space-y-1">
          <span className="text-sm font-medium">
            ¿Quién puede ver esta devolución?
          </span>
          <select
            name="visibility"
            value={v.visibility}
            onChange={(e) =>
              set("visibility", e.target.value as ReturnVisibility)
            }
            className={input}
          >
            {RETURN_VISIBILITY.map((s) => (
              <option key={s} value={s}>
                {RETURN_VISIBILITY_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="text-sm">Propietario</span>
            <select
              name="ownerId"
              value={v.ownerId}
              onChange={(e) => set("ownerId", e.target.value)}
              className={input}
            >
              <option value="">— Ninguno —</option>
              {owners.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-sm">Piso</span>
            <select
              name="unitId"
              value={v.unitId}
              onChange={(e) => set("unitId", e.target.value)}
              className={input}
            >
              <option value="">— Ninguno —</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="text-xs text-slate-500">
          Solo lo verá quien elijas arriba. El propietario ve fecha, importe,
          gastos, total, motivo y estado; nunca el nombre, las notas, tus
          columnas ni el recibo.
        </p>
      </div>

      <label className="space-y-1 sm:col-span-3">
        <span className="text-sm">Notas (solo administración)</span>
        <textarea
          name="notes"
          value={v.notes}
          onChange={(e) => set("notes", e.target.value)}
          rows={2}
          maxLength={3000}
          className={input}
        />
      </label>

      <label className="space-y-1 sm:col-span-3">
        <span className="text-sm">
          Recibo del banco (opcional, PDF o imagen; se guarda cifrado)
        </span>
        <input
          type="file"
          name="files"
          accept=".pdf,.jpg,.jpeg,.png"
          className="block text-sm"
        />
        <span className="block text-xs text-slate-500">
          Si ya había uno, este lo sustituye. Si hay un error al guardar,
          tendrás que volver a seleccionarlo.
        </span>
      </label>

      <div className="space-y-2 sm:col-span-3">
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
