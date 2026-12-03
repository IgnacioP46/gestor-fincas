import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { VISIBILITIES, VISIBILITY_LABELS } from "@/lib/labels";
import SheetEditor from "../SheetEditor";
import { saveSheet } from "../actions";

export default async function SheetPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; sheetId: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const { id, sheetId } = await params;
  const { error, saved } = await searchParams;

  const sheet = await prisma.accountSheet.findFirst({
    where: { id: sheetId, communityId: id },
  });
  if (!sheet) notFound();

  const units = await prisma.unit.findMany({
    where: { communityId: id },
    orderBy: [{ floor: "asc" }, { door: "asc" }],
  });

  return (
    <div className="space-y-4">
      <Link
        href={`/admin/communities/${id}/accounts`}
        className="text-sm underline"
      >
        ← Cuentas
      </Link>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{sheet.title}</h1>
        <a href={`/api/accounts/${sheet.id}/csv`} className="text-sm underline">
          Descargar CSV
        </a>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {saved && <p className="text-sm text-green-600">Tabla guardada.</p>}

      <SheetEditor
        action={saveSheet.bind(null, id, sheet.id)}
        initial={{
          title: sheet.title,
          year: sheet.year?.toString() ?? "",
          visibility: sheet.visibility,
          unitId: sheet.unitId ?? "",
          columns: sheet.columns as string[],
          rows: sheet.rows as string[][],
        }}
        units={units.map((u) => ({ id: u.id, label: `${u.floor}${u.door}` }))}
        visibilities={VISIBILITIES.map((v) => ({
          value: v,
          label: VISIBILITY_LABELS[v],
        }))}
      />
    </div>
  );
}
