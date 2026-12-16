// Listado de obras de administración, con filtros por vista, color y comunidad.
import Link from "next/link";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { card, btnPrimary } from "@/components/ui";
import {
  WORK_FLAGS,
  WORK_FLAG_LABELS,
  WORK_FLAG_DOT,
  WORK_FLAG_PRIORITY,
  WORK_STATUS_LABELS,
  WORK_STATUS_PILL,
  formatEuros,
  type WorkFlagKey,
} from "@/lib/work-labels";

const VIEWS = {
  active: "Activas",
  finished: "Finalizadas",
  all: "Todas",
} as const;

export default async function WorksPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; flag?: string; communityId?: string }>;
}) {
  await requireAdminOrRedirect();
  const sp = await searchParams;
  const view = sp.view === "finished" || sp.view === "all" ? sp.view : "active";
  const flag = (WORK_FLAGS as readonly string[]).includes(sp.flag ?? "")
    ? (sp.flag as WorkFlagKey)
    : undefined;
  const community = sp.communityId
    ? await prisma.community.findUnique({
        where: { id: sp.communityId },
        select: { id: true, name: true },
      })
    : null;

  const works = await prisma.work.findMany({
    where: {
      ...(community ? { communityId: community.id } : {}),
      ...(flag ? { flag } : {}),
      ...(view === "finished"
        ? { status: "FINISHED" }
        : view === "active"
          ? { status: { not: "FINISHED" } }
          : {}),
    },
    include: {
      community: { select: { name: true } },
      supplier: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  // Las más urgentes primero (rojo, morado, amarillo...)
  works.sort((a, b) => WORK_FLAG_PRIORITY[a.flag] - WORK_FLAG_PRIORITY[b.flag]);

  // Enlaces de filtro que conservan los demás filtros
  const href = (over: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    const cur: Record<string, string | undefined> = {
      view: sp.view,
      flag: sp.flag,
      communityId: sp.communityId,
      ...over,
    };
    for (const [k, val] of Object.entries(cur)) if (val) q.set(k, val);
    const s = q.toString();
    return `/admin/works${s ? `?${s}` : ""}`;
  };
  const chip = (on: boolean) =>
    `rounded-full border px-3 py-1 text-sm ${on ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">
            Obras{community ? ` · ${community.name}` : ""}
          </h1>
          {community && (
            <Link
              href="/admin/works"
              className="text-sm text-indigo-600 hover:underline"
            >
              Ver todas las comunidades
            </Link>
          )}
        </div>
        <Link
          href={`/admin/works/new${community ? `?communityId=${community.id}` : ""}`}
          className={btnPrimary}
        >
          Nueva obra
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((k) => (
          <Link
            key={k}
            href={href({ view: k === "active" ? undefined : k })}
            className={chip(view === k)}
          >
            {VIEWS[k]}
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href={href({ flag: undefined })} className={chip(!flag)}>
          Todos los colores
        </Link>
        {WORK_FLAGS.map((f) => (
          <Link
            key={f}
            href={href({ flag: f })}
            className={`${chip(flag === f)} flex items-center gap-2`}
          >
            <span
              className={`inline-block h-3 w-3 rounded-full ${WORK_FLAG_DOT[f]}`}
            />
            {WORK_FLAG_LABELS[f].split(" · ")[1]}
          </Link>
        ))}
      </div>

      {works.length === 0 ? (
        <p className="text-sm text-slate-500">No hay obras en esta vista.</p>
      ) : (
        <div className={`${card} divide-y`}>
          {works.map((w) => (
            <Link
              key={w.id}
              href={`/admin/works/${w.id}`}
              className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`inline-block h-4 w-4 shrink-0 rounded-full ${WORK_FLAG_DOT[w.flag]}`}
                  title={WORK_FLAG_LABELS[w.flag]}
                />
                <div className="min-w-0">
                  <p className="truncate font-medium">{w.title}</p>
                  <p className="truncate text-sm text-slate-500">
                    {w.community.name}
                    {w.supplier && ` · ${w.supplier.name}`}
                    {w.amountCents != null &&
                      ` · ${formatEuros(w.amountCents)}`}
                  </p>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${WORK_STATUS_PILL[w.status]}`}
              >
                {WORK_STATUS_LABELS[w.status]}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
