import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import ConfirmButton from "@/components/ConfirmButton";
import { card, input, btnSecondary, btnDanger } from "@/components/ui";
import SupplierForm from "../SupplierForm";
import RepForm from "../RepForm";
import {
  updateSupplier,
  deleteSupplier,
  addRep,
  updateRep,
  deleteRep,
  linkCommunity,
  unlinkCommunity,
} from "../actions";

export default async function SupplierPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const { id } = await params;
  const { error, saved } = await searchParams;

  // Proveedor con sus comerciales y las comunidades vinculadas
  const supplier = await prisma.supplier.findUnique({
    where: { id },
    include: {
      reps: { orderBy: { name: "asc" } },
      communities: {
        include: { community: { select: { id: true, name: true } } },
        orderBy: { community: { name: "asc" } },
      },
    },
  });
  if (!supplier) notFound();

  const [allCommunities, activityRows] = await Promise.all([
    prisma.community.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.supplier.findMany({
      distinct: ["activity"],
      select: { activity: true },
    }),
  ]);

  // Comunidades aún no vinculadas a la empresa (para el desplegable «Vincular»)
  const linkedIds = new Set(supplier.communities.map((c) => c.communityId));
  const available = allCommunities.filter((c) => !linkedIds.has(c.id));

  // Comunidades que atiende cada comercial
  const repCommunities = (repId: string) =>
    supplier.communities.filter((c) => c.repId === repId);

  return (
    <div className="space-y-6">
      <Link
        href="/admin/suppliers"
        className="text-sm text-indigo-600 hover:underline"
      >
        ← Proveedores
      </Link>
      <h1 className="text-2xl font-semibold">{supplier.name}</h1>

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}
      {saved && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          Cambios guardados.
        </p>
      )}

      {/* Datos de la empresa */}
      <SupplierForm
        action={updateSupplier.bind(null, id)}
        defaults={supplier}
        activities={activityRows.map((r) => r.activity)}
        submitLabel="Guardar cambios"
      />

      {/* Comerciales de la empresa */}
      <section className={`${card} space-y-4 p-6`}>
        <h2 className="font-medium">Comerciales</h2>
        {supplier.reps.length === 0 && (
          <p className="text-sm text-slate-500">
            Esta empresa no tiene comerciales.
          </p>
        )}

        {supplier.reps.map((r) => {
          const served = repCommunities(r.id);
          return (
            <details
              key={r.id}
              className="rounded-xl border border-slate-200 p-3"
            >
              <summary className="cursor-pointer text-sm font-medium">
                {r.name}
                <span className="ml-2 font-normal text-slate-500">
                  {served.length === 0
                    ? "Sin comunidades"
                    : `${served.length} ${served.length === 1 ? "comunidad" : "comunidades"}`}
                </span>
              </summary>

              {/* Edición del comercial: errores junto a cada campo, sin perder lo escrito */}
              <div className="mt-3">
                <RepForm
                  action={updateRep.bind(null, id, r.id)}
                  options={allCommunities}
                  initial={{
                    name: r.name,
                    phones: r.phones,
                    emails: r.emails,
                    communityIds: served.map((c) => c.communityId),
                  }}
                  submitLabel="Guardar comercial"
                />
              </div>

              <form action={deleteRep.bind(null, id, r.id)} className="mt-2">
                <ConfirmButton
                  message="¿Eliminar este comercial? Las comunidades que atendía quedarán sin comercial."
                  className="text-sm text-red-600 hover:underline"
                >
                  Eliminar comercial
                </ConfirmButton>
              </form>
            </details>
          );
        })}

        {/* Alta de un comercial nuevo */}
        <div className="space-y-3 border-t border-slate-200 pt-4">
          <h3 className="text-sm font-medium">Añadir comercial</h3>
          <RepForm
            action={addRep.bind(null, id)}
            options={allCommunities}
            submitLabel="Añadir comercial"
            primary={false}
          />
        </div>
      </section>

      {/* Comunidades en las que trabaja la empresa */}
      <section className={`${card} space-y-4 p-6`}>
        <h2 className="font-medium">Comunidades en las que trabaja</h2>
        {supplier.communities.length === 0 && (
          <p className="text-sm text-slate-500">
            Todavía no está vinculado a ninguna comunidad.
          </p>
        )}

        <ul className="divide-y">
          {supplier.communities.map((sc) => (
            <li
              key={sc.communityId}
              className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm"
            >
              <Link
                href={`/admin/communities/${sc.communityId}`}
                className="font-medium hover:underline"
              >
                {sc.community.name}
              </Link>
              <div className="flex flex-wrap items-center gap-2">
                {/* Cambiar el comercial que atiende esta comunidad */}
                <form
                  action={linkCommunity.bind(null, id)}
                  className="flex gap-2"
                >
                  <input
                    type="hidden"
                    name="communityId"
                    value={sc.communityId}
                  />
                  <select
                    name="repId"
                    defaultValue={sc.repId ?? ""}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm"
                  >
                    <option value="">Sin comercial</option>
                    {supplier.reps.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <button className="rounded-lg border border-slate-300 px-3 py-1 hover:bg-slate-50">
                    Guardar
                  </button>
                </form>
                <form action={unlinkCommunity.bind(null, id, sc.communityId)}>
                  <ConfirmButton
                    message={`¿Desvincular de ${sc.community.name}?`}
                    className="text-red-600 hover:underline"
                  >
                    Desvincular
                  </ConfirmButton>
                </form>
              </div>
            </li>
          ))}
        </ul>

        {/* Vincular una comunidad nueva a la empresa */}
        {available.length > 0 && (
          <form
            action={linkCommunity.bind(null, id)}
            className="grid gap-3 border-t border-slate-200 pt-4 md:grid-cols-3"
          >
            <select
              name="communityId"
              required
              defaultValue=""
              className={input}
            >
              <option value="" disabled>
                Elige comunidad
              </option>
              {available.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select name="repId" defaultValue="" className={input}>
              <option value="">Sin comercial</option>
              {supplier.reps.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <button className={btnSecondary}>Vincular</button>
          </form>
        )}
      </section>

      {/* Zona peligrosa */}
      <form action={deleteSupplier.bind(null, id)}>
        <ConfirmButton
          message="¿Eliminar este proveedor, sus comerciales y sus vínculos? No se puede deshacer."
          className={btnDanger}
        >
          Eliminar proveedor
        </ConfirmButton>
      </form>
    </div>
  );
}
