import { test, expect, type Page } from "@playwright/test";
import { db, resetDb } from "./helpers/db";
import { seedEquipo, EMAIL, PASS } from "./helpers/equipo";
import { PAYLOADS } from "./helpers/payloads";

const VALIDA = {
  code: "E2E-001",
  cif: "H12345678",
  name: "Comunidad Prueba Campos",
  street: "Calle de Prueba",
  number: "17",
  postalCode: "28010",
};
type Datos = typeof VALIDA;
type Campo = keyof Datos;

// código y CIF únicos para cada intento
let n = 100;
const unicos = () => {
  n++;
  return { code: `Z${n}`, cif: `H${String(n).padStart(8, "0")}` };
};

// [descripción, campos que se cambian, mensaje esperado]
const INVALIDOS: [string, Partial<Datos>, RegExp][] = [
  ["código vacío", { code: "" }, /Código: obligatorio/],
  ["código solo espacios", { code: "   " }, /Código: obligatorio/],
  ["código de 31 caracteres", { code: "C".repeat(31) }, /Código: máximo 30/],
  ["nombre vacío", { name: "" }, /Nombre: obligatorio/],
  ["nombre de 121 caracteres", { name: "N".repeat(121) }, /Nombre: máximo 120/],
  ["CIF demasiado corto", { cif: "ABC" }, /CIF\/NIF no válido/],
  ["CIF demasiado largo", { cif: "H".repeat(13) }, /CIF\/NIF no válido/],
  ["CIF con símbolos", { cif: "H1234$67!" }, /CIF\/NIF no válido/],
  ["CIF vacío", { cif: "" }, /CIF\/NIF no válido/],
  ["calle vacía", { street: "" }, /Calle: obligatorio/],
  ["calle de 121 caracteres", { street: "S".repeat(121) }, /Calle: máximo 120/],
  ["número vacío", { number: "" }, /Número: obligatorio/],
  ["número de 11 caracteres", { number: "9".repeat(11) }, /Número: máximo 10/],
  ["C.P. de 4 dígitos", { postalCode: "2801" }, /5 dígitos/],
  ["C.P. de 6 dígitos", { postalCode: "280100" }, /5 dígitos/],
  ["C.P. con letras", { postalCode: "abcde" }, /5 dígitos/],
  ["C.P. con espacio", { postalCode: "28 10" }, /5 dígitos/],
  ["C.P. negativo", { postalCode: "-2801" }, /5 dígitos/],
  ["código con byte nulo", { code: "AB\u0000CD" }, /no permitidos|obligatorio/],
  [
    "nombre con <script>",
    { name: "<script>alert(1)</script>" },
    /no puede contener/,
  ],
  [
    "calle con <img onerror>",
    { street: `<img src=x onerror="alert(1)">` },
    /no puede contener/,
  ],
];

async function login(page: Page) {
  await page.goto("/login");
  await page.getByPlaceholder("Correo").fill(EMAIL.super);
  await page.getByPlaceholder("Contraseña").fill(PASS);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

/** Rellena y envía el formulario de "Nueva comunidad" saltándose la validación del navegador. */
async function crear(page: Page, valores: Partial<Datos>) {
  await page.goto("/admin/communities/new");
  const form = page.locator("form:has(input[name=code])");
  await form.evaluate((f) => {
    (f as HTMLFormElement).noValidate = true;
    f.querySelectorAll("input").forEach((i) => {
      i.removeAttribute("required");
      i.removeAttribute("maxlength");
    });
  });
  const todos = { ...VALIDA, ...unicos(), ...valores };
  for (const [k, v] of Object.entries(todos))
    await form.locator(`input[name=${k}]`).fill(v);
  await form.getByRole("button", { name: "Crear comunidad" }).click();
  await page.waitForURL(
    (u) =>
      u.pathname !== "/admin/communities/new" || u.searchParams.has("error"),
  );
  return new URL(page.url());
}

test.describe("comunidades: campo por campo", () => {
  test.describe.configure({ mode: "serial", timeout: 10 * 60_000 });
  test.skip(({ isMobile }) => isMobile, "Se prueba solo en escritorio");

  const errores500: string[] = [];

  test.beforeAll(async () => {
    await resetDb();
    await seedEquipo();
  });
  test.afterAll(async () => {
    await db.$disconnect();
  });
  test.beforeEach(async ({ page }) => {
    page.on("response", (r) => {
      if (r.status() >= 500)
        errores500.push(
          `HTTP ${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`,
        );
    });
    await login(page);
  });
  test.afterEach(() => {
    expect(errores500, "El servidor no debe responder con error 500").toEqual(
      [],
    );
  });

  test("con datos correctos se crea y se guarda tal cual", async ({ page }) => {
    const antes = await db.community.count();
    const url = await crear(page, { code: "E2E-001", cif: "h12345678" }); // el CIF se pasa a mayúsculas
    expect(url.pathname).toMatch(/^\/admin\/communities\/[^/]+$/);
    expect(await db.community.count()).toBe(antes + 1);
    const c = await db.community.findUnique({ where: { code: "E2E-001" } });
    expect(c).toMatchObject({ ...VALIDA, code: "E2E-001", cif: "H12345678" });
    await expect(
      page.getByRole("heading", { name: VALIDA.name }),
    ).toBeVisible();
  });

  test("no deja repetir código ni CIF", async ({ page }) => {
    const antes = await db.community.count();
    for (const rep of [{ code: "E2E-001" }, { cif: "H12345678" }]) {
      const url = await crear(page, rep);
      expect(url.searchParams.get("error")).toMatch(/Ya existe una comunidad/);
    }
    expect(await db.community.count()).toBe(antes);
  });

  for (const [nombre, cambios, mensaje] of INVALIDOS) {
    test(`rechaza: ${nombre}`, async ({ page }) => {
      const antes = await db.community.count();
      const url = await crear(page, cambios);
      expect(url.pathname).toBe("/admin/communities/new");
      await expect(page.locator("p.text-red-600")).toContainText(mensaje);
      expect(await db.community.count(), "no debe guardarse nada").toBe(antes);
    });
  }

  // Cada texto malicioso en cada campo: o se rechaza, o se guarda como texto inerte
  for (const campo of [
    "code",
    "name",
    "street",
    "number",
    "cif",
    "postalCode",
  ] as Campo[]) {
    test(`código malicioso en «${campo}»`, async ({ page }) => {
      for (const payload of PAYLOADS) {
        const antes = await db.community.count();
        const url = await crear(page, { [campo]: payload });
        const creada =
          /^\/admin\/communities\/[^/]+$/.test(url.pathname) &&
          url.pathname !== "/admin/communities/new";

        if (!creada) {
          expect(
            url.searchParams.get("error"),
            `debía rechazarse: ${payload.slice(0, 40)}`,
          ).toBeTruthy();
          expect(await db.community.count()).toBe(antes);
          continue;
        }
        // Aceptado: debe quedar guardado literal (sin ejecutarse nada) y mostrarse como texto
        const id = url.pathname.split("/").pop()!;
        const c = await db.community.findUnique({ where: { id } });
        expect(c).not.toBeNull();
        // El navegador quita saltos de línea y caracteres de control al escribir en un campo
        // El navegador cambia saltos de línea y caracteres de control al escribir en un campo
        // (a veces por espacios). Se compara sin espacios ni caracteres de control.
        const limpio = (s: string) => s.replace(/[\u0000-\u001F\s]/g, "");
        const guardado = String((c as Record<string, unknown>)[campo]);
        expect(guardado).not.toMatch(/[\u0000-\u001F]/); // nunca saltos de línea ni bytes nulos
        expect(limpio(guardado)).toBe(
          campo === "cif" ? limpio(payload).toUpperCase() : limpio(payload),
        );
        const r = await page.evaluate(() => ({
          xss: (window as unknown as { __xss?: unknown }).__xss,
          inyectado: !!document.querySelector(
            "[onerror],[onload],iframe[srcdoc]",
          ),
        }));
        expect(r.xss, "SE EJECUTÓ CÓDIGO INYECTADO").toBeUndefined();
        expect(r.inyectado).toBe(false);
      }
      // La base de datos sigue entera
      expect(await db.user.count()).toBeGreaterThan(0);
    });
  }

  test("editar: datos incorrectos se rechazan y los correctos se guardan", async ({
    page,
  }) => {
    const c = await db.community.findUniqueOrThrow({
      where: { code: "E2E-001" },
    });
    await page.goto(`/admin/communities/${c.id}`);
    const form = page.locator("form:has(input[name=code])");
    await form.evaluate((f) => {
      (f as HTMLFormElement).noValidate = true;
      f.querySelectorAll("input").forEach((i) => {
        i.removeAttribute("required");
        i.removeAttribute("maxlength");
      });
    });

    // Incorrecto: C.P. con letras
    await form.locator("input[name=postalCode]").fill("abcde");
    await form.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.locator("p.bg-red-50")).toContainText(/5 dígitos/);
    expect(
      (await db.community.findUniqueOrThrow({ where: { id: c.id } }))
        .postalCode,
    ).toBe("28010");

    // Incorrecto: nombre con etiquetas
    await page.goto(`/admin/communities/${c.id}`);
    const f2 = page.locator("form:has(input[name=code])");
    await f2.evaluate((f) => ((f as HTMLFormElement).noValidate = true));
    await f2.locator("input[name=name]").fill("<b>x</b>");
    await f2.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.locator("p.bg-red-50")).toContainText(
      /no puede contener/,
    );
    expect(
      (await db.community.findUniqueOrThrow({ where: { id: c.id } })).name,
    ).toBe(VALIDA.name);

    // Correcto
    await page.goto(`/admin/communities/${c.id}`);
    const f3 = page.locator("form:has(input[name=code])");
    await f3.locator("input[name=name]").fill("Nombre Cambiado");
    await f3.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByText("Cambios guardados.")).toBeVisible();
    expect(
      (await db.community.findUniqueOrThrow({ where: { id: c.id } })).name,
    ).toBe("Nombre Cambiado");
  });

  test("un id inventado no da error del servidor", async ({ page }) => {
    const r = await page.goto("/admin/communities/id-que-no-existe");
    expect(r?.status()).toBe(404);
  });
});
