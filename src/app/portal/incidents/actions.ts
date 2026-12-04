"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  parseLocation,
  prepareFiles,
  writeFiles,
  removeFiles,
} from "@/lib/incidents";

const MAX_PENDING = 3;

const schema = z.object({
  title: z.string().trim().min(3, "El título es demasiado corto").max(120),
  description: z
    .string()
    .trim()
    .min(10, "Describe la avería con algo más de detalle")
    .max(3000),
  location: z.string().min(1, "Elige la ubicación"),
});

export async function reportIncident(formData: FormData) {
  const session = await auth();
  if (!session || session.user.role !== "OWNER") redirect("/login");

  const base = "/portal/incidents";
  const fail = (m: string): never =>
    redirect(`${base}?error=${encodeURIComponent(m)}`);

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { status: true, ownerId: true },
  });
  if (!user || user.status !== "ACTIVE" || !user.ownerId)
    return fail("Tu cuenta no está activa");

  const p = schema.safeParse(Object.fromEntries(formData));
  if (!p.success) return fail(p.error.issues[0].message);
  const d = p.data;

  const loc = parseLocation(d.location);
  if (!loc) return fail("Ubicación no válida");

  // Solo puede reportar sobre SU piso o la zona común de SU comunidad
  const units = await prisma.unit.findMany({
    where: { ownerId: user.ownerId },
    select: { id: true, communityId: true },
  });
  let communityId: string;
  let unitId: string | null = null;
  if (loc.kind === "unit") {
    const u = units.find((x) => x.id === loc.id);
    if (!u) return fail("Ubicación no válida");
    communityId = u.communityId;
    unitId = u.id;
  } else {
    if (!units.some((x) => x.communityId === loc.id))
      return fail("Ubicación no válida");
    communityId = loc.id;
  }

  // Anti-spam
  const pending = await prisma.incident.count({
    where: { reportedById: session.user.id, status: "PENDING_REVIEW" },
  });
  if (pending >= MAX_PENDING) {
    return fail(
      `Ya tienes ${MAX_PENDING} averías pendientes de revisión. Espera a que se revisen.`,
    );
  }
  const dup = await prisma.incident.count({
    where: {
      reportedById: session.user.id,
      status: "PENDING_REVIEW",
      title: { equals: d.title, mode: "insensitive" },
    },
  });
  if (dup > 0)
    return fail(
      "Ya has enviado una avería con ese título y está pendiente de revisión",
    );

  const prep = await prepareFiles(formData);
  if ("error" in prep) return fail(prep.error);
  const stored = await writeFiles(prep.files);

  try {
    await prisma.incident.create({
      data: {
        communityId,
        unitId,
        title: d.title,
        description: d.description,
        status: "PENDING_REVIEW",
        visibility: "ADMIN_ONLY",
        reportedById: session.user.id,
        attachments: { create: stored },
      },
    });
  } catch (e) {
    await removeFiles(stored.map((s) => s.storagePath));
    throw e;
  }

  revalidatePath(base);
  revalidatePath("/admin/incidents");
  redirect(`${base}?sent=1`);
}
