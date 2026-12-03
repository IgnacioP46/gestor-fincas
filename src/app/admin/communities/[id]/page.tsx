import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import ConfirmButton from "@/components/ConfirmButton";
import CommunityForm from "../CommunityForm";
import { updateCommunity, deleteCommunity } from "../actions";
import { setBoard, generateUnits } from "./units/actions";

export default async function CommunityPage({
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
      units: {
        include: { owner: true, tenant: true },
        orderBy: [{ floor: "asc" }, { door: "asc" }],
      },
      _count: { select: { documents: true } },
    },
  });
  if (!community) notFound();

  // Propietarios de esta comunidad, sin repetir, para elegir cargos
  const owners = [
    ...new Map(
      community.units
        .filter((u) => u.owner)
        .map((u) => [u.owner!.id, u.owner!]),
    ).values(),
  ];

  const select = "border rounded-lg px-3 py-2 w-full";

  return (
    <div className="space-y-6">
      <Link href="/admin/communities" className="text-sm underline">
        ← Comunidades
      </Link>
      <div>
        <h1 className="text-xl font-semibold">{community.name}</h1>
        <Link
          href={`/admin/communities/${community.id}/documents`}
          className="text-sm underline"
        >
          Gestionar documentos →
        </Link>
        <p className="text-sm text-gray-500">
          {community.units.length} pisos · {community._count.documents}{" "}
          documentos
        </p>
        <Link
          href={`/admin/communities/${community.id}/accounts`}
          className="text-sm underline ml-4"
        >
          Gestionar cuentas →
        </Link>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {saved && <p className="text-sm text-green-600">Cambios guardados.</p>}

      <CommunityForm
        action={updateCommunity.bind(null, community.id)}
        defaults={community}
        submitLabel="Guardar cambios"
      />

      <section className="bg-white p-6 rounded-xl shadow space-y-4">
        <h2 className="font-medium">Junta</h2>
        {owners.length === 0 ? (
          <p className="text-sm text-gray-500">
            Añade propietarios a los pisos para poder asignar cargos.
          </p>
        ) : (
          <form
            action={setBoard.bind(null, community.id)}
            className="grid grid-cols-2 gap-4"
          >
            <label className="space-y-1">
              <span className="text-sm">Presidente</span>
              <select
                name="presidentId"
                defaultValue={community.presidentId ?? ""}
                className={select}
              >
                <option value="">Sin asignar</option>
                {owners.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.firstName} {o.lastName}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-sm">Vicepresidente</span>
              <select
                name="vicePresidentId"
                defaultValue={community.vicePresidentId ?? ""}
                className={select}
              >
                <option value="">Sin asignar</option>
                {owners.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.firstName} {o.lastName}
                  </option>
                ))}
              </select>
            </label>
            <div className="col-span-2">
              <button className="bg-black text-white rounded-lg px-4 py-2 text-sm">
                Guardar junta
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-medium">Pisos</h2>
          <Link
            href={`/admin/communities/${community.id}/units/new`}
            className="bg-black text-white rounded-lg px-4 py-2 text-sm"
          >
            Nuevo piso
          </Link>
        </div>

        <form
          action={generateUnits.bind(null, community.id)}
          className="bg-white p-4 rounded-xl shadow grid grid-cols-3 gap-3 items-end"
        >
          <label className="space-y-1">
            <span className="text-sm">Plantas (separadas por comas)</span>
            <input
              name="floors"
              placeholder="0,1,2,3,4"
              className="w-full border rounded-lg px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="text-sm">Puertas (separadas por comas)</span>
            <input
              name="doors"
              placeholder="A,B,C"
              className="w-full border rounded-lg px-3 py-2"
            />
          </label>
          <button className="border rounded-lg px-4 py-2 text-sm">
            Generar pisos
          </button>
        </form>

        {community.units.length === 0 ? (
          <p className="text-sm text-gray-500">Todavía no hay pisos.</p>
        ) : (
          <div className="bg-white rounded-xl shadow divide-y">
            {community.units.map((u) => (
              <Link
                key={u.id}
                href={`/admin/communities/${community.id}/units/${u.id}`}
                className="flex items-center justify-between px-4 py-3 hover:bg-gray-50"
              >
                <div>
                  <p className="font-medium">
                    {u.floor}
                    {u.door}
                  </p>
                  <p className="text-sm text-gray-500">
                    {u.owner
                      ? `${u.owner.firstName} ${u.owner.lastName} (${u.owner.code})`
                      : "Sin propietario"}
                    {u.tenant &&
                      ` · Inquilino: ${u.tenant.firstName} ${u.tenant.lastName}`}
                  </p>
                </div>
                <span className="text-sm text-gray-500">
                  {u.coefficient.toString()} %
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="bg-white p-6 rounded-xl shadow border border-red-200 space-y-2">
        <h2 className="font-medium text-red-700">Zona peligrosa</h2>
        <p className="text-sm text-gray-600">
          Eliminar la comunidad borra también sus pisos y documentos. No se
          puede deshacer.
        </p>
        <form action={deleteCommunity.bind(null, community.id)}>
          <ConfirmButton
            message="¿Eliminar esta comunidad con todos sus pisos y documentos? No se puede deshacer."
            className="border border-red-600 text-red-600 rounded-lg px-4 py-2 text-sm"
          >
            Eliminar comunidad
          </ConfirmButton>
        </form>
      </section>
    </div>
  );
}
