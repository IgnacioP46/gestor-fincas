import { describe, it, expect } from "vitest";
import { selectChunks, type Chunk } from "@/lib/ai/retrieve";
import { normalizeFloor } from "@/lib/units";

const chunk = (title: string, text: string): Chunk => ({
  title,
  href: `/x/${title}`,
  text,
});

const chunks = [
  chunk(
    "Acta ascensor",
    "Se aprobó la reparación del ascensor por 3.000 euros.",
  ),
  chunk("Acta jardín", "Se acordó podar el jardín en primavera."),
  chunk("Acta portero", "El portero tendrá vacaciones en agosto."),
];

describe("búsqueda de fragmentos para la IA", () => {
  it("elige el fragmento relacionado con la pregunta", () => {
    const r = selectChunks(chunks, "¿Qué se aprobó del ascensor?");
    expect(r[0].title).toBe("Acta ascensor");
  });

  it("ignora tildes y mayúsculas", () => {
    const r = selectChunks(chunks, "JARDÍN");
    expect(r[0].title).toBe("Acta jardín");
  });

  it("una pregunta solo con palabras vacías no devuelve nada", () => {
    expect(selectChunks(chunks, "que los las")).toEqual([]);
  });

  it("respeta el máximo de fragmentos y de caracteres", () => {
    const many = Array.from({ length: 10 }, (_, i) =>
      chunk(`c${i}`, "ascensor ".repeat(50)),
    );
    expect(selectChunks(many, "ascensor", 100000, 3)).toHaveLength(3);
    expect(selectChunks(many, "ascensor", 500, 10).length).toBeLessThanOrEqual(
      1,
    );
  });
});

describe("plantas", () => {
  it("normaliza 0 a bajo y los locales", () => {
    expect(normalizeFloor("0")).toBe("bajo");
    expect(normalizeFloor("local 1")).toBe("local");
    expect(normalizeFloor("3")).toBe("3");
  });
});
