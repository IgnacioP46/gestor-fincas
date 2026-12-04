import { randomUUID } from "crypto";
import { mkdir, writeFile, unlink } from "fs/promises";
import path from "path";
import { encryptBuffer } from "@/lib/crypto";
import { INCIDENT_DIR, incidentFilePath } from "@/lib/storage";

export const MAX_FILES = 4;
export const MAX_FILE_SIZE = 5 * 1024 * 1024;

const isJpeg = (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

const TYPES: Record<string, { mime: string; check: (b: Buffer) => boolean }> = {
  ".jpg": { mime: "image/jpeg", check: isJpeg },
  ".jpeg": { mime: "image/jpeg", check: isJpeg },
  ".png": {
    mime: "image/png",
    check: (b) =>
      b
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  ".webp": {
    mime: "image/webp",
    check: (b) =>
      b.subarray(0, 4).toString("latin1") === "RIFF" &&
      b.subarray(8, 12).toString("latin1") === "WEBP",
  },
  ".pdf": {
    mime: "application/pdf",
    check: (b) => b.subarray(0, 5).toString("latin1") === "%PDF-",
  },
};

export type Prepared = {
  name: string;
  ext: string;
  mime: string;
  size: number;
  buf: Buffer;
};

// Valida los archivos del formulario (campo "files") sin escribir nada todavía
export async function prepareFiles(
  formData: FormData,
): Promise<{ files: Prepared[] } | { error: string }> {
  const raw = formData
    .getAll("files")
    .filter((f): f is File => f instanceof File && f.size > 0);
  if (raw.length > MAX_FILES) return { error: `Máximo ${MAX_FILES} archivos` };

  const files: Prepared[] = [];
  for (const f of raw) {
    if (f.size > MAX_FILE_SIZE) return { error: `"${f.name}" supera los 5 MB` };
    const ext = path.extname(f.name).toLowerCase();
    const t = TYPES[ext];
    if (!t)
      return { error: `"${f.name}": solo se admiten JPG, PNG, WEBP o PDF` };
    const buf = Buffer.from(await f.arrayBuffer());
    if (!t.check(buf)) return { error: `"${f.name}" no es un archivo válido` };
    files.push({
      name: f.name.slice(0, 200),
      ext,
      mime: t.mime,
      size: f.size,
      buf,
    });
  }
  return { files };
}

// Escribe los archivos cifrados y devuelve los datos para guardar en la BBDD
export async function writeFiles(files: Prepared[]) {
  await mkdir(INCIDENT_DIR, { recursive: true });
  return Promise.all(
    files.map(async (f) => {
      const storagePath = `${randomUUID()}${f.ext}`;
      await writeFile(incidentFilePath(storagePath), encryptBuffer(f.buf));
      return {
        originalName: f.name,
        mimeType: f.mime,
        size: f.size,
        storagePath,
      };
    }),
  );
}

export async function removeFiles(paths: string[]) {
  await Promise.all(
    paths.map((p) => unlink(incidentFilePath(p)).catch(() => {})),
  );
}

// Valor del desplegable de ubicación: "unit:<id>" o "common:<communityId>"
export function parseLocation(
  value: string,
): { kind: "unit" | "common"; id: string } | null {
  const [kind, id] = value.split(":");
  if ((kind === "unit" || kind === "common") && id) return { kind, id };
  return null;
}
