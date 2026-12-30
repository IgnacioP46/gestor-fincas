import { describe, it, expect, afterEach, vi } from "vitest";
import {
  generateSecret,
  verifyTotp,
  otpauthUrl,
  newRecoveryCodes,
  hashRecovery,
} from "@/lib/totp";

// Secreto de los vectores de prueba oficiales del RFC 6238 ("12345678901234567890" en base32)
const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

afterEach(() => vi.useRealTimers());

function at(seconds: number) {
  vi.useFakeTimers();
  vi.setSystemTime(seconds * 1000);
}

describe("doble verificación (TOTP)", () => {
  it("coincide con el vector oficial del RFC (t=59s)", () => {
    at(59);
    expect(verifyTotp(RFC_SECRET, "287082")).toBe(1);
  });

  it("coincide con otro vector oficial (t=1111111109s)", () => {
    at(1111111109);
    expect(verifyTotp(RFC_SECRET, "081804")).toBe(37037036);
  });

  it("rechaza un código incorrecto o con formato raro", () => {
    at(59);
    expect(verifyTotp(RFC_SECRET, "000000")).toBeNull();
    expect(verifyTotp(RFC_SECRET, "12345")).toBeNull();
    expect(verifyTotp(RFC_SECRET, "abcdef")).toBeNull();
    expect(verifyTotp(RFC_SECRET, "")).toBeNull();
  });

  it("no deja reutilizar un código ya usado", () => {
    at(59);
    expect(verifyTotp(RFC_SECRET, "287082", 1)).toBeNull();
  });

  it("admite 30 segundos de desfase de reloj, pero no más", () => {
    at(89); // paso 2: el código del paso 1 aún vale
    expect(verifyTotp(RFC_SECRET, "287082")).toBe(1);
    at(150); // paso 5: ya no
    expect(verifyTotp(RFC_SECRET, "287082")).toBeNull();
  });

  it("genera secretos aleatorios en base32", () => {
    const a = generateSecret();
    expect(a).toMatch(/^[A-Z2-7]{32}$/);
    expect(generateSecret()).not.toBe(a);
  });

  it("la dirección para el móvil lleva el secreto y el emisor", () => {
    const u = otpauthUrl("ana@x.com", RFC_SECRET);
    expect(u).toContain(RFC_SECRET);
    expect(u).toContain("issuer=ADGES");
    expect(u.startsWith("otpauth://totp/")).toBe(true);
  });

  it("los códigos de emergencia: 8, con formato, y solo se guarda su huella", () => {
    const { plain, hashes } = newRecoveryCodes();
    expect(plain).toHaveLength(8);
    expect(new Set(plain).size).toBe(8);
    for (const c of plain) expect(c).toMatch(/^[0-9a-f]{4}-[0-9a-f]{4}$/);
    expect(hashes).toEqual(plain.map(hashRecovery));
    for (const h of hashes) expect(plain).not.toContain(h);
  });

  it("el código de emergencia no distingue mayúsculas, espacios ni guion", () => {
    expect(hashRecovery("A1B2-C3D4")).toBe(hashRecovery("a1b2c3d4"));
  });
});
