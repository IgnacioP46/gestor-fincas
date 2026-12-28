"use client";

import { useState } from "react";
import Link from "next/link";

type Source = { title: string; href: string };

export default function AskForm({
  communities,
  initialCommunityId,
}: {
  communities: { id: string; name: string }[];
  initialCommunityId?: string;
}) {
  const [communityId, setCommunityId] = useState(
    initialCommunityId && communities.some((c) => c.id === initialCommunityId)
      ? initialCommunityId
      : (communities[0]?.id ?? ""),
  );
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
      const res = await fetch("/api/ai/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ communityId, question }),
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

  const input = "w-full border rounded-lg px-3 py-2";

  return (
    <div className="space-y-4">
      <form
        onSubmit={ask}
        className="bg-white p-4 sm:p-6 rounded-xl shadow space-y-4"
      >
        <label className="space-y-1 block">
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
        <label className="space-y-1 block">
          <span className="text-sm">Pregunta</span>
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            required
            rows={3}
            maxLength={1000}
            className={input}
            placeholder="¿Qué se aprobó sobre el ascensor en la última junta?"
          />
        </label>
        <button
          disabled={loading || !communityId}
          className="bg-black text-white rounded-lg px-4 py-2 text-sm disabled:opacity-50"
        >
          {loading ? "Consultando..." : "Preguntar"}
        </button>
      </form>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {answer && (
        <div className="bg-white p-4 sm:p-6 rounded-xl shadow space-y-3">
          <p className="whitespace-pre-wrap break-words text-sm">{answer}</p>
          {sources.length > 0 && (
            <div className="text-sm border-t pt-3">
              <p className="font-medium">Fuentes consultadas</p>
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
