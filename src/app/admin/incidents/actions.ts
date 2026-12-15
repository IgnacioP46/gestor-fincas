"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import {
  VISIBILITIES,
  CONFIRMED_STATUSES,
  INCIDENT_STATUS_LABELS,
  VISIBILITY_LABELS,
} from "@/lib/labels";
import {
  parseLocation,
  prepareFiles,
  writeFiles,
  removeFiles,
} from "@/lib/incidents";

// Título y descripción de la avería
const textSchema = z.object({
  title: z.string().trim().min(3, "El título es demasiado corto").max(120),
  description: z.string().trim().min(3, "Falta la descripción").max(3000),
});

// Estado y visibilidad (solo estados confirmados)
const stateSchema = z.object({
  status: z.enum(CONFIRMED_STATUSES),
  visibility: z.enum(VISIBILITIES),
});

const UNIT_ERROR =
  'Para "Solo el propietario de un piso" la avería debe ser de un piso concreto';

// Refresca las pantallas que muestran averías
function refresh(id?: string) {
  revalidatePath("/admin/incidents");
  revalidatePath("/portal/incidents");
  if (id) revalidatePath(`/admin/incidents/${id}`);
}

/**
 * Lee y valida el proveedor del formulario.
 * Devuelve null si no se eligió ninguno, "invalid" si no existe, o {id, name}.
 * OJO: el proveedor es solo para administración; NO se anota en el historial (los vecinos lo ven).
 */
async function readSupplier(
  formData: FormData,
): Promise<{ id: string; name: string } | null | "invalid"> {
  const id = String(formData.get("supplierId") ?? "").trim();
  if (!id) return null;
  const s = await prisma.supplier.findUnique({
    where: { id },
    select: { id: true, name: true },
  });
  return s ?? "invalid";
}

// ---------- Crear una avería (el administrador) ----------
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

  // Proveedor opcional (si el formulario de alta lo incluye)
  const supplier = await readSupplier(formData);
  if (supplier === "invalid") return fail("Proveedor no válido");

  // Validar y guardar los archivos adjuntos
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
        supplierId: supplier?.id ?? null,
        attachments: { create: stored },
      },
    });
    id = inc.id;
  } catch (e) {
    await removeFiles(stored.map((x) => x.storagePath)); // si falla, no quedan archivos sueltos
    throw e;
  }

  refresh();
  redirect(`/admin/incidents/${id}`);
}

// ---------- Aprobar una avería pendiente ----------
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

  const supplier = await readSupplier(formData);
  if (supplier === "invalid") return fail("Proveedor no válido");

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
      supplierId: supplier?.id ?? null,
      // Historial visible para el vecino (sin datos del proveedor)
      events: {
        create: {
          text: `Aprobada: ${INCIDENT_STATUS_LABELS[s.data.status]}${note ? `. Nota: ${note}` : ""}`,
        },
      },
    },
  });

  refresh(id);
  redirect("/admin/incidents?approved=1");
}

// ---------- Rechazar una avería pendiente ----------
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

  const current = await prisma.incident.findUnique({
    where: { id },
    select: { status: true },
  });
  if (!current || current.status !== "PENDING_REVIEW")
    return fail("Esta avería ya no está pendiente");

  await prisma.incident.update({
    where: { id },
    data: {
      status: "REJECTED",
      reviewNote: note,
      events: { create: { text: `Rechazada. Motivo: ${note}` } },
    },
  });

  refresh(id);
  redirect("/admin/incidents?rejected=1");
}

// ---------- Editar una avería confirmada ----------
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
    select: {
      status: true,
      unitId: true,
      visibility: true,
      reviewNote: true,
      title: true,
      description: true,
    },
  });
  if (!inc || !CONFIRMED_STATUSES.some((x) => x === inc.status)) {
    return fail("Solo se pueden editar averías confirmadas");
  }
  if (s.data.visibility === "UNIT" && !inc.unitId) return fail(UNIT_ERROR);

  const supplier = await readSupplier(formData);
  if (supplier === "invalid") return fail("Proveedor no válido");

  const note =
    String(formData.get("note") ?? "")
      .trim()
      .slice(0, 500) || null;

  // Qué ha cambiado (queda en el historial; el proveedor NO se anota)
  const changes: string[] = [];
  if (inc.status !== s.data.status) {
    changes.push(
      `Estado: ${INCIDENT_STATUS_LABELS[inc.status]} → ${INCIDENT_STATUS_LABELS[s.data.status]}`,
    );
  }
  if (inc.visibility !== s.data.visibility) {
    changes.push(`Visibilidad: ${VISIBILITY_LABELS[s.data.visibility]}`);
  }
  if ((inc.reviewNote ?? "") !== (note ?? "")) {
    changes.push(note ? `Nota: ${note}` : "Nota eliminada");
  }
  if (inc.title !== t.data.title || inc.description !== t.data.description) {
    changes.push("Texto editado");
  }

  await prisma.incident.update({
    where: { id },
    data: {
      ...t.data,
      status: s.data.status,
      visibility: s.data.visibility,
      reviewNote: note,
      supplierId: supplier?.id ?? null,
      ...(changes.length > 0 && {
        events: { create: { text: changes.join(" · ") } },
      }),
    },
  });

  refresh(id);
  redirect(`${base}?saved=1`);
}

// ---------- Eliminar una avería (y sus archivos) ----------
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
