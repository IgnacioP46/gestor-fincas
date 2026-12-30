import type {
  FullResult,
  Reporter,
  TestCase,
  TestResult,
  TestStep,
} from "@playwright/test/reporter";
import fs from "node:fs";
import path from "node:path";

const OUT = path.join(process.cwd(), "informe-e2e");
const strip = (s: string) => s.replace(/\u001b\[[0-9;]*m/g, "");
const safe = (s: string) =>
  s
    .replace(/[^\p{L}\p{N}._-]+/gu, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 70);

// Pasos legibles: acciones de la página, comprobaciones y pasos propios
function pasos(steps: TestStep[], depth = 0): string[] {
  const out: string[] = [];
  for (const s of steps) {
    const util = ["pw:api", "expect", "test.step"].includes(s.category);
    if (util) {
      const err = s.error
        ? `   ✘ ${strip(s.error.message ?? "").split("\n")[0]}`
        : "";
      out.push(`${"  ".repeat(depth)}- ${strip(s.title)}${err}`);
    }
    out.push(...pasos(s.steps, util ? depth + 1 : depth));
  }
  return out;
}

class Informe implements Reporter {
  private items: { test: TestCase; result: TestResult }[] = [];

  onBegin() {
    fs.rmSync(OUT, { recursive: true, force: true });
    fs.mkdirSync(path.join(OUT, "imagenes"), { recursive: true });
    fs.mkdirSync(path.join(OUT, "pasos"), { recursive: true });
  }

  onTestEnd(test: TestCase, result: TestResult) {
    this.items.push({ test, result });
  }

  onEnd(final: FullResult) {
    const fallos: string[] = [];
    const resumen: string[] = [];
    let n = 0;

    for (const { test, result } of this.items) {
      n++;
      const proyecto = test.parent.project()?.name ?? "";
      const titulo = test.titlePath().slice(3).join(" › ");
      const ok = result.status === "passed";
      const base = `${String(n).padStart(2, "0")}_${safe(proyecto)}_${safe(titulo)}`;

      // Copia imágenes y trazas a la carpeta del informe
      const archivos: string[] = [];
      for (const a of result.attachments) {
        if (!a.path || !fs.existsSync(a.path)) continue;
        if (a.contentType === "image/png") {
          const dest = path.join("imagenes", `${base}.png`);
          fs.copyFileSync(a.path, path.join(OUT, dest));
          archivos.push(dest);
        } else if (a.name === "trace") {
          const dest = path.join("pasos", `${base}.zip`);
          fs.copyFileSync(a.path, path.join(OUT, dest));
          archivos.push(dest);
        }
      }

      resumen.push(
        `${ok ? "✔" : "✘"} [${proyecto}] ${titulo}  (${result.status}, ${result.duration} ms)`,
        ...pasos(result.steps).map((l) => "    " + l),
        "",
      );

      if (!ok && result.status !== "skipped") {
        const err = strip(result.error?.message ?? "Sin mensaje de error");
        fallos.push(
          `FALLO ${fallos.length + 1}: [${proyecto}] ${titulo}`,
          `Archivo: ${path.relative(process.cwd(), test.location.file)}:${test.location.line}`,
          `Error:`,
          err.length > 1500 ? err.slice(0, 1500) + "\n[...recortado]" : err,
          `Imagen / traza:`,
          ...archivos.map((f) => `  informe-e2e/${f.replace(/\\/g, "/")}`),
          "-".repeat(70),
          "",
        );
      }
    }

    const total = this.items.length;
    const malos = this.items.filter(
      (i) => i.result.status !== "passed" && i.result.status !== "skipped",
    ).length;
    const cabecera = [
      `Informe E2E — ${new Date().toLocaleString("es-ES")}`,
      `Resultado: ${final.status} · ${total - malos} correctos · ${malos} con fallo · ${total} en total`,
      "=".repeat(70),
      "",
    ];

    fs.writeFileSync(
      path.join(OUT, "fallos.txt"),
      [...cabecera, ...(fallos.length ? fallos : ["Ningún fallo. 🎉"])].join(
        "\n",
      ),
    );
    fs.writeFileSync(
      path.join(OUT, "resumen-pasos.txt"),
      [...cabecera, ...resumen].join("\n"),
    );
  }
}

export default Informe;
