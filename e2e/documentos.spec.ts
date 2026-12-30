import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { db, resetDb } from "./helpers/db";
import { seedDocs, EMAILS, PASS, DOCS_DIR } from "./helpers/docs";

let ids: Record<string, string> = {};

test.beforeAll(async () => {
  await resetDb();
  ids = await seedDocs();
});
test.afterAll(async () => {
  await db.$disconnect();
});

async function loginAs(page: Page, email: string) {
  await page.goto("/login");
  await page.getByPlaceholder("Correo").fill(email);
  await page.getByPlaceholder("Contraseña").fill(PASS);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

const SECRETO = (t: string) => `CONTENIDO-SECRETO-${t}`;

const CASOS = [
  {
    quien: "propietario 1 (comunidad A, piso 1)",
    email: EMAILS.o1,
    ve: ["A-comunidad", "A-piso1"],
    noVe: ["A-piso2", "A-admin", "B-comunidad"],
  },
  {
    quien: "propietario 2 (comunidad A, piso 2)",
    email: EMAILS.o2,
    ve: ["A-comunidad", "A-piso2"],
    noVe: ["A-piso1", "A-admin", "B-comunidad"],
  },
  {
    quien: "propietario 3 (comunidad B)",
    email: EMAILS.o3,
    ve: ["B-comunidad"],
    noVe: ["A-comunidad", "A-piso1", "A-piso2", "A-admin"],
  },
  {
    quien: "administrador",
    email: EMAILS.admin,
    ve: ["A-comunidad", "A-piso1", "A-piso2", "A-admin", "B-comunidad"],
    noVe: [],
  },
];

for (const c of CASOS) {
  test(`descargas: ${c.quien}`, async ({ page }) => {
    await loginAs(page, c.email);

    for (const t of c.ve) {
      const r = await page.request.get(`/api/documents/${ids[t]}`);
      expect(r.status(), `${t} debería verse`).toBe(200);
      // Se descifra bien y es el contenido correcto
      expect(await r.text()).toBe(SECRETO(t));
    }
    for (const t of c.noVe) {
      const r = await page.request.get(`/api/documents/${ids[t]}`);
      expect(r.status(), `${t} NO debería verse`).toBe(404);
      expect(await r.text()).not.toContain("CONTENIDO-SECRETO");
    }
  });
}

test("sin iniciar sesión no se descarga nada", async ({ request }) => {
  const r = await request.get(`/api/documents/${ids["A-comunidad"]}`);
  expect(r.status()).toBe(401);
});

test("la respuesta no se guarda en caché y no se interpreta como página", async ({
  page,
}) => {
  await loginAs(page, EMAILS.o1);
  const r = await page.request.get(`/api/documents/${ids["A-comunidad"]}`);
  expect(r.headers()["cache-control"]).toContain("no-store");
  expect(r.headers()["x-content-type-options"]).toBe("nosniff");
});

test("una ruta maliciosa en la ficha no saca archivos fuera de la carpeta", async ({
  page,
}) => {
  await loginAs(page, EMAILS.admin);
  const r = await page.request.get(`/api/documents/${ids["A-ruta-maliciosa"]}`);
  expect(r.status()).toBe(404);
  expect(await r.text()).not.toMatch(/ENCRYPTION_KEY|DATABASE_URL|AUTH_SECRET/);
});

test("en disco los archivos están cifrados (no se lee el contenido)", async () => {
  const raw = fs.readFileSync(path.join(DOCS_DIR, "A-comunidad.enc"));
  expect(raw.subarray(0, 4).toString()).toBe("FNC1");
  expect(raw.toString("utf8")).not.toContain("CONTENIDO-SECRETO");
});
