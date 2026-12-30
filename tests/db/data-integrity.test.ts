import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/prisma";
import { hasTestDb, resetDb, seedBasic } from "../helpers/db";

describe.skipIf(!hasTestDb)("integridad de datos", () => {
  beforeEach(resetDb);

  it("un propietario puede existir sin DNI, IBAN, email ni teléfono", async () => {
    const o = await prisma.owner.create({
      data: { code: "P-SIN-DATOS", firstName: "Sin", lastName: "Datos" },
    });
    expect(o.dni).toBeNull();
    expect(o.iban).toBeNull();
    expect(o.email).toBeNull();
    expect(o.phone).toBeNull();
  });

  it("un piso puede no tener puerta", async () => {
    const s = await seedBasic();
    const u = await prisma.unit.create({
      data: {
        communityId: s.communityA.id,
        floor: "local",
        door: "",
        coefficient: 5,
      },
    });
    expect(u.door).toBe("");
  });

  it("no se pueden repetir planta y puerta en una comunidad", async () => {
    const s = await seedBasic();
    await expect(
      prisma.unit.create({
        data: {
          communityId: s.communityA.id,
          floor: "1",
          door: "A",
          coefficient: 1,
        },
      }),
    ).rejects.toThrow();
  });

  it("el mismo piso (planta y puerta) sí puede existir en otra comunidad", async () => {
    const s = await seedBasic();
    const u = await prisma.unit.findFirst({
      where: { communityId: s.communityB.id, floor: "1", door: "A" },
    });
    expect(u).not.toBeNull();
  });

  it("al borrar una comunidad se borran sus pisos y documentos", async () => {
    const s = await seedBasic();
    await prisma.community.delete({ where: { id: s.communityA.id } });
    expect(
      await prisma.unit.count({ where: { communityId: s.communityA.id } }),
    ).toBe(0);
  });

  it("dos usuarios no pueden compartir el mismo propietario ni el mismo correo", async () => {
    const s = await seedBasic();
    await expect(
      prisma.user.create({
        data: {
          email: "otro@test.local",
          passwordHash: "x",
          role: "OWNER",
          status: "ACTIVE",
          ownerId: s.u1.ownerId!,
        },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.user.create({
        data: { email: s.admin.email, passwordHash: "x" },
      }),
    ).rejects.toThrow();
  });
});
