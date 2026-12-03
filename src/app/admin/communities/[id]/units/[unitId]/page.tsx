import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/crypto";
import ConfirmButton from "@/components/ConfirmButton";
import UnitForm from "../UnitForm";
import { updateUnit, deleteUnit } from "../actions";

function safeDecrypt(v?: string | null) {
  if (!v) return "";
  try {
    return decrypt(v);
  } catch {
    return "";
  }
}

export default async function UnitPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; unitId: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const { id, unitId } = await params;
  const { error, saved } = await searchParams;

  const unit = await prisma.unit.findFirst({
    where: { id: unitId, communityId: id },
    include: { owner: true, tenant: true },
  });
  if (!unit) notFound();

  const ownerRows = await prisma.owner.findMany({
    orderBy: { code: "asc" },
    select: { id: true, code: true, firstName: true, lastName: true },
  });
  const owners = ownerRows.map((o) => ({
    id: o.id,
    label: `${o.code} · ${o.firstName} ${o.lastName}`,
  }));

  const coefficient = unit.coefficient.toString();

  const defaults = {
    floor: unit.floor,
    door: unit.door,
    coefficient: coefficient === "0" ? "" : coefficient,
    ownerId: unit.ownerId ?? "",
    firstName: unit.owner?.firstName ?? "",
    lastName: unit.owner?.lastName ?? "",
    dni: safeDecrypt(unit.owner?.dni),
    email: unit.owner?.email ?? "",
    phone: unit.owner?.phone ?? "",
    iban: safeDecrypt(unit.owner?.iban),
    tenantFirstName: unit.tenant?.firstName ?? "",
    tenantLastName: unit.tenant?.lastName ?? "",
    tenantDni: safeDecrypt(unit.tenant?.dni),
    tenantEmail: unit.tenant?.email ?? "",
    tenantPhone: unit.tenant?.phone ?? "",
  };

  return (
    <div className="space-y-4">
      <Link href={`/admin/communities/${id}`} className="text-sm underline">
        ← Volver a la comunidad
      </Link>
      <div>
        <h1 className="text-xl font-semibold">
          Piso {unit.floor}
          {unit.door}
        </h1>
        {unit.owner && (
          <p className="text-sm text-gray-500">
            ID propietario: {unit.owner.code}
          </p>
        )}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {saved && <p className="text-sm text-green-600">Cambios guardados.</p>}

      <UnitForm
        action={updateUnit.bind(null, id, unitId)}
        defaults={defaults}
        submitLabel="Guardar cambios"
        owners={owners}
      />

      <form action={deleteUnit.bind(null, id, unitId)}>
        <ConfirmButton
          message="¿Eliminar este piso? Se borrarán también sus documentos. No se puede deshacer."
          className="border border-red-600 text-red-600 rounded-lg px-4 py-2 text-sm"
        >
          Eliminar piso
        </ConfirmButton>
      </form>
    </div>
  );
}
