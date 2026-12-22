// Descarga de un documento de presupuesto por un propietario: solo si el presupuesto está compartido con él.
import { readFile } from "fs/promises";
import { prisma } from "@/lib/prisma";
import { decryptBuffer } from "@/lib/crypto";
import { getOwnerScope } from "@/lib/surveys";
import { ownerQuoteWhere, quoteFilePath } from "@/lib/quotes";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string; fileId: string }> },
) {
  const scope = await getOwnerScope();
  if (!scope) return new Response("No autorizado", { status: 401 });

  const { id, fileId } = await ctx.params;
  // Se comprueba en la propia consulta que el presupuesto está compartido con este propietario
  const doc = await prisma.quoteDocument.findFirst({
    where: { id: fileId, quoteId: id, quote: ownerQuoteWhere(scope) },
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
