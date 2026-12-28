"use client";

import { useState } from "react";
import { DRAFT_TYPES } from "@/lib/ai/drafts";
import { useRouter } from "next/navigation";

const input = "w-full rounded-lg border px-3 py-2";

export default function DraftForm({
  communities,
  initialCommunityId,
  cloudAvailable,
}: {
  communities: { id: string; name: string }[];
  initialCommunityId?: string;
  cloudAvailable: boolean;
}) {
  const [typeId, setTypeId] = useState(DRAFT_TYPES[0].id);
  const [communityId, setCommunityId] = useState(
    initialCommunityId && communities.some((c) => c.id === initialCommunityId)
      ? initialCommunityId
      : (communities[0]?.id ?? ""),
  );
  const [values, setValues] = useState<Record<string, string>>({});
  const [useCloud, setUseCloud] = useState(false);
  const [loading, setLoading] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const router = useRouter();

  const t = DRAFT_TYPES.find((x) => x.id === typeId)!;

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setText("");
    setCopied(false);
    try {
      const res = await fetch("/api/ai/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: typeId,
          communityId,
          fields: values,
          useCloud: useCloud && t.cloudOk,
        }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Error inesperado");
      else setText(data.text);
    } catch {
      setError("No se pudo conectar con el servidor");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section id="redactar" className="space-y-4">
      <h2 className="text-lg font-semibold">Redactar con IA</h2>
      <p className="text-sm text-gray-600">
        Genera un borrador que puedes editar. Revísalo siempre antes de enviarlo
        (y comprueba los plazos de convocatoria de la Ley de Propiedad
        Horizontal).
      </p>

      <form
        onSubmit={generate}
        className="space-y-4 rounded-xl bg-white p-4 shadow sm:p-6"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block min-w-0 space-y-1">
            <span className="text-sm">Documento</span>
            <select
              value={typeId}
              onChange={(e) => {
                setTypeId(e.target.value);
                setValues({});
                setText("");
              }}
              className={input}
            >
              {DRAFT_TYPES.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block min-w-0 space-y-1">
            <span className="text-sm">Comunidad</span>
            <select
              value={communityId}
              onChange={(e) => setCommunityId(e.target.value)}
              className={input}
            >
              {communities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {t.fields.map((f) => {
            const wide = f.kind === "textarea";
            const common = {
              value: values[f.key] ?? "",
              onChange: (
                e: React.ChangeEvent<
                  HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
                >,
              ) => setValues({ ...values, [f.key]: e.target.value }),
              required: f.required,
              className: input,
            };
            return (
              <label
                key={`${typeId}-${f.key}`}
                className={`block min-w-0 space-y-1 ${wide ? "sm:col-span-2" : ""}`}
              >
                <span className="text-sm">{f.label}</span>
                {f.kind === "textarea" ? (
                  <textarea
                    {...common}
                    rows={4}
                    maxLength={4000}
                    placeholder={f.placeholder}
                  />
                ) : f.kind === "select" ? (
                  <select {...common} value={values[f.key] ?? ""}>
                    <option value="" disabled>
                      Selecciona una opción…
                    </option>
                    {f.options?.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    {...common}
                    type={f.kind ?? "text"}
                    maxLength={300}
                    placeholder={f.placeholder}
                  />
                )}
              </label>
            );
          })}
        </div>

        {cloudAvailable && t.cloudOk && (
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={useCloud}
              onChange={(e) => setUseCloud(e.target.checked)}
              className="mt-1"
            />
            <span>
              Usar IA en la nube (más calidad). Los datos personales y el nombre
              de la comunidad se sustituyen por marcadores como [IMPORTE] que
              rellenarás tú. No escribas nombres ni DNI en los demás campos.
            </span>
          </label>
        )}

        <button
          disabled={loading || !communityId}
          className="rounded-lg bg-black px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          {loading ? "Redactando…" : "Generar borrador"}
        </button>
      </form>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {text && (
        <div className="space-y-3 rounded-xl bg-white p-4 shadow sm:p-6">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={16}
            className={`${input} font-sans text-sm`}
          />
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(text);
              setCopied(true);
            }}
            className="rounded-lg border px-4 py-2 text-sm"
          >
            {copied ? "Copiado" : "Copiar texto"}
          </button>
          <button
            type="button"
            onClick={() => {
              sessionStorage.setItem(
                "adges-mail-draft",
                JSON.stringify({ communityId, subject: t.label, body: text }),
              );
              router.push(`/admin/communities/${communityId}/mail`);
            }}
            className="ml-2 rounded-lg bg-black px-4 py-2 text-sm text-white"
          >
            Enviar por correo a los vecinos
          </button>
        </div>
      )}
    </section>
  );
}
