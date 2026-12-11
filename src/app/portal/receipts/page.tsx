import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ownerReceiptFilter } from "@/lib/documents";
import ReceiptSections, {
  type SectionGroup,
} from "@/components/ReceiptSections";

export default async function PortalReceipts() {
  const session = await auth();
  if (!session) redirect("/login");
  if (session.user.role === "ADMIN") redirect("/admin");

  const filter = await ownerReceiptFilter(session.user.id);
  if (!filter) {
    return (
      <p className="text-sm text-slate-600">
        Tu cuenta no está activa o no está vinculada a un propietario.
      </p>
    );
  }

  const receipts = await prisma.receipt.findMany({
    where: filter,
    orderBy: { createdAt: "desc" },
    include: {
      community: { select: { id: true, name: true } },
      section: true,
      entries: { orderBy: { position: "asc" } },
    },
  });

  // comunidad -> sección -> recibos
  const byCommunity = new Map<
    string,
    { name: string; sections: Map<string, SectionGroup & { order: number }> }
  >();
  for (const r of receipts) {
    let c = byCommunity.get(r.community.id);
    if (!c)
      byCommunity.set(
        r.community.id,
        (c = { name: r.community.name, sections: new Map() }),
      );
    let s = c.sections.get(r.sectionId);
    if (!s)
      c.sections.set(
        r.sectionId,
        (s = {
          id: r.section.id,
          name: r.section.name,
          order: r.section.sortOrder,
          receipts: [],
        }),
      );
    s.receipts.push({
      id: r.id,
      createdAt: r.createdAt,
      extraColumns: (r.extraColumns as string[]) ?? [],
      entries: r.entries.map((e) => ({
        ...e,
        extra: (e.extra as string[]) ?? [],
      })),
    });
  }

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Cuentas</h1>
      {byCommunity.size === 0 && (
        <p className="text-sm text-slate-500">
          Todavía no hay recibos disponibles.
        </p>
      )}
      {[...byCommunity.values()].map((c) => (
        <section key={c.name} className="space-y-3">
          <h2 className="text-lg font-medium">{c.name}</h2>
          <ReceiptSections
            groups={[...c.sections.values()].sort((a, b) => a.order - b.order)}
          />
        </section>
      ))}
    </div>
  );
}
