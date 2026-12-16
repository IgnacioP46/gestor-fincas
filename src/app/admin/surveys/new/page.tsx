import Link from "next/link";
import { requireAdminOrRedirect } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { todayKey } from "@/lib/surveys";
import SurveyForm from "../SurveyForm";
import { createSurvey } from "../actions";

export default async function NewSurveyPage({
  searchParams,
}: {
  searchParams: Promise<{ communityId?: string }>;
}) {
  await requireAdminOrRedirect();
  const sp = await searchParams;
  const communities = await prisma.community.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return (
    <div className="space-y-4">
      <Link
        href="/admin/surveys"
        className="text-sm text-indigo-600 hover:underline"
      >
        ← Consultas
      </Link>
      <h1 className="text-2xl font-semibold">Nueva consulta</h1>
      <SurveyForm
        action={createSurvey}
        communities={communities}
        heading="Datos de la consulta"
        submitLabel="Crear consulta"
        defaults={{
          title: "",
          description: "",
          communityId: sp.communityId ?? "",
          publishAt: todayKey(),
          endsAt: "",
          anonymous: false,
          questions: [
            { text: "", type: "SINGLE", required: true, options: [] },
          ],
        }}
      />
    </div>
  );
}
