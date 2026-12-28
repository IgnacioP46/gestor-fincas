import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import ConfirmButton from "@/components/ConfirmButton";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  VISIBILITIES,
  VISIBILITY_LABELS,
} from "@/lib/labels";
import { uploadDocument, deleteDocument } from "./actions";

const input = "w-full border rounded-lg px-3 py-2";

export default async function DocumentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const { id } = await params;
  const { error, saved } = await searchParams;

  const community = await prisma.community.findUnique({
    where: { id },
    include: {
      units: { orderBy: [{ floor: "asc" }, { door: "asc" }] },
      documents: { orderBy: { createdAt: "desc" }, include: { unit: true } },
    },
  });
  if (!community) notFound();

  return (
    <div className="space-y-6">
      <Link href={`/admin/communities/${id}`} className="text-sm underline">
        ← {community.name}
      </Link>
      <h1 className="text-xl font-semibold">Documentos</h1>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {saved && <p className="text-sm text-green-600">Documento subido.</p>}

      <form
        action={uploadDocument.bind(null, id)}
        className="bg-white p-6 rounded-xl shadow grid grid-cols-2 gap-4"
      >
        <label className="space-y-1 col-span-2">
          <span className="text-sm">Título</span>
          <input
            name="title"
            required
            className={input}
            placeholder="Acta junta ordinaria 2026"
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm">Categoría</span>
          <select name="category" className={input} defaultValue="MINUTES">
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-sm">Quién puede verlo</span>
          <select name="visibility" className={input} defaultValue="ADMIN_ONLY">
            {VISIBILITIES.map((v) => (
              <option key={v} value={v}>
                {VISIBILITY_LABELS[v]}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-sm">
            Piso (obligatorio si es &quot;Solo el propietario de un piso&quot;)
          </span>
          <select name="unitId" className={input} defaultValue="">
            <option value="">— Ninguno —</option>
            {community.units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.floor}
                {u.door}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-sm">Archivo (PDF o CSV, máx. 20 MB)</span>
          <input
            name="file"
            type="file"
            accept=".pdf,.csv"
            required
            className={input}
          />
        </label>
        <div className="col-span-2">
          <button className="bg-black text-white rounded-lg px-4 py-2 text-sm">
            Subir documento
          </button>
        </div>
      </form>

      {community.documents.length === 0 ? (
        <p className="text-sm text-gray-500">Todavía no hay documentos.</p>
      ) : (
        <div className="bg-white rounded-xl shadow divide-y">
          {community.documents.map((d) => (
            <div
              key={d.id}
              className="flex items-center justify-between gap-4 px-4 py-3"
            >
              <div className="text-sm">
                <a
                  href={`/api/documents/${d.id}`}
                  className="font-medium underline"
                  target="_blank"
                >
                  {d.title}
                </a>
                <p className="text-gray-500">
                  {CATEGORY_LABELS[d.category]} ·{" "}
                  {VISIBILITY_LABELS[d.visibility]}
                  {d.unit && ` (${d.unit.floor}${d.unit.door})`} ·{" "}
                  {(d.size / 1024).toFixed(0)} KB ·{" "}
                  {d.createdAt.toLocaleDateString("es-ES")}
                </p>
              </div>
              <form action={deleteDocument.bind(null, id, d.id)}>
                <ConfirmButton
                  message="¿Eliminar este documento? No se puede deshacer."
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
