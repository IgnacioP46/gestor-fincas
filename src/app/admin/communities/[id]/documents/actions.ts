"use server";

import { randomUUID } from "crypto";
import { mkdir, writeFile, unlink } from "fs/promises";
import path from "path";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/guards";
import { STORAGE_DIR, filePathFor } from "@/lib/storage";
import { CATEGORIES, VISIBILITIES } from "@/lib/labels";
import { encryptBuffer, encrypt } from "@/lib/crypto";
import { extractFileText } from "@/lib/extract";
import { audit } from "@/lib/audit";

const MAX_SIZE = 20 * 1024 * 1024;

const schema = z.object({
  title: z.string().trim().min(1, "El título es obligatorio").max(200),
  category: z.enum(CATEGORIES),
  visibility: z.enum(VISIBILITIES),
  unitId: z.string().optional(),
});

export async function uploadDocument(communityId: string, formData: FormData) {
  const session = await requireAdmin();
  const base = `/admin/communities/${communityId}/documents`;
  const fail = (m: string): never =>
    redirect(`${base}?error=${encodeURIComponent(m)}`);

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail(parsed.error.issues[0].message);
  const d = parsed.data!;

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) fail("Selecciona un archivo");
  const f = file as File;
  if (f.size > MAX_SIZE) fail("El archivo supera los 20 MB");

  const ext = path.extname(f.name).toLowerCase();
  if (ext !== ".pdf" && ext !== ".csv")
    fail("Solo se admiten archivos PDF o CSV");

  const buf = Buffer.from(await f.arrayBuffer());
  if (ext === ".pdf" && buf.subarray(0, 5).toString("latin1") !== "%PDF-")
    fail("El archivo no es un PDF válido");
  if (ext === ".csv" && buf.includes(0))
    fail("El archivo no es un CSV de texto válido");

  // La comunidad debe existir
  const community = await prisma.community.findUnique({
    where: { id: communityId },
    select: { id: true },
  });
  if (!community) fail("Comunidad no válida");

  // Piso: obligatorio si la visibilidad es UNIT, y debe ser de esta comunidad
  let unitId: string | null = null;
  if (d.visibility === "UNIT" && !d.unitId)
    fail("Elige el piso al que va dirigido");
  if (d.visibility !== "COMMUNITY" && d.unitId) {
    const unit = await prisma.unit.findFirst({
      where: { id: d.unitId, communityId },
    });
    if (!unit) fail("Piso no válido");
    unitId = unit!.id;
  }

  const text = (await extractFileText(buf, ext)).trim();

  const storagePath = `${randomUUID()}${ext}`;
  await mkdir(STORAGE_DIR, { recursive: true });
  await writeFile(filePathFor(storagePath), encryptBuffer(buf));

  try {
    await prisma.document.create({
      data: {
        communityId,
        unitId,
        category: d.category,
        title: d.title,
        originalName: f.name.slice(0, 200),
        size: f.size,
        storagePath,
        mimeType: ext === ".pdf" ? "application/pdf" : "text/csv",
        visibility: d.visibility,
        uploadedById: session.user.id,
        text: text ? encrypt(text.slice(0, 1_500_000)) : null,
      },
    });
  } catch (e) {
    await unlink(filePathFor(storagePath)).catch(() => {});
    throw e;
  }

  await audit("DOCUMENT_UPLOAD", {
    userId: session.user.id,
    email: session.user.email,
    target: d.title,
    detail: `${d.category} · ${d.visibility}`,
  });

  revalidatePath(base);
  redirect(`${base}?saved=1`);
}

export async function deleteDocument(communityId: string, docId: string) {
  const session = await requireAdmin();
  const doc = await prisma.document.findFirst({
    where: { id: docId, communityId },
  });
  if (doc) {
    await prisma.document.delete({ where: { id: doc.id } });
    await unlink(filePathFor(doc.storagePath)).catch(() => {});
    await audit("DOCUMENT_DELETE", {
      userId: session.user.id,
      email: session.user.email,
      target: doc.title,
    });
  }
  revalidatePath(`/admin/communities/${communityId}/documents`);
  redirect(`/admin/communities/${communityId}/documents`);
}
