// Resultado de una acción de formulario cuando algo falla.
// fieldErrors: clave del campo -> mensaje ("name", "phones.2", "communityIds"...)
// values: lo que el usuario había escrito, para no perderlo
export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
} | null;
