"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { encrypt, normalizeDni } from "@/lib/crypto";
import { normalizeFloor } from "@/lib/units"; // "0" -> "bajo", "local..." -> "local"

const email = z.string().trim().email("Email no válido").or(z.literal(""));

// Validación del formulario de piso (alta y edición)
const unitSchema = z
  .object({
    // La planta se normaliza al validar ("0" pasa a "bajo")
    floor: z
      .string()
      .trim()
      .min(1, "Planta obligatoria")
      .transform(normalizeFloor),
    // La puerta puede ir vacía (locales y pisos sin letra)
    door: z.string().trim(),
    coefficient: z
      .string()
      .trim()
      .transform((s) => Number(s.replace(",", ".")))
      .refine(
        (n) => Number.isFinite(n) && n > 0 && n <= 100,
        "Coeficiente no válido (entre 0 y 100)",
      ),
    ownerId: z.string().trim(),
    firstName: z.string().trim(),
    lastName: z.string().trim(),
    dni: z.string().trim().toUpperCase(),
    email,
    phone: z.string().trim(),
    iban: z
      .string()
      .transform((s) => s.replace(/\s/g, "").toUpperCase())
      .refine(
        (s) => s === "" || /^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s),
        "IBAN no válido",
      ),
    tenantFirstName: z.string().trim(),
    tenantLastName: z.string().trim(),
    tenantDni: z.string().trim().toUpperCase(),
    tenantEmail: email,
    tenantPhone: z.string().trim(),
  })
  .refine((d) => (d.tenantFirstName === "") === (d.tenantLastName === ""), {
    message: "El inquilino necesita nombre y apellidos",
  });

type UnitInput = z.infer<typeof unitSchema>;

// Error "de usuario": se muestra en pantalla en vez de romper la página
class UserError extends Error {}

// Siguiente código de propietario: P-0001, P-0002...
async function nextOwnerCode(tx: Prisma.TransactionClient) {
  const last = await tx.owner.findFirst({ orderBy: { code: "desc" } });
  const n = last ? parseInt(last.code.replace("P-", ""), 10) + 1 : 1;
  return `P-${String(n).padStart(4, "0")}`;
}

// Devuelve el propietario del piso: uno existente (elegido en el desplegable) o uno nuevo/editado
async function resolveOwner(
  tx: Prisma.TransactionClient,
  d: UnitInput,
  currentOwnerId?: string | null,
) {
  // Eligió otro propietario existente: solo se vincula, no se tocan sus datos
  if (d.ownerId && d.ownerId !== currentOwnerId) {
    const o = await tx.owner.findUnique({ where: { id: d.ownerId } });
    if (!o) throw new UserError("Propietario no válido");
    return o;
  }

  // Solo nombre y apellidos son obligatorios: DNI, IBAN, email y teléfono pueden faltar
  if (!d.firstName || !d.lastName) {
    throw new UserError("Rellena nombre y apellidos del propietario");
  }
  const dniNorm = normalizeDni(d.dni);
  if (dniNorm && dniNorm.length < 8) {
    throw new UserError(
      "El DNI no parece completo (déjalo vacío si aún no lo tienes)",
    );
  }
  const data = {
    firstName: d.firstName,
    lastName: d.lastName,
    email: d.email || null,
    phone: d.phone || null,
    iban: d.iban ? encrypt(d.iban) : null,
  };
  if (d.ownerId) {
    // Al editar, si el DNI viene vacío NO se borra el que ya había
    return tx.owner.update({
      where: { id: d.ownerId },
      data: dniNorm ? { ...data, dni: encrypt(dniNorm) } : data,
    });
  }
  return tx.owner.create({
    data: {
      ...data,
      dni: dniNorm ? encrypt(dniNorm) : null,
      code: await nextOwnerCode(tx),
    },
  });
}

// Crea, actualiza o borra el inquilino del piso
async function saveTenant(
  tx: Prisma.TransactionClient,
  unitId: string,
  d: UnitInput,
) {
  if (!d.tenantFirstName) {
    await tx.tenant.deleteMany({ where: { unitId } });
    return;
  }
  const data = {
    firstName: d.tenantFirstName,
    lastName: d.tenantLastName,
    dni: d.tenantDni ? encrypt(normalizeDni(d.tenantDni)) : null,
    email: d.tenantEmail || null,
    phone: d.tenantPhone || null,
  };
  await tx.tenant.upsert({
    where: { unitId },
    update: data,
    create: { ...data, unitId },
  });
}

// ¿Error de clave duplicada de Prisma (P2002)?
function isUnique(e: unknown) {
  return (
    typeof e === "object" &&
    e !== null &&
    "code" in e &&
    (e as { code: string }).code === "P2002"
  );
}

export async function createUnit(communityId: string, formData: FormData) {
  await requireAdmin();
  const base = `/admin/communities/${communityId}/units/new`;

  const parsed = unitSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success)
    redirect(
      `${base}?error=${encodeURIComponent(parsed.error.issues[0].message)}`,
    );
  const d = parsed.data;

  let error: string | null = null;
  try {
    await prisma.$transaction(async (tx) => {
      const owner = await resolveOwner(tx, d);
      const unit = await tx.unit.create({
        data: {
          communityId,
          floor: d.floor,
          door: d.door,
          coefficient: d.coefficient,
          ownerId: owner.id,
        },
      });
      await saveTenant(tx, unit.id, d);
    });
  } catch (e) {
    if (e instanceof UserError) error = e.message;
    else if (isUnique(e))
      error = "Ya existe un piso con esa planta y puerta en esta comunidad";
    else throw e;
  }
  if (error) redirect(`${base}?error=${encodeURIComponent(error)}`);

  revalidatePath(`/admin/communities/${communityId}`);
  redirect(`/admin/communities/${communityId}`);
}

export async function updateUnit(
  communityId: string,
  unitId: string,
  formData: FormData,
) {
  await requireAdmin();
  const base = `/admin/communities/${communityId}/units/${unitId}`;

  const parsed = unitSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success)
    redirect(
      `${base}?error=${encodeURIComponent(parsed.error.issues[0].message)}`,
    );
  const d = parsed.data;

  const current = await prisma.unit.findFirst({
    where: { id: unitId, communityId },
    select: { ownerId: true },
  });

  let error: string | null = null;
  try {
    await prisma.$transaction(async (tx) => {
      const owner = await resolveOwner(tx, d, current?.ownerId);
      await tx.unit.update({
        where: { id: unitId, communityId },
        data: {
          floor: d.floor,
          door: d.door,
          coefficient: d.coefficient,
          ownerId: owner.id,
        },
      });
      await saveTenant(tx, unitId, d);
    });
  } catch (e) {
    if (e instanceof UserError) error = e.message;
    else if (isUnique(e))
      error = "Ya existe un piso con esa planta y puerta en esta comunidad";
    else throw e;
  }
  if (error) redirect(`${base}?error=${encodeURIComponent(error)}`);

  revalidatePath(`/admin/communities/${communityId}`);
  redirect(`${base}?saved=1`);
}

export async function deleteUnit(communityId: string, unitId: string) {
  await requireAdmin();
  await prisma.unit.delete({ where: { id: unitId, communityId } });
  revalidatePath(`/admin/communities/${communityId}`);
  redirect(`/admin/communities/${communityId}`);
}

export async function setBoard(communityId: string, formData: FormData) {
  await requireAdmin();
  const presidentId = String(formData.get("presidentId") ?? "") || null;
  const vicePresidentId = String(formData.get("vicePresidentId") ?? "") || null;
  const base = `/admin/communities/${communityId}`;

  if (presidentId && presidentId === vicePresidentId) {
    redirect(
      `${base}?error=${encodeURIComponent("El presidente y el vicepresidente no pueden ser la misma persona")}`,
    );
  }

  // Solo pueden ser propietarios con un piso en esta comunidad
  const ids = [presidentId, vicePresidentId].filter(Boolean) as string[];
  const valid = await prisma.owner.count({
    where: { id: { in: ids }, units: { some: { communityId } } },
  });
  if (valid !== ids.length) {
    redirect(
      `${base}?error=${encodeURIComponent("Solo pueden ser cargos propietarios de esta comunidad")}`,
    );
  }

  await prisma.community.update({
    where: { id: communityId },
    data: { presidentId, vicePresidentId },
  });
  revalidatePath(base);
  redirect(`${base}?saved=1`);
}

// Generador de pisos: plantas x puertas (p. ej. "bajo,1,2,3" x "A,B")
export async function generateUnits(communityId: string, formData: FormData) {
  await requireAdmin();
  const base = `/admin/communities/${communityId}`;

  const list = (key: string) =>
    String(formData.get(key) ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  // Cada planta se normaliza ("0" -> "bajo", "local 1" -> "local")
  const floors = [...new Set(list("floors").map(normalizeFloor))];
  // Las puertas son opcionales; si no hay ninguna se crea un piso por planta, sin puerta
  const doorsRaw = [...new Set(list("doors"))];
  const doors = doorsRaw.length > 0 ? doorsRaw : [""];

  if (floors.length === 0) {
    redirect(
      `${base}?error=${encodeURIComponent("Indica al menos una planta (por ejemplo: bajo, 1, 2, 3)")}`,
    );
  }
  if (floors.length * doors.length > 300) {
    redirect(
      `${base}?error=${encodeURIComponent("Demasiados pisos de una vez (máximo 300)")}`,
    );
  }

  const data = floors.flatMap((floor) =>
    doors.map((door) => ({ communityId, floor, door, coefficient: 0 })),
  );

  // Los que ya existen se omiten
  await prisma.unit.createMany({ data, skipDuplicates: true });

  revalidatePath(base);
  redirect(`${base}?saved=1`);
}
