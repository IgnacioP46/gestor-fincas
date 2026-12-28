// Ficha de un contacto: editar, ver los datos reservados y borrar.
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/crypto";
import ConfirmButton from "@/components/ConfirmButton";
import { card, btnDanger } from "@/components/ui";
import { getViewer, visibleWhere } from "@/lib/agenda";
import ContactForm from "../ContactForm";
import { updateContact, deleteContact } from "../actions";

export default async function ContactPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminOrRedirect();
  const { id } = await params;
  const viewer = await getViewer();

  // Un contacto privado de otra persona se comporta como si no existiera
  const c = await prisma.contact.findFirst({
    where: { AND: [{ id }, visibleWhere(viewer)] },
  });
  if (!c) notFound();
  const communities = await prisma.community.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  let secret = "";
  if (c.secretEnc) {
    try {
      secret = decrypt(c.secretEnc);
    } catch {
      secret = "";
    }
  }
  const canPrivacy = viewer.isSuper || c.createdById === viewer.userId;
  const back = c.communityId
    ? `/admin/communities/${c.communityId}/agenda`
    : "/admin/agenda";

  return (
    <div className="space-y-4">
      <Link href={back} className="text-sm text-indigo-600 hover:underline">
        ← Agenda
      </Link>
      <h1 className="text-2xl font-semibold">{c.name}</h1>
      <section className={`${card} p-6`}>
        <ContactForm
          action={updateContact.bind(null, c.id)}
          communities={communities}
          submitLabel="Guardar cambios"
          canPrivacy={canPrivacy}
          defaults={{
            category: c.category,
            name: c.name,
            person: c.person ?? "",
            communityId: c.communityId ?? "",
            phones: c.phones.join("\n"),
            emails: c.emails.join("\n"),
            address: c.address ?? "",
            reference: c.reference ?? "",
            notes: c.notes ?? "",
            secret,
            isPrivate: c.isPrivate,
          }}
        />
      </section>
      <form action={deleteContact.bind(null, c.id)}>
        <ConfirmButton
          message="¿Eliminar este contacto? No se puede deshacer."
          className={btnDanger}
        >
          Eliminar contacto
        </ConfirmButton>
      </form>
    </div>
  );
}
