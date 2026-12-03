import { PrismaClient } from "@prisma/client";
import { readFile } from "fs/promises";
import path from "path";
import { decryptBuffer, encrypt } from "../src/lib/crypto";
import { filePathFor } from "../src/lib/storage";
import { extractFileText } from "../src/lib/extract";

const prisma = new PrismaClient();

async function main() {
  const docs = await prisma.document.findMany({ where: { text: null } });
  let ok = 0,
    empty = 0;
  for (const d of docs) {
    try {
      const buf = decryptBuffer(await readFile(filePathFor(d.storagePath)));
      const text = (
        await extractFileText(buf, path.extname(d.storagePath).toLowerCase())
      ).trim();
      if (!text) {
        empty++;
        continue;
      }
      await prisma.document.update({
        where: { id: d.id },
        data: { text: encrypt(text.slice(0, 1_500_000)) },
      });
      ok++;
    } catch {
      empty++;
    }
  }
  console.log(`Con texto: ${ok} · Sin texto (escaneados o error): ${empty}`);
}

main().finally(() => prisma.$disconnect());
