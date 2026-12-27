import { baselineFor, MAX_FOLLOWS } from "@/lib/follow";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimited } from "@/lib/rate-limit";
import { getUser } from "@/lib/user-auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST {playerId} folgen · DELETE {playerId} entfolgen · PATCH {notify: boolean} E-Mail-Zusammenfassung ein/aus (nur mit Zustimmung). */
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please log in." }, { status: 401 });
  if (rateLimited("follow:" + clientIp(req), 60)) return Response.json({ error: "Too many requests." }, { status: 429 });
  const playerId = Number((await req.json().catch(() => null))?.playerId);
  if (!Number.isInteger(playerId)) return Response.json({ error: "Invalid player." }, { status: 400 });
  if (!(await prisma.player.findUnique({ where: { id: playerId }, select: { id: true } }))) return Response.json({ error: "Player not found." }, { status: 404 });
  if (await prisma.playerFollow.findUnique({ where: { userId_playerId: { userId: user.id, playerId } } })) return Response.json({ ok: true });
  if ((await prisma.playerFollow.count({ where: { userId: user.id } })) >= MAX_FOLLOWS) return Response.json({ error: `You can follow up to ${MAX_FOLLOWS} players.` }, { status: 400 });
  await prisma.playerFollow.create({ data: { userId: user.id, playerId, reported: await baselineFor(playerId) } });
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please log in." }, { status: 401 });
  const playerId = Number((await req.json().catch(() => null))?.playerId);
  if (!Number.isInteger(playerId)) return Response.json({ error: "Invalid player." }, { status: 400 });
  await prisma.playerFollow.deleteMany({ where: { userId: user.id, playerId } });
  return Response.json({ ok: true });
}

export async function PATCH(req: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please log in." }, { status: 401 });
  const notify = (await req.json().catch(() => null))?.notify;
  if (typeof notify !== "boolean") return Response.json({ error: "Invalid request." }, { status: 400 });
  await prisma.user.update({ where: { id: user.id }, data: { notifyChanges: notify } });
  return Response.json({ ok: true });
}
