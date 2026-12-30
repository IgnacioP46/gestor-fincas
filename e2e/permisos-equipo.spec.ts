import { test, expect, type Page } from "@playwright/test";
import { db, resetDb } from "./helpers/db";
import { seedEquipo, EMAIL, PASS } from "./helpers/equipo";

let objetivoId = "";

test.beforeEach(async () => {
  await resetDb();
  const s = await seedEquipo();
  objetivoId = s.objetivoId;
});
test.afterAll(async () => {
  await db.$disconnect();
});

async function login(page: Page, email: string, password = PASS) {
  await page.goto("/login");
  await page.getByPlaceholder("Correo").fill(email);
  await page.getByPlaceholder("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

async function loginOk(page: Page, email: string, password = PASS) {
  await login(page, email, password);
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

/** Fila de un administrador en la pantalla del equipo. */
const fila = (page: Page, email: string) =>
  page.locator("div.space-y-3.p-4").filter({ hasText: email });

const NUEVA = "Nube-Roja-6153";

test("un administrador normal no puede entrar en la gestión del equipo", async ({
  page,
}) => {
  await loginOk(page, EMAIL.normal);
  await page.goto("/admin/team");
  await expect(page).not.toHaveURL(/\/admin\/team/);
  await expect(page).toHaveURL(/\/admin\/?$/);
});

test("el principal ve a los principales y a sí mismo sin botones de gestión", async ({
  page,
}) => {
  await loginOk(page, EMAIL.super);
  await page.goto("/admin/team");

  const otroPrincipal = fila(page, EMAIL.super2);
  await expect(otroPrincipal).toContainText("Principal");
  await expect(
    otroPrincipal.getByRole("button", { name: "Desactivar" }),
  ).toHaveCount(0);
  await expect(
    otroPrincipal.getByRole("button", { name: "Eliminar" }),
  ).toHaveCount(0);

  const yo = fila(page, EMAIL.super);
  await expect(yo).toContainText("Tú");
  await expect(yo.getByRole("button", { name: "Eliminar" })).toHaveCount(0);

  // En cambio, el administrador normal sí es gestionable
  await expect(
    fila(page, EMAIL.objetivo).getByRole("button", { name: "Desactivar" }),
  ).toBeVisible();
});

test("crear un administrador: rechaza contraseña débil y no crea nada", async ({
  page,
}) => {
  await loginOk(page, EMAIL.super);
  await page.goto("/admin/team");
  await page
    .getByLabel("Correo (será su usuario)")
    .fill("nuevo-e2e@test.local");
  await page.getByLabel(/Contraseña inicial/).fill("Password2026xx");
  await page.getByRole("button", { name: "Crear administrador" }).click();

  await expect(page.locator('p[role="alert"]')).toContainText("comunes");
  expect(
    await db.user.count({ where: { email: "nuevo-e2e@test.local" } }),
  ).toBe(0);
});

test("crear un administrador: queda activo, puede entrar y consta en auditoría", async ({
  page,
  browser,
  baseURL,
}) => {
  await loginOk(page, EMAIL.super);
  await page.goto("/admin/team");
  await page
    .getByLabel("Correo (será su usuario)")
    .fill("nuevo-e2e@test.local");
  await page.getByLabel(/Contraseña inicial/).fill(NUEVA);
  await page.getByRole("button", { name: "Crear administrador" }).click();
  await expect(page.getByText("Administrador creado")).toBeVisible();

  const u = await db.user.findUnique({
    where: { email: "nuevo-e2e@test.local" },
  });
  expect(u?.role).toBe("ADMIN");
  expect(u?.status).toBe("ACTIVE");
  expect(u?.passwordHash).not.toContain(NUEVA); // nunca en claro
  expect(await db.auditLog.count({ where: { action: "ADMIN_CREATED" } })).toBe(
    1,
  );

  // El nuevo administrador entra con su contraseña
  const ctx = await browser.newContext({ baseURL: baseURL! });
  const p2 = await ctx.newPage();
  await loginOk(p2, "nuevo-e2e@test.local", NUEVA);
  await p2.goto("/admin");
  await expect(p2).toHaveURL(/\/admin/);
  // ...pero no es principal: no gestiona el equipo
  await p2.goto("/admin/team");
  await expect(p2).not.toHaveURL(/\/admin\/team/);
  await ctx.close();
});

test("no se puede crear un administrador con un correo ya existente", async ({
  page,
}) => {
  await loginOk(page, EMAIL.super);
  await page.goto("/admin/team");
  await page.getByLabel("Correo (será su usuario)").fill(EMAIL.normal);
  await page.getByLabel(/Contraseña inicial/).fill(NUEVA);
  await page.getByRole("button", { name: "Crear administrador" }).click();
  await expect(page.locator('p[role="alert"]')).toContainText(
    "Ya existe una cuenta",
  );
});

test("desactivar impide entrar y reactivar lo permite de nuevo", async ({
  page,
  browser,
  baseURL,
}) => {
  page.on("dialog", (d) => d.accept());
  await loginOk(page, EMAIL.super);
  await page.goto("/admin/team");

  await fila(page, EMAIL.objetivo)
    .getByRole("button", { name: "Desactivar", exact: true })
    .click();
  await expect(page.getByText("Cuenta desactivada")).toBeVisible();
  expect(
    (await db.user.findUnique({ where: { email: EMAIL.objetivo } }))?.status,
  ).toBe("DISABLED");
  expect(await db.auditLog.count({ where: { action: "ADMIN_DISABLED" } })).toBe(
    1,
  );

  const ctx = await browser.newContext({ baseURL: baseURL! });
  const p2 = await ctx.newPage();
  await login(p2, EMAIL.objetivo);
  await expect(p2).toHaveURL(/\/login\?error=1/);

  await fila(page, EMAIL.objetivo)
    .getByRole("button", { name: "Reactivar" })
    .click();
  await expect(page.getByText("Cuenta reactivada")).toBeVisible();
  await loginOk(p2, EMAIL.objetivo);
  await ctx.close();
});

test("cambiar la contraseña: rechaza débiles, invalida la antigua y cierra sus sesiones abiertas", async ({
  page,
  browser,
  baseURL,
}) => {
  // El administrador objetivo ya tiene una sesión abierta
  const ctx = await browser.newContext({ baseURL: baseURL! });
  const p2 = await ctx.newPage();
  await loginOk(p2, EMAIL.objetivo);
  await p2.goto("/admin");
  await expect(p2).toHaveURL(/\/admin/);
  const antes = (await db.user.findUnique({ where: { id: objetivoId } }))!
    .sessionVersion;

  await loginOk(page, EMAIL.super);
  await page.goto("/admin/team");
  const f = fila(page, EMAIL.objetivo);

  // Débil: rechazada
  await f.getByText("Cambiar contraseña").click();
  await f.getByPlaceholder("Nueva (mín. 10)").fill("Password2026xx");
  await f.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText(/comunes/)).toBeVisible();

  // Buena: aceptada
  const f2 = fila(page, EMAIL.objetivo);
  await f2.getByText("Cambiar contraseña").click();
  await f2.getByPlaceholder("Nueva (mín. 10)").fill(NUEVA);
  await f2.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Contraseña cambiada")).toBeVisible();

  const despues = (await db.user.findUnique({ where: { id: objetivoId } }))!
    .sessionVersion;
  expect(despues).toBe(antes + 1);
  expect(
    await db.auditLog.count({ where: { action: "ADMIN_PASSWORD_RESET" } }),
  ).toBe(1);

  // Su sesión antigua deja de valer
  await p2.goto("/admin");
  await expect(p2).toHaveURL(/\/login/);

  // La contraseña vieja no entra; la nueva sí
  await ctx.clearCookies();
  await login(p2, EMAIL.objetivo, PASS);
  await expect(p2).toHaveURL(/\/login\?error=1/);
  await loginOk(p2, EMAIL.objetivo, NUEVA);
  await ctx.close();
});

test("quitar la doble verificación la desactiva y cierra sus sesiones", async ({
  page,
}) => {
  page.on("dialog", (d) => d.accept());
  await db.user.update({
    where: { id: objetivoId },
    data: { totpEnabled: true, totpSecretEnc: "secreto-de-prueba" },
  });
  const antes = (await db.user.findUnique({ where: { id: objetivoId } }))!
    .sessionVersion;

  await loginOk(page, EMAIL.super);
  await page.goto("/admin/team");
  await fila(page, EMAIL.objetivo)
    .getByRole("button", { name: "Quitar doble verificación" })
    .click();
  await expect(page.getByText("Doble verificación quitada")).toBeVisible();

  const u = (await db.user.findUnique({ where: { id: objetivoId } }))!;
  expect(u.totpEnabled).toBe(false);
  expect(u.totpSecretEnc).toBeNull();
  expect(u.sessionVersion).toBe(antes + 1);
  expect(
    await db.auditLog.count({ where: { action: "ADMIN_2FA_RESET" } }),
  ).toBe(1);
});

test("eliminar un administrador lo borra y consta en auditoría", async ({
  page,
}) => {
  page.on("dialog", (d) => d.accept());
  await loginOk(page, EMAIL.super);
  await page.goto("/admin/team");
  await fila(page, EMAIL.objetivo)
    .getByRole("button", { name: "Eliminar" })
    .click();
  await expect(page.getByText("Administrador eliminado")).toBeVisible();
  expect(await db.user.count({ where: { email: EMAIL.objetivo } })).toBe(0);
  expect(await db.auditLog.count({ where: { action: "ADMIN_DELETED" } })).toBe(
    1,
  );
});
