import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/admin-auth";
import { hashPassword } from "@/lib/user-auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Admin: Passwort eines Nutzerkontos neu setzen. Das Passwort wird weder gespeichert noch protokolliert (nur der Hash). */
export async function POST(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Not signed in." }, { status: 401 });
  const b = await req.json().catch(() => null);
  const email = String(b?.email ?? "").trim().toLowerCase();
  const password = String(b?.password ?? "");
  if (!email) return Response.json({ error: "Please enter the email address." }, { status: 400 });
  if (password.length < 10 || password.length > 200) return Response.json({ error: "The password needs at least 10 characters." }, { status: 400 });
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) return Response.json({ error: "No account with this email address." }, { status: 404 });
  const passwordHash = await hashPassword(password);
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
    prisma.passwordReset.deleteMany({ where: { userId: user.id } }),
  ]);
  return Response.json({ ok: true });
}
