"use client";
import { useActionState } from "react";
import { enableTotp, type EnableState } from "./actions";
import { input, btnPrimary } from "@/components/ui";

// Confirmar el código del móvil y, si es correcto, enseñar los códigos de emergencia
export default function EnableForm() {
  const [state, action, pending] = useActionState<EnableState, FormData>(
    enableTotp,
    {},
  );

  if (state.codes) {
    return (
      <div className="space-y-3">
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          Doble verificación activada. Guarda estos códigos de emergencia:{" "}
          <b>no se volverán a mostrar</b>. Cada uno vale una sola vez, por si
          pierdes el móvil.
        </p>
        <ul className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-4 font-mono text-sm">
          {state.codes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <a
          href="/account/security"
          className="text-sm text-indigo-600 hover:underline"
        >
          Ya los he guardado
        </a>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-wrap items-start gap-2">
      <input
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        required
        placeholder="Código de 6 cifras"
        className={`${input} max-w-[200px]`}
      />
      <button disabled={pending} className={btnPrimary}>
        {pending ? "Comprobando…" : "Activar"}
      </button>
      {state.error && (
        <p className="w-full text-sm text-red-700">{state.error}</p>
      )}
    </form>
  );
}
