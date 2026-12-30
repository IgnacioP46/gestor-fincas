import { test, expect, type Page } from "@playwright/test";
import {
  db,
  resetDb,
  seedE2E,
  ADMIN,
  OWNER,
  COMMUNITY_LABEL,
  UNIT_LABEL,
} from "./helpers/db";

async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByPlaceholder("Correo").fill(email);
  await page.getByPlaceholder("Contraseña").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

async function register(page: Page, email: string, password: string) {
  await page.goto("/register");
  await page
    .locator('select[name="communityId"]')
    .selectOption({ label: COMMUNITY_LABEL });
  await page
    .locator('select[name="unitId"]')
    .selectOption({ label: UNIT_LABEL });
  await page.getByPlaceholder("Correo").fill(email);
  await page.getByPlaceholder(/Contraseña/).fill(password);
  await page.getByRole("button", { name: "Solicitar acceso" }).click();
}

test.beforeEach(async () => {
  await resetDb();
  await seedE2E();
});
test.afterAll(async () => {
  await db.$disconnect();
});

test("el registro rechaza contraseñas débiles", async ({ page }) => {
  await register(page, OWNER.email, "Password2026xx");
  await expect(page.locator('p[role="alert"]')).toContainText("comunes");
  expect(await db.user.count({ where: { email: OWNER.email } })).toBe(0);
});

test("el registro rechaza un correo ya registrado", async ({ page }) => {
  await register(page, ADMIN.email, OWNER.password);
  await expect(page.locator('p[role="alert"]')).toContainText(
    "Ya existe una cuenta",
  );
});

test("tras 5 intentos fallidos, ni la contraseña correcta deja entrar", async ({
  page,
}) => {
  for (let i = 0; i < 5; i++) {
    await login(page, ADMIN.email, "contraseña-incorrecta-1");
    await expect(page).toHaveURL(/\/login\?error=1/);
  }

  // Ahora, con la contraseña BUENA: sigue bloqueado
  await login(page, ADMIN.email, ADMIN.password);
  await expect(page).toHaveURL(/\/login\?error=1/);

  // Y queda constancia en el registro de seguridad
  const fails = await db.auditLog.count({ where: { action: "LOGIN_FAIL" } });
  const locked = await db.auditLog.count({ where: { action: "LOGIN_LOCKED" } });
  expect(fails).toBeGreaterThanOrEqual(5);
  expect(locked).toBeGreaterThanOrEqual(1);
});

test("un correo que no existe da el mismo error que una contraseña mala", async ({
  page,
}) => {
  await login(page, "no-existe@test.local", "cualquiera-123456");
  await expect(page).toHaveURL(/\/login\?error=1/);
  await expect(page.locator('p[role="alert"]')).toContainText(
    "Datos incorrectos",
  );
});
