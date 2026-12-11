import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ownerIncidentFilter } from "@/lib/documents";
import { card, input, btnPrimary } from "@/components/ui";
import StatusBadge from "@/components/StatusBadge";
import { reportIncident } from "./actions";
import { Paperclip } from "lucide-react";
import FilePicker from "@/components/FilePicker";
import { formatDateTime } from "@/lib/labels";

export default async function PortalIncidents({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sent?: string }>;
}) {
  const { error, sent } = await searchParams;
  const session = await auth();
  if (!session) redirect("/login");
  if (session.user.role === "ADMIN") redirect("/admin/incidents");

  const filter = await ownerIncidentFilter(session.user.id);
  if (!filter) {
    return (
      <p className="text-sm text-slate-600">
        Tu cuenta no está activa o no está vinculada a un propietario.
      </p>
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { ownerId: true },
  });
  const units = user?.ownerId
    ? await prisma.unit.findMany({
        where: { ownerId: user.ownerId },
        orderBy: [{ communityId: "asc" }, { floor: "asc" }, { door: "asc" }],
        include: { community: { select: { id: true, name: true } } },
      })
    : [];
  const communities = [
    ...new Map(units.map((u) => [u.community.id, u.community])).values(),
  ];

  const incidents = await prisma.incident.findMany({
    where: filter,
    orderBy: { createdAt: "desc" },
    include: {
      community: { select: { name: true } },
      unit: { select: { floor: true, door: true } },
      _count: { select: { attachments: true } },
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Averías</h1>

      {error && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}
      {sent && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          Avería enviada. Quedará pendiente de revisión hasta que el
          administrador la confirme.
        </p>
      )}

      <form action={reportIncident} className={`${card} grid gap-4 p-6`}>
        <h2 className="font-medium">Comunicar una avería</h2>
        <label className="space-y-1">
          <span className="text-sm">Título</span>
          <input
            name="title"
            required
            minLength={3}
            maxLength={120}
            className={input}
            placeholder="Fuga de agua en el portal"
          />
        </label>
        <label className="space-y-1">
          <span className="text-sm">Ubicación</span>
          <select name="location" required defaultValue="" className={input}>
            <option value="" disabled>
              Elige dónde está la avería
            </option>
            {units.map((u) => (
              <option key={u.id} value={`unit:${u.id}`}>
                Mi piso {u.floor}
                {u.door} · {u.community.name}
              </option>
            ))}
            {communities.map((c) => (
              <option key={c.id} value={`common:${c.id}`}>
                Zona común · {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-sm">Descripción</span>
          <textarea
            name="description"
            required
            minLength={10}
            maxLength={3000}
            rows={4}
            className={input}
            placeholder="Qué ocurre, desde cuándo, si es urgente..."
          />
        </label>
        <div className="space-y-1">
          <span className="text-sm">
            Fotos o documentos (opcional; máx. 4 archivos de 5 MB; JPG, PNG,
            WEBP o PDF)
          </span>
          <FilePicker />
        </div>
        <div>
          <button className={btnPrimary}>Enviar a revisión</button>
        </div>
      </form>

      <section className="space-y-3">
        <h2 className="font-medium">Averías</h2>
        {incidents.length === 0 ? (
          <p className="text-sm text-slate-500">No hay averías para mostrar.</p>
        ) : (
          <div className={`${card} divide-y`}>
            {incidents.map((i) => (
              <Link
                key={i.id}
                href={`/portal/incidents/${i.id}`}
                className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{i.title}</p>
                  <p className="text-sm text-slate-500">
                    {i.community.name} ·{" "}
                    {i.unit
                      ? `Piso ${i.unit.floor}${i.unit.door}`
                      : "Zona común"}{" "}
                    ·{" "}
                    {i.updatedAt.getTime() - i.createdAt.getTime() > 1000
                      ? `modificada ${formatDateTime(i.updatedAt)}`
                      : formatDateTime(i.createdAt)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {i._count.attachments > 0 && (
                    <span className="flex items-center gap-1 text-xs text-slate-500">
                      <Paperclip size={14} />
                      {i._count.attachments}
                    </span>
                  )}
                  <StatusBadge status={i.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
