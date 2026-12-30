import { prisma } from "@/lib/prisma";

export const hasTestDb = !!process.env.TEST_DATABASE_URL;

/** Seguridad: los tests solo pueden borrar datos en una base cuyo nombre contenga "test". */
export function assertTestDb() {
  const name = (process.env.DATABASE_URL ?? "").split("/").pop() ?? "";
  if (!/test/i.test(name)) {
    throw new Error(
      "DATABASE_URL no apunta a una base de prueba. Test cancelado.",
    );
  }
}

export async function resetDb() {
  assertTestDb();
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (!rows.length) return;
  const list = rows.map((r) => `"${r.tablename}"`).join(", ");
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`,
  );
}

let n = 0;
const uid = () => `${Date.now().toString(36)}${(n++).toString(36)}`;

/** Dos comunidades, cuatro propietarios y un administrador. */
export async function seedBasic() {
  const admin = await prisma.user.create({
    data: {
      email: `admin-${uid()}@test.local`,
      passwordHash: "x",
      role: "ADMIN",
      status: "ACTIVE",
    },
  });

  const mkCommunity = (name: string) =>
    prisma.community.create({
      data: {
        code: `C-${uid()}`,
        name,
        cif: `CIF-${uid()}`,
        street: "Calle Prueba",
        number: "1",
        postalCode: "28010",
      },
    });
  const communityA = await mkCommunity("Comunidad A");
  const communityB = await mkCommunity("Comunidad B");

  const mkOwner = (firstName: string) =>
    prisma.owner.create({
      data: { code: `P-${uid()}`, firstName, lastName: "Prueba" },
    });
  const [o1, o2, o3, o4, o5] = await Promise.all([
    mkOwner("Uno"),
    mkOwner("Dos"),
    mkOwner("Tres"),
    mkOwner("Cuatro"),
    mkOwner("Cinco"),
  ]);

  const mkUnit = (
    communityId: string,
    floor: string,
    door: string,
    ownerId: string,
  ) =>
    prisma.unit.create({
      data: { communityId, floor, door, coefficient: 10, ownerId },
    });
  const unitA1 = await mkUnit(communityA.id, "1", "A", o1.id);
  const unitA2 = await mkUnit(communityA.id, "1", "B", o2.id);
  const unitB1 = await mkUnit(communityB.id, "1", "A", o3.id);
  await mkUnit(communityA.id, "2", "A", o4.id);
  await mkUnit(communityA.id, "2", "B", o5.id);

  const mkUser = (ownerId: string, status: "ACTIVE" | "PENDING" | "DISABLED") =>
    prisma.user.create({
      data: {
        email: `owner-${uid()}@test.local`,
        passwordHash: "x",
        role: "OWNER",
        status,
        ownerId,
      },
    });
  const u1 = await mkUser(o1.id, "ACTIVE");
  const u2 = await mkUser(o2.id, "ACTIVE");
  const u3 = await mkUser(o3.id, "ACTIVE");
  const uPending = await mkUser(o4.id, "PENDING");
  const uDisabled = await mkUser(o5.id, "DISABLED");

  return {
    admin,
    communityA,
    communityB,
    unitA1,
    unitA2,
    unitB1,
    u1,
    u2,
    u3,
    uPending,
    uDisabled,
  };
}
