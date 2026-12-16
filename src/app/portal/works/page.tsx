// Obras vistas por el propietario: SOLO título y estado de las obras visibles de su comunidad.
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ownerWorkCommunityIds } from "@/lib/works";
import { getOwnerScope } from "@/lib/surveys";
import { getSeenAt } from "@/lib/portal-news";
import { card } from "@/components/ui";
import { WORK_STATUS_LABELS, WORK_STATUS_PILL } from "@/lib/work-labels";
import SeenTracker from "../SeenTracker";
import NewBadge from "../NewBadge";

export default async function PortalWorksPage() {
  const session = await auth();
  if (!session) redirect("/login");

  const communityIds = await ownerWorkCommunityIds(session.user.id);

  // Última visita a esta sección (para marcar las obras nuevas)
  const scope = await getOwnerScope();
  const seenAt = scope ? await getSeenAt(scope.ownerId, "works") : null;

  // select: solo se piden estos campos; color, proveedor, importe, notas y documentos nunca llegan aquí
  const works = communityIds
    ? await prisma.work.findMany({
        where: { communityId: { in: communityIds }, visibleToOwners: true },
        select: {
          id: true,
          title: true,
          status: true,
          createdAt: true,
          community: { select: { name: true } },
        },
        orderBy: [{ status: "asc" }, { createdAt: "desc" }], // las finalizadas al final
      })
    : [];
  const severalCommunities =
    new Set(works.map((w) => w.community.name)).size > 1;

  return (
    <div className="space-y-4">
      {/* Una sola vez, fuera de la lista: marca la sección como vista */}
      <SeenTracker section="works" />

      <h1 className="text-2xl font-semibold">Obras</h1>
      {works.length === 0 ? (
        <p className="text-sm text-slate-500">No hay obras que mostrar.</p>
      ) : (
        <div className={`${card} divide-y`}>
          {works.map((w) => (
            <div
              key={w.id}
              className="flex items-center justify-between gap-4 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-medium">
                  <span className="truncate">{w.title}</span>
                  <NewBadge isNew={!!seenAt && w.createdAt > seenAt} />
                </p>
                {severalCommunities && (
                  <p className="text-sm text-slate-500">{w.community.name}</p>
                )}
              </div>
              <span
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${WORK_STATUS_PILL[w.status]}`}
              >
                {WORK_STATUS_LABELS[w.status]}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}