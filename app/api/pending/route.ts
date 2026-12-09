import { timingSafeEqual } from "node:crypto";
import { submitPending } from "@/lib/pending";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Liste in den Wartebereich einreichen (z. B. Scout-Agent). Header: Authorization: Bearer <CRON_SECRET>.
 * JSON: { committeeId, validFrom, sourceFile, sourceUrl?, note?, csv, origin? }. Importiert nichts, erst die Freigabe im Admin tut das.
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  const a = Buffer.from(got), b = Buffer.from(secret);
  if (secret.length < 16 || a.length !== b.length || !timingSafeEqual(a, b)) return Response.json({ error: "Unauthorized." }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body.csv !== "string" || typeof body.committeeId !== "number") return Response.json({ error: "Invalid request." }, { status: 400 });
  if (body.csv.length > 5 * 1024 * 1024) return Response.json({ error: "CSV larger than 5 MB." }, { status: 413 });
  try {
    return Response.json(await submitPending({ ...body, sourceFile: String(body.sourceFile ?? ""), validFrom: String(body.validFrom ?? "") }));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Failed." }, { status: 422 });
  }
}
