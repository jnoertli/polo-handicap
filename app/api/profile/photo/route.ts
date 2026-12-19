import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/user-auth";

export const dynamic = "force-dynamic";

const MAX_BYTES = 200 * 1024;

/** Profilbild speichern: Rohdaten eines JPEG (im Browser verkleinert), max. 200 KB. */
export async function PUT(req: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please log in." }, { status: 401 });
  const profile = await prisma.profile.findUnique({ where: { userId: user.id }, select: { id: true, photoVersion: true } });
  if (!profile) return Response.json({ error: "Please save your profile first." }, { status: 400 });
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length < 100 || buf.length > MAX_BYTES) return Response.json({ error: "The picture is too large. Please choose a smaller one." }, { status: 400 });
  if (!(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) return Response.json({ error: "Only JPEG pictures are accepted." }, { status: 400 });
  const data = new Uint8Array(buf);
  await prisma.$transaction([
    prisma.profilePhoto.upsert({ where: { profileId: profile.id }, create: { profileId: profile.id, data }, update: { data } }),
    prisma.profile.update({ where: { id: profile.id }, data: { photoVersion: (profile.photoVersion ?? 0) + 1 } }),
  ]);
  return Response.json({ ok: true });
}

export async function DELETE() {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please log in." }, { status: 401 });
  const profile = await prisma.profile.findUnique({ where: { userId: user.id }, select: { id: true } });
  if (profile) {
    await prisma.profilePhoto.deleteMany({ where: { profileId: profile.id } });
    await prisma.profile.update({ where: { id: profile.id }, data: { photoVersion: null } });
  }
  return Response.json({ ok: true });
}
