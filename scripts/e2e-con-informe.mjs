// Lanza Playwright y, al terminar (con fallos o sin ellos), empaqueta
// la carpeta informe-e2e en informe-e2e.zip.
// Uso: npm run e2e            (todo)
//      npm run e2e -- --project=movil   (los argumentos se pasan a Playwright)
import { spawnSync } from "node:child_process";
import fs from "node:fs";

const args = process.argv.slice(2);

// 1) Ejecutar las pruebas (shell:true para que funcione npx en Windows)
const r = spawnSync("npx", ["playwright", "test", ...args], {
  stdio: "inherit",
  shell: true,
});

// 2) Crear el zip con el informe
const carpeta = "informe-e2e";
const zip = "informe-e2e.zip";

if (fs.existsSync(carpeta)) {
  fs.rmSync(zip, { force: true });
  const z =
    process.platform === "win32"
      ? spawnSync(
          "powershell",
          [
            "-NoProfile",
            "-Command",
            `Compress-Archive -Path '${carpeta}\\*' -DestinationPath '${zip}' -Force`,
          ],
          { stdio: "inherit" },
        )
      : spawnSync("zip", ["-r", zip, carpeta], { stdio: "inherit" });

  if (z.status === 0) console.log(`\nInforme listo: ${zip}`);
  else console.log("\nNo se pudo crear el zip del informe.");
} else {
  console.log("\nNo se generó la carpeta informe-e2e.");
}

// 3) Mantener el código de salida de Playwright (0 = todo bien)
process.exit(r.status ?? 1);