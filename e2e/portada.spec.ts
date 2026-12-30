import { test, expect } from "@playwright/test";

test("la portada tiene las secciones: nosotros, servicios, tarifas y contacto", async ({
  page,
}) => {
  await page.goto("/");
  for (const h of [
    /Sobre nosotros/i,
    /Nuestros servicios/i,
    /Tarifas/i,
    /Contacta con nosotros/i,
  ]) {
    await expect(
      page.getByRole("heading", { level: 2, name: h }),
    ).toBeVisible();
  }
});

test("las tarifas muestran los 3 planes, sin precios publicados", async ({
  page,
}) => {
  await page.goto("/");
  const body = page.locator("body");
  for (const p of [
    "Plan Básico",
    "Plan Confort",
    "Plan Premium",
    "Recomendado",
  ]) {
    await expect(body).toContainText(p);
  }
  await expect(body).toContainText("Pide presupuesto");
  // Decidido: los importes no se publican en la web
  const texto = await body.innerText();
  expect(texto).not.toContain("3,50");
  expect(texto).not.toContain("5,00");
});
