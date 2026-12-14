import Link from "next/link";
import { requireAdminOrRedirect } from "@/lib/guards";
import ImportForm from "./ImportForm";

export default async function ImportCommunityPage() {
  await requireAdminOrRedirect();
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Link href="/admin/communities" className="text-sm underline">
        ← Volver a comunidades
      </Link>
      <h1 className="text-xl font-semibold">
        Importar comunidad desde fichero
      </h1>
      <ImportForm />
    </div>
  );
}
