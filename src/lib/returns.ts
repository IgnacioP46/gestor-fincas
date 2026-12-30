// src/lib/returns.ts
// Parte de servidor de devoluciones: recibos cifrados, opciones de formulario y quién ve cada una.
import path from "path";
import { randomUUID } from "crypto";
import { mkdir, writeFile, unlink } from "fs/promises";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { encryptBuffer } from "@/lib/crypto";
import { unitLabel } from "@/lib/units";
import type { PreparedFile, StoredFile } from "@/lib/staff";
import { STORAGE_ROOT } from "@/lib/storage-root";

export const RETURN_DIR = path.join(STORAGE_ROOT, "contracts");
export const returnFilePath = (storagePath: string) =>
  path.join(RETURN_DIR, path.basename(storagePath));

export async function removeReturnFile(storagePath: string | null | undefined) {
  if (storagePath) await unlink(returnFilePath(storagePath)).catch(() => {});
}

const MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};

/** Guarda un archivo cifrado en storage/returns. */
export async function writeReturnFile(p: PreparedFile): Promise<StoredFile> {
  await mkdir(RETURN_DIR, { recursive: true });
  const storagePath = `${randomUUID()}${p.ext}`;
  await writeFile(returnFilePath(storagePath), encryptBuffer(p.buf));
  return {
    originalName: p.name,
    mimeType: MIME[p.ext] ?? "application/octet-stream",
    size: p.size,
    storagePath,
  };
}

export const RETURN_FILE_EXTS = [".pdf", ".jpg", ".jpeg", ".png"];

/** Devoluciones que un propietario puede ver: las suyas y las de sus pisos. */
export function ownerReturnWhere(scope: {
  ownerId: string;
}): Prisma.BankReturnWhereInput {
  return {
    OR: [
      { visibility: "OWNER", ownerId: scope.ownerId },
      { visibility: "UNIT", unit: { ownerId: scope.ownerId } },
    ],
  };
}

export type ReturnOptions = {
  owners: { id: string; label: string; fullName: string }[];
  units: { id: string; label: string }[];
  columns: { id: string; label: string }[];
};

/** Propietarios, pisos y columnas personalizadas de una comunidad (para los formularios). */
export async function loadReturnOptions(
  communityId: string,
): Promise<ReturnOptions> {
  const [units, columns] = await Promise.all([
    prisma.unit.findMany({
      where: { communityId },
      select: {
        id: true,
        floor: true,
        door: true,
        owner: {
          select: { id: true, firstName: true, lastName: true, code: true },
        },
      },
    }),
    prisma.returnColumn.findMany({
      where: { communityId },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: { id: true, label: true },
    }),
  ]);

  const ownerMap = new Map<
    string,
    { id: string; label: string; fullName: string }
  >();
  for (const u of units) {
    if (!u.owner) continue;
    const fullName = `${u.owner.firstName} ${u.owner.lastName}`.trim();
    ownerMap.set(u.owner.id, {
      id: u.owner.id,
      label: `${fullName} (${u.owner.code})`,
      fullName,
    });
  }
  return {
    owners: [...ownerMap.values()].sort((a, b) =>
      a.label.localeCompare(b.label),
    ),
    units: units
      .map((u) => ({
        id: u.id,
        label: `${unitLabel(u.floor, u.door)}${u.owner ? ` · ${u.owner.firstName} ${u.owner.lastName}` : ""}`,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, "es", { numeric: true })),
    columns,
  };
}

const tokens = (s: string) =>
  new Set(
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .replace(/[^A-Z ]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 3),
  );

/** Busca al propietario cuyo nombre coincide con el del recibo (solo si hay uno claro). */
export function matchOwner(
  name: string | null,
  owners: ReturnOptions["owners"],
): string | null {
  if (!name) return null;
  const t = tokens(name);
  let best: { id: string; n: number } | null = null;
  let tie = false;
  for (const o of owners) {
    let n = 0;
    for (const w of tokens(o.fullName)) if (t.has(w)) n++;
    if (n < 2) continue;
    if (!best || n > best.n) {
      best = { id: o.id, n };
      tie = false;
    } else if (n === best.n) tie = true;
  }
  return best && !tie ? best.id : null;
}
