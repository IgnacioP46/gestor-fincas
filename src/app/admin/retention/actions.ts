"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSuper } from "@/lib/super";
import { audit } from "@/lib/audit";
import { runRetention, purgeMark } from "@/lib/retention";

export async function scanNow() {
  await requireSuper();
  const r = await runRetention();
  redirect(`/admin/retention?m=${r.marked}&p=${r.purged}`);
}

export async function toggleKeep(id: string) {
  const s = await requireSuper();
  const m = await prisma.retentionMark.findUnique({ where: { id } });
  if (!m) return;
  await prisma.retentionMark.update({ where: { id }, data: { keep: !m.keep } });
  await audit(m.keep ? "RETENTION_UNKEEP" : "RETENTION_KEEP", {
    userId: s.user.id,
    email: s.user.email,
    target: m.name,
  });
  revalidatePath("/admin/retention");
}

export async function purgeNow(id: string) {
  const s = await requireSuper();
  await purgeMark(id, s.user.email ?? undefined);
  revalidatePath("/admin/retention");
}
