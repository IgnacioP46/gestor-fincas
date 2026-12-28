// Agenda general: buscador único + filtros por categoría y comunidad.
import Link from "next/link";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { card, input, btnPrimary, btnSecondary } from "@/components/ui";
import {
  AGENDA_CATEGORIES,
  categoryRank,
  searchTerms,
  telHref,
} from "@/lib/agenda-labels";
import { contactWhere, getViewer } from "@/lib/agenda";
import AgendaList from "./AgendaList";

const LIMIT = 300;

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; categoria?: string; comunidad?: string }>;
}) {
  await requireAdminOrRedirect();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const categoria = (AGENDA_CATEGORIES as readonly string[]).includes(
    sp.categoria ?? "",
  )
    ? sp.categoria!
    : "";
  const comunidad = sp.comunidad ?? "";
  const viewer = await getViewer();

  const [contacts, counts, communities, total] = await Promise.all([
    prisma.contact.findMany({
      where: contactWhere({
        q,
        category: categoria,
        communityId: comunidad,
        viewer,
      }),
      orderBy: { name: "asc" },
      take: LIMIT,
      include: { community: { select: { id: true, name: true } } },
    }),
    // Contadores por categoría (con la búsqueda y la comunidad aplicadas, sin el filtro de categoría)
    prisma.contact.groupBy({
      by: ["category"],
      where: contactWhere({ q, communityId: comunidad, viewer }),
      _count: { _all: true },
    }),
    prisma.community.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.contact.count({ where: contactWhere({ viewer }) }),
  ]);

  // Proveedores que coinciden (solo con texto, sin filtros): enlazan a su ficha
  const textTerms = searchTerms(q).filter((t) => !/^\d+$/.test(t.raw));
  const suppliers =
    textTerms.length > 0 && !categoria && !comunidad
      ? await prisma.supplier.findMany({
          where: {
            AND: textTerms.map((t) => ({
              OR: [
                { name: { contains: t.raw, mode: "insensitive" as const } },
                { activity: { contains: t.raw, mode: "insensitive" as const } },
                {
                  agentName: { contains: t.raw, mode: "insensitive" as const },
                },
              ],
            })),
          },
          orderBy: { name: "asc" },
          take: 20,
          select: {
            id: true,
            name: true,
            activity: true,
            agentName: true,
            phones: true,
            emails: true,
          },
        })
      : [];

  const items = contacts.map((c) => ({
    id: c.id,
    name: c.name,
    person: c.person,
    category: c.category,
    phones: c.phones,
    emails: c.emails,
    address: c.address,
    reference: c.reference,
    notes: c.notes,
    isPrivate: c.isPrivate,
    hasSecret: !!c.secretEnc,
    community: c.community,
  }));

  // Enlaces de los filtros de categoría (conservan búsqueda y comunidad)
  const href = (cat: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (comunidad) p.set("comunidad", comunidad);
    if (cat) p.set("categoria", cat);
    const s = p.toString();
    return `/admin/agenda${s ? `?${s}` : ""}`;
  };
  const countSum = counts.reduce((n, c) => n + c._count._all, 0);
  const filtering = q || categoria || comunidad;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Agenda</h1>
          <p className="text-sm text-slate-500">{total} contactos</p>
        </div>
        <Link href="/admin/agenda/new" className={btnPrimary}>
          Nuevo contacto
        </Link>
      </div>

      {/* Buscador */}
      <form className={`${card} grid gap-3 p-4 sm:grid-cols-4`}>
        <input
          name="q"
          defaultValue={q}
          autoFocus
          placeholder="Buscar: nombre, teléfono, correo, comunidad, nº de cliente…"
          className={`${input} sm:col-span-2`}
        />
        <select name="comunidad" defaultValue={comunidad} className={input}>
          <option value="">Todas las comunidades</option>
          <option value="none">Solo generales</option>
          {communities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          {categoria && (
            <input type="hidden" name="categoria" value={categoria} />
          )}
          <button className={btnPrimary}>Buscar</button>
          {filtering && (
            <Link href="/admin/agenda" className={btnSecondary}>
              Limpiar
            </Link>
          )}
        </div>
      </form>

      {/* Categorías con contador */}
      <div className="flex flex-wrap gap-2 text-sm">
        <Link
          href={href("")}
          className={`rounded-full border px-3 py-1 ${!categoria ? "border-indigo-500 bg-indigo-50" : "border-slate-300 hover:bg-slate-50"}`}
        >
          Todas ({countSum})
        </Link>
        {[...counts]
          .sort((a, b) => categoryRank(a.category) - categoryRank(b.category))
          .map((c) => (
            <Link
              key={c.category}
              href={href(c.category)}
              className={`rounded-full border px-3 py-1 ${categoria === c.category ? "border-indigo-500 bg-indigo-50" : "border-slate-300 hover:bg-slate-50"}`}
            >
              {c.category} ({c._count._all})
            </Link>
          ))}
      </div>

      {/* Proveedores que coinciden */}
      {suppliers.length > 0 && (
        <section className={`${card} space-y-2 p-4 text-sm`}>
          <h2 className="font-medium">
            Proveedores que coinciden ({suppliers.length})
          </h2>
          <ul className="divide-y">
            {suppliers.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <span>
                  <Link
                    href={`/admin/suppliers/${s.id}`}
                    className="font-medium underline"
                  >
                    {s.name}
                  </Link>
                  <span className="text-slate-500">
                    {" "}
                    · {s.activity}
                    {s.agentName ? ` · ${s.agentName}` : ""}
                  </span>
                </span>
                <span className="flex flex-wrap gap-x-3">
                  {s.phones.map((p) => {
                    const h = telHref(p);
                    return h ? (
                      <a key={p} href={h} className="underline">
                        {p}
                      </a>
                    ) : (
                      <span key={p}>{p}</span>
                    );
                  })}
                  {s.emails.map((e) => (
                    <a key={e} href={`mailto:${e}`} className="underline">
                      {e}
                    </a>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {items.length === 0 ? (
        <p className="text-sm text-slate-500">
          {filtering
            ? "No hay contactos con ese filtro."
            : "Todavía no hay contactos en la agenda."}
        </p>
      ) : (
        <>
          {contacts.length === LIMIT && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              Se muestran los primeros {LIMIT}. Afina la búsqueda para ver el
              resto.
            </p>
          )}
          <AgendaList items={items} showCommunity />
        </>
      )}
    </div>
  );
}
