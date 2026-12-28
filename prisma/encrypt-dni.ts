import { PrismaClient } from "@prisma/client";
import { encrypt, normalizeDni, isEncrypted } from "../src/lib/crypto";

const prisma = new PrismaClient();

async function main() {
  let o = 0,
    t = 0;
  for (const owner of await prisma.owner.findMany()) {
    if (!owner.dni) continue; // propietarios sin DNI: nada que cifrar
    await prisma.owner.update({
      where: { id: owner.id },
      data: { dni: encrypt(normalizeDni(owner.dni)) },
    });
    o++;
  }
  for (const tenant of await prisma.tenant.findMany({
    where: { dni: { not: null } },
  })) {
    if (!tenant.dni || isEncrypted(tenant.dni)) continue;
    await prisma.tenant.update({
      where: { id: tenant.id },
      data: { dni: encrypt(normalizeDni(tenant.dni)) },
    });
    t++;
  }
  console.log(`Propietarios cifrados: ${o} · Inquilinos cifrados: ${t}`);
}

main().finally(() => prisma.$disconnect());
