// src/lib/inspection-alerts.ts
// Revisa todas las inspecciones y envía el aviso que toque (6 meses, 3 meses, 1 mes, 1 semana).
// Se ejecuta desde el botón del panel y desde la ruta /api/cron/inspections (programador diario).
import { prisma } from "@/lib/prisma";
import { MILESTONES, daysUntil, formatDate } from "@/lib/inspections";
import { mailConfigured, sendMail } from "@/lib/mail";

export type AlertReport = {
  sent: number; // avisos enviados
  waitingSmtp: number; // pendientes porque el correo no está configurado
  noRecipient: number; // pendientes porque no hay empresa o correo
  errors: number; // fallos de envío (se reintentan en la siguiente ejecución)
};

export async function runInspectionAlerts(): Promise<AlertReport> {
  const report: AlertReport = {
    sent: 0,
    waitingSmtp: 0,
    noRecipient: 0,
    errors: 0,
  };
  const smtp = mailConfigured();

  const inspections = await prisma.inspection.findMany({
    where: { nextDate: { not: null } },
    include: { type: true, community: true, supplier: true },
  });

  for (const i of inspections) {
    const next = i.nextDate!;
    const days = daysUntil(next);

    // Hitos ya alcanzados (de más lejano a más cercano) que todavía no están registrados
    const reached = MILESTONES.filter((m) => days <= m.days);
    if (reached.length === 0) continue;
    const done = await prisma.inspectionAlert.findMany({
      where: { inspectionId: i.id, nextDate: next },
    });
    const doneKeys = new Set(done.map((a) => a.milestone));
    const pending = reached.filter((m) => !doneKeys.has(m.key));
    if (pending.length === 0) continue;

    // Solo se envía el más reciente; los anteriores se marcan como omitidos
    const current = pending[pending.length - 1];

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
    const to = [
      ...new Set(
        [...repEmails, ...(i.supplier?.emails ?? [])]
          .map((e) => e.trim())
          .filter(Boolean),
      ),
    ];

    if (to.length === 0) {
      report.noRecipient++;
      continue;
    }
    if (!smtp) {
      report.waitingSmtp++;
      continue;
    }

    const c = i.community;
    const when =
      days < 0
        ? `ya venció hace ${-days} días`
        : `quedan ${days} días (aprox. ${current.label})`;
    const text = [
      `Buenos días${i.supplier?.agentName ? ` ${i.supplier.agentName}` : ""}:`,
      "",
      `Les recordamos que la inspección «${i.type.name}» de la comunidad ${c.name} (${c.street} ${c.number}, ${c.postalCode}) está prevista para el ${formatDate(next)}: ${when}.`,
      "",
      "Les rogamos que se pongan en contacto con nosotros para confirmar la fecha y coordinar la inspección.",
      "",
      "Un saludo,",
      "ADGES Administración de Fincas",
    ].join("\n");

    try {
      await sendMail({
        to,
        bcc: process.env.ADMIN_COPY_EMAIL,
        subject: `Aviso de inspección ${i.type.name} · ${c.name} · ${formatDate(next)}`,
        text,
      });
    } catch {
      report.errors++; // no se registra: se reintentará en la próxima ejecución
      continue;
    }

    await prisma.inspectionAlert.createMany({
      data: pending.map((m) => ({
        inspectionId: i.id,
        nextDate: next,
        milestone: m.key,
        status: m.key === current.key ? "SENT" : "SKIPPED",
        sentTo: m.key === current.key ? to.join(", ") : null,
      })),
      skipDuplicates: true,
    });
    report.sent++;
  }
  return report;
}
