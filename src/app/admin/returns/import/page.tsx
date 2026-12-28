// Importar devoluciones desde el Excel de la oficina (una hoja por comunidad).
import Link from "next/link";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { card } from "@/components/ui";
import ImportClient from "./ImportClient";

export default async function ImportReturnsPage() {
  await requireAdminOrRedirect();
  const communities = await prisma.community.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return (
    <div className="space-y-4">
      <Link
        href="/admin/communities"
        className="text-sm text-indigo-600 hover:underline"
      >
        ← Comunidades
      </Link>
      <h1 className="text-2xl font-semibold">
        Importar devoluciones desde Excel
      </h1>
      <section className={`${card} space-y-3 p-6`}>
        <p className="text-sm text-slate-500">
          Usa las columnas FECHA, IMPORTE, GASTOS, TOTAL, CONCEPTO, PISO,
          MOTIVO, RECLAMADO y COBRADO. Cobrado = verde; si no, Reclamado =
          amarillo; si no, rojo. Todo lo importado queda visible solo para
          administración.
        </p>
        <ImportClient communities={communities} />
      </section>
    </div>
  );
}
