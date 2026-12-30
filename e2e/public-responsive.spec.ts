import { test, expect } from "@playwright/test";

const PAGES = [
  "/",
  "/servicios",
  "/contacto",
  "/administrador-fincas-chamberi",
  "/aviso-legal",
  "/privacidad",
  "/login",
];

for (const p of PAGES) {
  test(`${p}: carga y no se sale de la pantalla`, async ({ page }) => {
    const res = await page.goto(p);
    expect(res?.status()).toBe(200);
    await page.waitForLoadState("load");

    // Ancho del contenido menos ancho visible: debe ser 0 (1 px de margen)
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test("la portada enseña el teléfono y el acceso al login", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).toContainText("914 463 700");
  await expect(page.locator('a[href="/login"]').first()).toBeAttached();
});
