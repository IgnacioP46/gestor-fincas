// Un contrato: estado, edición, notas y documentos cifrados.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import ConfirmButton from "@/components/ConfirmButton";
import { card, btnPrimary, btnDanger } from "@/components/ui";
import { formatEuros, centsToInput } from "@/lib/work-labels";
import { formatDate, toDateInput } from "@/lib/inspections";
import { contractStatus } from "@/lib/contracts";
import ContractForm from "../ContractForm";
import {
  updateContract,
  deleteContract,
  uploadContractDocs,
  deleteContractDoc,
} from "../actions";

export default async function ContractPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; contractId: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  await requireAdminOrRedirect();
  const { id, contractId } = await params;
  const sp = await searchParams;

  const contract = await prisma.contract.findFirst({
    where: { id: contractId, communityId: id },
    include: {
      community: { select: { name: true } },
      documents: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!contract) notFound();
  const st = contractStatus(contract.endDate);

  return (
    <div className="space-y-4">
      <Link
        href={`/admin/communities/${id}/contracts`}
        className="text-sm text-indigo-600 hover:underline"
      >
        ← Contratos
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
      <div className={`${card} space-y-2 p-6`}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold">{contract.name}</h1>
            <p className="text-sm text-slate-500">{contract.community.name}</p>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-sm font-medium ${st.cls}`}
          >
            {st.label}
          </span>
        </div>
        <p className="text-sm">
          <b>{formatEuros(contract.priceCents)}</b> · del{" "}
          {formatDate(contract.startDate)} al {formatDate(contract.endDate)}
        </p>
        {contract.notes && (
          <p className="whitespace-pre-line rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
            {contract.notes}
          </p>
        )}
      </div>

      {/* Edición */}
      <ContractForm
        action={updateContract.bind(null, id, contract.id)}
        heading="Editar"
        submitLabel="Guardar cambios"
        defaults={{
          name: contract.name,
          price: centsToInput(contract.priceCents),
          startDate: toDateInput(contract.startDate),
          endDate: toDateInput(contract.endDate),
          notes: contract.notes ?? "",
        }}
      />

      {/* Documentos cifrados */}
      <section className={`${card} space-y-3 p-6`}>
        <h2 className="font-medium">Documentación (cifrada)</h2>
        {contract.documents.length === 0 && (
          <p className="text-sm text-slate-500">Sin documentos.</p>
        )}
        <ul className="divide-y text-sm">
          {contract.documents.map((d) => (
            <li
              key={d.id}
              className="flex items-center justify-between gap-3 py-2"
            >
              <a
                href={`/api/contracts/${contract.id}/files/${d.id}`}
                target="_blank"
                className="truncate underline"
              >
                {d.originalName}
              </a>
              <span className="flex shrink-0 items-center gap-3 text-slate-500">
                {d.createdAt.toLocaleDateString("es-ES")}
                <form
                  action={deleteContractDoc.bind(null, id, contract.id, d.id)}
                >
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
          action={uploadContractDocs.bind(null, id, contract.id)}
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

      <form action={deleteContract.bind(null, id, contract.id)}>
        <ConfirmButton
          message="¿Eliminar este contrato y sus documentos? No se puede deshacer."
          className={btnDanger}
        >
          Eliminar contrato
        </ConfirmButton>
      </form>
    </div>
  );
}
