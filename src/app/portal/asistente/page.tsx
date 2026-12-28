import { redirect } from "next/navigation";
import { auth } from "@/auth";
import OwnerAsk from "./OwnerAsk";

export default async function AsistentePage() {
  const session = await auth();
  if (!session) redirect("/login");
  if (session.user.role === "ADMIN") redirect("/admin/ai");

  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-xl font-semibold">Asistente</h1>
      <p className="text-sm text-gray-600">
        Pregunta sobre las actas, cuentas y documentos de tu comunidad que
        tienes disponibles en el portal. Las respuestas son automáticas y
        orientativas: no sustituyen a la administración.
      </p>
      <OwnerAsk />
    </div>
  );
}
