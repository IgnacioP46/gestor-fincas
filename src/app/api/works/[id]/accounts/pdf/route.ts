// Descarga de las cuentas de una obra en PDF: solo administradores.
import { requireAdmin } from "@/lib/guards";
import { loadWorkAccounts, fileSlug } from "@/lib/work-accounts";
import { buildWorkAccountsPdf } from "@/lib/work-pdf";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
  } catch {
    return new Response("No autorizado", { status: 401 });
  }

  const { id } = await ctx.params;
  const data = await loadWorkAccounts(id);
  if (!data) return new Response("No encontrado", { status: 404 });

  const bytes = await buildWorkAccountsPdf(data);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Cuentas-${fileSlug(data.title)}.pdf"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
