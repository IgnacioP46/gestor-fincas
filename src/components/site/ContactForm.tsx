"use client";
import { useActionState } from "react";
import Link from "next/link";
import {
  sendContact,
  type ContactState,
} from "@/app/(public)/contacto/actions";

const field =
  "w-full rounded-lg border border-[#CBD0D3] px-3 py-2.5 text-base focus:border-[#263F47] focus:outline-none focus:ring-2 focus:ring-[#EECC74]";

export default function ContactForm() {
  const [state, action, pending] = useActionState<ContactState, FormData>(
    sendContact,
    {},
  );

  if (state.ok)
    return (
      <div className="rounded-xl bg-green-50 p-6 text-green-800" role="status">
        Mensaje enviado. Te responderemos lo antes posible.
      </div>
    );

  return (
    <form action={action} className="space-y-4">
      {/* Campo trampa anti-bots (oculto) */}
      <div className="hidden" aria-hidden="true">
        <input name="web" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Nombre y apellidos
          <input
            name="nombre"
            required
            maxLength={100}
            autoComplete="name"
            className={field}
          />
        </label>
        <label className="block text-sm font-medium">
          Email
          <input
            name="email"
            type="email"
            required
            maxLength={150}
            autoComplete="email"
            className={field}
          />
        </label>
        <label className="block text-sm font-medium">
          Teléfono
          <input
            name="telefono"
            type="tel"
            maxLength={30}
            autoComplete="tel"
            className={field}
          />
        </label>
        <label className="block text-sm font-medium">
          Asunto
          <select name="asunto" className={field}>
            {[
              "Consultas",
              "Presupuestos",
              "Obras",
              "Altas y contrataciones",
              "Otros",
            ].map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="block text-sm font-medium">
        Dirección de la comunidad (opcional)
        <input name="direccion" maxLength={200} className={field} />
      </label>
      <label className="block text-sm font-medium">
        Mensaje
        <textarea
          name="mensaje"
          required
          rows={5}
          maxLength={3000}
          className={field}
        />
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="acepto" className="mt-1" />
        <span>
          He leído y acepto la{" "}
          <Link href="/privacidad" className="underline">
            política de privacidad
          </Link>
          .
        </span>
      </label>
      {state.error && (
        <p className="text-sm text-red-600" role="alert">
          {state.error}
        </p>
      )}
      <button
        disabled={pending}
        className="w-full rounded-lg bg-[#263F47] px-6 py-3 font-semibold text-white hover:bg-[#1c2f35] disabled:opacity-60 sm:w-auto"
      >
        {pending ? "Enviando…" : "Enviar mensaje"}
      </button>
    </form>
  );
}
