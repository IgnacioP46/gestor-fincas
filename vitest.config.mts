import { defineConfig } from "vitest/config";
import nextEnv from "@next/env";
import path from "node:path";

const root = process.cwd();
// Carga el .env igual que Next (claves de cifrado, etc.)
nextEnv.loadEnvConfig(root);

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    testTimeout: 30000,
    fileParallelism: false, // los tests de base de datos comparten la misma base
    env: {
      // NUNCA la base real: solo una base de prueba si se define TEST_DATABASE_URL
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ??
        "postgresql://test:test@127.0.0.1:1/no_existe_test",
      TEST_DATABASE_URL: process.env.TEST_DATABASE_URL ?? "",
      // Los tests no pueden enviar correos de verdad
      SMTP_HOST: "127.0.0.1",
      SMTP_PORT: "1",
      SMTP_USER: "",
      ADMIN_COPY_EMAIL: "",
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(root, "src"),
      "server-only": path.resolve(root, "tests/stubs/empty.ts"),
    },
  },
});
