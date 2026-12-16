import Link from "next/link";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import WorkForm from "../WorkForm";
import { createWork } from "../actions";

export default async function NewWorkPage({
  searchParams,
}: {
  searchParams: Promise<{ communityId?: string }>;
}) {
  await requireAdminOrRedirect();
  const sp = await searchParams;

  const [communities, suppliers] = await Promise.all([
    prisma.community.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.supplier.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        activity: true,
        communities: { select: { communityId: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-4">
      <Link
        href="/admin/works"
        className="text-sm text-indigo-600 hover:underline"
      >
        ← Obras
      </Link>
      <h1 className="text-2xl font-semibold">Nueva obra</h1>
      <WorkForm
        action={createWork}
        heading="Datos de la obra"
        withFiles
        submitLabel="Crear obra"
        communities={communities}
        suppliers={suppliers.map((s) => ({
          id: s.id,
          name: s.name,
          activity: s.activity,
          communityIds: s.communities.map((c) => c.communityId),
        }))}
        defaults={{
          communityId: communities.some((c) => c.id === sp.communityId)
            ? sp.communityId!
            : "",
          title: "",
          flag: "NONE",
          status: "PENDING_EXECUTION",
          summary: "",
          supplierId: "",
          amount: "",
          notes: "",
          visibleToOwners: true,
        }}
      />
    </div>
  );
}
