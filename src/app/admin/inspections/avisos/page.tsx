// Pantalla de avisos: eliges a qué empresas / inspecciones se envía cada aviso.
import Link from "next/link";
import { requireAdminOrRedirect } from "@/lib/guards";
import { formatDate } from "@/lib/inspections";
import { getAlertRows, type AlertRow } from "@/lib/inspection-alerts";
import { mailConfigured } from "@/lib/mail";
import { sendSelectedAlerts } from "../actions";

const btn =
  "rounded bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800";

export default async function AlertsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; msg?: string }>;
}) {
  await requireAdminOrRedirect();
  const sp = await searchParams;
  const rows = await getAlertRows();

  const pending = rows.filter((r) => r.state === "PENDING");
  const noRecipient = rows.filter((r) => r.state === "NO_RECIPIENT");
  const sent = rows.filter((r) => r.state === "SENT");

  // Los pendientes se agrupan por destinatarios: se enviará un solo correo por grupo
  const groups = new Map<string, AlertRow[]>();
  for (const r of pending) {
    const key = [...r.emails].sort().join(",");
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }

  const when = (r: AlertRow) =>
    r.days < 0 ? `vencida hace ${-r.days} d` : `quedan ${r.days} d`;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/admin/inspections" className="text-sm underline">
        ← Volver a inspecciones
      </Link>
      <h1 className="text-xl font-semibold">Avisos de inspecciones</h1>

      {sp.error && (
        <p className="rounded bg-red-50 p-3 text-sm text-red-800">{sp.error}</p>
      )}
      {sp.msg && (
        <p className="rounded bg-green-50 p-3 text-sm text-green-800">
          {sp.msg}
        </p>
      )}
      {!mailConfigured() && (
        <p className="rounded bg-amber-50 p-3 text-sm text-amber-800">
          El correo (SMTP) no está configurado en el .env: no se podrá enviar
          nada.
        </p>
      )}

      <form action={sendSelectedAlerts} className="space-y-6">
        {/* Pendientes */}
        <section className="space-y-3">
          <h2 className="font-semibold">
            Pendientes de enviar ({pending.length})
          </h2>
          {pending.length === 0 && (
            <p className="text-sm text-gray-500">No hay avisos pendientes.</p>
          )}
          {[...groups.entries()].map(([key, items]) => (
            <div key={key} className="rounded border bg-white p-4">
              <p className="font-medium">
                {[
                  ...new Set(items.map((x) => x.supplierName).filter(Boolean)),
                ].join(", ")}
                <span className="ml-2 text-sm font-normal text-gray-500">
                  → {items[0].emails.join(", ")}
                </span>
              </p>
              <ul className="mt-2 space-y-1 text-sm">
                {items.map((x) => (
                  <li key={x.inspectionId}>
                    <label className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        name="ids"
                        value={x.inspectionId}
                        defaultChecked
                        className="mt-1"
                      />
                      <span>
                        <b>{x.typeName}</b> · {x.communityName} ·{" "}
                        {formatDate(x.nextDate)} ({when(x)})
                        <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
                          aviso de {x.milestoneLabel}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              {items.length > 1 && (
                <p className="mt-2 text-xs text-gray-500">
                  Se enviará un solo correo con las inspecciones marcadas.
                </p>
              )}
            </div>
          ))}
        </section>

        {/* Sin destinatario */}
        {noRecipient.length > 0 && (
          <section className="space-y-2">
            <h2 className="font-semibold">
              Sin destinatario ({noRecipient.length})
            </h2>
            <ul className="divide-y rounded border bg-white text-sm">
              {noRecipient.map((x) => (
                <li
                  key={x.inspectionId}
                  className="flex flex-wrap items-center justify-between gap-2 p-3"
                >
                  <span>
                    <b>{x.typeName}</b> · {x.communityName} ·{" "}
                    {formatDate(x.nextDate)} ({when(x)})
                  </span>
                  <Link
                    href={`/admin/inspections/${x.communityId}`}
                    className="text-red-700 underline"
                  >
                    {x.supplierName
                      ? "La empresa no tiene correo"
                      : "Asignar empresa"}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Ya avisadas */}
        {sent.length > 0 && (
          <section className="space-y-2">
            <h2 className="font-semibold">
              Ya avisadas en su franja actual ({sent.length})
            </h2>
            <p className="text-xs text-gray-500">
              No se vuelven a enviar. Marca una solo si quieres reenviarla a
              propósito.
            </p>
            <ul className="divide-y rounded border bg-white text-sm">
              {sent.map((x) => (
                <li key={x.inspectionId} className="p-3">
                  <label className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      name="resend"
                      value={x.inspectionId}
                      className="mt-1"
                    />
                    <span>
                      <b>{x.typeName}</b> · {x.communityName} ·{" "}
                      {formatDate(x.nextDate)} ({when(x)})
                      <span className="mt-0.5 block text-xs text-green-700">
                        ✓ Aviso de {x.milestoneLabel} enviado el{" "}
                        {formatDate(x.sentAt)} a {x.sentTo}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        )}

        <button className={btn}>Enviar los marcados</button>
      </form>
    </div>
  );
}
