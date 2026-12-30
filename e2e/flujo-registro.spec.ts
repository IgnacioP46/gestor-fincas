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

test.beforeEach(async () => {
  await resetDb();
  await seedE2E();
});
test.afterAll(async () => {
  await db.$disconnect();
});

test("el propietario se registra, el administrador lo aprueba y entra", async ({
  page,
}) => {
  // 1) Registro
  await page.goto("/register");
  await page
    .locator('select[name="communityId"]')
    .selectOption({ label: COMMUNITY_LABEL });
  await page
    .locator('select[name="unitId"]')
    .selectOption({ label: UNIT_LABEL });
  await page.getByPlaceholder("Correo").fill(OWNER.email);
  await page.getByPlaceholder(/Contraseña/).fill(OWNER.password);
  await page.getByRole("button", { name: "Solicitar acceso" }).click();
  await expect(page.getByText("Solicitud enviada")).toBeVisible();

  // 2) Mientras no esté aprobado, no puede entrar
  await login(page, OWNER.email, OWNER.password);
  await expect(page).toHaveURL(/\/login\?error=1/);
  await expect(page.locator('p[role="alert"]')).toBeVisible();

  // 3) El administrador ve la solicitud y la aprueba
  await page.context().clearCookies();
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  await page.goto("/admin/requests");
  await expect(page.getByText(OWNER.email).first()).toBeVisible();
  await expect(page.getByText("✓ coincide")).toBeVisible();
  await page.getByRole("button", { name: "Aprobar" }).click();
  await expect(page.getByText("Cuenta aprobada.")).toBeVisible();

  // 4) Ya puede entrar como propietario
  await page.context().clearCookies();
  await login(page, OWNER.email, OWNER.password);
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  await page.goto("/portal");
  await expect(page).toHaveURL(/\/portal/);

  // 5) Y NO puede entrar al panel de administración
  await page.goto("/admin");
  await expect(page).not.toHaveURL(/\/admin/);
  await page.goto("/admin/requests");
  await expect(page).not.toHaveURL(/\/admin/);
});

test("un administrador entra al panel", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin/);
});
