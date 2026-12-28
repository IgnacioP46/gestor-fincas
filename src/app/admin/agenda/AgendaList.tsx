// Lista de contactos agrupada por categoría (la usan la agenda general y la de cada comunidad).
import Link from "next/link";
import { Lock, KeyRound } from "lucide-react";
import { card } from "@/components/ui";
import { categoryRank, telHref } from "@/lib/agenda-labels";

export type AgendaItem = {
  id: string;
  name: string;
  person: string | null;
  category: string;
  phones: string[];
  emails: string[];
  address: string | null;
  reference: string | null;
  notes: string | null;
  isPrivate: boolean;
  hasSecret: boolean;
  community: { id: string; name: string } | null;
};

export default function AgendaList({
  items,
  showCommunity,
}: {
  items: AgendaItem[];
  showCommunity: boolean;
}) {
  // Agrupar por categoría en el orden de la agenda
  const groups = new Map<string, AgendaItem[]>();
  for (const c of [...items].sort(
    (a, b) =>
      categoryRank(a.category) - categoryRank(b.category) ||
      a.name.localeCompare(b.name, "es"),
  )) {
    if (!groups.has(c.category)) groups.set(c.category, []);
    groups.get(c.category)!.push(c);
  }

  return (
    <div className="space-y-6">
      {[...groups].map(([category, list]) => (
        <section key={category} className="space-y-2">
          <h2 className="text-sm font-semibold text-slate-600">
            {category} ({list.length})
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {list.map((c) => (
              <div key={c.id} className={`${card} space-y-1 p-4 text-sm`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-base font-medium">{c.name}</p>
                    {c.person && <p className="text-slate-600">{c.person}</p>}
                  </div>
                  <div className="flex flex-wrap gap-1 text-xs">
                    {showCommunity && c.community && (
                      <Link
                        href={`/admin/communities/${c.community.id}/agenda`}
                        className="rounded-full bg-indigo-50 px-2 py-1 text-indigo-700 hover:underline"
                      >
                        {c.community.name}
                      </Link>
                    )}
                    {showCommunity && !c.community && (
                      <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-600">
                        General
                      </span>
                    )}
                    {c.isPrivate && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-amber-800">
                        <Lock size={12} /> Privado
                      </span>
                    )}
                    {c.hasSecret && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-slate-600">
                        <KeyRound size={12} /> Datos reservados
                      </span>
                    )}
                  </div>
                </div>

                {c.phones.length > 0 && (
                  <p className="flex flex-col gap-0.5">
                    {c.phones.map((p, i) => {
                      const href = telHref(p);
                      return href ? (
                        <a key={i} href={href} className="underline">
                          {p}
                        </a>
                      ) : (
                        <span key={i}>{p}</span>
                      );
                    })}
                  </p>
                )}
                {c.emails.length > 0 && (
                  <p className="flex flex-wrap gap-x-4">
                    {c.emails.map((e) => (
                      <a key={e} href={`mailto:${e}`} className="underline">
                        {e}
                      </a>
                    ))}
                  </p>
                )}
                {c.reference && (
                  <p className="text-slate-600">Nº / ref.: {c.reference}</p>
                )}
                {c.address && <p className="text-slate-500">{c.address}</p>}
                {c.notes && (
                  <p className="whitespace-pre-line text-slate-500">
                    {c.notes}
                  </p>
                )}
                <Link
                  href={`/admin/agenda/${c.id}`}
                  className="inline-block pt-1 text-indigo-600 hover:underline"
                >
                  Ver / editar
                </Link>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
