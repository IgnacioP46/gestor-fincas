"use client";
// Formulario de consulta con constructor de preguntas (crear y editar).
// Lo escrito se conserva si el servidor devuelve un error.
import { useActionState, useState } from "react";
import { ArrowUp, ArrowDown, Trash2, Plus } from "lucide-react";
import { card, input, btnPrimary, btnSecondary } from "@/components/ui";
import {
  QUESTION_TYPE_LABELS,
  MAX_QUESTIONS,
  type QuestionType,
  type QuestionDraft,
} from "@/lib/survey-labels";
import type { SurveyFormState } from "./actions";

export type SurveyDefaults = {
  title: string;
  description: string;
  communityId: string;
  publishAt: string; // aaaa-mm-dd
  endsAt: string; // aaaa-mm-dd
  anonymous: boolean;
  questions: QuestionDraft[];
};

// En pantalla las opciones se escriben una por línea
type QState = {
  text: string;
  type: QuestionType;
  required: boolean;
  optionsText: string;
};

const toState = (q: QuestionDraft): QState => ({
  text: q.text,
  type: q.type,
  required: q.required,
  optionsText: q.options.join("\n"),
});
const emptyQuestion = (): QState => ({
  text: "",
  type: "SINGLE",
  required: true,
  optionsText: "",
});

export default function SurveyForm({
  action,
  defaults,
  communities,
  heading,
  submitLabel,
  locked = false,
}: {
  action: (
    prev: SurveyFormState,
    formData: FormData,
  ) => Promise<SurveyFormState>;
  defaults: SurveyDefaults;
  communities: { id: string; name: string }[];
  heading: string;
  submitLabel: string;
  locked?: boolean; // con respuestas: preguntas, comunidad y anonimato no se pueden tocar
}) {
  const [state, formAction, pending] = useActionState<
    SurveyFormState,
    FormData
  >(action, {});
  const [v, setV] = useState({
    title: defaults.title,
    description: defaults.description,
    communityId: defaults.communityId,
    publishAt: defaults.publishAt,
    endsAt: defaults.endsAt,
    anonymous: defaults.anonymous,
  });
  const [qs, setQs] = useState<QState[]>(
    defaults.questions.length
      ? defaults.questions.map(toState)
      : [emptyQuestion()],
  );

  const set = (k: keyof typeof v, val: string | boolean) =>
    setV((p) => ({ ...p, [k]: val }));
  const setQ = (i: number, patch: Partial<QState>) =>
    setQs((p) => p.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  const move = (i: number, d: -1 | 1) =>
    setQs((p) => {
      const j = i + d;
      if (j < 0 || j >= p.length) return p;
      const c = [...p];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });

  // Lo que viaja al servidor: las preguntas como JSON
  const questionsJson = JSON.stringify(
    qs.map((q) => ({
      text: q.text,
      type: q.type,
      required: q.required,
      options: q.optionsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
    })),
  );

  return (
    <form
      action={formAction}
      className={`${card} grid gap-4 p-6 md:grid-cols-2`}
    >
      <h2 className="font-medium md:col-span-2">{heading}</h2>

      <label className="space-y-1 md:col-span-2">
        <span className="text-sm">Título</span>
        <input
          name="title"
          value={v.title}
          onChange={(e) => set("title", e.target.value)}
          maxLength={150}
          placeholder="¿Qué día prefieres para la junta?"
          className={input}
        />
      </label>

      <label className="space-y-1 md:col-span-2">
        <span className="text-sm">
          Descripción (opcional, la ven los propietarios)
        </span>
        <textarea
          name="description"
          value={v.description}
          onChange={(e) => set("description", e.target.value)}
          rows={3}
          maxLength={2000}
          className={input}
        />
      </label>

      <label className="space-y-1 md:col-span-2">
        <span className="text-sm">Comunidad destinataria</span>
        {/* Un campo deshabilitado no se envía: con respuestas va en un hidden */}
        <select
          name={locked ? undefined : "communityId"}
          value={v.communityId}
          onChange={(e) => set("communityId", e.target.value)}
          disabled={locked}
          className={input}
        >
          <option value="">Elige una comunidad…</option>
          {communities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        {locked && (
          <input type="hidden" name="communityId" value={v.communityId} />
        )}
      </label>

      <label className="space-y-1">
        <span className="text-sm">Se publica el día</span>
        <input
          type="date"
          name="publishAt"
          value={v.publishAt}
          onChange={(e) => set("publishAt", e.target.value)}
          className={input}
        />
        <span className="block text-xs text-slate-500">
          Los propietarios la ven desde ese día. Si pones una fecha futura,
          queda programada.
        </span>
      </label>

      <label className="space-y-1">
        <span className="text-sm">Último día para responder</span>
        <input
          type="date"
          name="endsAt"
          value={v.endsAt}
          onChange={(e) => set("endsAt", e.target.value)}
          className={input}
        />
        <span className="block text-xs text-slate-500">
          Vacío = sin fecha límite.
        </span>
      </label>

      <label className="flex items-start gap-2 md:col-span-2">
        <input
          type="checkbox"
          name="anonymous"
          checked={v.anonymous}
          onChange={(e) => set("anonymous", e.target.checked)}
          disabled={locked}
          className="mt-1"
        />
        <span className="text-sm">
          Consulta anónima{" "}
          <span className="block text-xs text-slate-500">
            La administración no verá qué propietario dio cada respuesta (el
            sistema solo recuerda quién ha votado, para evitar duplicados).
          </span>
        </span>
      </label>

      {/* Constructor de preguntas */}
      <fieldset disabled={locked} className="space-y-3 md:col-span-2">
        <legend className="mb-1 text-sm font-medium">Preguntas</legend>
        {locked && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            Ya hay respuestas: las preguntas, la comunidad y el anonimato no se
            pueden modificar.
          </p>
        )}

        {qs.map((q, i) => (
          <div
            key={i}
            className="space-y-3 rounded-lg border border-slate-200 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-slate-600">
                Pregunta {i + 1}
              </span>
              <span className="flex gap-1">
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  aria-label="Subir"
                  className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === qs.length - 1}
                  aria-label="Bajar"
                  className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                >
                  <ArrowDown size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setQs((p) => p.filter((_, j) => j !== i))}
                  disabled={qs.length === 1}
                  aria-label="Borrar pregunta"
                  className="rounded p-1 text-red-600 hover:bg-red-50 disabled:opacity-30"
                >
                  <Trash2 size={16} />
                </button>
              </span>
            </div>

            <input
              value={q.text}
              onChange={(e) => setQ(i, { text: e.target.value })}
              maxLength={300}
              placeholder="Escribe la pregunta"
              className={input}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={q.type}
                onChange={(e) =>
                  setQ(i, { type: e.target.value as QuestionType })
                }
                className={input}
              >
                {(Object.keys(QUESTION_TYPE_LABELS) as QuestionType[]).map(
                  (t) => (
                    <option key={t} value={t}>
                      {QUESTION_TYPE_LABELS[t]}
                    </option>
                  ),
                )}
              </select>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={q.required}
                  onChange={(e) => setQ(i, { required: e.target.checked })}
                />
                Respuesta obligatoria
              </label>
            </div>

            {(q.type === "SINGLE" || q.type === "MULTIPLE") && (
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">
                  Opciones: una por línea (mínimo 2)
                </span>
                <textarea
                  value={q.optionsText}
                  onChange={(e) => setQ(i, { optionsText: e.target.value })}
                  rows={4}
                  placeholder={"Lunes 18:00\nMartes 18:00\nMiércoles 20:00"}
                  className={input}
                />
              </label>
            )}
            {q.type === "RATING" && (
              <p className="text-xs text-slate-500">
                El propietario puntuará de 1 (muy mal) a 5 (muy bien).
              </p>
            )}
            {q.type === "TEXT" && (
              <p className="text-xs text-slate-500">
                El propietario escribirá su respuesta (máx. 1000 caracteres).
              </p>
            )}
          </div>
        ))}

        <button
          type="button"
          onClick={() => setQs((p) => [...p, emptyQuestion()])}
          disabled={qs.length >= MAX_QUESTIONS}
          className={`${btnSecondary} inline-flex items-center gap-1`}
        >
          <Plus size={16} /> Añadir pregunta
        </button>
      </fieldset>

      <input type="hidden" name="questions" value={questionsJson} />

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
          {pending ? "Guardando…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
