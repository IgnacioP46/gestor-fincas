// src/lib/work-accounts.ts
// Datos de las cuentas de una obra (los usan la descarga en PDF y en Excel).
import { prisma } from "@/lib/prisma";

export type WorkAccounts = NonNullable<
  Awaited<ReturnType<typeof loadWorkAccounts>>
>;

export async function loadWorkAccounts(id: string) {
  const work = await prisma.work.findUnique({
    where: { id },
    select: {
      title: true,
      amountCents: true,
      community: { select: { name: true } },
      payments: { orderBy: [{ date: "asc" }, { createdAt: "asc" }] },
      workNotes: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!work) return null;

  const budget = work.amountCents; // null = sin presupuesto

  // Lo que queda por pagar tras cada pago, en orden de fecha
  let acc = 0;
  const rows = work.payments.map((p) => {
    acc += p.amountCents;
    return {
      date: p.date,
      concept: p.concept,
      amountCents: p.amountCents,
      leftCents: budget == null ? null : budget - acc,
    };
  });

  return {
    title: work.title,
    community: work.community.name,
    budget,
    paid: acc,
    remaining: budget == null ? null : budget - acc,
    rows,
    notes: work.workNotes.map((n) => ({
      text: n.text,
      author: n.authorEmail,
      createdAt: n.createdAt,
    })),
  };
}

/** Nombre de fichero seguro a partir del título de la obra. */
export function fileSlug(title: string) {
  return (
    title
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "obra"
  );
}
