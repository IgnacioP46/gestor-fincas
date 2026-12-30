import { describe, it, expect } from "vitest";
import { encrypt, decrypt, encryptBuffer, decryptBuffer } from "@/lib/crypto";

describe("cifrado de datos sensibles", () => {
  it("recupera el texto original", () => {
    const original = "ES9121000418450200051332";
    expect(decrypt(encrypt(original))).toBe(original);
  });

  it("no guarda el texto en claro", () => {
    expect(encrypt("12345678Z")).not.toContain("12345678Z");
  });

  it("cifrar dos veces lo mismo da resultados distintos (IV aleatorio)", () => {
    expect(encrypt("mismo texto")).not.toBe(encrypt("mismo texto"));
  });

  it("soporta tildes y caracteres raros", () => {
    const s = "Peñalver Núñez — 1ºB «ático» 😀";
    expect(decrypt(encrypt(s))).toBe(s);
  });

  it("detecta un texto cifrado manipulado", () => {
    const c = encrypt("dato");
    const roto = c.slice(0, -2) + (c.endsWith("AA") ? "BB" : "AA");
    expect(() => decrypt(roto)).toThrow();
  });

  it("cifra y descifra archivos (buffers)", () => {
    const original = Buffer.from("%PDF-1.4 contenido de prueba");
    const back = decryptBuffer(encryptBuffer(original));
    expect(Buffer.compare(back, original)).toBe(0);
  });
});
