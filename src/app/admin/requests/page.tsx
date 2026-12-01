import { prisma } from "@/lib/prisma";
import ConfirmButton from "@/components/ConfirmButton";
import { approveRequest, rejectRequest } from "./actions";

export default async function RequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; approved?: string }>;
}) {
  const { error, approved } = await searchParams;

  const pending = await prisma.user.findMany({
    where: { role: "OWNER", status: "PENDING" },
    orderBy: { createdAt: "asc" },
    include: { requestedUnit: { include: { community: true, owner: true } } },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Solicitudes de registro</h1>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {approved && <p className="text-sm text-green-600">Cuenta aprobada.</p>}

      {pending.length === 0 ? (
        <p className="text-gray-500">No hay solicitudes pendientes.</p>
      ) : (
        <div className="bg-white rounded-xl shadow divide-y">
          {pending.map((u) => {
            const unit = u.requestedUnit;
            const owner = unit?.owner;
            const sameEmail =
              owner?.email && owner.email.toLowerCase() === u.email;
            return (
              <div
                key={u.id}
                className="p-4 flex items-start justify-between gap-4"
              >
                <div className="text-sm space-y-1">
                  <p>
                    <strong>Correo registrado:</strong> {u.email}
                  </p>
                  <p>
                    <strong>Pide acceso a:</strong>{" "}
                    {unit
                      ? `${unit.community.name}, piso ${unit.floor}${unit.door}`
                      : "piso eliminado"}
                  </p>
                  <p>
                    <strong>Propietario en el piso:</strong>{" "}
                    {owner
                      ? `${owner.firstName} ${owner.lastName} (${owner.code})`
                      : "ninguno cargado"}
                  </p>
                  <p>
                    <strong>Correo en su ficha:</strong>{" "}
                    {owner?.email ?? "no consta"}{" "}
                    {owner?.email && (
                      <span
                        className={
                          sameEmail ? "text-green-600" : "text-amber-600"
                        }
                      >
                        {sameEmail ? "✓ coincide" : "⚠ no coincide"}
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <form action={approveRequest.bind(null, u.id)}>
                    <button className="bg-black text-white rounded-lg px-3 py-2 text-sm">
                      Aprobar
                    </button>
                  </form>
                  <form action={rejectRequest.bind(null, u.id)}>
                    <ConfirmButton
                      message="¿Rechazar y borrar esta solicitud?"
                      className="border border-red-600 text-red-600 rounded-lg px-3 py-2 text-sm"
                    >
                      Rechazar
                    </ConfirmButton>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
