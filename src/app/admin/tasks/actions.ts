"use server";
// Acciones del tablero de tareas. Cada administrador solo toca sus propias tareas.
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { adminContext, TASK_STATUS, type TaskStatus } from "@/lib/admin-tasks";
import { parseDateInput } from "@/lib/inspections";

const schema = z.object({
  title: z.string().trim().min(2).max(200),
  dueDate: z.string().trim(),
});

const refresh = () => revalidatePath("/admin");

export async function addTask(formData: FormData) {
  const ctx = await adminContext();
  const p = schema.safeParse(Object.fromEntries(formData));
  if (!p.success) return;
  await prisma.adminTask.create({
    data: {
      ownerUserId: ctx.userId,
      title: p.data.title,
      dueDate: parseDateInput(p.data.dueDate), // null si está vacía
      urgent: formData.get("urgent") === "on",
    },
  });
  refresh();
}

export async function setTaskStatus(id: string, status: TaskStatus) {
  const ctx = await adminContext();
  if (!TASK_STATUS.includes(status)) return;
  await prisma.adminTask.updateMany({
    where: { id, ownerUserId: ctx.userId }, // solo las suyas
    data: { status, doneAt: status === "DONE" ? new Date() : null },
  });
  refresh();
}

export async function toggleUrgent(id: string) {
  const ctx = await adminContext();
  const t = await prisma.adminTask.findFirst({
    where: { id, ownerUserId: ctx.userId },
    select: { urgent: true },
  });
  if (!t) return;
  await prisma.adminTask.update({ where: { id }, data: { urgent: !t.urgent } });
  refresh();
}

export async function deleteTask(id: string) {
  const ctx = await adminContext();
  await prisma.adminTask.deleteMany({ where: { id, ownerUserId: ctx.userId } });
  refresh();
}

export async function clearDoneTasks() {
  const ctx = await adminContext();
  await prisma.adminTask.deleteMany({
    where: { ownerUserId: ctx.userId, status: "DONE" },
  });
  refresh();
}

// Solo administradores principales: pasar a su tablero una tarea de otro administrador
export async function claimTask(id: string) {
  const ctx = await adminContext();
  if (!ctx.isSuper) return;
  await prisma.adminTask.updateMany({
    where: { id },
    data: { ownerUserId: ctx.userId },
  });
  refresh();
}
