"use client";
// Alta de un administrador. El correo se conserva si hay un error.
import { useActionState, useState } from "react";
import { card, input, btnPrimary } from "@/components/ui";
import type { TeamFormState } from "./actions";

export default function AddAdminForm({
  action,
}: {
  action: (prev: TeamFormState, formData: FormData) => Promise<TeamFormState>;
}) {
  const [state, formAction, pending] = useActionState<TeamFormState, FormData>(
    action,
    {},
  );
  const [email, setEmail] = useState("");

  return (
    <form
      action={formAction}
      className={`${card} grid gap-4 p-6 md:grid-cols-2`}
    >
      <h2 className="font-medium md:col-span-2">Añadir administrador</h2>

      <label className="space-y-1">
        <span className="text-sm">Correo (será su usuario)</span>
        <input
          type="email"
          name="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="off"
          className={input}
        />
      </label>

      <label className="space-y-1">
        <span className="text-sm">
          Contraseña inicial (mínimo 10 caracteres)
        </span>
        <input
          type="password"
          name="password"
          autoComplete="new-password"
          className={input}
        />
      </label>

      <p className="text-xs text-slate-500 md:col-span-2">
        La cuenta se crea activa con acceso completo a la administración.
        Comunica la contraseña por un medio seguro.
      </p>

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
          {pending ? "Creando…" : "Crear administrador"}
        </button>
      </div>
    </form>
  );
}
