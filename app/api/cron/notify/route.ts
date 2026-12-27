import { timingSafeEqual } from "node:crypto";
import { runDigests } from "@/lib/follow";
import { appUrl, mailEnabled } from "@/lib/mail";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

/** Täglicher Aufruf (Railway Cron): POST mit „Authorization: Bearer <CRON_SECRET>“. ?dryRun=1 zeigt die Mails nur an (nichts gesendet, nichts gespeichert). */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  const a = Buffer.from(got), b = Buffer.from(secret);
  if (secret.length < 16 || a.length !== b.length || !timingSafeEqual(a, b)) return Response.json({ error: "Unauthorized." }, { status: 401 });
  const dryRun = new URL(req.url).searchParams.get("dryRun") === "1";
  const results = await runDigests({ base: appUrl(req), dryRun, canSend: mailEnabled() });
  return Response.json({ dryRun, mailEnabled: mailEnabled(), digests: results.length, sent: results.filter((r) => r.sent).length, results });
}
