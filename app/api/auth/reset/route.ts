import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimited } from "@/lib/rate-limit";
import { hashPassword, setUserSession, userAuthEnabled } from "@/lib/user-auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!userAuthEnabled()) return Response.json({ error: "Login is not available yet." }, { status: 503 });
  if (rateLimited("reset:" + clientIp(req), 10)) return Response.json({ error: "Too many attempts. Please try again later." }, { status: 429 });
  const body = await req.json().catch(() => null);
  const token = String(body?.token ?? "");
  const password = String(body?.password ?? "");
  if (password.length < 10 || password.length > 200) return Response.json({ error: "The password needs at least 10 characters." }, { status: 400 });
  const row = /^[0-9a-f]{64}$/.test(token)
    ? await prisma.passwordReset.findUnique({ where: { tokenHash: createHash("sha256").update(token).digest("hex") } })
    : null;
  if (!row || row.expiresAt < new Date()) return Response.json({ error: "This link is invalid or has expired. Please request a new one." }, { status: 400 });
  const passwordHash = await hashPassword(password);
  await prisma.$transaction([
    prisma.user.update({ where: { id: row.userId }, data: { passwordHash } }),
    prisma.passwordReset.deleteMany({ where: { userId: row.userId } }),
  ]);
  await setUserSession(row.userId);
  return Response.json({ ok: true });
}
