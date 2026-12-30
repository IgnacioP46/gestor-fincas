// src/lib/quotes.ts
// Parte de servidor de presupuestos: archivos cifrados y quién puede ver cada uno.
import path from "path";
import { randomUUID } from "crypto";
import { mkdir, writeFile, unlink } from "fs/promises";
import type { Prisma } from "@prisma/client";
import { encryptBuffer } from "@/lib/crypto";
import type { PreparedFile, StoredFile } from "@/lib/staff";
import { STORAGE_ROOT } from "@/lib/storage-root";

export const QUOTE_DIR = path.join(STORAGE_ROOT, "quotes");
export const quoteFilePath = (storagePath: string) =>
  path.join(QUOTE_DIR, path.basename(storagePath));

export async function removeQuoteFiles(stored: { storagePath: string }[]) {
  await Promise.all(
    stored.map((s) => unlink(quoteFilePath(s.storagePath)).catch(() => {})),
  );
}

/** Escribe los archivos cifrados. Si uno falla, borra los ya escritos. */
export async function writeQuoteFiles(
  prepared: PreparedFile[],
): Promise<StoredFile[]> {
  await mkdir(QUOTE_DIR, { recursive: true });
  const stored: StoredFile[] = [];
  const MIME: Record<string, string> = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".doc": "application/msword",
    ".docx":
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xls": "application/vnd.ms-excel",
    ".xlsx":
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
  try {
    for (const p of prepared) {
      const storagePath = `${randomUUID()}${p.ext}`;
      await writeFile(quoteFilePath(storagePath), encryptBuffer(p.buf));
      stored.push({
        originalName: p.name,
        mimeType: MIME[p.ext],
        size: p.size,
        storagePath,
      });
    }
  } catch (e) {
    await removeQuoteFiles(stored);
    throw e;
  }
  return stored;
}

/**
 * Presupuestos que un propietario puede ver: los de toda su comunidad,
 * los dirigidos al presidente (si lo es) y los que lo nombran a él.
 */
export function ownerQuoteWhere(scope: {
  ownerId: string;
  communityIds: string[];
}): Prisma.QuoteWhereInput {
  return {
    OR: [
      { visibility: "COMMUNITY", communityId: { in: scope.communityIds } },
      { visibility: "PRESIDENT", community: { presidentId: scope.ownerId } },
      { visibility: "OWNERS", owners: { some: { id: scope.ownerId } } },
    ],
  };
}
