"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";

const back = (msg: string) =>
  redirect(`/admin/requests?error=${encodeURIComponent(msg)}`);

export async function approveRequest(userId: string) {
  await requireAdmin();

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { requestedUnit: true },
  });
  if (!user || user.role !== "OWNER" || user.status !== "PENDING")
    back("Solicitud no válida");
  const ownerId = user!.requestedUnit?.ownerId;
  if (!ownerId)
    back("Ese piso aún no tiene propietario. Cárgalo primero en la comunidad.");

  try {
    await prisma.user.update({
      where: { id: userId },
      data: { status: "ACTIVE", ownerId },
    });
  } catch (e) {
    if (
      typeof e === "object" &&
      e &&
      "code" in e &&
      (e as { code: string }).code === "P2002"
    ) {
      back("Ese propietario ya tiene una cuenta vinculada");
    }
    throw e;
  }

  revalidatePath("/admin/requests");
  redirect("/admin/requests?approved=1");
}

export async function rejectRequest(userId: string) {
  await requireAdmin();
  await prisma.user.deleteMany({
    where: { id: userId, role: "OWNER", status: "PENDING" },
  });
  revalidatePath("/admin/requests");
  redirect("/admin/requests");
}
