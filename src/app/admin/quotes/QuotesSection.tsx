// Sección "Presupuestos" de una obra o una avería. Se coloca igual en las dos fichas.
import { prisma } from "@/lib/prisma";
import ConfirmButton from "@/components/ConfirmButton";
import { card } from "@/components/ui";
import { formatEuros, centsToInput } from "@/lib/work-labels";
import { formatDate, toDateInput } from "@/lib/inspections";
import {
  QUOTE_STATUS_LABELS,
  QUOTE_VISIBILITY_LABELS,
  durationText,
  type QuoteStatus,
  type QuoteVisibility,
} from "@/lib/quote-labels";
import QuoteForm, { EMPTY_QUOTE } from "./QuoteForm";
import QuoteDocsForm from "./QuoteDocsForm";
import {
  createQuote,
  updateQuote,
  deleteQuote,
  uploadQuoteDocs,
  deleteQuoteDoc,
} from "./actions";

export default async function QuotesSection({
  kind,
  id,
  communityId,
}: {
  kind: "work" | "incident";
  id: string;
  communityId: string;
}) {
  const [quotes, suppliers, units] = await Promise.all([
    prisma.quote.findMany({
      where: kind === "work" ? { workId: id } : { incidentId: id },
      orderBy: { createdAt: "asc" },
      include: {
        supplier: {
          select: { name: true, agentName: true, phones: true, emails: true },
        },
        documents: { orderBy: { createdAt: "desc" } },
        owners: { select: { id: true } },
      },
    }),
    prisma.supplier.findMany({
      select: {
        id: true,
        name: true,
        agentName: true,
        phones: true,
        emails: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.unit.findMany({
      where: { communityId, ownerId: { not: null } },
      select: {
        owner: {
          select: { id: true, firstName: true, lastName: true, code: true },
        },
      },
    }),
  ]);

  // Propietarios de la comunidad sin repetir
  const ownerMap = new Map<string, string>();
  for (const u of units)
    if (u.owner)
      ownerMap.set(
        u.owner.id,
        `${u.owner.firstName} ${u.owner.lastName} (${u.owner.code})`,
      );
  const owners = [...ownerMap]
    .map(([oid, label]) => ({ id: oid, label }))
    .sort((a, b) => a.label.localeCompare(b.label));

  // El más barato entre los no descartados (solo si hay varios con importe)
  const comparable = quotes.filter(
    (q) => q.amountCents != null && q.status !== "REJECTED",
  );
  const cheapest =
    comparable.length > 1
      ? Math.min(...comparable.map((q) => q.amountCents!))
      : null;

  return (
    <section id="presupuestos" className={`${card} space-y-4 p-6`}>
      <h2 className="font-medium">Presupuestos ({quotes.length})</h2>

      <details className="rounded-lg bg-slate-50 p-4">
        <summary className="cursor-pointer text-sm font-medium">
          Añadir presupuesto
        </summary>
        <div className="mt-4">
          <QuoteForm
            action={createQuote.bind(null, { kind, id })}
            defaults={EMPTY_QUOTE}
            suppliers={suppliers}
            owners={owners}
            submitLabel="Guardar presupuesto"
            withFiles
          />
        </div>
      </details>

      {quotes.length === 0 ? (
        <p className="text-sm text-slate-500">
          Todavía no se ha pedido ningún presupuesto.
        </p>
      ) : (
        <div className="space-y-4">
          {quotes.map((q) => {
            const st =
              QUOTE_STATUS_LABELS[q.status as QuoteStatus] ??
              QUOTE_STATUS_LABELS.REQUESTED;
            const name = q.supplier?.name ?? q.companyName ?? "Empresa";
            // Contacto: de la ficha del proveedor si lo es; si no, el escrito aquí
            const contact = q.supplier
              ? {
                  person: q.supplier.agentName,
                  phones: q.supplier.phones,
                  emails: q.supplier.emails,
                }
              : { person: q.contactName, phones: q.phones, emails: q.emails };
            const vis = q.visibility as QuoteVisibility;
            const sharedWith =
              vis === "OWNERS"
                ? q.owners.map((o) => ownerMap.get(o.id) ?? "—").join(", ")
                : "";

            return (
              <div
                key={q.id}
                className={`space-y-3 rounded-lg border p-4 text-sm ${q.status === "ACCEPTED" ? "border-green-300" : "border-slate-200"}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-base font-medium">
                      {name}{" "}
                      {q.supplier && (
                        <span className="text-xs font-normal text-slate-400">
                          (proveedor)
                        </span>
                      )}
                    </p>
                    <p className="text-slate-600">
                      {contact.person ?? "Sin persona de contacto"} ·{" "}
                      {contact.phones.length
                        ? contact.phones.join(" · ")
                        : "sin teléfono"}
                      {contact.emails.length > 0 && (
                        <> · {contact.emails.join(" · ")}</>
                      )}
                    </p>
                  </div>
                  <span className="flex flex-wrap gap-2">
                    {cheapest != null &&
                      q.amountCents === cheapest &&
                      q.status !== "REJECTED" && (
                        <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-800">
                          Más económico
                        </span>
                      )}
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-medium ${st.cls}`}
                    >
                      {st.label}
                    </span>
                  </span>
                </div>

                <div className="grid gap-2 sm:grid-cols-3">
                  <p>
                    <span className="text-xs text-slate-500">Presupuesto</span>
                    <br />
                    <b className="text-base">{formatEuros(q.amountCents)}</b>
                  </p>
                  <p>
                    <span className="text-xs text-slate-500">
                      Puede empezar
                    </span>
                    <br />
                    <b>{formatDate(q.startDate)}</b>
                  </p>
                  <p>
                    <span className="text-xs text-slate-500">Duración</span>
                    <br />
                    <b>{durationText(q.durationValue, q.durationUnit)}</b>
                  </p>
                </div>

                {q.notes && (
                  <p className="whitespace-pre-line rounded-lg bg-slate-50 p-3 text-slate-700">
                    {q.notes}
                  </p>
                )}

                <p className="text-xs text-slate-500">
                  Visible para: <b>{QUOTE_VISIBILITY_LABELS[vis] ?? vis}</b>
                  {sharedWith && <> · {sharedWith}</>}
                </p>

                {/* Documentos cifrados */}
                <div className="space-y-1 rounded-lg bg-slate-50 p-3">
                  <p className="text-xs font-medium text-slate-600">
                    Documentos (cifrados)
                  </p>
                  {q.documents.length === 0 && (
                    <p className="text-xs text-slate-500">Sin documentos.</p>
                  )}
                  {q.documents.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between gap-3"
                    >
                      <a
                        href={`/api/quotes/${q.id}/files/${d.id}`}
                        target="_blank"
                        className="truncate underline"
                      >
                        {d.originalName}
                      </a>
                      <form action={deleteQuoteDoc.bind(null, q.id, d.id)}>
                        <ConfirmButton
                          message={`¿Borrar "${d.originalName}"?`}
                          className="text-red-700 underline"
                        >
                          Borrar
                        </ConfirmButton>
                      </form>
                    </div>
                  ))}
                  <QuoteDocsForm action={uploadQuoteDocs.bind(null, q.id)} />
                </div>

                {/* Editar y borrar */}
                <div className="flex flex-wrap items-start gap-3">
                  <details className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2">
                    <summary className="cursor-pointer">
                      Editar presupuesto
                    </summary>
                    <div className="mt-3">
                      <QuoteForm
                        action={updateQuote.bind(null, q.id)}
                        suppliers={suppliers}
                        owners={owners}
                        submitLabel="Guardar cambios"
                        defaults={{
                          supplierId: q.supplierId ?? "",
                          companyName: q.supplierId
                            ? ""
                            : (q.companyName ?? ""),
                          contactName: q.contactName ?? "",
                          phones: q.phones.join("\n"),
                          emails: q.emails.join("\n"),
                          startDate: toDateInput(q.startDate),
                          durationValue: q.durationValue
                            ? String(q.durationValue)
                            : "",
                          durationUnit: q.durationUnit,
                          amount: centsToInput(q.amountCents),
                          status: q.status as QuoteStatus,
                          notes: q.notes ?? "",
                          visibility: q.visibility as QuoteVisibility,
                          ownerIds: q.owners.map((o) => o.id),
                        }}
                      />
                    </div>
                  </details>
                  <form action={deleteQuote.bind(null, q.id)}>
                    <ConfirmButton
                      message="¿Borrar este presupuesto y sus documentos?"
                      className="text-red-700 underline"
                    >
                      Borrar presupuesto
                    </ConfirmButton>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
