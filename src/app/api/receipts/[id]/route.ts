import { readFile } from "fs/promises";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ownerReceiptFilter } from "@/lib/documents";
import { receiptFilePath } from "@/lib/storage";
import { decryptBuffer } from "@/lib/crypto";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const session = await auth();
  if (!session) return new Response("No autorizado", { status: 401 });

  let receipt;
  if (session.user.role === "ADMIN") {
    receipt = await prisma.receipt.findUnique({ where: { id } });
  } else {
    const filter = await ownerReceiptFilter(session.user.id);
    if (!filter) return new Response("No encontrado", { status: 404 });
    receipt = await prisma.receipt.findFirst({
      where: { AND: [{ id }, filter] },
    });
  }
  if (!receipt) return new Response("No encontrado", { status: 404 });

  let data: Buffer;
  try {
    data = decryptBuffer(await readFile(receiptFilePath(receipt.storagePath)));
  } catch {
    return new Response("No encontrado", { status: 404 });
  }

  const disposition =
    receipt.mimeType === "application/pdf" ? "inline" : "attachment";
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": receipt.mimeType,
      "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(receipt.originalName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
