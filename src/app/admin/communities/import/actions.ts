"use server";
// Acciones de la importación: 1) previewImport lee el fichero y devuelve una vista previa;
// 2) confirmImport crea de verdad la comunidad, los propietarios y los pisos.
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { encrypt, decrypt, normalizeDni } from "@/lib/crypto";
import {
  parseCommunityFile,
  type ImportedCommunity,
} from "@/lib/community-import";

export type PreviewState = {
  error?: string;
  data?: ImportedCommunity;
  exists?: boolean;
};
export type ConfirmState = { error?: string };

// ---- Paso 1: leer el fichero (no guarda nada) ----
export async function previewImport(
  _prev: PreviewState,
  formData: FormData,
): Promise<PreviewState> {
  await requireAdmin();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0)
    return { error: "Selecciona un fichero." };
  try {
    const data = await parseCommunityFile(
      Buffer.from(await file.arrayBuffer()),
      file.name,
    );
    const exists = !!(await prisma.community.findUnique({
      where: { code: data.code },
    }));
    return { data, exists };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "No se pudo leer el fichero.",
    };
  }
}

// Validación de lo que llega de la pantalla de confirmación (el JSON viene del navegador: no se fía)
const payloadSchema = z.object({
  owners: z.array(
    z.object({
      key: z.string(),
      firstName: z.string(),
      lastName: z.string(),
      dni: z.string(),
      email: z.string(),
      phone: z.string(),
      iban: z.string(),
    }),
  ),
  units: z.array(
    z.object({
      floor: z.string().min(1),
      door: z.string(),
      coefficient: z.number(),
      ownerKey: z.string(),
    }),
  ),
});
const headSchema = z.object({
  code: z.string().trim().min(1, "Código obligatorio"),
  name: z.string().trim().min(1, "Nombre obligatorio"),
  cif: z
    .string()
    .trim()
    .toUpperCase()
    .min(8, "CIF: mínimo 8 caracteres")
    .max(12, "CIF: máximo 12"),
  street: z.string().trim().min(1, "Calle obligatoria"),
  number: z.string().trim().min(1, "Número obligatorio"),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{5}$/, "El código postal tiene 5 dígitos"),
});

// ---- Paso 2: crear todo en una transacción (o se crea todo, o nada) ----
export async function confirmImport(
  _prev: ConfirmState,
  formData: FormData,
): Promise<ConfirmState> {
  await requireAdmin();
  const head = headSchema.safeParse(Object.fromEntries(formData));
  if (!head.success) return { error: head.error.issues[0].message };
  let payload;
  try {
    payload = payloadSchema.parse(JSON.parse(String(formData.get("payload"))));
  } catch {
    return {
      error:
        "Los datos de la vista previa no son válidos. Vuelve a subir el fichero.",
    };
  }

  let newId = "";
  try {
    newId = await prisma.$transaction(async (tx) => {
      const community = await tx.community.create({ data: head.data });

      // Propietarios ya existentes (por DNI, que está cifrado: se descifra en memoria para comparar)
      const byDni = new Map<string, string>();
      for (const o of await tx.owner.findMany({
        select: { id: true, dni: true },
      })) {
        try {
          if (o.dni) byDni.set(normalizeDni(decrypt(o.dni)), o.id);
        } catch {
          /* dato antiguo sin cifrar: se ignora */
        }
      }
      // Siguiente código P-000X
      const lastOwner = await tx.owner.findFirst({
        orderBy: { code: "desc" },
        select: { code: true },
      });
      let n = lastOwner
        ? parseInt(lastOwner.code.replace(/\D/g, ""), 10) || 0
        : 0;

      const ownerIds = new Map<string, string>(); // key del fichero -> id en la BD
      for (const o of payload.owners) {
        const ndni = o.dni ? normalizeDni(o.dni) : "";
        const existing = ndni ? byDni.get(ndni) : undefined; // ya existe: se reutiliza, no se duplica
        if (existing) {
          ownerIds.set(o.key, existing);
          continue;
        }
        const created = await tx.owner.create({
          data: {
            code: `P-${String(++n).padStart(4, "0")}`,
            firstName: o.firstName,
            lastName: o.lastName,
            dni: ndni ? encrypt(ndni) : null,
            iban: o.iban ? encrypt(o.iban) : null,
            email: o.email || null,
            phone: o.phone || null,
          },
        });
        ownerIds.set(o.key, created.id);
        if (ndni) byDni.set(ndni, created.id);
      }

      // Pisos (se saltan duplicados piso+puerta dentro del fichero)
      const seen = new Set<string>();
      for (const u of payload.units) {
        const k = `${u.floor}|${u.door}`;
        if (seen.has(k)) continue;
        seen.add(k);
        await tx.unit.create({
          data: {
            communityId: community.id,
            floor: u.floor,
            door: u.door,
            coefficient: u.coefficient,
            ownerId: ownerIds.get(u.ownerKey) ?? null,
          },
        });
      }
      return community.id;
    });
  } catch (e: unknown) {
    if (
      typeof e === "object" &&
      e &&
      "code" in e &&
      (e as { code: string }).code === "P2002"
    )
      return { error: "Ya existe una comunidad con ese código o ese CIF." };
    return { error: "No se pudo crear la comunidad. No se ha guardado nada." };
  }
  redirect(`/admin/communities/${newId}`); // fuera del try: redirect lanza una excepción interna
}
