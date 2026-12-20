import { isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Admin: Listen unwiderruflich löschen. Entfernt die Liste samt allen Handicaps (Kaskade). Optional werden danach die Spieler
 * entfernt, die durch diese Löschung kein einziges Handicap mehr haben (nur solche, die in den gelöschten Listen vorkamen).
 * Das Komitee selbst und seine gespeicherte Spalten-Zuordnung bleiben erhalten.
 */
export async function POST(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Not signed in." }, { status: 401 });
  const b = await req.json().catch(() => null);
  if (b?.confirm !== "DELETE") return Response.json({ error: "Please type DELETE to confirm." }, { status: 400 });
  const removePlayers = b?.removePlayers !== false;

  let listIds: number[] = [];
  if (b?.action === "list" && Number.isInteger(b.id)) listIds = [b.id];
  else if (b?.action === "committee" && Number.isInteger(b.id)) {
    listIds = (await prisma.handicapList.findMany({ where: { committeeId: b.id }, select: { id: true } })).map((l) => l.id);
  } else return Response.json({ error: "Invalid request." }, { status: 400 });
  if (!listIds.length) return Response.json({ error: "Nothing to delete." }, { status: 404 });

  const playerIds = removePlayers
    ? (await prisma.handicap.findMany({ where: { listId: { in: listIds } }, select: { playerId: true }, distinct: ["playerId"] })).map((h) => h.playerId)
    : [];
  const handicaps = await prisma.handicap.count({ where: { listId: { in: listIds } } });
  await prisma.handicapList.deleteMany({ where: { id: { in: listIds } } });
  let players = 0;
  for (let i = 0; i < playerIds.length; i += 5000) {
    const r = await prisma.player.deleteMany({ where: { id: { in: playerIds.slice(i, i + 5000) }, handicaps: { none: {} } } });
    players += r.count;
  }
  return Response.json({ ok: true, lists: listIds.length, handicaps, players });
}
