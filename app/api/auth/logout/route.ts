import { clearUserSession } from "@/lib/user-auth";

export const dynamic = "force-dynamic";

export async function POST() {
  await clearUserSession();
  return Response.json({ ok: true });
}
