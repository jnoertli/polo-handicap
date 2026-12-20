import { isAdmin } from "@/lib/admin-auth";
import { deletePlayer, splitPlayer, undoMerge } from "@/lib/merge";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Not signed in." }, { status: 401 });
  const b = await req.json().catch(() => null);
  try {
    if (b?.action === "undo" && Number.isInteger(b.logId)) return Response.json({ ok: true, ...(await undoMerge(prisma, b.logId)) });
    if (b?.action === "delete" && Number.isInteger(b.playerId) && b.confirm === "DELETE") return Response.json({ ok: true, ...(await deletePlayer(prisma, b.playerId)) });
    if (b?.action === "split" && Number.isInteger(b.playerId) && Array.isArray(b.handicapIds))
      return Response.json({ ok: true, ...(await splitPlayer(prisma, { playerId: b.playerId, handicapIds: b.handicapIds.filter(Number.isInteger), firstName: String(b.firstName ?? ""), lastName: String(b.lastName ?? "") })) });
    return Response.json({ error: "Invalid request." }, { status: 400 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Failed." }, { status: 422 });
  }
}
