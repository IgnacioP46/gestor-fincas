import { describe, it, expect, beforeEach } from "vitest";
import { blockedFor, hit, clearHits } from "@/lib/rate-limit";
import { hasTestDb, resetDb } from "../helpers/db";

const rule = { max: 3, windowMs: 60_000, lockMs: 60_000 };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe.skipIf(!hasTestDb)("límite de intentos", () => {
  beforeEach(resetDb);

  it("no bloquea antes del máximo y bloquea al llegar", async () => {
    await hit("login:a", rule);
    await hit("login:a", rule);
    expect(await blockedFor("login:a")).toBe(0);
    await hit("login:a", rule);
    expect(await blockedFor("login:a")).toBeGreaterThan(0);
  });

  it("el bloqueo de una clave no afecta a otra", async () => {
    for (let i = 0; i < 3; i++) await hit("login:a", rule);
    expect(await blockedFor("login:a")).toBeGreaterThan(0);
    expect(await blockedFor("login:b")).toBe(0);
  });

  it("limpiar los intentos desbloquea", async () => {
    for (let i = 0; i < 3; i++) await hit("login:a", rule);
    await clearHits("login:a");
    expect(await blockedFor("login:a")).toBe(0);
  });

  it("pasada la ventana, el contador empieza de nuevo", async () => {
    const corta = { max: 2, windowMs: 50, lockMs: 60_000 };
    await hit("reset:x", corta);
    await sleep(120);
    await hit("reset:x", corta); // cuenta como el primero de una ventana nueva
    expect(await blockedFor("reset:x")).toBe(0);
  });

  it("con máximo 1 bloquea al primer intento", async () => {
    await hit("x:1", { max: 1, windowMs: 60_000, lockMs: 60_000 });
    expect(await blockedFor("x:1")).toBeGreaterThan(0);
  });
});
