import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ownerSheetFilter } from "@/lib/documents";
import { toCsv } from "@/lib/csv";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const session = await auth();
  if (!session) return new Response("No autorizado", { status: 401 });

  let sheet;
  if (session.user.role === "ADMIN") {
    sheet = await prisma.accountSheet.findUnique({ where: { id } });
  } else {
    const filter = await ownerSheetFilter(session.user.id);
    if (!filter) return new Response("No encontrado", { status: 404 });
    sheet = await prisma.accountSheet.findFirst({
      where: { AND: [{ id }, filter] },
    });
  }
  if (!sheet) return new Response("No encontrado", { status: 404 });

  const csv = toCsv(sheet.columns as string[], sheet.rows as string[][]);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(sheet.title)}.csv`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
