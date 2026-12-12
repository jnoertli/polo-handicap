import { timingSafeEqual } from "node:crypto";
import { runSourceChecks } from "@/lib/check-sources";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 900;

/** Wöchentlicher Aufruf (Railway Cron): POST mit Header „Authorization: Bearer <CRON_SECRET>“. */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  const a = Buffer.from(got), b = Buffer.from(secret);
  if (secret.length < 16 || a.length !== b.length || !timingSafeEqual(a, b)) return Response.json({ error: "Unauthorized." }, { status: 401 });
  const results = await runSourceChecks();
  return Response.json({ checked: results.length, changed: results.filter((r) => r.status === "changed").map((r) => r.fipName), errors: results.filter((r) => r.status === "error").length });
}
