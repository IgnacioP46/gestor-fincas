import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { VISIBILITIES, VISIBILITY_LABELS } from "@/lib/labels";
import { card, btnDanger } from "@/components/ui";
import ConfirmButton from "@/components/ConfirmButton";
import ReceiptEditor from "../ReceiptEditor";
import { saveReceipt, deleteReceipt } from "../actions";

export default async function ReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; receiptId: string }>;
  searchParams: Promise<{ error?: string; saved?: string; new?: string }>;
}) {
  const { id, receiptId } = await params;
  const sp = await searchParams;

  const receipt = await prisma.receipt.findFirst({
    where: { id: receiptId, communityId: id },
    include: { entries: { orderBy: { position: "asc" } } },
  });
  if (!receipt) notFound();

  const [sections, units] = await Promise.all([
    prisma.accountSection.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.unit.findMany({
      where: { communityId: id },
      orderBy: [{ floor: "asc" }, { door: "asc" }],
    }),
  ]);

  // Filas para el editor (importe tipo 12,34 y fecha ISO para <input type="date">)
  const rows = receipt.entries.map((e) => ({
    date: e.date ? e.date.toISOString().slice(0, 10) : "",
    concept: e.concept,
    amount: (e.cents / 100).toFixed(2).replace(".", ","),
    extra: (e.extra as string[]) ?? [],
  }));

  return (
    <div className="space-y-4">
      <Link
        href={`/admin/communities/${id}/receipts`}
        className="text-sm text-indigo-600 hover:underline"
      >
        ← Cuentas
      </Link>

      <div
        className={`${card} flex flex-wrap items-center justify-between gap-3 p-4`}
      >
        <div>
          <h1 className="text-lg font-semibold">{receipt.originalName}</h1>
          <p className="text-sm text-slate-500">
            Subido el {receipt.createdAt.toLocaleDateString("es-ES")}
          </p>
        </div>
        <a
          href={`/api/receipts/${receipt.id}`}
          target="_blank"
          className="text-sm text-indigo-600 underline"
        >
          Abrir archivo original
        </a>
      </div>

      {sp.new && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          Datos rellenados automáticamente desde el archivo. Revísalos y pulsa
          «Guardar cambios».
        </p>
      )}
      {sp.error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {sp.error}
        </p>
      )}
      {sp.saved && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          Cambios guardados.
        </p>
      )}

      <ReceiptEditor
        action={saveReceipt.bind(null, id, receiptId)}
        initial={{
          sectionId: receipt.sectionId,
          visibility: receipt.visibility,
          unitId: receipt.unitId ?? "",
          extraColumns: (receipt.extraColumns as string[]) ?? [],
          rows,
        }}
        sections={sections.map((s) => ({ id: s.id, name: s.name }))}
        units={units.map((u) => ({ id: u.id, label: `${u.floor}${u.door}` }))}
        visibilities={VISIBILITIES.map((v) => ({
          value: v,
          label: VISIBILITY_LABELS[v],
        }))}
      />

      <form action={deleteReceipt.bind(null, id, receiptId)}>
        <ConfirmButton
          message="¿Eliminar este recibo y su archivo? No se puede deshacer."
          className={btnDanger}
        >
          Eliminar recibo
        </ConfirmButton>
      </form>
    </div>
  );
}
