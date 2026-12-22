// Detalle de una obra: resumen, proveedor y contacto, presupuestos, edición y documentos cifrados.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import ConfirmButton from "@/components/ConfirmButton";
import { card, btnPrimary, btnDanger } from "@/components/ui";
import WorkBudgetSummary from "./WorkBudgetSummary";
import QuotesSection from "@/app/admin/quotes/QuotesSection";
import {
  WORK_FLAG_LABELS,
  WORK_FLAG_DOT,
  WORK_STATUS_LABELS,
  WORK_STATUS_PILL,
  formatEuros,
  centsToInput,
} from "@/lib/work-labels";
import {
  updateWork,
  deleteWork,
  uploadWorkDocs,
  deleteWorkDoc,
} from "../actions";
import WorkForm from "../WorkForm";

export default async function WorkPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  await requireAdminOrRedirect();
  const { id } = await params;
  const sp = await searchParams;

  const work = await prisma.work.findUnique({
    where: { id },
    include: {
      community: { select: { id: true, name: true } },
      supplier: true,
      documents: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!work) notFound();

  const suppliers = await prisma.supplier.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      activity: true,
      communities: { select: { communityId: true } },
    },
  });

  // Comercial del proveedor asignado a esta comunidad (si lo hay)
  const rep = work.supplierId
    ? ((
        await prisma.supplierCommunity.findUnique({
          where: {
            supplierId_communityId: {
              supplierId: work.supplierId,
              communityId: work.communityId,
            },
          },
          include: { rep: true },
        })
      )?.rep ?? null)
    : null;

  const s = work.supplier;

  return (
    <div className="space-y-4">
      <Link
        href={`/admin/works?communityId=${work.community.id}`}
        className="text-sm text-indigo-600 hover:underline"
      >
        ← Obras de {work.community.name}
      </Link>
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

      {/* Resumen */}
      <div className={`${card} space-y-4 p-6`}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span
              className={`mt-1.5 inline-block h-4 w-4 shrink-0 rounded-full ${WORK_FLAG_DOT[work.flag]}`}
              title={WORK_FLAG_LABELS[work.flag]}
            />
            <div>
              <h1 className="text-xl font-semibold">{work.title}</h1>
              <p className="text-sm text-slate-500">
                <Link
                  href={`/admin/communities/${work.community.id}`}
                  className="underline"
                >
                  {work.community.name}
                </Link>
                {" · "}
                {WORK_FLAG_LABELS[work.flag].split(" · ")[1]}
                {" · "}
                {work.visibleToOwners
                  ? "Visible para los vecinos (título y estado)"
                  : "Oculta para los vecinos"}
              </p>
            </div>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-sm font-medium ${WORK_STATUS_PILL[work.status]}`}
          >
            {WORK_STATUS_LABELS[work.status]}
          </span>
        </div>

        <div className="text-lg font-semibold">
          <WorkBudgetSummary workId={work.id} budgetCents={work.amountCents} />
        </div>
        {work.summary && (
          <p className="whitespace-pre-wrap text-sm">{work.summary}</p>
        )}

        {/* Proveedor y contacto */}
        <div className="rounded-lg bg-slate-50 p-3 text-sm">
          <p className="mb-1 font-medium">Proveedor</p>
          {s ? (
            <div className="space-y-1">
              <p>
                <Link
                  href={`/admin/suppliers/${s.id}`}
                  className="font-medium underline"
                >
                  {s.name}
                </Link>
                <span className="text-slate-500"> · {s.activity}</span>
              </p>
              {s.agentName && <p>Contacto: {s.agentName}</p>}
              <p className="flex flex-wrap gap-x-4">
                {s.phones.map((p) => (
                  <a key={p} href={`tel:${p}`} className="underline">
                    {p}
                  </a>
                ))}
                {s.emails.map((e) => (
                  <a key={e} href={`mailto:${e}`} className="underline">
                    {e}
                  </a>
                ))}
              </p>
              {rep && (
                <p className="text-slate-600">
                  Comercial de esta comunidad: <b>{rep.name}</b>
                  {rep.zone ? ` (${rep.zone})` : ""}{" "}
                  {rep.phones.map((p) => (
                    <a key={p} href={`tel:${p}`} className="ml-2 underline">
                      {p}
                    </a>
                  ))}
                  {rep.emails.map((e) => (
                    <a key={e} href={`mailto:${e}`} className="ml-2 underline">
                      {e}
                    </a>
                  ))}
                </p>
              )}
            </div>
          ) : (
            <p className="text-slate-500">Sin proveedor asignado.</p>
          )}
        </div>

        {work.notes && (
          <p className="whitespace-pre-wrap rounded-lg bg-amber-50 p-3 text-sm text-slate-700">
            <b>Notas:</b> {work.notes}
          </p>
        )}
        <p className="text-xs text-slate-500">
          Creada el {work.createdAt.toLocaleDateString("es-ES")} · Modificada el{" "}
          {work.updatedAt.toLocaleDateString("es-ES")}
        </p>
      </div>

      {/* Presupuestos pedidos para esta obra (solo administración, salvo que se compartan) */}
      <QuotesSection kind="work" id={work.id} communityId={work.communityId} />

      {/* Edición */}
      <WorkForm
        action={updateWork.bind(null, work.id)}
        heading="Editar"
        submitLabel="Guardar cambios"
        suppliers={suppliers.map((x) => ({
          id: x.id,
          name: x.name,
          activity: x.activity,
          communityIds: x.communities.map((c) => c.communityId),
        }))}
        defaults={{
          communityId: work.communityId,
          title: work.title,
          flag: work.flag,
          status: work.status,
          summary: work.summary ?? "",
          supplierId: work.supplierId ?? "",
          amount: centsToInput(work.amountCents),
          notes: work.notes ?? "",
          visibleToOwners: work.visibleToOwners,
        }}
      />

      {/* Documentos cifrados */}
      <section className={`${card} space-y-3 p-6`}>
        <h2 className="font-medium">Documentos (cifrados)</h2>
        {work.documents.length === 0 && (
          <p className="text-sm text-slate-500">Sin documentos.</p>
        )}
        <ul className="divide-y text-sm">
          {work.documents.map((d) => (
            <li
              key={d.id}
              className="flex items-center justify-between gap-3 py-2"
            >
              <a
                href={`/api/works/${work.id}/files/${d.id}`}
                target="_blank"
                className="truncate underline"
              >
                {d.originalName}
              </a>
              <span className="flex shrink-0 items-center gap-3 text-slate-500">
                {d.createdAt.toLocaleDateString("es-ES")}
                <form action={deleteWorkDoc.bind(null, work.id, d.id)}>
                  <ConfirmButton
                    message={`¿Borrar "${d.originalName}"?`}
                    className="text-red-700 underline"
                  >
                    Borrar
                  </ConfirmButton>
                </form>
              </span>
            </li>
          ))}
        </ul>
        <form
          action={uploadWorkDocs.bind(null, work.id)}
          className="flex flex-wrap items-center gap-3"
        >
          <input
            type="file"
            name="files"
            multiple
            required
            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx"
            className="text-sm"
          />
          <button className={btnPrimary}>Subir</button>
        </form>
      </section>

      <form action={deleteWork.bind(null, work.id)}>
        <ConfirmButton
          message="¿Eliminar esta obra y sus documentos? No se puede deshacer."
          className={btnDanger}
        >
          Eliminar obra
        </ConfirmButton>
      </form>
    </div>
  );
}
