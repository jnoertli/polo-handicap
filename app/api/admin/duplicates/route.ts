import { isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { scanDuplicates, resolveCandidate } from "@/lib/merge";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Not signed in." }, { status: 401 });
  const raw = await req.clone().json().catch(() => null);
  if (raw?.action === "scan") return Response.json(await scanDuplicates(prisma));
  if (raw?.action === "names" || raw?.action === "all" || raw?.action === "safe") return Response.json({ error: "Bulk merging is disabled: the same name is not enough to identify a person (father and son). Decide each pair." }, { status: 410 });
  const b = (await req.json().catch(() => null)) as { id?: number; action?: string } | null;
  if (!b || !Number.isInteger(b.id) || (b.action !== "same" && b.action !== "distinct")) return Response.json({ error: "Invalid request." }, { status: 400 });
  try {
    await resolveCandidate(prisma, b.id as number, b.action);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Failed." }, { status: 422 });
  }
}
