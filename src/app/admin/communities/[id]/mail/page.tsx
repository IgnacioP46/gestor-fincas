import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import MailForm from "./MailForm";

// Un envío a muchos vecinos puede tardar
export const maxDuration = 300;

export default async function MailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminOrRedirect();
  const { id } = await params;

  const community = await prisma.community.findUnique({
    where: { id },
    select: { id: true, name: true },
  });
  if (!community) notFound();

  const units = await prisma.unit.findMany({
    where: { communityId: id, ownerId: { not: null } },
    orderBy: [{ floor: "asc" }, { door: "asc" }],
    select: {
      floor: true,
      door: true,
      owner: {
        select: { id: true, firstName: true, lastName: true, email: true },
      },
    },
  });

  // Un propietario con varios pisos aparece una sola vez
  const map = new Map<
    string,
    { id: string; name: string; flats: string[]; email: string | null }
  >();
  for (const u of units) {
    if (!u.owner) continue;
    const flat = `${u.floor}${u.door}`;
    const cur = map.get(u.owner.id);
    if (cur) cur.flats.push(flat);
    else
      map.set(u.owner.id, {
        id: u.owner.id,
        name: `${u.owner.firstName} ${u.owner.lastName}`,
        flats: [flat],
        email: u.owner.email?.trim() || null,
      });
  }
  const recipients = [...map.values()].map((r) => ({
    id: r.id,
    name: r.name,
    flats: r.flats.join(", "),
    hasEmail: !!r.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email),
  }));

  return (
    <div className="max-w-3xl space-y-4">
      <Link
        href={`/admin/communities/${community.id}`}
        className="text-sm text-indigo-600 hover:underline"
      >
        ← {community.name}
      </Link>
      <h1 className="text-xl font-semibold">
        Enviar correo a los propietarios
      </h1>
      <MailForm communityId={community.id} recipients={recipients} />
    </div>
  );
}
