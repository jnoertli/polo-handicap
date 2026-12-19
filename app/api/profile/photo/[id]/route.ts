import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/user-auth";

export const dynamic = "force-dynamic";

/** Profilbild ansehen: nur für eingeloggte Nutzer, und nur bei Profilen im Verzeichnis (oder dem eigenen). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return new Response("Not logged in", { status: 401 });
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return new Response("Not found", { status: 404 });
  const p = await prisma.profile.findUnique({ where: { id }, select: { listed: true, userId: true, photo: { select: { data: true } } } });
  if (!p?.photo || (!p.listed && p.userId !== user.id)) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(p.photo.data), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=86400", "x-content-type-options": "nosniff" } });
}
