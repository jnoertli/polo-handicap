import { prisma } from "@/lib/prisma";
import { clientIp, rateLimited } from "@/lib/rate-limit";
import { setUserSession, userAuthEnabled, verifyPassword } from "@/lib/user-auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!userAuthEnabled()) return Response.json({ error: "Login is not available yet." }, { status: 503 });
  if (rateLimited("login:" + clientIp(req), 10)) return Response.json({ error: "Too many attempts. Please try again later." }, { status: 429 });
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  const user = email ? await prisma.user.findUnique({ where: { email } }) : null;
  const ok = await verifyPassword(password.slice(0, 200), user?.passwordHash ?? null);
  if (!user || !ok) return Response.json({ error: "Email or password is wrong." }, { status: 401 });
  await setUserSession(user.id);
  return Response.json({ ok: true });
}
