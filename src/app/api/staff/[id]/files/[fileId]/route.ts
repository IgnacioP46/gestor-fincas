// Descarga de un documento de un empleado: solo administradores; se descifra al vuelo.
import { readFile } from "fs/promises";
import { requireAdmin } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { decryptBuffer } from "@/lib/crypto";
import { staffFilePath } from "@/lib/staff";
import { audit } from "@/lib/audit";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string; fileId: string }> },
) {
  let session;
  try {
    session = await requireAdmin();
  } catch {
    return new Response("No autorizado", { status: 401 });
  }

  const { id, fileId } = await ctx.params;
  const doc = await prisma.employeeDocument.findFirst({
    where: { id: fileId, employeeId: id },
  });
  if (!doc) return new Response("No encontrado", { status: 404 });

  const plain = decryptBuffer(await readFile(staffFilePath(doc.storagePath)));

  // Queda anotado quién abrió el documento (sobre todo los médicos)
  await audit("STAFF_DOC_DOWNLOAD", {
    userId: session.user.id,
    email: session.user.email,
    target: doc.originalName,
    detail: `${doc.kind} · empleado ${id}`,
  });

  return new Response(new Uint8Array(plain), {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(doc.originalName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
