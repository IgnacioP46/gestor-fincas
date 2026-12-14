// Mensaje de error bajo un campo
export function FieldError({ msg }: { msg?: string }) {
  return msg ? (
    <p role="alert" className="text-xs text-red-600">
      {msg}
    </p>
  ) : null;
}

// Clase del borde: rojo si el campo tiene error
export const fieldClass = (hasError: boolean) =>
  `w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 ${
    hasError ? "border-red-500 ring-2 ring-red-100" : "border-slate-300"
  }`;

// Aviso junto al botón de guardar
export function SaveNotice({ error }: { error?: string }) {
  return error ? (
    <p
      role="alert"
      className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
    >
      {error}
    </p>
  ) : null;
}
