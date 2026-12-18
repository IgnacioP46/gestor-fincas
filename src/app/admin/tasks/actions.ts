"use server";
// Acciones del tablero de tareas. Las tareas compartidas las puede tocar cualquier administrador;
// las privadas, solo su dueño y los administradores principales. Cada cambio avisa al dueño.
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  adminContext,
  adminLabel,
  notifyAdmin,
  TASK_STATUS,
  TASK_STATUS_LABELS,
  type TaskStatus,
} from "@/lib/admin-tasks";
import { parseDateInput } from "@/lib/inspections";

type Ctx = Awaited<ReturnType<typeof adminContext>>;

// "layout" para que también se refresque el círculo de avisos del menú
const refresh = () => revalidatePath("/admin", "layout");

const schema = z.object({
  title: z.string().trim().min(2).max(200),
  dueDate: z.string().trim(),
});

/** Tarea que este administrador puede tocar (null si no existe o es privada de otro). */
async function loadTask(id: string, ctx: Ctx) {
  const t = await prisma.adminTask.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      urgent: true,
      isPrivate: true,
      ownerUserId: true,
    },
  });
  if (!t) return null;
  if (t.ownerUserId !== ctx.userId && !ctx.isSuper && t.isPrivate) return null;
  return t;
}

/** Administrador activo al que se puede asignar una tarea. */
const activeAdmin = (id: string) =>
  prisma.user.findFirst({
    where: { id, role: "ADMIN", status: "ACTIVE" },
    select: { id: true, email: true },
  });

// ---------- Crear (para mí o para otro administrador) ----------
export async function addTask(formData: FormData) {
  const ctx = await adminContext();
  const p = schema.safeParse(Object.fromEntries(formData));
  if (!p.success) return;

  const assignee = await activeAdmin(
    String(formData.get("assignee") || ctx.userId),
  );
  if (!assignee) return;
  const toOther = assignee.id !== ctx.userId;
  const urgent = formData.get("urgent") === "on";

  await prisma.adminTask.create({
    data: {
      ownerUserId: assignee.id,
      title: p.data.title,
      dueDate: parseDateInput(p.data.dueDate),
      urgent,
      isPrivate: !toOther && formData.get("private") === "on", // privada solo si es para mí
      createdBy: ctx.email,
    },
  });
  if (toOther) {
    await notifyAdmin(
      assignee.id,
      `${adminLabel(ctx.email)} te ha asignado una tarea${urgent ? " URGENTE" : ""}: «${p.data.title}»`,
    );
  }
  refresh();
}

// ---------- Cambiar de columna ----------
export async function setTaskStatus(id: string, status: TaskStatus) {
  const ctx = await adminContext();
  if (!TASK_STATUS.includes(status)) return;
  const t = await loadTask(id, ctx);
  if (!t) return;
  await prisma.adminTask.update({
    where: { id },
    data: { status, doneAt: status === "DONE" ? new Date() : null },
  });
  if (t.ownerUserId !== ctx.userId) {
    await notifyAdmin(
      t.ownerUserId,
      `${adminLabel(ctx.email)} ha pasado «${t.title}» a ${TASK_STATUS_LABELS[status]}`,
    );
  }
  refresh();
}

// ---------- Urgente sí / no ----------
export async function toggleUrgent(id: string) {
  const ctx = await adminContext();
  const t = await loadTask(id, ctx);
  if (!t) return;
  await prisma.adminTask.update({ where: { id }, data: { urgent: !t.urgent } });
  if (t.ownerUserId !== ctx.userId) {
    await notifyAdmin(
      t.ownerUserId,
      `${adminLabel(ctx.email)} ${t.urgent ? "ha quitado la urgencia de" : "ha marcado como URGENTE"} «${t.title}»`,
    );
  }
  refresh();
}

// ---------- Privada sí / no (solo el dueño) ----------
export async function togglePrivate(id: string) {
  const ctx = await adminContext();
  const t = await loadTask(id, ctx);
  if (!t || t.ownerUserId !== ctx.userId) return;
  await prisma.adminTask.update({
    where: { id },
    data: { isPrivate: !t.isPrivate },
  });
  refresh();
}

// ---------- Borrar ----------
export async function deleteTask(id: string) {
  const ctx = await adminContext();
  const t = await loadTask(id, ctx);
  if (!t) return;
  await prisma.adminTask.delete({ where: { id } });
  if (t.ownerUserId !== ctx.userId) {
    await notifyAdmin(
      t.ownerUserId,
      `${adminLabel(ctx.email)} ha eliminado tu tarea «${t.title}»`,
    );
  }
  refresh();
}

// ---------- Vaciar mis tareas hechas ----------
export async function clearDoneTasks() {
  const ctx = await adminContext();
  await prisma.adminTask.deleteMany({
    where: { ownerUserId: ctx.userId, status: "DONE" },
  });
  refresh();
}

// ---------- Quedarme con la tarea de otro ----------
export async function claimTask(id: string) {
  const ctx = await adminContext();
  const t = await loadTask(id, ctx);
  if (!t || t.ownerUserId === ctx.userId) return;
  await prisma.adminTask.update({
    where: { id },
    data: { ownerUserId: ctx.userId, isPrivate: false },
  });
  await notifyAdmin(
    t.ownerUserId,
    `${adminLabel(ctx.email)} te ha quitado la tarea «${t.title}»`,
  );
  refresh();
}

// ---------- Pasar la tarea a otro administrador ----------
export async function assignTask(id: string, formData: FormData) {
  const ctx = await adminContext();
  const t = await loadTask(id, ctx);
  if (!t) return;
  const target = await activeAdmin(String(formData.get("to") ?? ""));
  if (!target || target.id === t.ownerUserId) return;

  await prisma.adminTask.update({
    where: { id },
    data: { ownerUserId: target.id, isPrivate: false },
  });
  const who = adminLabel(ctx.email);
  if (target.id !== ctx.userId)
    await notifyAdmin(target.id, `${who} te ha pasado la tarea «${t.title}»`);
  // Al dueño anterior, si no es quien lo hace ni el destinatario
  if (t.ownerUserId !== ctx.userId && t.ownerUserId !== target.id) {
    await notifyAdmin(
      t.ownerUserId,
      `${who} ha pasado tu tarea «${t.title}» a ${adminLabel(target.email)}`,
    );
  }
  refresh();
}

// ---------- Avisos ----------
export async function markNotificationsRead() {
  const ctx = await adminContext();
  await prisma.adminNotification.updateMany({
    where: { userId: ctx.userId, readAt: null },
    data: { readAt: new Date() },
  });
  refresh();
}
