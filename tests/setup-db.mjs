import nextEnv from "@next/env";
import { execSync } from "node:child_process";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.TEST_DATABASE_URL;
const dbName = (url ?? "").split("?")[0].split("/").pop() ?? "";

// Protección: solo actúa sobre una base cuyo nombre contenga "test"
if (!url || !/test/i.test(dbName)) {
  console.error(
    "TEST_DATABASE_URL no está definida o no apunta a una base cuyo nombre contenga 'test'. No se hace nada.",
  );
  process.exit(1);
}

execSync("npx prisma db push --skip-generate", {
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: url },
});
console.log("Base de prueba lista:", dbName);