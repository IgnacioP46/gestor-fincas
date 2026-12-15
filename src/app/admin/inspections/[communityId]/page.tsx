// Inspecciones de una comunidad: una tarjeta por tipo, con fechas, empresa, documentos y avisos.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { getAlertRows } from "@/lib/inspection-alerts";
import {
  MILESTONES,
  ensureDefaultTypes,
  formatDate,
  inspectionStatus,
  toDateInput,
} from "@/lib/inspections";
import {
  enableInspection,
  saveInspection,
  removeInspection,
  uploadInspectionDocs,
  deleteInspectionDoc,
} from "../actions";
import ConfirmSubmit from "../ConfirmSubmit";

const field = "w-full rounded border border-gray-300 px-3 py-2 text-sm";
const btn =
  "rounded bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800";

export default async function CommunityInspectionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ communityId: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  await requireAdminOrRedirect();
  const { communityId } = await params;
  const sp = await searchParams;

  const community = await prisma.community.findUnique({
    where: { id: communityId },
  });
  if (!community) notFound();

  const types = await ensureDefaultTypes();
  const alertRows = new Map(
    (await getAlertRows(communityId)).map((r) => [r.inspectionId, r]),
  );
  const [inspections, suppliers] = await Promise.all([
    prisma.inspection.findMany({
      where: { communityId },
      include: {
        supplier: true,
        documents: { orderBy: { createdAt: "desc" } },
        alerts: {
          where: { status: "SENT" },
          orderBy: { sentAt: "desc" },
          take: 4,
        },
      },
    }),
    prisma.supplier.findMany({
      orderBy: { name: "asc" },
      include: {
        communities: { where: { communityId }, select: { communityId: true } },
      },
    }),
  ]);
  const byType = new Map(inspections.map((i) => [i.typeId, i]));
  const linked = suppliers.filter((s) => s.communities.length > 0);
  const others = suppliers.filter((s) => s.communities.length === 0);
  const milestoneLabel = Object.fromEntries(
    MILESTONES.map((m) => [m.key, m.label]),
  );

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Link href="/admin/inspections" className="text-sm underline">
        ← Volver a inspecciones
      </Link>
      <div>
        <h1 className="text-xl font-semibold">
          Inspecciones · {community.name}
        </h1>
        <p className="text-sm text-gray-600">
          {community.street} {community.number}, {community.postalCode}
        </p>
      </div>

      {sp.error && (
        <p className="rounded bg-red-50 p-3 text-sm text-red-800">{sp.error}</p>
      )}
      {sp.saved && (
        <p className="rounded bg-green-50 p-3 text-sm text-green-800">
          Guardado.
        </p>
      )}

      {types.map((t) => {
        const i = byType.get(t.id);

        // Tipo que esta comunidad no tiene todavía
        if (!i) {
          return (
            <div
              key={t.id}
              className="flex items-center justify-between rounded border border-dashed bg-white p-4"
            >
              <p className="text-gray-600">
                {t.name}{" "}
                <span className="text-sm">· no activada en esta comunidad</span>
              </p>
              <form action={enableInspection.bind(null, communityId, t.id)}>
                <button className={btn}>Activar</button>
              </form>
            </div>
          );
        }

        const st = inspectionStatus(i.nextDate);
        const s = i.supplier;
        const al = alertRows.get(i.id);
        const noRecipient = !s || s.emails.length === 0; // sin empresa o sin correo: no se podrán enviar avisos
        return (
          <section key={i.id} className="space-y-4 rounded border bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">{t.name}</h2>
              <span
                className={`rounded-full px-3 py-1 text-sm font-medium ${st.cls}`}
              >
                {i.nextDate
                  ? `${formatDate(i.nextDate)} · ${st.label}`
                  : st.label}
              </span>
            </div>
            {/* Estado del aviso de la franja actual */}
            {al?.state === "SENT" && (
              <p className="rounded bg-green-50 p-2 text-sm text-green-800">
                ✓ Aviso de {al.milestoneLabel} enviado el{" "}
                {formatDate(al.sentAt)} a {al.sentTo}
              </p>
            )}
            {al?.state === "PENDING" && (
              <p className="rounded bg-amber-50 p-2 text-sm text-amber-800">
                Aviso de {al.milestoneLabel} pendiente de enviar.{" "}
                <Link href="/admin/inspections/avisos" className="underline">
                  Ir a avisos
                </Link>
              </p>
            )}

            {/* Fechas, empresa y notas */}
            <form
              action={saveInspection.bind(null, communityId, i.id)}
              className="grid gap-3 sm:grid-cols-2"
            >
              <label className="text-sm">
                Última inspección
                <input
                  type="date"
                  name="lastDate"
                  defaultValue={toDateInput(i.lastDate)}
                  className={field}
                />
              </label>
              <label className="text-sm">
                Siguiente inspección
                <input
                  type="date"
                  name="nextDate"
                  defaultValue={toDateInput(i.nextDate)}
                  className={field}
                />
              </label>
              <label className="text-sm sm:col-span-2">
                Empresa que se encarga
                <select
                  name="supplierId"
                  defaultValue={i.supplierId ?? ""}
                  className={field}
                >
                  <option value="">— Sin asignar —</option>
                  {linked.length > 0 && (
                    <optgroup label="Vinculadas a esta comunidad">
                      {linked.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name} · {x.activity}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="Otros proveedores">
                    {others.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name} · {x.activity}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </label>
              <label className="text-sm sm:col-span-2">
                Notas
                <textarea
                  name="notes"
                  rows={2}
                  defaultValue={i.notes ?? ""}
                  className={field}
                />
              </label>
              <div className="sm:col-span-2">
                <button className={btn}>Guardar</button>
                {t.intervalMonths && (
                  <span className="ml-3 text-xs text-gray-500">
                    Periodicidad habitual: cada {t.intervalMonths} meses (si
                    dejas vacía la siguiente, se calcula sola).
                  </span>
                )}
              </div>
            </form>

            {/* Contacto de la empresa */}
            {s && (
              <div className="rounded bg-slate-50 p-3 text-sm">
                <p className="font-medium">
                  {s.name}
                  {s.agentName ? ` · ${s.agentName}` : ""}
                </p>
                <p>
                  {s.phones.map((p) => (
                    <a key={p} href={`tel:${p}`} className="mr-3 underline">
                      {p}
                    </a>
                  ))}
                  {s.emails.map((e) => (
                    <a key={e} href={`mailto:${e}`} className="mr-3 underline">
                      {e}
                    </a>
                  ))}
                </p>
              </div>
            )}
            {noRecipient && (
              <p className="rounded bg-red-50 p-3 text-sm text-red-800">
                {s
                  ? "La empresa no tiene ningún correo: no se podrán enviar los avisos. Añádelo en Proveedores."
                  : "Sin empresa asignada: no se enviarán avisos."}
              </p>
            )}

            {/* Avisos enviados */}
            {i.alerts.length > 0 && (
              <ul className="text-xs text-gray-600">
                {i.alerts.map((a) => (
                  <li key={a.id}>
                    Aviso de {milestoneLabel[a.milestone]} enviado el{" "}
                    {formatDate(a.sentAt)} a {a.sentTo}
                  </li>
                ))}
              </ul>
            )}

            {/* Documentos cifrados */}
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">Documentos (cifrados)</h3>
              {i.documents.length === 0 && (
                <p className="text-sm text-gray-500">Sin documentos.</p>
              )}
              <ul className="divide-y text-sm">
                {i.documents.map((d) => (
                  <li
                    key={d.id}
                    className="flex items-center justify-between py-1.5"
                  >
                    <a
                      href={`/api/inspections/${i.id}/files/${d.id}`}
                      target="_blank"
                      className="underline"
                    >
                      {d.originalName}
                    </a>
                    <span className="flex items-center gap-3 text-gray-500">
                      {formatDate(d.createdAt)}
                      <form
                        action={deleteInspectionDoc.bind(
                          null,
                          communityId,
                          d.id,
                        )}
                      >
                        <ConfirmSubmit
                          message={`¿Borrar "${d.originalName}"?`}
                          className="text-red-700 underline"
                        >
                          Borrar
                        </ConfirmSubmit>
                      </form>
                    </span>
                  </li>
                ))}
              </ul>
              <form
                action={uploadInspectionDocs.bind(null, communityId, i.id)}
                className="flex flex-wrap items-center gap-3"
              >
                <input
                  type="file"
                  name="files"
                  multiple
                  required
                  accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx"
                  className="text-sm"
                />
                <button className={btn}>Subir</button>
              </form>
            </div>

            <form action={removeInspection.bind(null, communityId, i.id)}>
              <ConfirmSubmit
                message={`¿Quitar "${t.name}" de esta comunidad? Se borrarán también sus documentos.`}
                className="text-sm text-red-700 underline"
              >
                Quitar de esta comunidad
              </ConfirmSubmit>
            </form>
          </section>
        );
      })}
    </div>
  );
}
