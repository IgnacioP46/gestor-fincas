// src/lib/retention.ts
// Caducidad de archivos: marca, avisa y borra el ARCHIVO y su ficha tras 30 días de aviso.
import { unlink } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { filePathFor } from "@/lib/storage";
import { audit } from "@/lib/audit";
import { sendSecurityMail } from "@/lib/security-mail";
import { STORAGE_ROOT } from "@/lib/storage-root";

const DAY = 86_400_000;
export const NOTICE_DAYS = 30;

// ---- Plazos (un solo sitio para cambiarlos) ----
export const RULES = {
  INSPECTION_YEARS: 10, // ITE, OCA, eficiencia energética...: años desde que se subió el documento
  QUOTE_DAYS: 30, // presupuestos NO aceptados: días desde su última actualización
  NOTICE_YEARS: 5, // convocatorias y poderes (art. 19.4 LPH)
  MINUTES_YEARS: null as number | null, // actas: null = sin caducidad (pon 5 si quieres caducarlas)
};

export type Kind = "DOC" | "INSPECTION_DOC" | "QUOTE_DOC";
type Cand = {
  kind: Kind;
  refId: string;
  name: string;
  place: string;
  reason: string;
};

/** Archivos que ahora mismo cumplen una regla de caducidad. */
async function candidates(): Promise<Cand[]> {
  const out: Cand[] = [];
  const now = Date.now();

  // 1) Inspecciones: más de X años y que no sea el documento más reciente de esa inspección
  const inspLimit = new Date(now - RULES.INSPECTION_YEARS * 365.25 * DAY);
  const inspDocs = await prisma.inspectionDocument.findMany({
    where: { createdAt: { lt: inspLimit } },
    select: {
      id: true,
      originalName: true,
      createdAt: true,
      inspectionId: true,
      inspection: {
        select: {
          community: { select: { name: true } },
          type: { select: { name: true } },
        },
      },
    },
  });
  if (inspDocs.length) {
    const latest = await prisma.inspectionDocument.groupBy({
      by: ["inspectionId"],
      where: {
        inspectionId: { in: [...new Set(inspDocs.map((d) => d.inspectionId))] },
      },
      _max: { createdAt: true },
    });
    const latestAt = new Map(
      latest.map((l) => [l.inspectionId, l._max.createdAt?.getTime()]),
    );
    for (const d of inspDocs) {
      if (latestAt.get(d.inspectionId) === d.createdAt.getTime()) continue; // el más reciente se conserva
      out.push({
        kind: "INSPECTION_DOC",
        refId: d.id,
        name: d.originalName,
        place: `${d.inspection.community.name} · ${d.inspection.type.name}`,
        reason: `Inspección con más de ${RULES.INSPECTION_YEARS} años`,
      });
    }
  }

  // 2) Presupuestos no aceptados con más de X días sin tocar
  const qLimit = new Date(now - RULES.QUOTE_DAYS * DAY);
  const qDocs = await prisma.quoteDocument.findMany({
    where: {
      createdAt: { lt: qLimit },
      quote: { status: { not: "ACCEPTED" }, updatedAt: { lt: qLimit } },
    },
    select: {
      id: true,
      originalName: true,
      quote: {
        select: {
          companyName: true,
          supplier: { select: { name: true } },
          community: { select: { name: true } },
        },
      },
    },
  });
  for (const d of qDocs) {
    out.push({
      kind: "QUOTE_DOC",
      refId: d.id,
      name: d.originalName,
      place:
        `${d.quote.community.name} · presupuesto ${d.quote.supplier?.name ?? d.quote.companyName ?? ""}`.trim(),
      reason: `Presupuesto no aceptado, más de ${RULES.QUOTE_DAYS} días sin cambios`,
    });
  }

  // 3) Convocatorias y poderes: más de X años
  const nLimit = new Date(now - RULES.NOTICE_YEARS * 365.25 * DAY);
  const notices = await prisma.document.findMany({
    where: { category: "NOTICE", createdAt: { lt: nLimit } },
    select: { id: true, title: true, community: { select: { name: true } } },
  });
  for (const n of notices) {
    out.push({
      kind: "DOC",
      refId: n.id,
      name: n.title,
      place: n.community.name,
      reason: `Convocatoria o poder con más de ${RULES.NOTICE_YEARS} años`,
    });
  }

  // 4) Actas (solo si activas MINUTES_YEARS): nunca la más reciente de cada comunidad
  if (RULES.MINUTES_YEARS) {
    const mLimit = new Date(now - RULES.MINUTES_YEARS * 365.25 * DAY);
    const minutes = await prisma.document.findMany({
      where: { category: "MINUTES", createdAt: { lt: mLimit } },
      select: {
        id: true,
        title: true,
        createdAt: true,
        communityId: true,
        community: { select: { name: true } },
      },
    });
    if (minutes.length) {
      const latest = await prisma.document.groupBy({
        by: ["communityId"],
        where: {
          category: "MINUTES",
          communityId: { in: [...new Set(minutes.map((m) => m.communityId))] },
        },
        _max: { createdAt: true },
      });
      const latestAt = new Map(
        latest.map((l) => [l.communityId, l._max.createdAt?.getTime()]),
      );
      for (const m of minutes) {
        if (latestAt.get(m.communityId) === m.createdAt.getTime()) continue;
        out.push({
          kind: "DOC",
          refId: m.id,
          name: m.title,
          place: m.community.name,
          reason: `Acta con más de ${RULES.MINUTES_YEARS} años`,
        });
      }
    }
  }
  return out;
}

/** Borra el archivo cifrado del disco. Devuelve true si existía. */
async function removeFile(kind: Kind, storagePath: string): Promise<boolean> {
  try {
    if (kind === "DOC") {
      await unlink(filePathFor(storagePath));
      return true;
    }
    const mod = kind === "INSPECTION_DOC" ? "inspections" : "quotes";
    const root = path.resolve(STORAGE_ROOT, mod);
    const target = path.resolve(root, path.basename(storagePath));
    if (!target.startsWith(root + path.sep)) return false; // nunca salir de la carpeta
    await unlink(target);
    return true;
  } catch {
    return false;
  }
}

/** Borra definitivamente un archivo marcado (archivo + ficha) y lo anota en el registro. */
export async function purgeMark(markId: string, by?: string) {
  const m = await prisma.retentionMark.findUnique({ where: { id: markId } });
  if (!m) return;
  let found = false;
  if (m.kind === "DOC") {
    const d = await prisma.document.findUnique({ where: { id: m.refId } });
    if (d) {
      found = await removeFile("DOC", d.storagePath);
      await prisma.document.delete({ where: { id: d.id } });
    }
  } else if (m.kind === "INSPECTION_DOC") {
    const d = await prisma.inspectionDocument.findUnique({
      where: { id: m.refId },
    });
    if (d) {
      found = await removeFile("INSPECTION_DOC", d.storagePath);
      await prisma.inspectionDocument.delete({ where: { id: d.id } });
    }
  } else if (m.kind === "QUOTE_DOC") {
    const d = await prisma.quoteDocument.findUnique({ where: { id: m.refId } });
    if (d) {
      found = await removeFile("QUOTE_DOC", d.storagePath);
      await prisma.quoteDocument.delete({ where: { id: d.id } });
    }
  }
  await prisma.retentionMark.delete({ where: { id: m.id } });
  await audit("RETENTION_PURGE", {
    email: by ?? "sistema",
    target: m.name,
    detail: `${m.place ?? ""} · ${m.reason}${found ? "" : " · (archivo no encontrado en disco)"}`,
  });
}

/** Revisión completa: marca, avisa, borra lo vencido y limpia datos de seguridad antiguos. */
export async function runRetention() {
  const cands = await candidates();
  const key = (k: string, r: string) => `${k}:${r}`;
  const existing = await prisma.retentionMark.findMany({
    select: { id: true, kind: true, refId: true, keep: true },
  });
  const exKeys = new Set(existing.map((m) => key(m.kind, m.refId)));
  const candKeys = new Set(cands.map((c) => key(c.kind, c.refId)));

  // Nuevos avisos
  const fresh = cands.filter((c) => !exKeys.has(key(c.kind, c.refId)));
  if (fresh.length) {
    await prisma.retentionMark.createMany({
      data: fresh.map((c) => ({
        kind: c.kind,
        refId: c.refId,
        name: c.name,
        place: c.place,
        reason: c.reason,
        purgeAt: new Date(Date.now() + NOTICE_DAYS * DAY),
      })),
      skipDuplicates: true,
    });
    try {
      const to = process.env.ADMIN_COPY_EMAIL || process.env.SMTP_USER;
      if (to) {
        await sendSecurityMail(
          to,
          `ADGES: ${fresh.length} archivo(s) caducan en ${NOTICE_DAYS} días`,
          `Estos archivos se borrarán dentro de ${NOTICE_DAYS} días por caducidad.\nSi alguno debe conservarse, entra en Caducidades y pulsa "Conservar".\n\n` +
            fresh
              .map((c) => `- ${c.name} (${c.place}): ${c.reason}`)
              .join("\n"),
        );
      }
    } catch {}
  }

  // Avisos que ya no proceden (p. ej. se subió una inspección más nueva)
  const stale = existing.filter(
    (m) => !m.keep && !candKeys.has(key(m.kind, m.refId)),
  );
  if (stale.length)
    await prisma.retentionMark.deleteMany({
      where: { id: { in: stale.map((s) => s.id) } },
    });

  // Borrado de lo que ya cumplió el aviso
  const due = await prisma.retentionMark.findMany({
    where: { keep: false, purgeAt: { lte: new Date() } },
  });
  for (const m of due) await purgeMark(m.id);

  // Limpieza de datos de seguridad antiguos
  const now = new Date();
  await prisma.rateLimit.deleteMany({
    where: {
      windowStart: { lt: new Date(Date.now() - DAY) },
      OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }],
    },
  });
  await prisma.passwordReset.deleteMany({
    where: { expiresAt: { lt: new Date(Date.now() - DAY) } },
  });
  await prisma.auditLog.deleteMany({
    where: { at: { lt: new Date(Date.now() - 365 * DAY) } },
  });

  return { marked: fresh.length, purged: due.length, cleaned: stale.length };
}

/** Días que faltan hasta una fecha (para mostrar en pantalla). */
export const daysLeft = (d: Date) =>
  Math.ceil((d.getTime() - Date.now()) / DAY);
