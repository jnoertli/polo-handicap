import { isAdmin } from "@/lib/admin-auth";
import { approvePending, rejectPending } from "@/lib/pending";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Not signed in." }, { status: 401 });
  const b = (await req.json().catch(() => null)) as { id?: number; action?: string; reason?: string } | null;
  if (!b || typeof b.id !== "number") return Response.json({ error: "Invalid request." }, { status: 400 });
  try {
    if (b.action === "approve") return Response.json({ ok: true, result: await approvePending(b.id) });
    if (b.action === "reject") { await rejectPending(b.id, b.reason); return Response.json({ ok: true }); }
    return Response.json({ error: "Unknown action." }, { status: 400 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Failed." }, { status: 422 });
  }
}
