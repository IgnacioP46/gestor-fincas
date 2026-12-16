// Descarga de un documento de contrato: solo administradores; se descifra al vuelo.
import { readFile } from "fs/promises";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { decryptBuffer } from "@/lib/crypto";
import { contractFilePath } from "@/lib/contracts";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string; fileId: string }> },
) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN")
    return new Response("No autorizado", { status: 401 });

  const { id, fileId } = await ctx.params;
  const doc = await prisma.contractDocument.findFirst({
    where: { id: fileId, contractId: id },
  });
  if (!doc) return new Response("No encontrado", { status: 404 });

  const plain = decryptBuffer(
    await readFile(contractFilePath(doc.storagePath)),
  );
  return new Response(new Uint8Array(plain), {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(doc.originalName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
