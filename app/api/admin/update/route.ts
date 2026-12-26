import { isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { applyQuickUpdate, undoQuickUpdate } from "@/lib/quick-update";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Not signed in." }, { status: 401 });
  const b = await req.json().catch(() => null);
  try {
    if (b?.action === "undo" && Number.isInteger(b.listId) && Number.isInteger(b.playerId)) return Response.json({ ok: true, ...(await undoQuickUpdate(prisma, b.listId, b.playerId)) });
    if (b?.action === "apply" && Number.isInteger(b.playerId) && Number.isInteger(b.committeeId))
      return Response.json({ ok: true, ...(await applyQuickUpdate(prisma, {
        playerId: b.playerId, committeeId: b.committeeId, category: b.category, value: Number(b.value), temporary: !!b.temporary,
        validFrom: String(b.validFrom ?? ""), source: String(b.source ?? ""),
      })) });
    return Response.json({ error: "Invalid request." }, { status: 400 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Failed." }, { status: 422 });
  }
}
