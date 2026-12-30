import { z } from "zod";

// Caracteres de control (incluye el byte nulo, que hace fallar a PostgreSQL)
const CONTROL = /[\u0000-\u001F\u007F]/;
// < y > son los que permiten meter etiquetas HTML
const ETIQUETAS = /[<>]/;

/** Texto corto obligatorio: sin espacios sobrantes, con máximo y sin caracteres peligrosos. */
export function texto(etiqueta: string, max: number) {
  return z
    .string()
    .trim()
    .min(1, `${etiqueta}: obligatorio`)
    .max(max, `${etiqueta}: máximo ${max} caracteres`)
    .refine(
      (v) => !CONTROL.test(v),
      `${etiqueta}: contiene caracteres no permitidos`,
    )
    .refine((v) => !ETIQUETAS.test(v), `${etiqueta}: no puede contener < ni >`);
}

/** Código de error de Prisma, si lo hay (P2002 = repetido, P2025 = no existe). */
export function codigoPrisma(e: unknown): string | undefined {
  return typeof e === "object" && e && "code" in e
    ? String((e as { code: unknown }).code)
    : undefined;
}
