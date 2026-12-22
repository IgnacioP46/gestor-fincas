"use client";
// Formulario de presupuesto (crear y editar). Si el servidor da un error, lo escrito se conserva.
import { useActionState, useState } from "react";
import { input, btnPrimary } from "@/components/ui";
import {
  QUOTE_STATUS,
  QUOTE_STATUS_LABELS,
  QUOTE_VISIBILITY,
  QUOTE_VISIBILITY_LABELS,
  type QuoteStatus,
  type QuoteVisibility,
} from "@/lib/quote-labels";
import type { QuoteFormState } from "./actions";

export type QuoteDefaults = {
  supplierId: string; // vacío = empresa nueva
  companyName: string;
  contactName: string;
  phones: string; // uno por línea
  emails: string; // uno por línea
  startDate: string; // aaaa-mm-dd
  durationValue: string;
  durationUnit: string;
  amount: string; // en euros
  status: QuoteStatus;
  notes: string;
  visibility: QuoteVisibility;
  ownerIds: string[];
};

export type SupplierOption = {
  id: string;
  name: string;
  agentName: string | null;
  phones: string[];
  emails: string[];
};
export type OwnerOption = { id: string; label: string };

export const EMPTY_QUOTE: QuoteDefaults = {
  supplierId: "",
  companyName: "",
  contactName: "",
  phones: "",
  emails: "",
  startDate: "",
  durationValue: "",
  durationUnit: "WEEKS",
  amount: "",
  status: "REQUESTED",
  notes: "",
  visibility: "ADMIN",
  ownerIds: [],
};

export default function QuoteForm({
  action,
  defaults,
  suppliers,
  owners,
  submitLabel,
  withFiles = false,
}: {
  action: (prev: QuoteFormState, formData: FormData) => Promise<QuoteFormState>;
  defaults: QuoteDefaults;
  suppliers: SupplierOption[];
  owners: OwnerOption[];
  submitLabel: string;
  withFiles?: boolean; // solo al crear
}) {
  const [state, formAction, pending] = useActionState<QuoteFormState, FormData>(
    action,
    {},
  );
  const [v, setV] = useState(defaults); // valores controlados: no se pierden si hay un error
  const set = <K extends keyof QuoteDefaults>(k: K, val: QuoteDefaults[K]) =>
    setV((p) => ({ ...p, [k]: val }));
  const supplier = suppliers.find((s) => s.id === v.supplierId);

  const toggleOwner = (id: string) =>
    set(
      "ownerIds",
      v.ownerIds.includes(id)
        ? v.ownerIds.filter((x) => x !== id)
        : [...v.ownerIds, id],
    );

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-3">
      {/* Empresa */}
      <label className="space-y-1 sm:col-span-3">
        <span className="text-sm">Empresa</span>
        <select
          name="supplierId"
          value={v.supplierId}
          onChange={(e) => set("supplierId", e.target.value)}
          className={input}
        >
          <option value="">Otra empresa (escribir sus datos)</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>

      {supplier ? (
        // Proveedor nuestro: el contacto sale de su ficha
        <div className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm sm:col-span-3">
          <p className="text-xs font-medium text-slate-500">
            Datos de contacto (de la ficha del proveedor)
          </p>
          <p>{supplier.agentName ?? "Sin persona de contacto"}</p>
          <p className="text-slate-600">
            {supplier.phones.length
              ? supplier.phones.join(" · ")
              : "Sin teléfono"}
          </p>
          <p className="text-slate-600">
            {supplier.emails.length
              ? supplier.emails.join(" · ")
              : "Sin correo"}
          </p>
        </div>
      ) : (
        <>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-sm">Nombre de la empresa</span>
            <input
              name="companyName"
              value={v.companyName}
              onChange={(e) => set("companyName", e.target.value)}
              maxLength={150}
              className={input}
            />
          </label>
          <label className="space-y-1">
            <span className="text-sm">Persona de contacto</span>
            <input
              name="contactName"
              value={v.contactName}
              onChange={(e) => set("contactName", e.target.value)}
              maxLength={150}
              className={input}
            />
          </label>
          <label className="space-y-1 sm:col-span-1">
            <span className="text-sm">Teléfonos (uno por línea)</span>
            <textarea
              name="phones"
              value={v.phones}
              onChange={(e) => set("phones", e.target.value)}
              rows={2}
              className={input}
            />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-sm">Correos (uno por línea)</span>
            <textarea
              name="emails"
              value={v.emails}
              onChange={(e) => set("emails", e.target.value)}
              rows={2}
              className={input}
            />
          </label>
        </>
      )}

      {/* Plazos e importe */}
      <label className="space-y-1">
        <span className="text-sm">Puede empezar el</span>
        <input
          type="date"
          name="startDate"
          value={v.startDate}
          onChange={(e) => set("startDate", e.target.value)}
          className={input}
        />
      </label>
      <div className="space-y-1">
        <span className="text-sm">Duración de la obra</span>
        <div className="flex gap-2">
          <input
            name="durationValue"
            value={v.durationValue}
            onChange={(e) => set("durationValue", e.target.value)}
            inputMode="numeric"
            placeholder="3"
            className={`${input} w-20`}
          />
          <select
            name="durationUnit"
            value={v.durationUnit}
            onChange={(e) => set("durationUnit", e.target.value)}
            className={input}
          >
            <option value="DAYS">días</option>
            <option value="WEEKS">semanas</option>
            <option value="MONTHS">meses</option>
          </select>
        </div>
      </div>
      <label className="space-y-1">
        <span className="text-sm">Presupuesto (€)</span>
        <input
          name="amount"
          value={v.amount}
          onChange={(e) => set("amount", e.target.value)}
          inputMode="decimal"
          placeholder="4500,00"
          className={input}
        />
      </label>

      <label className="space-y-1">
        <span className="text-sm">Estado</span>
        <select
          name="status"
          value={v.status}
          onChange={(e) => set("status", e.target.value as QuoteStatus)}
          className={input}
        >
          {QUOTE_STATUS.map((s) => (
            <option key={s} value={s}>
              {QUOTE_STATUS_LABELS[s].label}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1 sm:col-span-2">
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

      {/* Quién lo ve */}
      <div className="space-y-2 rounded-lg border border-slate-200 p-3 sm:col-span-3">
        <label className="space-y-1">
          <span className="text-sm font-medium">
            ¿Quién puede ver este presupuesto?
          </span>
          <select
            name="visibility"
            value={v.visibility}
            onChange={(e) =>
              set("visibility", e.target.value as QuoteVisibility)
            }
            className={input}
          >
            {QUOTE_VISIBILITY.map((s) => (
              <option key={s} value={s}>
                {QUOTE_VISIBILITY_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-slate-500">
          Quien lo vea verá la empresa, importe, plazos, estado y documentos.
          Nunca los datos de contacto ni tus notas.
        </p>
        {v.visibility === "OWNERS" && (
          <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg bg-slate-50 p-3">
            {owners.length === 0 && (
              <p className="text-sm text-slate-500">
                Esta comunidad no tiene propietarios.
              </p>
            )}
            {owners.map((o) => (
              <label key={o.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="ownerIds"
                  value={o.id}
                  checked={v.ownerIds.includes(o.id)}
                  onChange={() => toggleOwner(o.id)}
                />
                {o.label}
              </label>
            ))}
          </div>
        )}
      </div>

      {withFiles && (
        <label className="space-y-1 sm:col-span-3">
          <span className="text-sm">
            Documentos del presupuesto (opcional, se guardan cifrados)
          </span>
          <input
            type="file"
            name="files"
            multiple
            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx"
            className="block text-sm"
          />
          <span className="block text-xs text-slate-500">
            Hasta 10 archivos de 15 MB. Si hay un error al guardar, tendrás que
            volver a seleccionarlos.
          </span>
        </label>
      )}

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
