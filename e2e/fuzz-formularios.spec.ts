import { test, expect, type Page } from "@playwright/test";
import { db, resetDb } from "./helpers/db";
import { seedDocs, EMAILS as DOC } from "./helpers/docs";
import { seedEquipo, EMAIL, PASS } from "./helpers/equipo";
import { PAYLOADS } from "./helpers/payloads";

type Problema = { donde: string; que: string };

// Formularios que NO se tocan (borran, cierran sesión, etc.)
const SALTAR =
  /eliminar|borrar|quitar|desactivar|reactivar|rechazar|cerrar sesión|salir|anular|vaciar|restaurar|importar|copia de seguridad|backup/i;

const CAMPOS =
  "input:not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio]):not([type=submit]):not([type=button]), textarea";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByPlaceholder("Correo").fill(email);
  await page.getByPlaceholder("Contraseña").fill(PASS);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

/** Comprueba que la página no ejecutó código ni muestra un error del servidor. */
async function revisarDom(page: Page, donde: string, problemas: Problema[]) {
  const r = await page
    .evaluate(() => ({
      xss: (window as unknown as { __xss?: unknown }).__xss,
      inyectado: !!document.querySelector("[onerror],[onload],iframe[srcdoc]"),
      error:
        /Internal Server Error|Application error|Unhandled Runtime Error/i.test(
          document.body?.innerText ?? "",
        ),
    }))
    .catch(() => null);
  if (!r) return;
  if (r.xss) problemas.push({ donde, que: "SE EJECUTÓ CÓDIGO INYECTADO" });
  if (r.inyectado)
    problemas.push({
      donde,
      que: "HTML inyectado en la página (onerror/onload/iframe)",
    });
  if (r.error)
    problemas.push({ donde, que: "la página muestra un error del servidor" });
}

/** Cambia ids largos por :id para no visitar 50 veces la misma pantalla. */
const patron = (u: string) =>
  u.replace(/[0-9a-f]{8}-[0-9a-f-]{27}|[A-Za-z0-9_-]{20,}/g, ":id");

async function fuzzFormularios(page: Page, url: string, problemas: Problema[]) {
  const total = await page.locator("form").count();
  for (let i = 0; i < total; i++) {
    for (let ronda = 0; ronda < 2; ronda++) {
      await page.goto(url, { waitUntil: "domcontentloaded" });
      const form = page.locator("form").nth(i);
      if (!(await form.count())) break;
      const texto = (await form.innerText().catch(() => "")).toLowerCase();
      if (SALTAR.test(texto)) break;
      const hayCampos = await form.evaluate(
        (f, sel) =>
          !!f.querySelector(sel as string) || !!f.querySelector("select"),
        CAMPOS,
      );
      if (!hayCampos) break;

      // Quitar validaciones del navegador: queremos probar la del servidor
      await form.evaluate((f) => {
        (f as HTMLFormElement).noValidate = true;
        const tipos = [
          "email",
          "url",
          "number",
          "date",
          "time",
          "datetime-local",
          "month",
          "week",
          "tel",
          "search",
        ];
        f.querySelectorAll("input").forEach((el) => {
          if (tipos.includes(el.type)) el.type = "text";
          [
            "maxlength",
            "minlength",
            "pattern",
            "required",
            "min",
            "max",
          ].forEach((a) => el.removeAttribute(a));
        });
        f.querySelectorAll("textarea").forEach((el) => {
          el.removeAttribute("maxlength");
          el.removeAttribute("required");
        });
      });

      // Cada campo recibe un texto malicioso distinto
      const campos = form.locator(CAMPOS);
      const n = await campos.count();
      for (let k = 0; k < n; k++) {
        const el = campos.nth(k);
        if (!(await el.isVisible()) || !(await el.isEditable())) continue;
        await el
          .fill(PAYLOADS[(k + ronda * 5) % PAYLOADS.length])
          .catch(() => {});
      }
      // Desplegables: última opción
      const sels = form.locator("select");
      for (let k = 0; k < (await sels.count()); k++) {
        const opts = await sels.nth(k).locator("option").count();
        if (opts > 1)
          await sels
            .nth(k)
            .selectOption({ index: opts - 1 })
            .catch(() => {});
      }
      // Campos ocultos con nombre propio (no los internos $ACTION de Next)
      const pl = PAYLOADS[(ronda * 3) % PAYLOADS.length];
      await form.evaluate((f, p) => {
        f.querySelectorAll<HTMLInputElement>("input[type=hidden]").forEach(
          (h) => {
            if (h.name && !h.name.startsWith("$")) h.value = p as string;
          },
        );
      }, pl);

      const donde = `${url} (formulario ${i + 1}, ronda ${ronda + 1})`;
      const onResp = (r: import("@playwright/test").Response) => {
        if (r.status() >= 500)
          problemas.push({
            donde,
            que: `el servidor respondió HTTP ${r.status()} a ${r.request().method()} ${new URL(r.url()).pathname}`,
          });
      };
      page.on("response", onResp);
      await form
        .evaluate((f) => (f as HTMLFormElement).requestSubmit())
        .catch(() => {});
      await page
        .waitForLoadState("networkidle", { timeout: 8000 })
        .catch(() => {});
      await page.waitForTimeout(400);
      page.off("response", onResp);
      await revisarDom(page, `${donde} tras enviar`, problemas);
    }
  }
}

async function rastrear(
  page: Page,
  inicio: string[],
  prefijo: string,
  problemas: Problema[],
  maxPaginas = 45,
) {
  const cola = [...inicio];
  const vistas = new Set<string>();
  const porPatron = new Map<string, number>();
  const visitadas: string[] = [];

  while (cola.length && visitadas.length < maxPaginas) {
    const url = cola.shift()!;
    if (vistas.has(url)) continue;
    vistas.add(url);
    const pat = patron(url);
    const veces = porPatron.get(pat) ?? 0;
    if (veces >= 2) continue;
    porPatron.set(pat, veces + 1);

    const resp = await page
      .goto(url, { waitUntil: "domcontentloaded" })
      .catch(() => null);
    if (!resp) {
      problemas.push({ donde: url, que: "no cargó" });
      continue;
    }
    if (resp.status() >= 500)
      problemas.push({
        donde: url,
        que: `HTTP ${resp.status()} al abrir la página`,
      });
    if (!new URL(page.url()).pathname.startsWith(prefijo)) continue;
    visitadas.push(url);
    await revisarDom(page, `${url} (al abrir)`, problemas);

    const hrefs = await page.$$eval("a[href]", (as) =>
      as.map((a) => a.getAttribute("href") ?? ""),
    );
    for (const h of hrefs) {
      const limpio = h.split("#")[0].split("?")[0];
      if (!limpio.startsWith(prefijo)) continue;
      if (
        /(api|download|export|logout|signout|print|\.pdf|\.xlsx)/i.test(limpio)
      )
        continue;
      if (!vistas.has(limpio)) cola.push(limpio);
    }
    await fuzzFormularios(page, url, problemas);
  }
  return visitadas;
}

const unicos = (ps: Problema[]) =>
  [...new Map(ps.map((p) => [`${p.donde}|${p.que}`, p])).values()].map(
    (p) => `${p.donde} → ${p.que}`,
  );

test.describe("rastreo de formularios con código malicioso", () => {
  test.describe.configure({ mode: "serial", timeout: 25 * 60_000 });
  test.skip(
    ({ isMobile }) => isMobile,
    "Esta prueba de seguridad se hace solo en escritorio",
  );

  const paginasAdmin: string[] = [];

  test.beforeAll(async () => {
    await resetDb();
    await seedDocs();
    await seedEquipo();
  });
  test.afterAll(async () => {
    await db.$disconnect();
  });

  test("administrador principal: ningún formulario ejecuta código ni rompe el servidor", async ({
    page,
  }) => {
    const problemas: Problema[] = [];
    page.on("dialog", (d) => {
      problemas.push({
        donde: page.url(),
        que: `diálogo del navegador: ${d.message()}`,
      });
      d.dismiss().catch(() => {});
    });
    await login(page, EMAIL.super);
    paginasAdmin.push(
      ...(await rastrear(page, ["/admin"], "/admin", problemas)),
    );
    expect(
      paginasAdmin.length,
      "el rastreador debería encontrar páginas",
    ).toBeGreaterThan(5);

    // Relectura: lo guardado no debe ejecutarse al mostrarse
    for (const u of paginasAdmin) {
      await page.goto(u, { waitUntil: "domcontentloaded" }).catch(() => {});
      await revisarDom(page, `${u} (relectura)`, problemas);
    }

    // La base de datos sigue entera
    expect(await db.user.count()).toBeGreaterThan(0);
    expect(await db.community.count()).toBeGreaterThanOrEqual(2);

    const lista = unicos(problemas);
    expect(lista, "Problemas:\n" + lista.join("\n")).toEqual([]);
  });

  test("propietario: ningún formulario del portal ejecuta código ni rompe el servidor", async ({
    page,
  }) => {
    const problemas: Problema[] = [];
    page.on("dialog", (d) => {
      problemas.push({
        donde: page.url(),
        que: `diálogo del navegador: ${d.message()}`,
      });
      d.dismiss().catch(() => {});
    });
    await login(page, DOC.o1);
    const paginas = await rastrear(page, ["/portal"], "/portal", problemas);
    expect(paginas.length).toBeGreaterThan(0);

    // Lo que guardó el administrador antes también se ve desde el portal
    for (const u of [...paginas, ...paginasAdmin.filter(() => false)]) {
      await page.goto(u, { waitUntil: "domcontentloaded" }).catch(() => {});
      await revisarDom(page, `${u} (relectura)`, problemas);
    }

    // Y un propietario no entra en el panel de administración
    await page.goto("/admin");
    expect(new URL(page.url()).pathname.startsWith("/admin")).toBe(false);

    const lista = unicos(problemas);
    expect(lista, "Problemas:\n" + lista.join("\n")).toEqual([]);
  });
});
