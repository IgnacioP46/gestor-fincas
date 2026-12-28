// Panel de control del administrador: tablero de tareas del equipo + resumen de pendientes.
import Link from "next/link";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { card, btnPrimary, btnSecondary } from "@/components/ui";
import ConfirmButton from "@/components/ConfirmButton";
import { formatDate } from "@/lib/inspections";
import { countUnsentInspectionAlerts } from "@/lib/inspection-alerts";
import { CONTRACT_ALERT_DAYS, contractStatus } from "@/lib/contracts";
import { surveyState, todayKey } from "@/lib/surveys";
import {
  adminLabel,
  currentAdmin,
  TASK_STATUS_LABELS,
  type TaskStatus,
} from "@/lib/admin-tasks";
import TaskCard from "./tasks/TaskCard";
import {
  addTask,
  clearDoneTasks,
  markNotificationsRead,
} from "./tasks/actions";

type Tone = "red" | "amber" | "purple" | "slate";
const TONE: Record<Tone, { box: string; num: string }> = {
  red: { box: "border-red-300 ring-1 ring-red-200", num: "text-red-600" },
  amber: {
    box: "border-amber-300 ring-1 ring-amber-200",
    num: "text-amber-600",
  },
  purple: {
    box: "border-purple-300 ring-1 ring-purple-200",
    num: "text-purple-600",
  },
  slate: { box: "", num: "" },
};

// Tarjeta de resumen: se resalta solo si hay algo pendiente
function Stat({
  href,
  label,
  n,
  tone,
  sub,
}: {
  href: string;
  label: string;
  n: number;
  tone: Tone;
  sub?: string;
}) {
  const hot = n > 0 ? TONE[tone] : TONE.slate;
  return (
    <Link
      href={href}
      className={`${card} block min-w-0 break-words p-4 hover:bg-slate-50 ${hot.box}`}
    >
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`text-2xl font-semibold ${hot.num}`}>{n}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </Link>
  );
}

export default async function AdminDashboard({
  searchParams,
}: {
  searchParams: Promise<{ user?: string }>;
}) {
  await requireAdminOrRedirect();
  const me = await currentAdmin();
  const sp = await searchParams;

  // Qué tareas puede ver este administrador: las compartidas y las suyas (los principales, todas)
  const visible = me.isSuper
    ? {}
    : { OR: [{ isPrivate: false }, { ownerUserId: me.userId }] };

  // ---- Administradores activos, pestañas del tablero y tablero elegido ----
  const [admins, openGroups, urgentGroups] = await Promise.all([
    prisma.user.findMany({
      where: { role: "ADMIN", status: "ACTIVE" },
      select: { id: true, email: true },
      orderBy: { email: "asc" },
    }),
    prisma.adminTask.groupBy({
      by: ["ownerUserId"],
      where: { status: { not: "DONE" }, ...visible },
      _count: { _all: true },
    }),
    prisma.adminTask.groupBy({
      by: ["ownerUserId"],
      where: { status: { not: "DONE" }, urgent: true, ...visible },
      _count: { _all: true },
    }),
  ]);
  const adminOpts = admins.map((a) => ({
    id: a.id,
    label: a.id === me.userId ? "Yo" : adminLabel(a.email),
  }));
  const tabs = admins.map((a) => ({
    id: a.id,
    label: a.id === me.userId ? "Mi tablero" : adminLabel(a.email),
    open: openGroups.find((g) => g.ownerUserId === a.id)?._count._all ?? 0,
    urgent: urgentGroups.find((g) => g.ownerUserId === a.id)?._count._all ?? 0,
  }));
  const viewTab =
    tabs.find((t) => t.id === sp.user) ?? tabs.find((t) => t.id === me.userId);
  const viewId = viewTab?.id ?? me.userId;
  const viewingOther = viewId !== me.userId;

  // ---- Datos del panel ----
  const n = new Date();
  const contractCutoff = new Date(
    Date.UTC(
      n.getFullYear(),
      n.getMonth(),
      n.getDate() + CONTRACT_ALERT_DAYS,
      23,
      59,
      59,
    ),
  );
  const today12 = new Date(`${todayKey()}T12:00:00Z`);

  const [
    tasks,
    notifications,
    unreadTotal,
    pendingRequests,
    pendingIncidents,
    workGroups,
    urgentWorks,
    unsentInspections,
    expiringContracts,
    expiringContractsTotal,
    unseenResponses,
    publishedSurveys,
    myUrgent,
  ] = await Promise.all([
    prisma.adminTask.findMany({
      where: { ownerUserId: viewId, ...visible },
      orderBy: [
        { urgent: "desc" },
        { dueDate: { sort: "asc", nulls: "last" } },
        { createdAt: "asc" },
      ],
      select: {
        id: true,
        title: true,
        status: true,
        urgent: true,
        isPrivate: true,
        dueDate: true,
        createdBy: true,
        ownerUserId: true,
      },
    }),
    prisma.adminNotification.findMany({
      where: { userId: me.userId, readAt: null },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.adminNotification.count({
      where: { userId: me.userId, readAt: null },
    }),
    prisma.user.count({ where: { role: "OWNER", status: "PENDING" } }),
    prisma.incident.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.work.groupBy({
      by: ["flag"],
      where: {
        status: { not: "FINISHED" },
        flag: { in: ["URGENT", "PENDING", "REVIEW"] },
      },
      _count: { _all: true },
    }),
    prisma.work.findMany({
      where: { status: { not: "FINISHED" }, flag: "URGENT" },
      select: { id: true, title: true, community: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
      take: 6,
    }),
    countUnsentInspectionAlerts(),
    prisma.contract.findMany({
      where: { endDate: { lte: contractCutoff } },
      orderBy: { endDate: "asc" },
      take: 8,
      select: {
        id: true,
        name: true,
        endDate: true,
        communityId: true,
        community: { select: { name: true } },
      },
    }),
    prisma.contract.count({ where: { endDate: { lte: contractCutoff } } }),
    prisma.surveyResponse.count({ where: { seenByAdmin: false } }),
    prisma.survey.findMany({
      where: { publishAt: { lte: today12 } },
      select: { publishAt: true, endsAt: true },
    }),
    prisma.adminTask.count({
      where: { ownerUserId: me.userId, urgent: true, status: { not: "DONE" } },
    }),
  ]);

  const countOf = (flag: string) =>
    workGroups.find((g) => g.flag === flag)?._count._all ?? 0;
  const openSurveys = publishedSurveys.filter(
    (s) => surveyState(s.publishAt, s.endsAt) === "OPEN",
  ).length;

  // Tareas por columna (las hechas, aparte)
  const byStatus = (s: TaskStatus) => tasks.filter((t) => t.status === s);
  const columns: TaskStatus[] = ["TODO", "IN_PROGRESS", "REVIEW"];
  const done = byStatus("DONE").slice(0, 15);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Panel de control</h1>
        {me.isSuper && (
          <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-medium text-indigo-800">
            Administrador principal
          </span>
        )}
      </div>

      {/* Resumen de pendientes */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat
          href="/admin/requests"
          label="Solicitudes de acceso"
          n={pendingRequests}
          tone="amber"
        />
        <Stat
          href="/admin/incidents"
          label="Averías por revisar"
          n={pendingIncidents}
          tone="amber"
        />
        <Stat
          href="/admin/works"
          label="Obras urgentes"
          n={countOf("URGENT")}
          tone="red"
        />
        <Stat
          href="/admin/works"
          label="Obras pendientes"
          n={countOf("PENDING")}
          tone="amber"
        />
        <Stat
          href="/admin/works"
          label="Obras con problemas"
          n={countOf("REVIEW")}
          tone="purple"
        />
        <Stat
          href="/admin/inspections/avisos"
          label="Inspecciones sin avisar"
          n={unsentInspections}
          tone="amber"
        />
        <Stat
          href="/admin/communities"
          label="Contratos por vencer"
          n={expiringContractsTotal}
          tone="red"
          sub={`en ${CONTRACT_ALERT_DAYS} días o menos`}
        />
        <Stat
          href="/admin/surveys"
          label="Respuestas nuevas"
          n={unseenResponses}
          tone="red"
          sub={`${openSurveys} consultas abiertas`}
        />
        <Stat
          href="/admin"
          label="Mis tareas urgentes"
          n={myUrgent}
          tone="red"
        />
      </div>

      {/* Novedades del equipo: lo que otros han hecho con tus tareas */}
      {notifications.length > 0 && (
        <section className={`${card} space-y-2 border-indigo-300 p-4`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-medium">
              Novedades del equipo ({unreadTotal})
            </h2>
            <form action={markNotificationsRead}>
              <button className={btnSecondary}>Marcar como leídas</button>
            </form>
          </div>
          <ul className="divide-y text-sm">
            {notifications.map((x) => (
              <li
                key={x.id}
                className="flex flex-wrap items-baseline justify-between gap-2 py-2"
              >
                <span>{x.message}</span>
                <span className="text-xs text-slate-500">
                  {x.createdAt.toLocaleString("es-ES", {
                    dateStyle: "short",
                    timeStyle: "short",
                    timeZone: "Europe/Madrid",
                  })}
                </span>
              </li>
            ))}
          </ul>
          {unreadTotal > notifications.length && (
            <p className="text-xs text-slate-500">
              Y {unreadTotal - notifications.length} más antiguas.
            </p>
          )}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Tablero de tareas */}
        <section className="min-w-0 space-y-4 lg:col-span-2">
          <div className="flex flex-wrap gap-2">
            {tabs.map((t) => (
              <Link
                key={t.id}
                href={t.id === me.userId ? "/admin" : `/admin?user=${t.id}`}
                className={`rounded-full border px-3 py-1 text-xs font-medium ${t.id === viewId ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300 hover:bg-slate-50"}`}
              >
                {t.label} · {t.open}
                {t.urgent > 0 && ` (${t.urgent} urg.)`}
              </Link>
            ))}
          </div>

          <h2 className="font-medium">
            {viewingOther ? `Tablero de ${viewTab?.label}` : "Mi tablero"}
          </h2>

          {/* Nueva tarea: para mí o para otro administrador */}
          <form
            action={addTask}
            className={`${card} flex flex-wrap items-end gap-3 p-4`}
          >
            <label className="min-w-48 flex-1 space-y-1">
              <span className="text-xs text-slate-500">Nueva tarea</span>
              <input
                name="title"
                required
                minLength={2}
                maxLength={200}
                placeholder="Llamar al ascensorista de C.P. San Felipe…"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs text-slate-500">Para</span>
              <select
                name="assignee"
                defaultValue={viewId}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {adminOpts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-xs text-slate-500">
                Fecha límite (opcional)
              </span>
              <input
                type="date"
                name="dueDate"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="flex items-center gap-2 pb-2 text-sm">
              <input type="checkbox" name="urgent" /> Urgente
            </label>
            <label
              className="flex items-center gap-2 pb-2 text-sm"
              title="Solo si la tarea es para ti"
            >
              <input type="checkbox" name="private" /> Privada
            </label>
            <button className={btnPrimary}>Añadir</button>
          </form>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {columns.map((c) => (
              <div
                key={c}
                className="min-w-0 space-y-2 rounded-xl bg-slate-100 p-3"
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {TASK_STATUS_LABELS[c]} ({byStatus(c).length})
                </p>
                {byStatus(c).length === 0 && (
                  <p className="text-xs text-slate-400">Vacío</p>
                )}
                {byStatus(c).map((t) => (
                  <TaskCard
                    key={t.id}
                    task={t}
                    meId={me.userId}
                    admins={adminOpts}
                  />
                ))}
              </div>
            ))}
          </div>

          {done.length > 0 && (
            <details className={`${card} p-4`}>
              <summary className="cursor-pointer text-sm font-medium">
                Hechas ({byStatus("DONE").length})
              </summary>
              <div className="mt-3 space-y-2">
                {done.map((t) => (
                  <TaskCard
                    key={t.id}
                    task={t}
                    meId={me.userId}
                    admins={adminOpts}
                  />
                ))}
                {!viewingOther && (
                  <form action={clearDoneTasks}>
                    <ConfirmButton
                      message="¿Borrar todas tus tareas hechas?"
                      className={btnSecondary}
                    >
                      Vaciar hechas
                    </ConfirmButton>
                  </form>
                )}
              </div>
            </details>
          )}
        </section>

        {/* Barra lateral: lo que está cerca de caducar o es urgente */}
        <aside className="min-w-0 space-y-4">
          <section className={`${card} space-y-2 p-4`}>
            <h2 className="font-medium">Contratos por vencer</h2>
            {expiringContracts.length === 0 ? (
              <p className="text-sm text-slate-500">
                Ninguno en {CONTRACT_ALERT_DAYS} días.
              </p>
            ) : (
              <ul className="divide-y text-sm">
                {expiringContracts.map((c) => {
                  const st = contractStatus(c.endDate);
                  return (
                    <li key={c.id} className="py-2">
                      <Link
                        href={`/admin/communities/${c.communityId}/contracts/${c.id}`}
                        className="font-medium underline"
                      >
                        {c.name}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {c.community.name} · {formatDate(c.endDate)}
                      </p>
                      <span
                        className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${st.cls}`}
                      >
                        {st.label}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            {expiringContractsTotal > expiringContracts.length && (
              <p className="text-xs text-slate-500">
                Y {expiringContractsTotal - expiringContracts.length} más (entra
                en cada comunidad).
              </p>
            )}
          </section>

          <section className={`${card} space-y-2 p-4`}>
            <h2 className="font-medium">Obras urgentes</h2>
            {urgentWorks.length === 0 ? (
              <p className="text-sm text-slate-500">Ninguna.</p>
            ) : (
              <ul className="divide-y text-sm">
                {urgentWorks.map((w) => (
                  <li key={w.id} className="py-2">
                    <Link
                      href={`/admin/works/${w.id}`}
                      className="font-medium underline"
                    >
                      {w.title}
                    </Link>
                    <p className="text-xs text-slate-500">{w.community.name}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
