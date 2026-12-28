"use client";

import { useState } from "react";
import Link from "next/link";

type Source = { title: string; href: string };

export default function OwnerAsk() {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<Source[]>([]);
  const [error, setError] = useState("");

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setAnswer("");
    setSources([]);
    try {
      const res = await fetch("/api/ai/owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Error inesperado");
      else {
        setAnswer(data.answer);
        setSources(data.sources);
      }
    } catch {
      setError("No se pudo conectar con el servidor");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={ask}
        className="space-y-4 rounded-xl bg-white p-4 shadow sm:p-6"
      >
        <label className="block space-y-1">
          <span className="text-sm">Tu pregunta</span>
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            required
            rows={3}
            maxLength={600}
            className="w-full rounded-lg border px-3 py-2"
            placeholder="¿Qué se aprobó sobre el ascensor en la última junta?"
          />
        </label>
        <button
          disabled={loading}
          className="rounded-lg bg-black px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          {loading ? "Consultando..." : "Preguntar"}
        </button>
      </form>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {answer && (
        <div className="space-y-3 rounded-xl bg-white p-4 shadow sm:p-6">
          <p className="whitespace-pre-wrap break-words text-sm">{answer}</p>
          {sources.length > 0 && (
            <div className="border-t pt-3 text-sm">
              <p className="font-medium">Documentos consultados</p>
              <ul className="list-disc pl-5">
                {sources.map((s) => (
                  <li key={s.href} className="break-words">
                    {s.href.startsWith("/api/") ? (
                      <a href={s.href} target="_blank" className="underline">
                        {s.title}
                      </a>
                    ) : (
                      <Link href={s.href} className="underline">
                        {s.title}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
