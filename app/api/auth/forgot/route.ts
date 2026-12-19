import { createHash, randomBytes } from "crypto";
import { appUrl, mailEnabled, sendMail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimited } from "@/lib/rate-limit";
import { EMAIL_RE, userAuthEnabled } from "@/lib/user-auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const OK = { ok: true, message: "If an account exists for this address, we have sent a link to reset the password. It is valid for 60 minutes." };

export async function POST(req: Request) {
  if (!userAuthEnabled()) return Response.json({ error: "Login is not available yet." }, { status: 503 });
  if (!mailEnabled()) return Response.json({ error: "Password reset by email is not set up yet. Please contact us." }, { status: 503 });
  if (rateLimited("forgot:" + clientIp(req), 5)) return Response.json({ error: "Too many attempts. Please try again later." }, { status: 429 });
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 200) return Response.json({ error: "Please enter a valid email address." }, { status: 400 });
  if (rateLimited("forgot-mail:" + email, 3, 60 * 60 * 1000)) return Response.json(OK);
  const user = await prisma.user.findUnique({ where: { email } });
  if (user) {
    const token = randomBytes(32).toString("hex");
    await prisma.passwordReset.deleteMany({ where: { OR: [{ userId: user.id }, { expiresAt: { lt: new Date() } }] } });
    await prisma.passwordReset.create({ data: { userId: user.id, tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt: new Date(Date.now() + 60 * 60 * 1000) } });
    const link = `${appUrl(req)}/reset-password?token=${token}`;
    await sendMail(email, "Reset your HandicAPP password",
      `Hello,\n\nsomeone asked to reset the password of your HandicAPP account. To choose a new password, open this link within 60 minutes:\n\n${link}\n\nIf you did not ask for this, you can ignore this email. Your password stays unchanged.\n\nHandicAPP, by Standing Rock`);
  }
  return Response.json(OK);
}
