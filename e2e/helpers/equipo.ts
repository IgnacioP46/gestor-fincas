import bcrypt from "bcryptjs";
import { db } from "./db";

export const PASS = "Verde-Mesa-4821";
export const EMAIL = {
  super: "super-e2e@test.local", // principal que usa los tests
  super2: "super2-e2e@test.local", // otro principal (no se puede tocar)
  normal: "normal-e2e@test.local", // administrador sin poderes de equipo
  objetivo: "objetivo-e2e@test.local", // administrador sobre el que se actúa
};

/** 2 principales + 1 administrador normal + 1 administrador "objetivo", todos activos. */
export async function seedEquipo() {
  const hash = await bcrypt.hash(PASS, 10);
  const mk = (email: string) =>
    db.user.create({
      data: { email, passwordHash: hash, role: "ADMIN", status: "ACTIVE" },
    });
  const sup = await mk(EMAIL.super);
  await mk(EMAIL.super2);
  await mk(EMAIL.normal);
  const objetivo = await mk(EMAIL.objetivo);
  return { superId: sup.id, objetivoId: objetivo.id };
}
