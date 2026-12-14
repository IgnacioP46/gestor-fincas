"use client";

import { useActionState } from "react";
import { btnPrimary, btnSecondary } from "@/components/ui";
import ContactListInput from "@/components/ContactListInput";
import CommunityPicker from "@/components/CommunityPicker";
import { FieldError, SaveNotice, fieldClass } from "@/components/FormBits";
import type { FormState } from "@/lib/form-state";

// Formulario de comercial: sirve para añadir uno nuevo o editar uno existente.
export default function RepForm({
  action,
  options,
  initial = { name: "", phones: [], emails: [], communityIds: [] },
  submitLabel,
  primary = true,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  options: { id: string; name: string }[]; // todas las comunidades
  initial?: {
    name: string;
    phones: string[];
    emails: string[];
    communityIds: string[];
  };
  submitLabel: string;
  primary?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const fe = state?.fieldErrors ?? {};

  return (
    <form action={formAction} className="grid gap-4 md:grid-cols-2">
      <label className="space-y-1 md:col-span-2">
        <span className="text-sm">Nombre</span>
        <input
          name="name"
          defaultValue={state?.values?.name ?? initial.name}
          className={fieldClass(!!fe.name)}
        />
        <FieldError msg={fe.name} />
      </label>

      <ContactListInput
        name="phones"
        label="Teléfonos"
        addLabel="Añadir teléfono"
        type="tel"
        initial={initial.phones}
        errors={fe}
      />
      <ContactListInput
        name="emails"
        label="Correos"
        addLabel="Añadir correo"
        type="email"
        initial={initial.emails}
        errors={fe}
      />

      <div className="md:col-span-2">
        <CommunityPicker
          options={options}
          initial={initial.communityIds}
          error={fe.communityIds}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3 md:col-span-2">
        <button
          disabled={pending}
          className={primary ? btnPrimary : btnSecondary}
        >
          {pending ? "Guardando..." : submitLabel}
        </button>
        <SaveNotice error={state?.error} />
      </div>
    </form>
  );
}
