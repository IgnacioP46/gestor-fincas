// src/lib/inspection-alerts.ts
// Lógica de avisos de inspecciones:
//  - getAlertRows(): calcula, para cada inspección dentro de una franja, si su aviso está
//    pendiente, ya enviado o sin destinatario.
//  - sendAlerts(): envía los avisos elegidos (un solo correo por empresa) y los registra.
//  - runInspectionAlerts(): envía todos los pendientes (lo usa el modo automático).
import { prisma } from "@/lib/prisma";
import { MILESTONES, daysUntil, formatDate } from "@/lib/inspections";
import { mailConfigured, sendMail } from "@/lib/mail";

export type AlertState = "PENDING" | "SENT" | "NO_RECIPIENT";

export type AlertRow = {
  inspectionId: string;
  communityId: string;
  communityName: string;
  address: string;
  typeName: string;
  nextDate: Date;
  days: number;
  milestoneKey: string; // franja actual: M6, M3, M1 o W1
  milestoneLabel: string;
  supplierName: string | null;
  agentName: string | null;
  emails: string[]; // destinatarios (comercial de la comunidad + correos de la empresa)
  state: AlertState;
  skippedKeys: string[]; // franjas anteriores sin avisar (se marcan como omitidas al enviar)
  sentAt: Date | null; // cuándo se envió el aviso de la franja actual
  sentTo: string | null;
};

export type AlertReport = {
  sent: number; // correos enviados
  items: number; // inspecciones incluidas en esos correos
  waitingSmtp: number; // pendientes porque el correo no está configurado
  noRecipient: number; // sin empresa o sin correo
  errors: number; // fallos de envío (se pueden reintentar)
};

/** Estado de los avisos de todas las inspecciones que ya están dentro de alguna franja. */
export async function getAlertRows(communityId?: string): Promise<AlertRow[]> {
  const inspections = await prisma.inspection.findMany({
    where: { nextDate: { not: null }, ...(communityId ? { communityId } : {}) },
    include: { type: true, community: true, supplier: true, alerts: true },
    orderBy: { nextDate: "asc" },
  });

  const rows: AlertRow[] = [];
  for (const i of inspections) {
    const next = i.nextDate!;
    const days = daysUntil(next);
    const reached = MILESTONES.filter((m) => days <= m.days); // de la más lejana a la más cercana
    if (reached.length === 0) continue; // todavía falta mucho
    const current = reached[reached.length - 1];

    // Avisos registrados para ESTA fecha de inspección (si cambia la fecha, se reinician)
    const mine = i.alerts.filter(
      (a) => a.nextDate.getTime() === next.getTime(),
    );
    const sent = mine.find(
      (a) => a.milestone === current.key && a.status === "SENT",
    );
    const doneKeys = new Set(mine.map((a) => a.milestone));
    const skippedKeys = reached
      .filter((m) => m.key !== current.key && !doneKeys.has(m.key))
      .map((m) => m.key);

    // Destinatarios: comercial asignado a esta comunidad (si hay) + correos de la empresa
    let repEmails: string[] = [];
    if (i.supplierId) {
      const link = await prisma.supplierCommunity.findUnique({
        where: {
          supplierId_communityId: {
            supplierId: i.supplierId,
            communityId: i.communityId,
          },
        },
        include: { rep: true },
      });
      repEmails = link?.rep?.emails ?? [];
    }
    const emails = [
      ...new Set(
        [...repEmails, ...(i.supplier?.emails ?? [])]
          .map((e) => e.trim())
          .filter(Boolean),
      ),
    ];

    rows.push({
      inspectionId: i.id,
      communityId: i.communityId,
      communityName: i.community.name,
      address: `${i.community.street} ${i.community.number}, ${i.community.postalCode}`,
      typeName: i.type.name,
      nextDate: next,
      days,
      milestoneKey: current.key,
      milestoneLabel: current.label,
      supplierName: i.supplier?.name ?? null,
      agentName: i.supplier?.agentName ?? null,
      emails,
      state: sent ? "SENT" : emails.length > 0 ? "PENDING" : "NO_RECIPIENT",
      skippedKeys,
      sentAt: sent?.sentAt ?? null,
      sentTo: sent?.sentTo ?? null,
    });
  }
  return rows;
}

/**
 * Envía los avisos elegidos.
 *  - pendingIds: inspecciones pendientes marcadas.
 *  - resendIds: inspecciones ya avisadas que se quiere reenviar a propósito.
 * Se agrupa por destinatarios: un solo correo por empresa con todas sus inspecciones.
 */
export async function sendAlerts(
  pendingIds: string[],
  resendIds: string[] = [],
): Promise<AlertReport> {
  const report: AlertReport = {
    sent: 0,
    items: 0,
    waitingSmtp: 0,
    noRecipient: 0,
    errors: 0,
  };
  const p = new Set(pendingIds);
  const r = new Set(resendIds);

  // Se vuelve a calcular en el servidor: nadie puede forzar un aviso que ya no toca
  const rows = (await getAlertRows()).filter(
    (x) =>
      (x.state === "PENDING" && p.has(x.inspectionId)) ||
      (x.state === "SENT" && r.has(x.inspectionId)),
  );
  if (rows.length === 0) return report;
  if (!mailConfigured()) {
    report.waitingSmtp = rows.length;
    return report;
  }

  // Agrupar por conjunto de destinatarios
  const groups = new Map<string, AlertRow[]>();
  for (const x of rows) {
    const key = [...x.emails].sort().join(",");
    groups.set(key, [...(groups.get(key) ?? []), x]);
  }

  for (const items of groups.values()) {
    const to = items[0].emails;
    const agents = [...new Set(items.map((x) => x.agentName).filter(Boolean))];
    const greet = agents.length === 1 ? ` ${agents[0]}` : "";
    const lineOf = (x: AlertRow) =>
      `• ${x.typeName} — ${x.communityName} (${x.address}): prevista el ${formatDate(x.nextDate)} ` +
      `(${x.days < 0 ? `venció hace ${-x.days} días` : `quedan ${x.days} días`}).`;

    const text = [
      `Buenos días${greet}:`,
      "",
      items.length === 1
        ? "Les recordamos que se aproxima la siguiente inspección:"
        : "Les recordamos que se aproximan las siguientes inspecciones:",
      "",
      ...items.map(lineOf),
      "",
      "Les rogamos que se pongan en contacto con nosotros para confirmar la fecha y coordinar la inspección.",
      "",
      "Un saludo,",
      "ADGES Administración de Fincas",
    ].join("\n");

    const subject =
      items.length === 1
        ? `Aviso de inspección ${items[0].typeName} · ${items[0].communityName} · ${formatDate(items[0].nextDate)}`
        : `Aviso de ${items.length} inspecciones próximas · ADGES Administración de Fincas`;

    try {
      await sendMail({ to, bcc: process.env.ADMIN_COPY_EMAIL, subject, text });
    } catch (e) {
      console.error("Error enviando aviso de inspección:", e);
      report.errors++; // no se registra: se podrá reintentar
      continue;
    }

    // Registrar: la franja actual como enviada y las anteriores sin avisar como omitidas
    for (const x of items) {
      if (x.skippedKeys.length > 0) {
        await prisma.inspectionAlert.createMany({
          data: x.skippedKeys.map((k) => ({
            inspectionId: x.inspectionId,
            nextDate: x.nextDate,
            milestone: k,
            status: "SKIPPED",
          })),
          skipDuplicates: true,
        });
      }
      await prisma.inspectionAlert.upsert({
        where: {
          inspectionId_nextDate_milestone: {
            inspectionId: x.inspectionId,
            nextDate: x.nextDate,
            milestone: x.milestoneKey,
          },
        },
        update: { status: "SENT", sentTo: to.join(", "), sentAt: new Date() },
        create: {
          inspectionId: x.inspectionId,
          nextDate: x.nextDate,
          milestone: x.milestoneKey,
          status: "SENT",
          sentTo: to.join(", "),
        },
      });
    }
    report.sent++;
    report.items += items.length;
  }
  return report;
}

/** Envía TODOS los pendientes (modo automático / programador diario). */
export async function runInspectionAlerts(): Promise<AlertReport> {
  const rows = await getAlertRows();
  const report = await sendAlerts(
    rows.filter((x) => x.state === "PENDING").map((x) => x.inspectionId),
  );
  report.noRecipient = rows.filter((x) => x.state === "NO_RECIPIENT").length;
  return report;
}

/**
 * Inspecciones que ya están dentro de una franja de aviso y todavía NO tienen el correo de esa
 * franja enviado (incluye las que no tienen empresa o correo). Es el número del menú lateral.
 * Consulta ligera: se ejecuta en cada pantalla de administración.
 */
export async function countUnsentInspectionAlerts(): Promise<number> {
  const limit = new Date(Date.now() + (MILESTONES[0].days + 1) * 86400000);
  const list = await prisma.inspection.findMany({
    where: { nextDate: { not: null, lte: limit } },
    select: {
      nextDate: true,
      alerts: { select: { nextDate: true, milestone: true, status: true } },
    },
  });
  let n = 0;
  for (const i of list) {
    const next = i.nextDate!;
    const reached = MILESTONES.filter((m) => daysUntil(next) <= m.days);
    if (reached.length === 0) continue;
    const current = reached[reached.length - 1];
    const sent = i.alerts.some(
      (a) =>
        a.nextDate.getTime() === next.getTime() &&
        a.milestone === current.key &&
        a.status === "SENT",
    );
    if (!sent) n++;
  }
  return n;
}
