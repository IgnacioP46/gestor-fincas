import { prisma } from "@/lib/prisma";
import { cloudEnabled } from "@/lib/ai/llm";
import AskForm from "./AskForm";
import DraftForm from "./DraftForm";

export default async function AiPage({
  searchParams,
}: {
  searchParams: Promise<{ communityId?: string }>;
}) {
  const { communityId } = await searchParams;
  const communities = await prisma.community.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return (
    <div className="max-w-3xl space-y-8">
      <section className="space-y-4">
        <h1 className="text-xl font-semibold">Asistente de consultas</h1>
        <p className="text-sm text-gray-600">
          Responde usando las actas, estatutos, contratos, leyes y cuentas de la
          comunidad elegida.
        </p>
        {communities.length === 0 ? (
          <p className="text-gray-500">
            Crea una comunidad y sube documentos primero.
          </p>
        ) : (
          <AskForm communities={communities} initialCommunityId={communityId} />
        )}
      </section>

      {communities.length > 0 && (
        <DraftForm
          communities={communities}
          initialCommunityId={communityId}
          cloudAvailable={cloudEnabled()}
        />
      )}
    </div>
  );
}
