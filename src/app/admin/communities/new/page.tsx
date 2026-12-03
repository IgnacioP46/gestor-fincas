import Link from "next/link";
import CommunityForm from "../CommunityForm";
import { createCommunity } from "../actions";

export default async function NewCommunityPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <div className="space-y-4">
      <Link href="/admin/communities" className="text-sm underline">
        ← Volver
      </Link>
      <h1 className="text-xl font-semibold">Nueva comunidad</h1>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <CommunityForm action={createCommunity} submitLabel="Crear comunidad" />
    </div>
  );
}
