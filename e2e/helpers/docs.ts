import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";
import { db } from "./db";
import { encryptBuffer } from "../../src/lib/crypto";

export const PASS = "Verde-Mesa-4821";
export const EMAILS = {
  admin: "admin-doc@test.local",
  o1: "propietario1@test.local",
  o2: "propietario2@test.local",
  o3: "propietario3@test.local",
};

const root = process.env.STORAGE_ROOT ?? "";
if (!root.includes(".test-storage")) {
  throw new Error("STORAGE_ROOT no apunta a .test-storage. Test cancelado.");
}
export const DOCS_DIR = path.join(root, "documents");

type Vis = "ADMIN_ONLY" | "UNIT" | "COMMUNITY";

/** Dos comunidades, tres propietarios con cuenta, un administrador y 5 documentos reales cifrados. */
export async function seedDocs() {
  fs.rmSync(root, { recursive: true, force: true });
  fs.mkdirSync(DOCS_DIR, { recursive: true });
  const hash = await bcrypt.hash(PASS, 10);

  const admin = await db.user.create({
    data: {
      email: EMAILS.admin,
      passwordHash: hash,
      role: "ADMIN",
      status: "ACTIVE",
    },
  });
  const mkCommunity = (n: string) =>
    db.community.create({
      data: {
        code: `C-${n}`,
        name: `Comunidad ${n}`,
        cif: `CIF-${n}`,
        street: "Calle",
        number: "1",
        postalCode: "28010",
      },
    });
  const A = await mkCommunity("A");
  const B = await mkCommunity("B");

  const mkOwner = async (
    n: number,
    communityId: string,
    floor: string,
    email: string,
  ) => {
    const owner = await db.owner.create({
      data: { code: `P-${n}`, firstName: `Prop${n}`, lastName: "Prueba" },
    });
    const unit = await db.unit.create({
      data: {
        communityId,
        floor,
        door: "A",
        coefficient: 10,
        ownerId: owner.id,
      },
    });
    await db.user.create({
      data: {
        email,
        passwordHash: hash,
        role: "OWNER",
        status: "ACTIVE",
        ownerId: owner.id,
      },
    });
    return unit;
  };
  const u1 = await mkOwner(1, A.id, "1", EMAILS.o1);
  const u2 = await mkOwner(2, A.id, "2", EMAILS.o2);
  await mkOwner(3, B.id, "1", EMAILS.o3);

  const ids: Record<string, string> = {};
  const add = async (
    title: string,
    communityId: string,
    visibility: Vis,
    unitId?: string,
    storagePathOverride?: string,
  ) => {
    const file = `${title}.enc`;
    const plain = Buffer.from(`CONTENIDO-SECRETO-${title}`);
    fs.writeFileSync(path.join(DOCS_DIR, file), encryptBuffer(plain));
    const d = await db.document.create({
      data: {
        communityId,
        unitId,
        category: "OTHER",
        title,
        originalName: `${title}.txt`,
        size: plain.length,
        storagePath: storagePathOverride ?? file,
        mimeType: "text/plain",
        visibility,
        uploadedById: admin.id,
      },
    });
    ids[title] = d.id;
  };

  await add("A-comunidad", A.id, "COMMUNITY");
  await add("A-piso1", A.id, "UNIT", u1.id);
  await add("A-piso2", A.id, "UNIT", u2.id);
  await add("A-admin", A.id, "ADMIN_ONLY");
  await add("B-comunidad", B.id, "COMMUNITY");
  // Ficha con ruta maliciosa: nunca debe salir de la carpeta de documentos
  await add("A-ruta-maliciosa", A.id, "COMMUNITY", undefined, "../../../.env");

  return ids;
}
