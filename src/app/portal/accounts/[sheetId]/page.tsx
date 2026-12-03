import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ownerSheetFilter } from "@/lib/documents";

export default async function PortalSheet({
  params,
}: {
  params: Promise<{ sheetId: string }>;
}) {
  const { sheetId } = await params;
  const session = await auth();
  if (!session) redirect("/login");
  if (session.user.role === "ADMIN") redirect("/admin");

  const filter = await ownerSheetFilter(session.user.id);
  if (!filter) notFound();
  const sheet = await prisma.accountSheet.findFirst({
    where: { AND: [{ id: sheetId }, filter] },
  });
  if (!sheet) notFound();

  const columns = sheet.columns as string[];
  const rows = sheet.rows as string[][];

  return (
    <div className="space-y-4">
      <Link href="/portal" className="text-sm underline">
        ← Volver
      </Link>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">
          {sheet.title}
          {sheet.year ? ` (${sheet.year})` : ""}
        </h1>
        <a href={`/api/accounts/${sheet.id}/csv`} className="text-sm underline">
          Descargar CSV
        </a>
      </div>
      <div className="bg-white p-4 rounded-xl shadow overflow-x-auto">
        <table className="text-sm border-collapse">
          <thead>
            <tr>
              {columns.map((c, j) => (
                <th key={j} className="border px-3 py-1 bg-gray-100 text-left">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((v, j) => (
                  <td key={j} className="border px-3 py-1">
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
