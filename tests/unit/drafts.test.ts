import { describe, it, expect } from "vitest";
import {
  DRAFT_TYPES,
  buildDraftPrompt,
  fillPlaceholders,
} from "@/lib/ai/drafts";

const moroso = DRAFT_TYPES.find((t) => t.id === "moroso")!;
const values = {
  destinatario: "Ana Pérez",
  piso: "2ºB",
  importe: "350,00 €",
  concepto: "Cuotas de octubre a diciembre",
  tono: "Amistoso",
};

describe("borradores con IA", () => {
  it("todos los desplegables tienen opciones y los tipos tienen campos", () => {
    for (const t of DRAFT_TYPES) {
      expect(t.fields.length).toBeGreaterThan(0);
      for (const f of t.fields) {
        if (f.kind === "select") expect(f.options?.length).toBeGreaterThan(0);
      }
    }
  });

  it("los tipos con datos sensibles no se pueden enviar a la nube", () => {
    expect(DRAFT_TYPES.find((t) => t.id === "acta")!.cloudOk).toBe(false);
    expect(DRAFT_TYPES.find((t) => t.id === "respuesta")!.cloudOk).toBe(false);
  });

  it("en local el prompt lleva los datos reales", () => {
    const p = buildDraftPrompt(moroso, values, "C.P. Prueba", false, "hoy");
    expect(p).toContain("Ana Pérez");
    expect(p).toContain("350,00 €");
    expect(p).toContain("C.P. Prueba");
  });

  it("en la nube el prompt NO lleva datos personales ni el nombre de la comunidad", () => {
    const p = buildDraftPrompt(moroso, values, "C.P. Prueba", true, "hoy");
    expect(p).not.toContain("Ana Pérez");
    expect(p).not.toContain("2ºB");
    expect(p).not.toContain("350,00");
    expect(p).not.toContain("C.P. Prueba");
    expect(p).toContain("[IMPORTE PENDIENTE]");
    // el concepto no es dato personal: sí se envía
    expect(p).toContain("Cuotas de octubre a diciembre");
  });

  it("sustituye marcadores que el modelo deja sin rellenar (local)", () => {
    const out = fillPlaceholders(
      "Debe [IMPORTE] por [CONCEPTO] ([piso]) en [NOMBRE DE LA COMUNIDAD].",
      moroso,
      values,
      "C.P. Prueba",
      false,
    );
    expect(out).toBe(
      "Debe 350,00 € por Cuotas de octubre a diciembre (2ºB) en C.P. Prueba.",
    );
  });

  it("en la nube los datos personales siguen como marcador", () => {
    const out = fillPlaceholders(
      "Debe [IMPORTE] por [CONCEPTO].",
      moroso,
      values,
      "C.P. Prueba",
      true,
    );
    expect(out).toContain("[IMPORTE]");
    expect(out).toContain("Cuotas de octubre a diciembre");
  });

  it("un valor con símbolos especiales no rompe la sustitución", () => {
    const out = fillPlaceholders(
      "Concepto: [CONCEPTO]",
      moroso,
      { ...values, concepto: "Cuota $& (extra) \\1" },
      "X",
      false,
    );
    expect(out).toBe("Concepto: Cuota $& (extra) \\1");
  });
});
