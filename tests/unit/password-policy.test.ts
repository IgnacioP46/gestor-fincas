import { describe, it, expect } from "vitest";
import { checkPassword } from "@/lib/password-policy";

describe("política de contraseñas", () => {
  it("acepta una contraseña buena", () => {
    expect(checkPassword("Verde-Mesa-4821")).toBeNull();
  });

  it("rechaza menos de 10 caracteres", () => {
    expect(checkPassword("Ab1cdef")).toMatch(/10 caracteres/);
  });

  it("rechaza más de 128 caracteres", () => {
    expect(checkPassword("a1".repeat(65))).toMatch(/larga/);
  });

  it("exige letras y números", () => {
    expect(checkPassword("SoloLetrasAqui")).toMatch(/letras y números/);
    expect(checkPassword("98765432101")).toMatch(/letras y números/);
  });

  it("rechaza palabras muy comunes y del negocio", () => {
    expect(checkPassword("Password2026xx")).toMatch(/comunes/);
    expect(checkPassword("MiFincas2026zz")).toMatch(/comunes/);
    expect(checkPassword("Adges-Casa-4821")).toMatch(/comunes/);
  });

  it("rechaza contraseñas que contienen el correo", () => {
    expect(checkPassword("xIgnacio9046zz", "ignacio9046@hotmail.com")).toMatch(
      /correo/,
    );
  });

  it("no aplica la regla del correo si la parte local es muy corta", () => {
    expect(checkPassword("Verde-Mesa-4821ab", "ab@x.com")).toBeNull();
  });
});
