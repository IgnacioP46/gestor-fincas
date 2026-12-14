// Ruta que lanza el programador diario. Se protege con la clave CRON_SECRET del .env.
import { timingSafeEqual } from "crypto";
import { runInspectionAlerts } from "@/lib/inspection-alerts";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const given = (req.headers.get("authorization") ?? "").replace(
    /^Bearer\s+/i,
    "",
  );
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  // comparación en tiempo constante; sin clave configurada nunca se acepta
  if (!secret || a.length !== b.length || !timingSafeEqual(a, b)) {
    return new Response("No autorizado", { status: 401 });
  }
  return Response.json(await runInspectionAlerts());
}
