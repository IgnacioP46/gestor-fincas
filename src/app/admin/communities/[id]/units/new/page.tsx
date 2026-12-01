import Link from "next/link";
import UnitForm from "../UnitForm";
import { createUnit } from "../actions";

export default async function NewUnitPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;

  return (
    <div className="space-y-4">
      <Link href={`/admin/communities/${id}`} className="text-sm underline">
        ← Volver a la comunidad
      </Link>
      <h1 className="text-xl font-semibold">Nuevo piso</h1>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <UnitForm action={createUnit.bind(null, id)} submitLabel="Crear piso" />
    </div>
  );
}
