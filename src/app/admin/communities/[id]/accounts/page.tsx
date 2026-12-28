import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import ConfirmButton from "@/components/ConfirmButton";
import { VISIBILITIES, VISIBILITY_LABELS } from "@/lib/labels";
import { createSheet, importSheet, deleteSheet } from "./actions";

const input = "w-full border rounded-lg px-3 py-2";

function MetaFields({
  units,
}: {
  units: { id: string; floor: string; door: string }[];
}) {
  return (
    <>
      <label className="space-y-1 col-span-2">
        <span className="text-sm">Título</span>
        <input
          name="title"
          required
          className={input}
          placeholder="Cuentas 2026"
        />
      </label>
      <label className="space-y-1">
        <span className="text-sm">Año (opcional)</span>
        <input
          name="year"
          inputMode="numeric"
          maxLength={4}
          className={input}
          placeholder="2026"
        />
      </label>
      <label className="space-y-1">
        <span className="text-sm">Quién puede verla</span>
        <select name="visibility" defaultValue="ADMIN_ONLY" className={input}>
          {VISIBILITIES.map((v) => (
            <option key={v} value={v}>
              {VISIBILITY_LABELS[v]}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1 col-span-2">
        <span className="text-sm">
          Piso (obligatorio si es &quot;Solo el propietario de un piso&quot;)
        </span>
        <select name="unitId" defaultValue="" className={input}>
          <option value="">— Ninguno —</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.floor}
              {u.door}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

export default async function AccountsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;

  const community = await prisma.community.findUnique({
    where: { id },
    include: {
      units: { orderBy: [{ floor: "asc" }, { door: "asc" }] },
      accountSheets: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          year: true,
          visibility: true,
          updatedAt: true,
          unit: true,
        },
      },
    },
  });
  if (!community) notFound();

  return (
    <div className="space-y-6">
      <Link href={`/admin/communities/${id}`} className="text-sm underline">
        ← {community.name}
      </Link>
      <h1 className="text-xl font-semibold">Cuentas</h1>
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid md:grid-cols-2 gap-4">
        <form
          action={createSheet.bind(null, id)}
          className="bg-white p-6 rounded-xl shadow grid grid-cols-2 gap-4 content-start"
        >
          <h2 className="font-medium col-span-2">Nueva tabla en blanco</h2>
          <MetaFields units={community.units} />
          <div className="col-span-2">
            <button className="bg-black text-white rounded-lg px-4 py-2 text-sm">
              Crear tabla
            </button>
          </div>
        </form>

        <form
          action={importSheet.bind(null, id)}
          className="bg-white p-6 rounded-xl shadow grid grid-cols-2 gap-4 content-start"
        >
          <h2 className="font-medium col-span-2">Importar desde CSV</h2>
          <MetaFields units={community.units} />
          <label className="space-y-1 col-span-2">
            <span className="text-sm">
              Archivo CSV (la primera fila son las cabeceras, máx. 2 MB)
            </span>
            <input
              name="file"
              type="file"
              accept=".csv"
              required
              className={input}
            />
          </label>
          <div className="col-span-2">
            <button className="bg-black text-white rounded-lg px-4 py-2 text-sm">
              Importar
            </button>
          </div>
        </form>
      </div>

      {community.accountSheets.length === 0 ? (
        <p className="text-sm text-gray-500">
          Todavía no hay tablas de cuentas.
        </p>
      ) : (
        <div className="bg-white rounded-xl shadow divide-y">
          {community.accountSheets.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-4 px-4 py-3"
            >
              <Link
                href={`/admin/communities/${id}/accounts/${s.id}`}
                className="text-sm flex-1"
              >
                <p className="font-medium underline">
                  {s.title}
                  {s.year ? ` (${s.year})` : ""}
                </p>
                <p className="text-gray-500">
                  {VISIBILITY_LABELS[s.visibility]}
                  {s.unit && ` (${s.unit.floor}${s.unit.door})`} · editada{" "}
                  {s.updatedAt.toLocaleDateString("es-ES")}
                </p>
              </Link>
              <form action={deleteSheet.bind(null, id, s.id)}>
                <ConfirmButton
                  message="¿Eliminar esta tabla? No se puede deshacer."
                  className="border border-red-600 text-red-600 rounded-lg px-3 py-2 text-sm"
                >
                  Eliminar
                </ConfirmButton>
              </form>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
