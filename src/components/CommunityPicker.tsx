"use client";

import { useState } from "react";
import { X } from "lucide-react";

type Option = { id: string; name: string };

// Minúsculas y sin tildes, para que "Asuncion" encuentre "Asunción"
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

// Selector múltiple con buscador y etiquetas.
// Las elegidas se envían como campos ocultos "communityIds".
// error: mensaje del servidor que se muestra bajo el campo.
export default function CommunityPicker({
  options,
  initial = [],
  name = "communityIds",
  error,
}: {
  options: Option[];
  initial?: string[];
  name?: string;
  error?: string;
}) {
  const [selected, setSelected] = useState<string[]>(initial);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const byId = new Map(options.map((o) => [o.id, o]));

  // Coincidencias: no elegidas todavía y que contengan el texto buscado
  const matches = options
    .filter(
      (o) => !selected.includes(o.id) && norm(o.name).includes(norm(query)),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  const shown = matches.slice(0, 8); // nunca más de 8 resultados a la vez

  const add = (id: string) => {
    setSelected((p) => [...p, id]);
    setQuery("");
  };

  return (
    <div className="relative space-y-2">
      <span className="text-sm">Comunidades que atiende</span>

      {/* Etiquetas de las comunidades elegidas */}
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selected.map((id) => (
            <span
              key={id}
              className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs text-indigo-700"
            >
              {byId.get(id)?.name ?? "Comunidad"}
              <button
                type="button"
                onClick={() => setSelected((p) => p.filter((x) => x !== id))}
                aria-label="Quitar"
              >
                <X size={12} />
              </button>
              {/* Valor que viaja en el formulario */}
              <input type="hidden" name={name} value={id} />
            </span>
          ))}
        </div>
      )}

      {/* Buscador */}
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        placeholder="Buscar comunidad para añadir..."
        className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 ${
          error ? "border-red-500 ring-2 ring-red-100" : "border-slate-300"
        }`}
      />

      {/* Error del servidor, siempre visible bajo el campo */}
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}

      {/* Lista desplegable de resultados */}
      {open && (
        <ul className="absolute z-10 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg">
          {shown.length === 0 && (
            <li className="px-3 py-2 text-sm text-slate-500">Sin resultados</li>
          )}
          {shown.map((o) => (
            <li key={o.id}>
              {/* onMouseDown evita que el campo pierda el foco antes de elegir */}
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  add(o.id);
                }}
                className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50"
              >
                {o.name}
              </button>
            </li>
          ))}
          {matches.length > shown.length && (
            <li className="border-t px-3 py-2 text-xs text-slate-500">
              {matches.length - shown.length} más: sigue escribiendo para
              filtrar
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
