"use server";
// Presupuesto, pagos y notas de una obra. Todas exigen ser administrador.
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { currentAdmin } from "@/lib/admin-tasks";
import { parseDateInput } from "@/lib/inspections";
import { parseEuros } from "@/lib/work-labels";

const back = (id: string) => `/admin/works/${id}/accounts`;
const fail = (id: string, m: string): never => redirect(`${back(id)}?error=${encodeURIComponent(m)}`);

function refresh(id: string) {
  revalidatePath(back(id));
  revalidatePath(`/admin/works/${id}`);
  revalidatePath("/admin/works");
}

// Exige administrador y que la obra exista
async function ensureWork(id: string) {
  await requireAdmin();
  const w = await prisma.work.findUnique({ where: { id }, select: { id: true } });
  if (!w) redirect("/admin/works");
}

// ---------- Presupuesto ----------
export async function setWorkBudget(id: string, formData: FormData) {
  await ensureWork(id);
  const money = parseEuros(String(formData.get("budget") ?? ""));
  if ("error" in money) return fail(id, money.error);
  await prisma.work.update({ where: { id }, data: { amountCents: money.cents } }); // vacío = sin presupuesto
  refresh(id);
  redirect(`${back(id)}?saved=1`);
}

// ---------- Pagos ----------
const paymentSchema = z.object({
  date: z.string().trim(),
  amount: z.string().trim(),
  concept: z.string().trim().max(200, "El concepto es demasiado largo"),
});

export async function addPayment(id: string, formData: FormData) {
  await ensureWork(id);
  const p = paymentSchema.safeParse(Object.fromEntries(formData));
  if (!p.success) return fail(id, p.error.issues[0].message);

  const date = parseDateInput(p.data.date);
  if (!date) return fail(id, "Indica la fecha del pago");
  const money = parseEuros(p.data.amount);
  if ("error" in money) return fail(id, money.error);
  if (money.cents == null || money.cents <= 0) return fail(id, "El importe del pago debe ser mayor que 0");

  await prisma.workPayment.create({
    data: { workId: id, date, amountCents: money.cents, concept: p.data.concept || null },
  });
  refresh(id);
  redirect(`${back(id)}?saved=1`);
}

export async function deletePayment(id: string, paymentId: string) {
  await ensureWork(id);
  await prisma.workPayment.deleteMany({ where: { id: paymentId, workId: id } });
  refresh(id);
  redirect(back(id));
}

// ---------- Notas ----------
export async function addWorkNote(id: string, formData: FormData) {
  await ensureWork(id);
  const text = z.string().trim().min(1, "Escribe la nota").max(2000, "La nota es demasiado larga").safeParse(formData.get("text"));
  if (!text.success) return fail(id, text.error.issues[0].message);
  const me = await currentAdmin();
  await prisma.workNote.create({ data: { workId: id, text: text.data, authorEmail: me.email } });
  refresh(id);
  redirect(back(id));
}

export async function deleteWorkNote(id: string, noteId: string) {
  await ensureWork(id);
  await prisma.workNote.deleteMany({ where: { id: noteId, workId: id } });
  refresh(id);
  redirect(back(id));
}