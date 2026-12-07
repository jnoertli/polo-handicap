import { prisma } from "@/lib/prisma";
import { clientIp, rateLimited } from "@/lib/rate-limit";
import { EMAIL_RE, hashPassword, setUserSession, userAuthEnabled } from "@/lib/user-auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!userAuthEnabled()) return Response.json({ error: "Registration is not available yet." }, { status: 503 });
  if (rateLimited("reg:" + clientIp(req), 5)) return Response.json({ error: "Too many attempts. Please try again later." }, { status: 429 });
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  if (!EMAIL_RE.test(email) || email.length > 200) return Response.json({ error: "Please enter a valid email address." }, { status: 400 });
  if (password.length < 10 || password.length > 200) return Response.json({ error: "The password needs at least 10 characters." }, { status: 400 });
  if (!body?.accept) return Response.json({ error: "Please accept the privacy notice." }, { status: 400 });
  if (await prisma.user.findUnique({ where: { email } })) return Response.json({ error: "This email is already registered. Please log in." }, { status: 409 });
  const user = await prisma.user.create({ data: { email, passwordHash: await hashPassword(password) } });
  await setUserSession(user.id);
  return Response.json({ ok: true });
}
