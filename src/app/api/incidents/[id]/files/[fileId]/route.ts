import { readFile } from "fs/promises";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ownerIncidentFilter } from "@/lib/documents";
import { incidentFilePath } from "@/lib/storage";
import { decryptBuffer } from "@/lib/crypto";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; fileId: string }> },
) {
  const { id, fileId } = await params;
  const session = await auth();
  if (!session) return new Response("No autorizado", { status: 401 });

  let allowed = false;
  if (session.user.role === "ADMIN") {
    allowed = !!(await prisma.incident.findUnique({
      where: { id },
      select: { id: true },
    }));
  } else {
    const filter = await ownerIncidentFilter(session.user.id);
    if (!filter) return new Response("No encontrado", { status: 404 });
    allowed = !!(await prisma.incident.findFirst({
      where: { AND: [{ id }, filter] },
      select: { id: true },
    }));
  }
  if (!allowed) return new Response("No encontrado", { status: 404 });

  const file = await prisma.incidentAttachment.findFirst({
    where: { id: fileId, incidentId: id },
  });
  if (!file) return new Response("No encontrado", { status: 404 });

  let data: Buffer;
  try {
    data = decryptBuffer(await readFile(incidentFilePath(file.storagePath)));
  } catch {
    return new Response("No encontrado", { status: 404 });
  }

  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
