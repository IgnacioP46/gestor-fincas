import { prisma } from "@/lib/prisma";
import AskForm from "./AskForm";

export default async function AiPage() {
  const communities = await prisma.community.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return (
    <div className="space-y-4 max-w-3xl">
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
        <AskForm communities={communities} />
      )}
    </div>
  );
}
