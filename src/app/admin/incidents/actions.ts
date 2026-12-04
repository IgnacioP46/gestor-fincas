"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { VISIBILITIES, CONFIRMED_STATUSES } from "@/lib/labels";
import {
  parseLocation,
  prepareFiles,
  writeFiles,
  removeFiles,
} from "@/lib/incidents";

const textSchema = z.object({
  title: z.string().trim().min(3, "El título es demasiado corto").max(120),
  description: z.string().trim().min(3, "Falta la descripción").max(3000),
});

const stateSchema = z.object({
  status: z.enum(CONFIRMED_STATUSES),
  visibility: z.enum(VISIBILITIES),
});

const UNIT_ERROR =
  'Para "Solo el propietario de un piso" la avería debe ser de un piso concreto';

function refresh(id?: string) {
  revalidatePath("/admin/incidents");
  revalidatePath("/portal/incidents");
  if (id) revalidatePath(`/admin/incidents/${id}`);
}

export async function createIncident(formData: FormData) {
  const session = await requireAdmin();
  const base = "/admin/incidents/new";
  const fail = (m: string): never =>
    redirect(`${base}?error=${encodeURIComponent(m)}`);

  const t = textSchema.safeParse(Object.fromEntries(formData));
  if (!t.success) return fail(t.error.issues[0].message);
  const s = stateSchema.safeParse(Object.fromEntries(formData));
  if (!s.success) return fail("Estado o visibilidad no válidos");
  const loc = parseLocation(String(formData.get("location") ?? ""));
  if (!loc) return fail("Elige la ubicación");

  let communityId: string;
  let unitId: string | null = null;
  if (loc.kind === "unit") {
    const u = await prisma.unit.findUnique({
      where: { id: loc.id },
      select: { id: true, communityId: true },
    });
    if (!u) return fail("Piso no válido");
    communityId = u.communityId;
    unitId = u.id;
  } else {
    const c = await prisma.community.findUnique({
      where: { id: loc.id },
      select: { id: true },
    });
    if (!c) return fail("Comunidad no válida");
    communityId = c.id;
  }
  if (s.data.visibility === "UNIT" && !unitId) return fail(UNIT_ERROR);

  const prep = await prepareFiles(formData);
  if ("error" in prep) return fail(prep.error);
  const stored = await writeFiles(prep.files);

  let id: string;
  try {
    const inc = await prisma.incident.create({
      data: {
        communityId,
        unitId,
        title: t.data.title,
        description: t.data.description,
        status: s.data.status,
        visibility: s.data.visibility,
        reportedById: session.user.id,
        attachments: { create: stored },
      },
    });
    id = inc.id;
  } catch (e) {
    await removeFiles(stored.map((x) => x.storagePath));
    throw e;
  }

  refresh();
  redirect(`/admin/incidents/${id}`);
}

export async function approveIncident(id: string, formData: FormData) {
  await requireAdmin();
  const base = `/admin/incidents/${id}`;
  const fail = (m: string): never =>
    redirect(`${base}?error=${encodeURIComponent(m)}`);

  const s = stateSchema.safeParse(Object.fromEntries(formData));
  if (!s.success) return fail("Estado o visibilidad no válidos");

  const inc = await prisma.incident.findUnique({
    where: { id },
    select: { status: true, unitId: true },
  });
  if (!inc || inc.status !== "PENDING_REVIEW")
    return fail("Esta avería ya no está pendiente");
  if (s.data.visibility === "UNIT" && !inc.unitId) return fail(UNIT_ERROR);

  const note =
    String(formData.get("note") ?? "")
      .trim()
      .slice(0, 500) || null;
  await prisma.incident.update({
    where: { id, status: "PENDING_REVIEW" },
    data: {
      status: s.data.status,
      visibility: s.data.visibility,
      reviewNote: note,
    },
  });

  refresh(id);
  redirect("/admin/incidents?approved=1");
}

export async function rejectIncident(id: string, formData: FormData) {
  await requireAdmin();
  const base = `/admin/incidents/${id}`;
  const fail = (m: string): never =>
    redirect(`${base}?error=${encodeURIComponent(m)}`);

  const note = String(formData.get("note") ?? "")
    .trim()
    .slice(0, 500);
  if (note.length < 3)
    return fail("Indica el motivo del rechazo (lo verá el vecino)");

  const res = await prisma.incident.updateMany({
    where: { id, status: "PENDING_REVIEW" },
    data: { status: "REJECTED", reviewNote: note },
  });
  if (res.count === 0) return fail("Esta avería ya no está pendiente");

  refresh(id);
  redirect("/admin/incidents?rejected=1");
}

export async function updateIncident(id: string, formData: FormData) {
  await requireAdmin();
  const base = `/admin/incidents/${id}`;
  const fail = (m: string): never =>
    redirect(`${base}?error=${encodeURIComponent(m)}`);

  const t = textSchema.safeParse(Object.fromEntries(formData));
  if (!t.success) return fail(t.error.issues[0].message);
  const s = stateSchema.safeParse(Object.fromEntries(formData));
  if (!s.success) return fail("Estado o visibilidad no válidos");

  const inc = await prisma.incident.findUnique({
    where: { id },
    select: { status: true, unitId: true },
  });
  if (!inc || !CONFIRMED_STATUSES.some((x) => x === inc.status)) {
    return fail("Solo se pueden editar averías confirmadas");
  }
  if (s.data.visibility === "UNIT" && !inc.unitId) return fail(UNIT_ERROR);

  const note =
    String(formData.get("note") ?? "")
      .trim()
      .slice(0, 500) || null;
  await prisma.incident.update({
    where: { id },
    data: {
      ...t.data,
      status: s.data.status,
      visibility: s.data.visibility,
      reviewNote: note,
    },
  });

  refresh(id);
  redirect(`${base}?saved=1`);
}

export async function deleteIncident(id: string) {
  await requireAdmin();
  const files = await prisma.incidentAttachment.findMany({
    where: { incidentId: id },
    select: { storagePath: true },
  });
  await prisma.incident.deleteMany({ where: { id } });
  await removeFiles(files.map((f) => f.storagePath));
  refresh();
  redirect("/admin/incidents");
}
