// Descarga de un documento de presupuesto: solo administradores; se descifra al vuelo.
import { readFile } from "fs/promises";
import { requireAdmin } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { decryptBuffer } from "@/lib/crypto";
import { quoteFilePath } from "@/lib/quotes";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string; fileId: string }> },
) {
  try {
    await requireAdmin();
  } catch {
    return new Response("No autorizado", { status: 401 });
  }
  const { id, fileId } = await ctx.params;
  const doc = await prisma.quoteDocument.findFirst({
    where: { id: fileId, quoteId: id },
  });
  if (!doc) return new Response("No encontrado", { status: 404 });

  const plain = decryptBuffer(await readFile(quoteFilePath(doc.storagePath)));
  return new Response(new Uint8Array(plain), {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(doc.originalName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
