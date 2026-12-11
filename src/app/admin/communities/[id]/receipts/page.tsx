import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ensureSections } from "@/lib/sections";
import { VISIBILITIES, VISIBILITY_LABELS } from "@/lib/labels";
import { card, input, btnPrimary, btnSecondary } from "@/components/ui";
import ConfirmButton from "@/components/ConfirmButton";
import FilePicker from "@/components/FilePicker";
import ReceiptSections, {
  type SectionGroup,
} from "@/components/ReceiptSections";
import { uploadReceipts, createSection, deleteSection } from "./actions";

export default async function ReceiptsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string; uploaded?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;

  await ensureSections();
  const community = await prisma.community.findUnique({
    where: { id },
    include: { units: { orderBy: [{ floor: "asc" }, { door: "asc" }] } },
  });
  if (!community) notFound();

  const [sections, receipts] = await Promise.all([
    prisma.accountSection.findMany({
      orderBy: { sortOrder: "asc" },
      include: { _count: { select: { receipts: true } } },
    }),
    prisma.receipt.findMany({
      where: { communityId: id },
      orderBy: { createdAt: "desc" },
      include: { unit: true, entries: { orderBy: { position: "asc" } } },
    }),
  ]);

  const groups: SectionGroup[] = sections
    .map((s) => ({
      id: s.id,
      name: s.name,
      receipts: receipts
        .filter((r) => r.sectionId === s.id)
        .map((r) => ({
          id: r.id,
          createdAt: r.createdAt,
          label:
            r.visibility === "UNIT" && r.unit
              ? `Piso ${r.unit.floor}${r.unit.door}`
              : VISIBILITY_LABELS[r.visibility],
          // Columnas extra de este recibo (JSON en la BBDD)
          extraColumns: (r.extraColumns as string[]) ?? [],
          entries: r.entries.map((e) => ({
            ...e,
            extra: (e.extra as string[]) ?? [],
          })),
        })),
    }))
    .filter((g) => g.receipts.length > 0);

  return (
    <div className="space-y-6">
      <Link
        href={`/admin/communities/${id}`}
        className="text-sm text-indigo-600 hover:underline"
      >
        ← {community.name}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Cuentas</h1>
        <Link
          href={`/admin/communities/${id}/accounts`}
          className="text-sm text-slate-600 underline"
        >
          Tablas editables (hojas de cuentas) →
        </Link>
      </div>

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
      {sp.uploaded && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          {sp.uploaded} recibos subidos. Los datos se han rellenado
          automáticamente: abre cada uno con «Editar» para revisarlos.
        </p>
      )}

      <form
        action={uploadReceipts.bind(null, id)}
        className={`${card} grid gap-4 p-6 md:grid-cols-3`}
      >
        <h2 className="font-medium md:col-span-3">Subir recibos (PDF o CSV)</h2>
        <label className="space-y-1">
          <span className="text-sm">Sección</span>
          <select name="sectionId" required defaultValue="" className={input}>
            <option value="" disabled>
              Elige sección
            </option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-sm">Quién puede verlo</span>
          <select name="visibility" defaultValue="COMMUNITY" className={input}>
            {VISIBILITIES.map((v) => (
              <option key={v} value={v}>
                {VISIBILITY_LABELS[v]}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-sm">
            Piso (solo si es «Solo el propietario de un piso»)
          </span>
          <select name="unitId" defaultValue="" className={input}>
            <option value="">— Ninguno —</option>
            {community.units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.floor}
                {u.door}
              </option>
            ))}
          </select>
        </label>
        <div className="space-y-1 md:col-span-3">
          <span className="text-sm">
            Archivos (hasta 10, de 10 MB; puedes añadirlos de uno en uno o
            varios a la vez)
          </span>
          <FilePicker
            accept=".pdf,.csv,.xlsx"
            max={10}
            maxSize={10 * 1024 * 1024}
          />
        </div>
        <div className="md:col-span-3">
          <button className={btnPrimary}>Subir y leer datos</button>
        </div>
      </form>

      <ReceiptSections
        groups={groups}
        editBase={`/admin/communities/${id}/receipts`}
      />

      <section className={`${card} space-y-3 p-6`}>
        <h2 className="font-medium">Secciones</h2>
        <p className="text-sm text-slate-500">
          Son comunes a todas las comunidades.
        </p>
        <ul className="divide-y text-sm">
          {sections.map((s) => (
            <li key={s.id} className="flex items-center justify-between py-2">
              <span>
                {s.name}{" "}
                <span className="text-slate-400">
                  ({s._count.receipts} recibos)
                </span>
              </span>
              {s._count.receipts === 0 && (
                <form action={deleteSection.bind(null, id, s.id)}>
                  <ConfirmButton
                    message={`¿Eliminar la sección «${s.name}»?`}
                    className="text-red-600 hover:underline"
                  >
                    Eliminar
                  </ConfirmButton>
                </form>
              )}
            </li>
          ))}
        </ul>
        <form action={createSection.bind(null, id)} className="flex gap-2">
          <input
            name="name"
            required
            minLength={2}
            maxLength={60}
            placeholder="Nueva sección (p. ej. Seguro)"
            className={input}
          />
          <button className={btnSecondary}>Añadir</button>
        </form>
      </section>
    </div>
  );
}
