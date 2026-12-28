"use client";
// Importar el Excel de devoluciones en dos pasos: leer, elegir comunidad de cada hoja y confirmar.
import Link from "next/link";
import { useActionState, useState } from "react";
import { input, btnPrimary, btnSecondary } from "@/components/ui";
import { formatEuros } from "@/lib/work-labels";
import { suggestCommunityId } from "@/lib/return-labels";
import type { SheetPreview } from "@/lib/return-parse";
import {
  previewReturnsImport,
  commitReturnsImport,
  type PreviewState,
  type CommitState,
} from "./actions";

type Community = { id: string; name: string };

export default function ImportClient({
  communities,
}: {
  communities: Community[];
}) {
  const [preview, previewAction, reading] = useActionState<
    PreviewState,
    FormData
  >(previewReturnsImport, {});

  if (!preview.sheets) {
    return (
      <form action={previewAction} className="space-y-3">
        <input
          type="file"
          name="file"
          required
          accept=".xlsx"
          className="block text-sm"
        />
        {preview.error && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {preview.error}
          </p>
        )}
        <button className={btnPrimary} disabled={reading}>
          {reading ? "Leyendo el Excel…" : "Leer Excel"}
        </button>
      </form>
    );
  }
  return <Step2 sheets={preview.sheets} communities={communities} />;
}

function Step2({
  sheets,
  communities,
}: {
  sheets: SheetPreview[];
  communities: Community[];
}) {
  // Para cada hoja: comunidad elegida (sugerida si se reconoce) y zona
  const [sel, setSel] = useState<
    Record<string, { communityId: string; area: string }>
  >(() =>
    Object.fromEntries(
      sheets.map((s) => {
        const guess = suggestCommunityId(s.name, communities);
        return [
          s.name,
          { communityId: guess ?? "", area: guess ? "" : s.name },
        ];
      }),
    ),
  );
  const [result, commitAction, committing] = useActionState<
    CommitState,
    FormData
  >(commitReturnsImport, {});

  const chosen = sheets.filter(
    (s) => sel[s.name]?.communityId && s.rows.length > 0,
  );
  const total = chosen.reduce((n, s) => n + s.rows.length, 0);
  const payload = JSON.stringify({
    sheets: chosen.map((s) => ({
      communityId: sel[s.name].communityId,
      area: sel[s.name].area,
      rows: s.rows,
    })),
  });

  if (result.done) {
    return (
      <div className="space-y-3 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
        <p>
          Importadas <b>{result.done.created}</b> devoluciones
          {result.done.skipped > 0 && (
            <> ({result.done.skipped} ya existían y se han saltado)</>
          )}
          . Todas quedan visibles solo para administración.
        </p>
        <Link href="/admin/communities" className="underline">
          Ir a comunidades
        </Link>
      </div>
    );
  }

  return (
    <form action={commitAction} className="space-y-4">
      <p className="text-sm text-slate-600">
        Elige a qué comunidad corresponde cada hoja. Las que dejes en &quot;No
        importar&quot; se ignoran.
      </p>
      {sheets.map((s) => {
        const sum = s.rows.reduce((n, r) => n + r.amountCents + r.feeCents, 0);
        return (
          <div
            key={s.name}
            className="space-y-2 rounded-lg border border-slate-200 p-4 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">
                Hoja «{s.name}»{" "}
                <span className="font-normal text-slate-500">
                  · {s.rows.length} devoluciones · {formatEuros(sum)}
                </span>
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="space-y-1 sm:col-span-2">
                <span className="text-xs text-slate-500">Comunidad</span>
                <select
                  value={sel[s.name].communityId}
                  onChange={(e) =>
                    setSel((p) => ({
                      ...p,
                      [s.name]: { ...p[s.name], communityId: e.target.value },
                    }))
                  }
                  className={input}
                >
                  <option value="">No importar</option>
                  {communities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-xs text-slate-500">Zona (opcional)</span>
                <input
                  value={sel[s.name].area}
                  onChange={(e) =>
                    setSel((p) => ({
                      ...p,
                      [s.name]: { ...p[s.name], area: e.target.value },
                    }))
                  }
                  maxLength={80}
                  placeholder="Garaje, locales…"
                  className={input}
                />
              </label>
            </div>
            {s.skipped.length > 0 && (
              <details className="text-xs text-slate-500">
                <summary className="cursor-pointer">
                  {s.skipped.length} fila(s) omitidas (totales, notas…)
                </summary>
                <ul className="mt-1 list-disc pl-5">
                  {s.skipped.map((x) => (
                    <li key={x.row}>
                      Fila {x.row}: {x.text}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {s.ignoredHeaders.length > 0 && (
              <p className="text-xs text-slate-400">
                Columnas que no se importan: {s.ignoredHeaders.join(", ")}
              </p>
            )}
          </div>
        );
      })}

      <input type="hidden" name="payload" value={payload} />
      {result.error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {result.error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button className={btnPrimary} disabled={committing || total === 0}>
          {committing ? "Importando…" : `Importar ${total} devoluciones`}
        </button>
        <a href="/admin/returns/import" className={btnSecondary}>
          Cancelar
        </a>
      </div>
    </form>
  );
}
