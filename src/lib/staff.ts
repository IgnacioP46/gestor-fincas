// src/lib/staff.ts
// Parte de servidor del módulo de personal: archivos cifrados, IBAN, estado de hoy y recuentos.
import path from "path";
import { randomUUID } from "crypto";
import { mkdir, writeFile, unlink } from "fs/promises";
import { prisma } from "@/lib/prisma";
import { encryptBuffer } from "@/lib/crypto";
import { dayKey, todayKey } from "@/lib/surveys";
import { formatEuros } from "@/lib/work-labels";
import { STORAGE_ROOT } from "@/lib/storage-root";

// ---------- Tipos de ausencia ----------
export type AbsenceType = "VACATION" | "PERSONAL" | "SICK";
export const ABSENCE_LABELS: Record<
  AbsenceType,
  { label: string; cls: string }
> = {
  VACATION: { label: "Vacaciones", cls: "bg-blue-100 text-blue-800" },
  PERSONAL: { label: "Asuntos propios", cls: "bg-purple-100 text-purple-800" },
  SICK: { label: "Baja médica", cls: "bg-red-100 text-red-800" },
};

/** Tipo de ausencia en vigor hoy (o null si está en activo). */
export function statusToday(
  absences: { type: string; startDate: Date; endDate: Date | null }[],
): AbsenceType | null {
  const t = todayKey();
  for (const a of absences) {
    const s = dayKey(a.startDate);
    const e = a.endDate ? dayKey(a.endDate) : null;
    if (s <= t && (e === null ? a.type === "SICK" : e >= t))
      return a.type as AbsenceType;
  }
  return null;
}

/** Días naturales de una ausencia que caen dentro de un año (una baja abierta cuenta hasta hoy). */
export function daysInYear(start: Date, end: Date | null, year: number) {
  const day = 86400000;
  const s = Math.max(
    new Date(`${dayKey(start)}T00:00:00Z`).getTime(),
    Date.UTC(year, 0, 1),
  );
  const e = Math.min(
    new Date(`${end ? dayKey(end) : todayKey()}T00:00:00Z`).getTime(),
    Date.UTC(year, 11, 31),
  );
  return e < s ? 0 : Math.floor((e - s) / day) + 1;
}

/** Empleados de una comunidad que hoy están fuera (vacaciones, asuntos propios o baja). */
export async function countAbsentToday(communityId: string) {
  const today12 = new Date(`${todayKey()}T12:00:00Z`);
  return prisma.employee.count({
    where: {
      communityId,
      absences: {
        some: {
          startDate: { lte: today12 },
          OR: [{ endDate: { gte: today12 } }, { type: "SICK", endDate: null }],
        },
      },
    },
  });
}

// ---------- IBAN ----------
export const normalizeIban = (s: string) => s.replace(/\s+/g, "").toUpperCase();
export const formatIban = (s: string) =>
  normalizeIban(s)
    .replace(/(.{4})/g, "$1 ")
    .trim();

/** Formato y dígito de control (módulo 97). */
export function isValidIban(iban: string) {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  const re = iban.slice(4) + iban.slice(0, 4);
  let rem = 0;
  for (const ch of re) {
    const v = ch >= "A" ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of v) rem = (rem * 10 + Number(d)) % 97;
  }
  return rem === 1;
}

// ---------- Archivos cifrados ----------
export const STAFF_DIR = path.join(STORAGE_ROOT, "returns");
export const staffFilePath = (storagePath: string) =>
  path.join(STAFF_DIR, path.basename(storagePath));

const MAX_FILES = 10;
const MAX_SIZE = 15 * 1024 * 1024;
const MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".doc": "application/msword",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

export type PreparedFile = {
  name: string;
  ext: string;
  size: number;
  buf: Buffer;
};
export type StoredFile = {
  originalName: string;
  mimeType: string;
  size: number;
  storagePath: string;
};

/** Valida los archivos del formulario antes de guardar nada. */
export async function prepareFiles(
  formData: FormData,
): Promise<{ error: string } | { files: PreparedFile[] }> {
  const files = formData
    .getAll("files")
    .filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_FILES)
    return { error: `Máximo ${MAX_FILES} archivos de una vez` };
  const out: PreparedFile[] = [];
  for (const f of files) {
    if (f.size > MAX_SIZE) return { error: `"${f.name}" supera los 15 MB` };
    const ext = path.extname(f.name).toLowerCase();
    if (!MIME[ext])
      return {
        error: `"${f.name}": formato no admitido (PDF, imágenes, Word o Excel)`,
      };
    const buf = Buffer.from(await f.arrayBuffer());
    if (ext === ".pdf" && buf.subarray(0, 5).toString("latin1") !== "%PDF-")
      return { error: `"${f.name}" no es un PDF válido` };
    if (ext === ".png" && buf[0] !== 0x89)
      return { error: `"${f.name}" no es un PNG válido` };
    if ((ext === ".jpg" || ext === ".jpeg") && buf[0] !== 0xff)
      return { error: `"${f.name}" no es una imagen JPG válida` };
    out.push({ name: f.name.slice(0, 200), ext, size: f.size, buf });
  }
  return { files: out };
}

export async function removeStored(stored: { storagePath: string }[]) {
  await Promise.all(
    stored.map((s) => unlink(staffFilePath(s.storagePath)).catch(() => {})),
  );
}

/** Escribe los archivos cifrados en disco. Si uno falla, borra los ya escritos. */
export async function writeFiles(
  prepared: PreparedFile[],
): Promise<StoredFile[]> {
  await mkdir(STAFF_DIR, { recursive: true });
  const stored: StoredFile[] = [];
  try {
    for (const p of prepared) {
      const storagePath = `${randomUUID()}${p.ext}`;
      await writeFile(staffFilePath(storagePath), encryptBuffer(p.buf));
      stored.push({
        originalName: p.name,
        mimeType: MIME[p.ext],
        size: p.size,
        storagePath,
      });
    }
  } catch (e) {
    await removeStored(stored);
    throw e;
  }
  return stored;
}

// ---------- Contratos laborales ----------
export const SALARY_PERIOD_LABELS = {
  MONTHLY: "al mes",
  ANNUAL: "al año",
} as const;

/** Texto del sueldo con su equivalencia: "1.400,00 € al mes bruto · 14 pagas · 19.600,00 €/año". */
export function salarySummary(c: {
  salaryCents: number | null;
  salaryPeriod: string;
  payments: number;
  gross: boolean;
}) {
  if (c.salaryCents == null) return "Sueldo sin indicar";
  const annual =
    c.salaryPeriod === "ANNUAL" ? c.salaryCents : c.salaryCents * c.payments;
  const gn = c.gross ? "bruto" : "neto";
  if (c.salaryPeriod === "ANNUAL") {
    return `${formatEuros(c.salaryCents)} al año ${gn} · ≈ ${formatEuros(Math.round(annual / 12))}/mes en 12 pagas`;
  }
  return `${formatEuros(c.salaryCents)} al mes ${gn} · ${c.payments} pagas · ${formatEuros(annual)}/año`;
}
