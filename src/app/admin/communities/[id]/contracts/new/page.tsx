import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import ContractForm from "../ContractForm";
import { createContract } from "../actions";

export default async function NewContractPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminOrRedirect();
  const { id } = await params;
  const community = await prisma.community.findUnique({
    where: { id },
    select: { id: true, name: true },
  });
  if (!community) notFound();

  return (
    <div className="space-y-4">
      <Link
        href={`/admin/communities/${id}/contracts`}
        className="text-sm text-indigo-600 hover:underline"
      >
        ← Contratos
      </Link>
      <h1 className="text-2xl font-semibold">
        Nuevo contrato · {community.name}
      </h1>
      <ContractForm
        action={createContract.bind(null, id)}
        heading="Datos del contrato"
        submitLabel="Crear contrato"
        withFiles
        defaults={{
          name: "",
          price: "",
          startDate: "",
          endDate: "",
          notes: "",
        }}
      />
    </div>
  );
}
