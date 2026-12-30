import { describe, it, expect } from "vitest";

const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3000";
const up = await fetch(BASE, { redirect: "manual" })
  .then(() => true)
  .catch(() => false);

async function call(
  path: string,
  method = "GET",
  headers: Record<string, string> = {},
) {
  return fetch(BASE + path, {
    method,
    redirect: "manual",
    headers:
      method === "POST"
        ? { "content-type": "application/json", ...headers }
        : headers,
    body: method === "POST" ? "{}" : undefined,
  });
}

const API_GET = [
  "/api/accounts/x/csv",
  "/api/contracts/x/files/x",
  "/api/documents/x",
  "/api/incidents/x/files/x",
  "/api/inspections/x/files/x",
  "/api/portal/quotes/x/files/x",
  "/api/quotes/x/files/x",
  "/api/receipts/x",
  "/api/returns/x/file",
  "/api/staff/x/files/x",
  "/api/surveys/x/pdf",
  "/api/works/x/accounts/pdf",
  "/api/works/x/accounts/xlsx",
  "/api/works/x/files/x",
];
const API_POST = ["/api/ai/ask", "/api/ai/draft", "/api/ai/owner"];
const CRON = ["/api/cron/inspections", "/api/cron/retention"];
const PRIVATE_PAGES = [
  "/admin",
  "/admin/communities",
  "/admin/communities/x",
  "/admin/communities/x/mail",
  "/admin/team",
  "/admin/audit",
  "/admin/retention",
  "/admin/ai",
  "/portal",
  "/portal/asistente",
  "/account/security",
  "/dashboard",
];

describe.skipIf(!up)("rutas privadas sin sesión", () => {
  it.each(API_GET)("GET %s responde 401/403", async (p) => {
    const r = await call(p);
    expect([401, 403]).toContain(r.status);
  });

  it.each(API_POST)("POST %s responde 401/403", async (p) => {
    const r = await call(p, "POST");
    expect([401, 403]).toContain(r.status);
  });

  it.each(CRON)("%s exige la clave de cron", async (p) => {
    expect([401, 403]).toContain((await call(p)).status);
    const mala = await call(p, "GET", {
      authorization: "Bearer clave-incorrecta",
    });
    expect([401, 403]).toContain(mala.status);
  });

  it.each(PRIVATE_PAGES)("%s redirige al login", async (p) => {
    const r = await call(p);
    expect([301, 302, 303, 307, 308]).toContain(r.status);
    expect(r.headers.get("location") ?? "").toContain("/login");
  });

  it("la respuesta de error no revela detalles internos", async () => {
    const r = await call("/api/documents/x");
    const txt = await r.text();
    expect(txt).not.toMatch(/prisma|stack|at \w+ \(|node_modules/i);
  });
});
