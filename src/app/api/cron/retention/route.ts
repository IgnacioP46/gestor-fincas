// Revisión diaria de caducidades. Se llama con: Authorization: Bearer <CRON_SECRET>
import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { runRetention } from "@/lib/retention";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const given = (req.headers.get("authorization") ?? "").replace(
    /^Bearer\s+/i,
    "",
  );
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  if (!secret || a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "no autorizado" }, { status: 401 });
  }
  return NextResponse.json(await runRetention());
}
