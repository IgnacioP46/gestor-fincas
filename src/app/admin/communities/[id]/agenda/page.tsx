// Agenda de una comunidad: los contactos de esa comunidad, con su buscador.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { card, input, btnPrimary, btnSecondary } from "@/components/ui";
import { AGENDA_CATEGORIES } from "@/lib/agenda-labels";
import { contactWhere, getViewer } from "@/lib/agenda";
import AgendaList from "../../../agenda/AgendaList";

export default async function CommunityAgendaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string; categoria?: string }>;
}) {
  await requireAdminOrRedirect();
  const { id } = await params;
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const categoria = (AGENDA_CATEGORIES as readonly string[]).includes(
    sp.categoria ?? "",
  )
    ? sp.categoria!
    : "";

  const community = await prisma.community.findUnique({
    where: { id },
    select: { id: true, name: true },
  });
  if (!community) notFound();
  const viewer = await getViewer();

  const contacts = await prisma.contact.findMany({
    where: contactWhere({ q, category: categoria, communityId: id, viewer }),
    orderBy: { name: "asc" },
    take: 500,
  });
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
    community: null,
  }));

  return (
    <div className="space-y-4">
      <Link
        href={`/admin/communities/${id}`}
        className="text-sm text-indigo-600 hover:underline"
      >
        ← {community.name}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Agenda de {community.name}</h1>
        <div className="flex gap-2">
          <Link href="/admin/agenda" className={btnSecondary}>
            Agenda general
          </Link>
          <Link
            href={`/admin/agenda/new?communityId=${id}`}
            className={btnPrimary}
          >
            Nuevo contacto
          </Link>
        </div>
      </div>

      <form className={`${card} grid gap-3 p-4 sm:grid-cols-4`}>
        <input
          name="q"
          defaultValue={q}
          placeholder="Buscar en esta comunidad…"
          className={`${input} sm:col-span-2`}
        />
        <select name="categoria" defaultValue={categoria} className={input}>
          <option value="">Todas las categorías</option>
          {AGENDA_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <button className={btnPrimary}>Buscar</button>
          {(q || categoria) && (
            <Link
              href={`/admin/communities/${id}/agenda`}
              className={btnSecondary}
            >
              Limpiar
            </Link>
          )}
        </div>
      </form>

      {items.length === 0 ? (
        <p className="text-sm text-slate-500">
          {q || categoria
            ? "No hay contactos con ese filtro."
            : "Esta comunidad todavía no tiene contactos."}
        </p>
      ) : (
        <AgendaList items={items} showCommunity={false} />
      )}
    </div>
  );
}
