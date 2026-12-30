import { defineConfig, devices } from "@playwright/test";
import nextEnv from "@next/env";
import path from "node:path";

// Carga el .env del proyecto (para leer TEST_DATABASE_URL)
nextEnv.loadEnvConfig(process.cwd());

const testDb = process.env.TEST_DATABASE_URL;
if (!testDb || !/test/i.test(new URL(testDb).pathname)) {
  throw new Error(
    "TEST_DATABASE_URL no existe o su base de datos no contiene 'test'. Pruebas canceladas.",
  );
}

// Los archivos de las pruebas van a una carpeta aparte, nunca a storage/
const STORAGE_TEST = path.join(process.cwd(), ".test-storage");
process.env.STORAGE_ROOT = STORAGE_TEST;

const PORT = 3100;
const URL_BASE = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  reporter: [
    ["list"],
    ["html", { open: "never" }],
    ["./e2e/reporters/informe.ts"],
  ],
  use: {
    baseURL: URL_BASE,
    trace: "on",
    screenshot: "on",
  },
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"] } },
    { name: "movil", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: URL_BASE,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      DATABASE_URL: testDb,
      APP_URL: URL_BASE,
      AUTH_URL: URL_BASE,
      SMTP_HOST: "127.0.0.1",
      SMTP_PORT: "1",
      ADMIN_COPY_EMAIL: "",
      AI_CLOUD: "false",
      STORAGE_ROOT: STORAGE_TEST,
      SUPER_ADMIN_EMAILS: "super-e2e@test.local,super2-e2e@test.local",
    },
  },
});
