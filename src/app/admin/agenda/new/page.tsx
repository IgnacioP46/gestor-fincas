// Nuevo contacto de la agenda (general o de una comunidad).
import Link from "next/link";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { card } from "@/components/ui";
import ContactForm, { EMPTY_CONTACT } from "../ContactForm";
import { createContact } from "../actions";

export default async function NewContactPage({
  searchParams,
}: {
  searchParams: Promise<{ communityId?: string }>;
}) {
  await requireAdminOrRedirect();
  const sp = await searchParams;
  const communities = await prisma.community.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
  const preset = communities.find((c) => c.id === sp.communityId)?.id ?? "";
  const back = preset ? `/admin/communities/${preset}/agenda` : "/admin/agenda";

  return (
    <div className="space-y-4">
      <Link href={back} className="text-sm text-indigo-600 hover:underline">
        ← Agenda
      </Link>
      <h1 className="text-2xl font-semibold">Nuevo contacto</h1>
      <section className={`${card} p-6`}>
        <ContactForm
          action={createContact}
          defaults={{ ...EMPTY_CONTACT, communityId: preset }}
          communities={communities}
          submitLabel="Guardar contacto"
        />
      </section>
    </div>
  );
}
