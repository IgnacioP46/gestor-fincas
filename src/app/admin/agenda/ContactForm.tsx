"use client";
// Formulario de contacto (crear y editar). Si el servidor da un error, lo escrito se conserva.
import { useActionState, useState } from "react";
import { input, btnPrimary } from "@/components/ui";
import { AGENDA_CATEGORIES } from "@/lib/agenda-labels";
import type { ContactFormState } from "./actions";

export type ContactDefaults = {
  category: string;
  name: string;
  person: string;
  communityId: string; // vacío = general
  phones: string; // uno por línea
  emails: string; // uno por línea
  address: string;
  reference: string;
  notes: string;
  secret: string; // datos reservados (ya descifrados al editar)
  isPrivate: boolean;
};

export const EMPTY_CONTACT: ContactDefaults = {
  category: "Otros",
  name: "",
  person: "",
  communityId: "",
  phones: "",
  emails: "",
  address: "",
  reference: "",
  notes: "",
  secret: "",
  isPrivate: false,
};

export default function ContactForm({
  action,
  defaults,
  communities,
  submitLabel,
  canPrivacy = true,
}: {
  action: (
    prev: ContactFormState,
    formData: FormData,
  ) => Promise<ContactFormState>;
  defaults: ContactDefaults;
  communities: { id: string; name: string }[];
  submitLabel: string;
  canPrivacy?: boolean; // solo el creador o un super admin puede cambiar "privado"
}) {
  const [state, formAction, pending] = useActionState<
    ContactFormState,
    FormData
  >(action, {});
  const [v, setV] = useState(defaults);
  const set = <K extends keyof ContactDefaults>(
    k: K,
    val: ContactDefaults[K],
  ) => setV((p) => ({ ...p, [k]: val }));

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-3">
      <label className="space-y-1 sm:col-span-2">
        <span className="text-sm">Nombre (empresa, entidad o persona)</span>
        <input
          name="name"
          value={v.name}
          onChange={(e) => set("name", e.target.value)}
          required
          maxLength={150}
          className={input}
        />
      </label>
      <label className="space-y-1">
        <span className="text-sm">Categoría</span>
        <select
          name="category"
          value={v.category}
          onChange={(e) => set("category", e.target.value)}
          className={input}
        >
          {AGENDA_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>

      <label className="space-y-1">
        <span className="text-sm">Persona de contacto</span>
        <input
          name="person"
          value={v.person}
          onChange={(e) => set("person", e.target.value)}
          maxLength={150}
          className={input}
        />
      </label>
      <label className="space-y-1 sm:col-span-2">
        <span className="text-sm">Comunidad</span>
        <select
          name="communityId"
          value={v.communityId}
          onChange={(e) => set("communityId", e.target.value)}
          className={input}
        >
          <option value="">General (no es de ninguna comunidad)</option>
          {communities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>

      <label className="space-y-1 sm:col-span-2">
        <span className="text-sm">
          Teléfonos (uno por línea; puedes añadir una etiqueta)
        </span>
        <textarea
          name="phones"
          value={v.phones}
          onChange={(e) => set("phones", e.target.value)}
          rows={3}
          placeholder={"91 446 37 00\n900 400 272 · Averías 24 h"}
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

      <label className="space-y-1 sm:col-span-2">
        <span className="text-sm">Dirección</span>
        <input
          name="address"
          value={v.address}
          onChange={(e) => set("address", e.target.value)}
          maxLength={200}
          className={input}
        />
      </label>
      <label className="space-y-1">
        <span className="text-sm">Nº de cliente / contrato / póliza</span>
        <input
          name="reference"
          value={v.reference}
          onChange={(e) => set("reference", e.target.value)}
          maxLength={200}
          className={input}
        />
      </label>

      <label className="space-y-1 sm:col-span-3">
        <span className="text-sm">Notas</span>
        <textarea
          name="notes"
          value={v.notes}
          onChange={(e) => set("notes", e.target.value)}
          rows={3}
          maxLength={3000}
          className={input}
        />
      </label>

      <div className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-3 sm:col-span-3">
        <label className="space-y-1">
          <span className="text-sm font-medium">
            Datos reservados (se guardan cifrados)
          </span>
          <textarea
            name="secret"
            value={v.secret}
            onChange={(e) => set("secret", e.target.value)}
            rows={3}
            maxLength={2000}
            autoComplete="off"
            placeholder="Cuenta bancaria, usuario, clave, PIN…"
            className={input}
          />
        </label>
        <p className="text-xs text-slate-600">
          No salen en los listados ni en el buscador: solo al abrir esta ficha.
        </p>
      </div>

      <label className="flex items-center gap-2 text-sm sm:col-span-3">
        <input
          type="checkbox"
          name="isPrivate"
          checked={v.isPrivate}
          disabled={!canPrivacy}
          onChange={(e) => set("isPrivate", e.target.checked)}
        />
        Privado: solo lo veo yo (y los administradores principales)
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
