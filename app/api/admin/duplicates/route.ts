import { isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { findSafePairs, mergeSafePairs } from "@/lib/safe-merge";
import { scanDuplicates, resolveCandidate, moveHandicapInPair, deleteHandicapInPair } from "@/lib/merge";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Not signed in." }, { status: 401 });
  const raw = await req.clone().json().catch(() => null);
  if (raw?.action === "scan") return Response.json(await scanDuplicates(prisma));
  if (raw?.action === "previewSafe") {
    const { safe, pending } = await findSafePairs(prisma);
    return Response.json({ pending, pairs: safe.map((s) => ({
      id: s.id, tier: s.tier, reasons: s.reasons, note: s.note,
      players: [s.a, s.b].map((p) => ({ id: p.id, name: p.fullName, born: p.birthYear, nationality: p.nationality, handicaps: p.handicaps.map((h) => ({ label: `${h.list.committee.abbreviation || h.list.committee.country} ${h.status ?? h.value ?? ""} ${h.category}`.trim(), club: h.club, list: h.list.validFrom.toISOString().slice(0, 10) })) })),
    })) });
  }
  if (raw?.action === "mergeSafe" && Array.isArray(raw.ids)) return Response.json({ ok: true, ...(await mergeSafePairs(prisma, raw.ids.filter(Number.isInteger).slice(0, 2000))) });
  if (raw?.action === "names" || raw?.action === "all" || raw?.action === "safe") return Response.json({ error: "Bulk merging is disabled: the same name is not enough to identify a person (father and son). Decide each pair." }, { status: 410 });
  if (raw?.action === "move" && Number.isInteger(raw.candidateId) && Number.isInteger(raw.handicapId) && Number.isInteger(raw.toPlayerId)) {
    try { return Response.json({ ok: true, ...(await moveHandicapInPair(prisma, { candidateId: raw.candidateId, handicapId: raw.handicapId, toPlayerId: raw.toPlayerId })) }); }
    catch (e) { return Response.json({ error: e instanceof Error ? e.message : "Failed." }, { status: 422 }); }
  }
  if (raw?.action === "deleteHandicap" && Number.isInteger(raw.candidateId) && Number.isInteger(raw.handicapId)) {
    try { return Response.json({ ok: true, ...(await deleteHandicapInPair(prisma, { candidateId: raw.candidateId, handicapId: raw.handicapId })) }); }
    catch (e) { return Response.json({ error: e instanceof Error ? e.message : "Failed." }, { status: 422 }); }
  }
  const b = (await req.json().catch(() => null)) as { id?: number; action?: string } | null;
  if (!b || !Number.isInteger(b.id) || (b.action !== "same" && b.action !== "distinct")) return Response.json({ error: "Invalid request." }, { status: 400 });
  try {
    await resolveCandidate(prisma, b.id as number, b.action);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Failed." }, { status: 422 });
  }
}
