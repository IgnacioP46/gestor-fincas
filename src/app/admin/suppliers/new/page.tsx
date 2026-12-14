import Link from "next/link";
import { prisma } from "@/lib/prisma";
import SupplierForm from "../SupplierForm";
import { createSupplier } from "../actions";

export default async function NewSupplierPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  // Actividades ya usadas, para sugerirlas al escribir
  const rows = await prisma.supplier.findMany({
    distinct: ["activity"],
    select: { activity: true },
  });

  return (
    <div className="space-y-4">
      <Link
        href="/admin/suppliers"
        className="text-sm text-indigo-600 hover:underline"
      >
        ← Proveedores
      </Link>
      <h1 className="text-2xl font-semibold">Nuevo proveedor</h1>
      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}
      <SupplierForm
        action={createSupplier}
        activities={rows.map((r) => r.activity)}
        submitLabel="Crear proveedor"
      />
    </div>
  );
}
