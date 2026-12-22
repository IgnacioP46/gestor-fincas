// Presupuestos compartidos con el propietario: empresa, importe, plazos, estado y documentos.
// Nunca se piden contacto de la empresa ni notas internas.
import { prisma } from "@/lib/prisma";
import { card } from "@/components/ui";
import { formatEuros } from "@/lib/work-labels";
import { formatDate } from "@/lib/inspections";
import { getOwnerScope } from "@/lib/surveys";
import { ownerQuoteWhere } from "@/lib/quotes";
import {
  QUOTE_STATUS_LABELS,
  durationText,
  type QuoteStatus,
} from "@/lib/quote-labels";

export default async function PortalQuotesPage() {
  const scope = await getOwnerScope();
  if (!scope)
    return (
      <p className="text-sm text-slate-500">
        Tu cuenta aún no está vinculada a un propietario.
      </p>
    );

  const quotes = await prisma.quote.findMany({
    where: ownerQuoteWhere(scope),
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      companyName: true,
      startDate: true,
      durationValue: true,
      durationUnit: true,
      amountCents: true,
      status: true,
      supplier: { select: { name: true } },
      community: { select: { name: true } },
      work: { select: { title: true } },
      incident: { select: { title: true } },
      documents: { select: { id: true, originalName: true } },
    },
  });

  // Agrupados por obra o avería
  const groups = new Map<
    string,
    { title: string; community: string; items: typeof quotes }
  >();
  for (const q of quotes) {
    const title = q.work
      ? `Obra: ${q.work.title}`
      : q.incident
        ? `Avería: ${q.incident.title}`
        : "Presupuestos";
    const key = `${q.community.name}|${title}`;
    if (!groups.has(key))
      groups.set(key, { title, community: q.community.name, items: [] });
    groups.get(key)!.items.push(q);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Presupuestos</h1>
      {quotes.length === 0 ? (
        <p className="text-sm text-slate-500">
          No hay presupuestos compartidos contigo.
        </p>
      ) : (
        [...groups.values()].map((g) => (
          <section key={`${g.community}|${g.title}`} className="space-y-3">
            <div>
              <h2 className="font-medium">{g.title}</h2>
              <p className="text-xs text-slate-500">{g.community}</p>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {g.items.map((q) => {
                const st =
                  QUOTE_STATUS_LABELS[q.status as QuoteStatus] ??
                  QUOTE_STATUS_LABELS.REQUESTED;
                return (
                  <div key={q.id} className={`${card} space-y-2 p-4 text-sm`}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium">
                        {q.supplier?.name ?? q.companyName ?? "Empresa"}
                      </p>
                      <span
                        className={`shrink-0 rounded-full px-2 py-1 text-xs font-medium ${st.cls}`}
                      >
                        {st.label}
                      </span>
                    </div>
                    <p className="text-xl font-semibold">
                      {formatEuros(q.amountCents)}
                    </p>
                    <p className="text-slate-600">
                      Puede empezar: <b>{formatDate(q.startDate)}</b> ·
                      Duración:{" "}
                      <b>{durationText(q.durationValue, q.durationUnit)}</b>
                    </p>
                    {q.documents.length > 0 && (
                      <ul className="space-y-1 pt-1">
                        {q.documents.map((d) => (
                          <li key={d.id}>
                            <a
                              href={`/api/portal/quotes/${q.id}/files/${d.id}`}
                              target="_blank"
                              className="underline"
                            >
                              {d.originalName}
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
