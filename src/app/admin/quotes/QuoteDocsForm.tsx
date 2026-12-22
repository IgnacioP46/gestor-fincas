"use client";
// Subir más documentos a un presupuesto que ya existe (muestra el error en el sitio).
import { useActionState } from "react";
import { btnSecondary } from "@/components/ui";
import type { QuoteFormState } from "./actions";

export default function QuoteDocsForm({
  action,
}: {
  action: (prev: QuoteFormState, formData: FormData) => Promise<QuoteFormState>;
}) {
  const [state, formAction, pending] = useActionState<QuoteFormState, FormData>(
    action,
    {},
  );
  return (
    <form action={formAction} className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="file"
          name="files"
          multiple
          required
          accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx"
          className="text-xs"
        />
        <button className={btnSecondary} disabled={pending}>
          {pending ? "Subiendo…" : "Subir"}
        </button>
      </div>
      {state.error && (
        <p role="alert" className="text-xs text-red-700">
          {state.error}
        </p>
      )}
    </form>
  );
}
