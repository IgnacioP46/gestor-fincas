"use client";
// Subir el recibo del banco: se lee y se crea la devolución ya rellena.
import { useActionState } from "react";
import { btnPrimary } from "@/components/ui";
import type { ReturnFormState } from "./actions";

export default function UploadReceiptForm({
  action,
}: {
  action: (
    prev: ReturnFormState,
    formData: FormData,
  ) => Promise<ReturnFormState>;
}) {
  const [state, formAction, pending] = useActionState<
    ReturnFormState,
    FormData
  >(action, {});
  return (
    <form action={formAction} className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="file"
          name="files"
          required
          accept=".pdf"
          className="text-sm"
        />
        <button className={btnPrimary} disabled={pending}>
          {pending ? "Leyendo el recibo…" : "Subir y leer recibo"}
        </button>
      </div>
      {state.error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {state.error}
        </p>
      )}
    </form>
  );
}
