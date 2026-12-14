"use client";

import { useActionState } from "react";
import { btnPrimary } from "@/components/ui";
import ContactListInput from "@/components/ContactListInput";
import { FieldError, SaveNotice, fieldClass } from "@/components/FormBits";
import type { FormState } from "@/lib/form-state";

type Defaults = {
  name?: string;
  activity?: string;
  agentName?: string | null;
  notes?: string | null;
  phones?: string[];
  emails?: string[];
};

// Formulario de la empresa (crear y editar).
// useActionState recibe el resultado del servidor SIN recargar la página,
// así que lo escrito se conserva y los errores salen junto a cada campo.
export default function SupplierForm({
  action,
  defaults = {},
  activities,
  submitLabel,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  defaults?: Defaults;
  activities: string[];
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const fe = state?.fieldErrors ?? {};
  // Tras un error se usa lo que el usuario había escrito; si no, los datos guardados
  const val = (k: string, fallback?: string | null) =>
    state?.values?.[k] ?? fallback ?? "";

  return (
    <form
      action={formAction}
      className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 md:grid-cols-2"
    >
      <label className="space-y-1">
        <span className="text-sm">Nombre de la empresa</span>
        <input
          name="name"
          defaultValue={val("name", defaults.name)}
          className={fieldClass(!!fe.name)}
        />
        <FieldError msg={fe.name} />
      </label>

      <label className="space-y-1">
        <span className="text-sm">
          Actividad (fontanería, obras, ascensores...)
        </span>
        <input
          name="activity"
          defaultValue={val("activity", defaults.activity)}
          list="activities"
          className={fieldClass(!!fe.activity)}
        />
        <datalist id="activities">
          {activities.map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>
        <FieldError msg={fe.activity} />
      </label>

      <label className="space-y-1 md:col-span-2">
        <span className="text-sm">Agente / persona de contacto</span>
        <input
          name="agentName"
          defaultValue={val("agentName", defaults.agentName)}
          className={fieldClass(!!fe.agentName)}
        />
        <FieldError msg={fe.agentName} />
      </label>

      <ContactListInput
        name="phones"
        label="Teléfonos"
        addLabel="Añadir teléfono"
        type="tel"
        placeholder="600 000 000"
        initial={defaults.phones ?? []}
        errors={fe}
      />
      <ContactListInput
        name="emails"
        label="Correos"
        addLabel="Añadir correo"
        type="email"
        placeholder="correo@empresa.com"
        initial={defaults.emails ?? []}
        errors={fe}
      />

      <label className="space-y-1 md:col-span-2">
        <span className="text-sm">Notas</span>
        <textarea
          name="notes"
          rows={2}
          defaultValue={val("notes", defaults.notes)}
          className={fieldClass(!!fe.notes)}
        />
        <FieldError msg={fe.notes} />
      </label>

      <div className="flex flex-wrap items-center gap-3 md:col-span-2">
        <button disabled={pending} className={btnPrimary}>
          {pending ? "Guardando..." : submitLabel}
        </button>
        <SaveNotice error={state?.error} />
      </div>
    </form>
  );
}
