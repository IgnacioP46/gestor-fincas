"use client";
// Formulario de empleado (crear y editar). Si el servidor da un error, lo escrito se conserva.
import { useActionState, useState } from "react";
import { card, input, btnPrimary } from "@/components/ui";
import type { EmployeeFormState } from "./actions";

export type EmployeeDefaults = {
  firstName: string;
  lastName: string;
  position: string;
  phones: string; // uno por línea
  emails: string; // uno por línea
  ibans: string; // uno por línea
  schedule: string;
  cleaningPlan: string;
  notes: string;
};

export default function EmployeeForm({
  action,
  defaults,
  heading,
  submitLabel,
  withFiles = false,
}: {
  action: (
    prev: EmployeeFormState,
    formData: FormData,
  ) => Promise<EmployeeFormState>;
  defaults: EmployeeDefaults;
  heading: string;
  submitLabel: string;
  withFiles?: boolean; // solo al crear: permite adjuntar documentación
}) {
  const [state, formAction, pending] = useActionState<
    EmployeeFormState,
    FormData
  >(action, {});
  const [v, setV] = useState(defaults); // valores controlados: no se pierden si hay un error
  const set = (k: keyof EmployeeDefaults, val: string) =>
    setV((p) => ({ ...p, [k]: val }));

  return (
    <form
      action={formAction}
      className={`${card} grid gap-4 p-6 md:grid-cols-2`}
    >
      <h2 className="font-medium md:col-span-2">{heading}</h2>

      <label className="space-y-1">
        <span className="text-sm">Nombre</span>
        <input
          name="firstName"
          value={v.firstName}
          onChange={(e) => set("firstName", e.target.value)}
          maxLength={80}
          className={input}
        />
      </label>
      <label className="space-y-1">
        <span className="text-sm">Apellidos</span>
        <input
          name="lastName"
          value={v.lastName}
          onChange={(e) => set("lastName", e.target.value)}
          maxLength={120}
          className={input}
        />
      </label>

      <label className="space-y-1 md:col-span-2">
        <span className="text-sm">Puesto</span>
        <input
          name="position"
          value={v.position}
          onChange={(e) => set("position", e.target.value)}
          maxLength={100}
          placeholder="Conserje, limpiadora, jardinero..."
          className={input}
        />
      </label>

      <label className="space-y-1">
        <span className="text-sm">Teléfonos (uno por línea)</span>
        <textarea
          name="phones"
          value={v.phones}
          onChange={(e) => set("phones", e.target.value)}
          rows={3}
          className={input}
        />
      </label>
      <label className="space-y-1">
        <span className="text-sm">Correos (uno por línea)</span>
        <textarea
          name="emails"
          value={v.emails}
          onChange={(e) => set("emails", e.target.value)}
          rows={3}
          className={input}
        />
      </label>

      <label className="space-y-1 md:col-span-2">
        <span className="text-sm">
          IBAN (uno por línea, se guardan cifrados)
        </span>
        <textarea
          name="ibans"
          value={v.ibans}
          onChange={(e) => set("ibans", e.target.value)}
          rows={2}
          placeholder="ES00 0000 0000 0000 0000 0000"
          className={`${input} font-mono`}
          autoComplete="off"
        />
      </label>

      <label className="space-y-1">
        <span className="text-sm">Horario de trabajo</span>
        <textarea
          name="schedule"
          value={v.schedule}
          onChange={(e) => set("schedule", e.target.value)}
          rows={5}
          maxLength={2000}
          placeholder={"L-V 8:00 a 14:00\nS 9:00 a 13:00"}
          className={input}
        />
      </label>
      <label className="space-y-1">
        <span className="text-sm">Planning de limpieza</span>
        <textarea
          name="cleaningPlan"
          value={v.cleaningPlan}
          onChange={(e) => set("cleaningPlan", e.target.value)}
          rows={5}
          maxLength={3000}
          placeholder={
            "Lunes: portal y escaleras\nMiércoles: garaje\nViernes: ascensores y cristales"
          }
          className={input}
        />
      </label>

      <label className="space-y-1 md:col-span-2">
        <span className="text-sm">Notas</span>
        <textarea
          name="notes"
          value={v.notes}
          onChange={(e) => set("notes", e.target.value)}
          rows={4}
          maxLength={5000}
          className={input}
        />
      </label>

      {withFiles && (
        <label className="space-y-1 md:col-span-2">
          <span className="text-sm">
            Documentación del empleado (opcional, se guarda cifrada)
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
