import { adminEnabled, passwordOk, setSession } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

// Einfache Bremse gegen Durchprobieren (pro Serverinstanz).
let failures = 0;
let lockedUntil = 0;

export async function POST(req: Request) {
  if (!adminEnabled()) return Response.json({ error: "disabled" }, { status: 503 });
  if (Date.now() < lockedUntil) return Response.json({ error: "locked" }, { status: 429 });

  const body = await req.json().catch(() => ({}));
  if (typeof body.password === "string" && passwordOk(body.password)) {
    failures = 0;
    await setSession();
    return Response.json({ ok: true });
  }
  if (++failures >= 5) {
    lockedUntil = Date.now() + 60_000;
    failures = 0;
  }
  await new Promise((r) => setTimeout(r, 800));
  return Response.json({ error: "wrong_password" }, { status: 401 });
}
