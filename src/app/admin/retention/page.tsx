// Caducidades de archivos: solo administradores principales.
import { prisma } from "@/lib/prisma";
import { requireSuperOrRedirect } from "@/lib/super";
import { card, btnPrimary, btnSecondary, btnDanger } from "@/components/ui";
import { RULES, NOTICE_DAYS, daysLeft } from "@/lib/retention";
import { scanNow, toggleKeep, purgeNow } from "./actions";
import ConfirmSubmit from "./ConfirmSubmit";

export default async function RetentionPage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string; p?: string }>;
}) {
  await requireSuperOrRedirect();
  const { m, p } = await searchParams;
  const marks = await prisma.retentionMark.findMany({
    orderBy: [{ keep: "asc" }, { purgeAt: "asc" }],
  });
  const left = (d: Date) => daysLeft(d);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Caducidades de archivos</h1>

      <section className={`${card} space-y-2 p-4 text-sm`}>
        <p className="font-medium">Reglas activas</p>
        <ul className="list-disc space-y-1 pl-5 text-slate-600">
          <li>
            Inspecciones (ITE, OCA, eficiencia energética…):{" "}
            {RULES.INSPECTION_YEARS} años (siempre se conserva el documento más
            reciente de cada una).
          </li>
          <li>Convocatorias y poderes: {RULES.NOTICE_YEARS} años.</li>
          <li>
            Presupuestos no aceptados: {RULES.QUOTE_DAYS} días sin cambios. Los
            aceptados no caducan.
          </li>
          <li>
            Actas:{" "}
            {RULES.MINUTES_YEARS
              ? `${RULES.MINUTES_YEARS} años (se conserva la última de cada comunidad)`
              : "sin caducidad"}
            .
          </li>
          <li>Estatutos y Ley de Propiedad Horizontal: nunca.</li>
        </ul>
        <p className="text-slate-500">
          Cada archivo se avisa {NOTICE_DAYS} días antes de borrarse. Se borra
          el archivo y su ficha; las copias de seguridad mensuales lo conservan
          hasta 12 meses.
        </p>
        <form action={scanNow}>
          <button className={btnPrimary}>Revisar ahora</button>
        </form>
        {m !== undefined && (
          <p className="rounded-lg bg-emerald-50 p-2 text-emerald-800">
            Revisión hecha: {m} aviso(s) nuevo(s), {p} archivo(s) borrado(s).
          </p>
        )}
      </section>

      <section className={`${card} overflow-x-auto p-4`}>
        {marks.length === 0 ? (
          <p className="text-sm text-slate-500">
            No hay archivos pendientes de caducar.
          </p>
        ) : (
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b text-xs text-slate-500">
              <tr>
                <th className="py-2 pr-3">Archivo</th>
                <th className="pr-3">Dónde</th>
                <th className="pr-3">Motivo</th>
                <th className="pr-3">Se borra</th>
                <th></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {marks.map((x) => (
                <tr key={x.id} className="align-top">
                  <td className="py-2 pr-3 font-medium">{x.name}</td>
                  <td className="pr-3 text-slate-600">{x.place}</td>
                  <td className="pr-3 text-slate-600">{x.reason}</td>
                  <td className="whitespace-nowrap pr-3">
                    {x.keep ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-800">
                        Conservado
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-100 px-2 py-1 text-xs text-amber-800">
                        en {Math.max(daysLeft(x.purgeAt), 0)} días
                      </span>
                    )}
                  </td>
                  <td className="flex gap-2 py-2">
                    <form action={toggleKeep.bind(null, x.id)}>
                      <button className={btnSecondary}>
                        {x.keep ? "Quitar conservar" : "Conservar"}
                      </button>
                    </form>
                    <form action={purgeNow.bind(null, x.id)}>
                      <ConfirmSubmit
                        message={`¿Borrar ahora "${x.name}"? No se puede deshacer.`}
                        className={btnDanger}
                      >
                        Borrar ya
                      </ConfirmSubmit>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
