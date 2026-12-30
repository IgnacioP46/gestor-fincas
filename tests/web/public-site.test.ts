import { describe, it, expect } from "vitest";

const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3000";
const up = await fetch(BASE, { redirect: "manual" })
  .then(() => true)
  .catch(() => false);

const get = (p: string) => fetch(BASE + p, { redirect: "manual" });

describe.skipIf(!up)("web pública y SEO", () => {
  it.each([
    "/",
    "/servicios",
    "/contacto",
    "/administrador-fincas-chamberi",
    "/aviso-legal",
    "/privacidad",
    "/login",
  ])("%s carga (200)", async (p) => {
    expect((await get(p)).status).toBe(200);
  });

  it("la portada tiene título, datos estructurados y FAQ", async () => {
    const html = await (await get("/")).text();
    expect(html).toMatch(/<title>[^<]*Administraci[oó]n de fincas/i);
    expect(html).toContain("ProfessionalService");
    expect(html).toContain("FAQPage");
    expect(html).toContain("914 463 700");
    expect(html).toContain("Nicasio Gallego");
  });

  it("la portada tiene un único h1", async () => {
    const html = await (await get("/")).text();
    expect(html.match(/<h1[\s>]/g)?.length).toBe(1);
  });

  it("robots.txt bloquea las zonas privadas y apunta al sitemap", async () => {
    const t = await (await get("/robots.txt")).text();
    for (const p of ["/admin", "/portal", "/account", "/api"])
      expect(t).toContain(`Disallow: ${p}`);
    expect(t).toContain("sitemap.xml");
  });

  it("el sitemap incluye las páginas públicas y ninguna privada", async () => {
    const t = await (await get("/sitemap.xml")).text();
    expect(t).toContain("/servicios");
    expect(t).toContain("/administrador-fincas-chamberi");
    // Solo rutas privadas exactas (no «/administrador-fincas-chamberi»)
    expect(t).not.toMatch(/<loc>[^<]*\/(admin|portal|account|api|login)(\/|<)/);
  });

  it("el login no se indexa", async () => {
    const r = await get("/login");
    expect(r.headers.get("x-robots-tag") ?? "").toContain("noindex");
  });

  it("una página que no existe da 404", async () => {
    expect((await get("/esto-no-existe")).status).toBe(404);
  });
});
