import { readFile } from "fs/promises";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ownerDocumentFilter } from "@/lib/documents";
import { filePathFor } from "@/lib/storage";
import { decryptBuffer } from "@/lib/crypto";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const session = await auth();
  if (!session) return new Response("No autorizado", { status: 401 });

  let doc;
  if (session.user.role === "ADMIN") {
    doc = await prisma.document.findUnique({ where: { id } });
  } else {
    const filter = await ownerDocumentFilter(session.user.id);
    if (!filter) return new Response("No encontrado", { status: 404 });
    doc = await prisma.document.findFirst({ where: { AND: [{ id }, filter] } });
  }
  // 404 tanto si no existe como si no tienes permiso: no revelamos qué existe
  if (!doc) return new Response("No encontrado", { status: 404 });

  let data: Buffer;
  try {
    data = decryptBuffer(await readFile(filePathFor(doc.storagePath)));
  } catch {
    return new Response("No encontrado", { status: 404 });
  }

  const disposition =
    doc.mimeType === "application/pdf" ? "inline" : "attachment";
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(doc.originalName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
