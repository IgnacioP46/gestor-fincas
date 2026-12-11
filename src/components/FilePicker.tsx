"use client";

import { useRef, useState } from "react";
import { Paperclip, X } from "lucide-react";

export default function FilePicker({
  name = "files",
  max = 4,
  maxSize = 5 * 1024 * 1024,
  accept = ".jpg,.jpeg,.png,.webp,.pdf",
}: {
  name?: string;
  max?: number;
  maxSize?: number;
  accept?: string;
}) {
  const hidden = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");

  // El input oculto es el que viaja en el formulario
  function sync(next: File[]) {
    const dt = new DataTransfer();
    next.forEach((f) => dt.items.add(f));
    if (hidden.current) hidden.current.files = dt.files;
    setFiles(next);
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = ""; // permite volver a elegir el mismo archivo
    const next = [...files];
    let err = "";

    for (const f of picked) {
      const dup = next.some(
        (x) =>
          x.name === f.name &&
          x.size === f.size &&
          x.lastModified === f.lastModified,
      );
      if (dup) continue;
      if (f.size > maxSize) {
        err = `"${f.name}" supera los ${Math.round(maxSize / 1024 / 1024)} MB`;
      } else if (next.length >= max) {
        err = `Máximo ${max} archivos`;
      } else {
        next.push(f);
      }
    }
    setError(err);
    sync(next);
  }

  return (
    <div className="space-y-2">
      <input
        ref={hidden}
        type="file"
        name={name}
        multiple
        className="hidden"
        tabIndex={-1}
      />

      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
        <Paperclip size={16} />
        Añadir archivos
        <input
          type="file"
          multiple
          accept={accept}
          onChange={onPick}
          className="hidden"
        />
      </label>
      <span className="ml-3 text-xs text-slate-500">
        {files.length}/{max} · puedes añadirlos de uno en uno o varios a la vez
      </span>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {files.length > 0 && (
        <ul className="divide-y rounded-lg border border-slate-200 bg-white text-sm">
          {files.map((f, i) => (
            <li
              key={`${f.name}-${f.lastModified}`}
              className="flex items-center justify-between gap-3 px-3 py-2"
            >
              <span className="truncate">
                {f.name}{" "}
                <span className="text-slate-400">
                  ({Math.max(1, Math.round(f.size / 1024))} KB)
                </span>
              </span>
              <button
                type="button"
                onClick={() => sync(files.filter((_, j) => j !== i))}
                className="text-slate-500 hover:text-red-600"
                aria-label={`Quitar ${f.name}`}
              >
                <X size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
