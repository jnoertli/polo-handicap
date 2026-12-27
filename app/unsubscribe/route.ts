import { prisma } from "@/lib/prisma";
import { verifyToken } from "@/lib/user-auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Abmelde-Link aus den Mails (signiert, ohne Login): schaltet die E-Mail-Zusammenfassung aus. Folgen bleiben. */
export async function GET(req: Request) {
  const id = verifyToken("unsub", new URL(req.url).searchParams.get("t") ?? "");
  const page = (msg: string, status = 200) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HandicAPP</title><body style="font-family:system-ui;max-width:32rem;margin:4rem auto;padding:0 1rem;color:#334155"><h1 style="font-size:1.4rem">${msg}</h1><p><a href="/following" style="color:#cc4600">Back to HandicAPP</a></p></body>`, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  if (!id) return page("This link is not valid.", 400);
  await prisma.user.updateMany({ where: { id }, data: { notifyChanges: false } });
  return page("You will no longer get change emails. The players you follow stay on your list.");
}
