import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ownerDocumentFilter, ownerSheetFilter } from "@/lib/documents";
import { CATEGORY_LABELS } from "@/lib/labels";

export default async function PortalHome() {
  const session = await auth();
  if (!session) redirect("/login");
  if (session.user.role === "ADMIN") redirect("/admin");

  const [docFilter, sheetFilter] = await Promise.all([
    ownerDocumentFilter(session.user.id),
    ownerSheetFilter(session.user.id),
  ]);
  if (!docFilter || !sheetFilter) {
    return (
      <p className="text-sm text-gray-600">
        Tu cuenta no está activa o no está vinculada a un propietario.
      </p>
    );
  }

  const [docs, sheets] = await Promise.all([
    prisma.document.findMany({
      where: docFilter,
      orderBy: { createdAt: "desc" },
      include: {
        community: { select: { name: true } },
        unit: { select: { floor: true, door: true } },
      },
    }),
    prisma.accountSheet.findMany({
      where: sheetFilter,
      orderBy: { createdAt: "desc" },
      include: { community: { select: { name: true } } },
    }),
  ]);

  return (
    <div className="space-y-8 max-w-3xl">
      <section className="space-y-3">
        <h1 className="text-xl font-semibold">Cuentas</h1>
        {sheets.length === 0 ? (
          <p className="text-gray-500">No hay cuentas disponibles.</p>
        ) : (
          <div className="bg-white rounded-xl shadow divide-y">
            {sheets.map((s) => (
              <Link
                key={s.id}
                href={`/portal/accounts/${s.id}`}
                className="block px-4 py-3 hover:bg-gray-50"
              >
                <p className="font-medium">
                  {s.title}
                  {s.year ? ` (${s.year})` : ""}
                </p>
                <p className="text-sm text-gray-500">{s.community.name}</p>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Documentos</h2>
        {docs.length === 0 ? (
          <p className="text-gray-500">
            Todavía no hay documentos disponibles.
          </p>
        ) : (
          <div className="bg-white rounded-xl shadow divide-y">
            {docs.map((d) => (
              <a
                key={d.id}
                href={`/api/documents/${d.id}`}
                target="_blank"
                className="block px-4 py-3 hover:bg-gray-50"
              >
                <p className="font-medium">{d.title}</p>
                <p className="text-sm text-gray-500">
                  {CATEGORY_LABELS[d.category]} · {d.community.name}
                  {d.unit && ` · Piso ${d.unit.floor}${d.unit.door}`} ·{" "}
                  {d.createdAt.toLocaleDateString("es-ES")}
                </p>
              </a>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
