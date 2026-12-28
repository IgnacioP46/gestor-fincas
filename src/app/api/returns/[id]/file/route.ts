// Descarga del recibo del banco de una devolución: solo administradores; se descifra al vuelo.
import { readFile } from "fs/promises";
import { requireAdmin } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { decryptBuffer } from "@/lib/crypto";
import { returnFilePath } from "@/lib/returns";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
  } catch {
    return new Response("No autorizado", { status: 401 });
  }
  const { id } = await ctx.params;
  const r = await prisma.bankReturn.findUnique({
    where: { id },
    select: { docPath: true, docName: true, docMime: true },
  });
  if (!r?.docPath) return new Response("No encontrado", { status: 404 });

  const plain = decryptBuffer(await readFile(returnFilePath(r.docPath)));
  return new Response(new Uint8Array(plain), {
    headers: {
      "Content-Type": r.docMime ?? "application/octet-stream",
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(r.docName ?? "recibo")}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
