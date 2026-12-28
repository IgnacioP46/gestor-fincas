// src/lib/agenda.ts
// Parte de servidor de la agenda: quién ve qué y cómo se construye la búsqueda.
import type { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { searchTerms } from "./agenda-labels";

export type Viewer = { userId: string; isSuper: boolean };

/** Quién está mirando la agenda y si es super admin (los de SUPER_ADMIN_EMAILS). */
export async function getViewer(): Promise<Viewer> {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase() ?? "";
  const supers = (process.env.SUPER_ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return { userId: session?.user?.id ?? "", isSuper: supers.includes(email) };
}

/** Los contactos privados solo los ven quien los creó y los super admin. */
export function visibleWhere(v: Viewer): Prisma.ContactWhereInput {
  return v.isSuper
    ? {}
    : { OR: [{ isPrivate: false }, { createdById: v.userId }] };
}

/** Filtro completo de búsqueda. communityId: "" = todas, "none" = solo generales, o el id de una comunidad. */
export function contactWhere(o: {
  q?: string;
  category?: string;
  communityId?: string;
  viewer: Viewer;
}): Prisma.ContactWhereInput {
  const and: Prisma.ContactWhereInput[] = [visibleWhere(o.viewer)];
  if (o.category) and.push({ category: o.category });
  if (o.communityId === "none") and.push({ communityId: null });
  else if (o.communityId) and.push({ communityId: o.communityId });
  for (const t of searchTerms(o.q ?? "")) {
    and.push({
      OR: [
        { searchText: { contains: t.norm, mode: "insensitive" } },
        { community: { name: { contains: t.raw, mode: "insensitive" } } },
      ],
    });
  }
  return { AND: and };
}
