import { prisma } from "@/lib/prisma";
import { parseProfile } from "@/lib/profile";
import { getUser } from "@/lib/user-auth";

export const dynamic = "force-dynamic";

export async function PUT(req: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please log in." }, { status: 401 });
  const r = parseProfile(await req.json().catch(() => null));
  if ("error" in r) return Response.json({ error: r.error }, { status: 400 });
  const profile = await prisma.profile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...r.data }, update: r.data });
  return Response.json({ ok: true, id: profile.id });
}
