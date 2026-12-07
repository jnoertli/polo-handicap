import { prisma } from "@/lib/prisma";
import { clearUserSession, getUser } from "@/lib/user-auth";

export const dynamic = "force-dynamic";

/** Konto und Profil endgültig löschen. */
export async function DELETE() {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please log in." }, { status: 401 });
  await prisma.user.delete({ where: { id: user.id } });
  await clearUserSession();
  return Response.json({ ok: true });
}
