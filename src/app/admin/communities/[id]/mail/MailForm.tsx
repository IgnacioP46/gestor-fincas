"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { sendMailing, type MailState } from "./actions";

type Recipient = { id: string; name: string; flats: string; hasEmail: boolean };

const input = "w-full rounded-lg border px-3 py-2";

export default function MailForm({
  communityId,
  recipients,
}: {
  communityId: string;
  recipients: Recipient[];
}) {
  const [state, action, pending] = useActionState<MailState, FormData>(
    sendMailing.bind(null, communityId),
    {},
  );
  const [mode, setMode] = useState<"all" | "some">("all");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const subjectRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const withEmail = recipients.filter((r) => r.hasEmail);
  const count = mode === "all" ? withEmail.length : picked.size;

  // Si viene de «Redactar con IA», rellena asunto y mensaje
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("adges-mail-draft");
      if (!raw) return;
      const d = JSON.parse(raw) as {
        communityId: string;
        subject: string;
        body: string;
      };
      if (d.communityId === communityId) {
        if (subjectRef.current) subjectRef.current.value = d.subject;
        if (bodyRef.current) bodyRef.current.value = d.body;
      }
      sessionStorage.removeItem("adges-mail-draft");
    } catch {
      /* sin borrador */
    }
  }, [communityId]);

  function toggle(id: string) {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  }

  if (state.ok)
    return (
      <div
        className="space-y-3 rounded-xl bg-emerald-50 p-6 text-emerald-800"
        role="status"
      >
        <p>{state.message}</p>
        <a href="" className="underline">
          Enviar otro correo
        </a>
      </div>
    );

  return (
    <form
      action={action}
      className="space-y-5 rounded-xl bg-white p-4 shadow sm:p-6"
    >
      <label className="block space-y-1">
        <span className="text-sm">Asunto</span>
        <input
          ref={subjectRef}
          name="subject"
          required
          maxLength={150}
          defaultValue={state.subject ?? ""}
          className={input}
        />
      </label>

      <label className="block space-y-1">
        <span className="text-sm">Mensaje</span>
        <textarea
          ref={bodyRef}
          name="body"
          required
          rows={12}
          maxLength={20000}
          defaultValue={state.body ?? ""}
          className={input}
        />
      </label>

      <label className="block space-y-1">
        <span className="text-sm">
          Adjuntos (hasta 5 archivos, 8 MB en total: PDF, Word, Excel, JPG, PNG)
        </span>
        <input
          type="file"
          name="files"
          multiple
          accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
          className="block w-full text-sm"
        />
      </label>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Destinatarios</legend>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="mode"
            value="all"
            checked={mode === "all"}
            onChange={() => setMode("all")}
          />
          Todos los propietarios con email ({withEmail.length})
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="mode"
            value="some"
            checked={mode === "some"}
            onChange={() => setMode("some")}
          />
          Elegir propietarios
        </label>

        {mode === "some" && (
          <div className="space-y-2">
            <div className="flex gap-3 text-sm">
              <button
                type="button"
                className="underline"
                onClick={() => setPicked(new Set(withEmail.map((r) => r.id)))}
              >
                Marcar todos
              </button>
              <button
                type="button"
                className="underline"
                onClick={() => setPicked(new Set())}
              >
                Quitar todos
              </button>
            </div>
            <ul className="max-h-72 divide-y overflow-y-auto rounded-lg border text-sm">
              {recipients.map((r) => (
                <li key={r.id}>
                  <label
                    className={`flex items-start gap-2 px-3 py-2 ${r.hasEmail ? "" : "opacity-50"}`}
                  >
                    <input
                      type="checkbox"
                      name="owner"
                      value={r.id}
                      disabled={!r.hasEmail}
                      checked={picked.has(r.id)}
                      onChange={() => toggle(r.id)}
                      className="mt-1"
                    />
                    <span className="min-w-0 break-words">
                      {r.name}{" "}
                      <span className="text-gray-500">· {r.flats}</span>
                      {!r.hasEmail && (
                        <span className="text-red-600"> · sin email</span>
                      )}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="text-xs text-gray-500">
          Cada propietario recibe su propio correo: nadie ve las direcciones de
          los demás.
        </p>
      </fieldset>

      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="ok" className="mt-1" />
        <span>He revisado el mensaje y los destinatarios ({count}).</span>
      </label>

      {state.error && (
        <p className="text-sm text-red-600" role="alert">
          {state.error}
        </p>
      )}

      <button
        disabled={pending || count === 0}
        className="rounded-lg bg-black px-4 py-2 text-sm text-white disabled:opacity-50"
      >
        {pending ? "Enviando…" : `Enviar a ${count} propietario(s)`}
      </button>
    </form>
  );
}
