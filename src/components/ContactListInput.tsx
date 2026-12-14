"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { FieldError, fieldClass } from "@/components/FormBits";

// Teléfono: 9 a 15 dígitos, "+" inicial opcional y separadores simples
const PHONE_PATTERN = String.raw`\+?[0-9]([ .\-]?[0-9]){8,14}`;

// Lista de teléfonos o correos: un campo por línea y botón para añadir otro.
// errors: errores del servidor; la clave es "<name>.<posición>" (p. ej. "phones.1")
export default function ContactListInput({
  name,
  label,
  addLabel,
  initial = [],
  type = "text",
  placeholder,
  max = 10,
  errors = {},
}: {
  name: string;
  label: string;
  addLabel: string;
  initial?: string[];
  type?: "text" | "email" | "tel";
  placeholder?: string;
  max?: number;
  errors?: Record<string, string>;
}) {
  // El estado vive en el cliente: no se pierde cuando el servidor devuelve errores
  const [items, setItems] = useState<string[]>(initial);

  const change = (i: number, raw: string) => {
    const v = type === "tel" ? raw.replace(/[^\d+\s.\-]/g, "") : raw;
    setItems((p) => p.map((x, j) => (j === i ? v : x)));
  };

  return (
    <div className="space-y-2">
      <span className="text-sm">{label}</span>
      {errors[name] && <FieldError msg={errors[name]} />}
      {items.length === 0 && <p className="text-xs text-slate-500">Ninguno</p>}

      {items.map((v, i) => (
        <div key={i} className="space-y-1">
          <div className="flex gap-2">
            <input
              name={name}
              type={type}
              value={v}
              placeholder={placeholder}
              maxLength={type === "tel" ? 20 : 120}
              inputMode={type === "tel" ? "tel" : undefined}
              pattern={type === "tel" ? PHONE_PATTERN : undefined}
              title={
                type === "tel"
                  ? "Entre 9 y 15 dígitos (puede empezar por +)"
                  : undefined
              }
              aria-invalid={!!errors[`${name}.${i}`]}
              onChange={(e) => change(i, e.target.value)}
              className={fieldClass(!!errors[`${name}.${i}`])}
            />
            <button
              type="button"
              onClick={() => setItems((p) => p.filter((_, j) => j !== i))}
              className="rounded-lg border border-slate-300 px-2 text-slate-500 hover:text-red-600"
              aria-label="Quitar"
            >
              <X size={16} />
            </button>
          </div>
          <FieldError msg={errors[`${name}.${i}`]} />
        </div>
      ))}

      {items.length < max && (
        <button
          type="button"
          onClick={() => setItems((p) => [...p, ""])}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1 text-sm hover:bg-slate-50"
        >
          <Plus size={14} /> {addLabel}
        </button>
      )}
    </div>
  );
}
