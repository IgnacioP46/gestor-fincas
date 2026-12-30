import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

// Cliente propio, siempre contra la base de prueba (nunca la real)
const url = process.env.TEST_DATABASE_URL ?? "";
const dbName = url.split("?")[0].split("/").pop() ?? "";
if (!/test/i.test(dbName)) {
  throw new Error(
    "TEST_DATABASE_URL no es una base de prueba. Test cancelado.",
  );
}
export const db = new PrismaClient({ datasourceUrl: url });

export async function resetDb() {
  const rows = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (!rows.length) return;
  const list = rows.map((r) => `"${r.tablename}"`).join(", ");
  await db.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

export const ADMIN = {
  email: "admin-e2e@test.local",
  password: "Admin-Prueba-5937",
};
export const OWNER = {
  email: "vecino-e2e@test.local",
  password: "Verde-Mesa-4821",
};
export const COMMUNITY_LABEL = "Comunidad E2E · Calle Prueba 1";
export const UNIT_LABEL = "Planta 2 · Puerta B";

/** Una comunidad con un piso con propietario (sin cuenta) y un administrador. */
export async function seedE2E() {
  await db.user.create({
    data: {
      email: ADMIN.email,
      passwordHash: await bcrypt.hash(ADMIN.password, 12),
      role: "ADMIN",
      status: "ACTIVE",
    },
  });
  const community = await db.community.create({
    data: {
      code: "C-E2E",
      name: "Comunidad E2E",
      cif: "E2E-0001",
      street: "Calle Prueba",
      number: "1",
      postalCode: "28010",
    },
  });
  const owner = await db.owner.create({
    data: {
      code: "P-E2E",
      firstName: "Vecina",
      lastName: "Prueba",
      email: OWNER.email, // coincide con el correo con el que se registrará
    },
  });
  await db.unit.create({
    data: {
      communityId: community.id,
      floor: "2",
      door: "B",
      coefficient: 10,
      ownerId: owner.id,
    },
  });
}
