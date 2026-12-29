import type { PrismaClient } from "@prisma/client";
import { nationalitiesAgree } from "@/lib/import/values";
import { resolveCandidate } from "@/lib/merge";
import { firstGiven, nameRelation } from "@/lib/text";

type H = { club: string | null; listId: number; category: string; list?: { committeeId: number } };
export type SafeP = { firstName: string; nameKey: string; birthYear: number | null; nationality: string | null; handicaps: H[] };
export type Tier = "strong" | "probable";

const club = (c: string | null) => (c ?? "").trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Zwei Stufen. Immer nötig: verwandter Name, gleicher erster Vorname, keine widersprüchliche Nationalität,
 * kein Handicap in derselben Liste und Kategorie.
 *  - strong: gleiches bekanntes Geburtsjahr UND mindestens ein gemeinsamer Club (Vater und Sohn haben nie dasselbe Geburtsjahr).
 *  - probable: Geburtsjahr fehlt auf einer oder beiden Seiten (oder ist gleich), ohne Widerspruch. Zusätzlich: Namen gleich oder ein Namensteil fehlt
 *    (kein abweichender Zusatz wie (h)/Jr), und der Name ist in der ganzen Datenbank eindeutig (relatedCount = 2: es gibt keinen dritten
 *    verwandten Spieler, z. B. einen Vater oder Sohn). Haben beide Spieler Handicaps im selben Komitee, brauchen sie einen gemeinsamen Club.
 * relatedCount = Zahl der Spieler der Datenbank, deren Name mit diesem Namen verwandt ist (inkl. der beiden). Nur für „probable“ nötig.
 */
export function classifyPair(a: SafeP, b: SafeP, relatedCount?: number): { tier: Tier; reasons: string[]; note?: string } | null {
  const rel = nameRelation(a.nameKey, b.nameKey);
  if (!rel) return null;
  // Gleicher Schlüssel = gleiche Namensteile (nur Reihenfolge/Bindestrich anders, z. B. „Klein-Bölting Udo“ / „Udo Klein Boelting“)
  const sameFirst = firstGiven(a.firstName) === firstGiven(b.firstName);
  if (a.nameKey !== b.nameKey && !sameFirst) return null;
  const firstReason = sameFirst ? "same first name" : "same name parts (order differs)";
  if (a.nationality && b.nationality && !nationalitiesAgree(a.nationality, b.nationality)) return null;
  if (b.handicaps.some((x) => a.handicaps.some((y) => y.listId === x.listId && y.category === x.category))) return null;
  if (a.birthYear && b.birthYear && a.birthYear !== b.birthYear) return null;

  const ca = new Set(a.handicaps.map((h) => club(h.club)).filter(Boolean));
  const shared = [...new Set(b.handicaps.map((h) => club(h.club)).filter((c) => c && ca.has(c)))];
  const nameReason = rel === "equal" ? "same name" : rel === "subset" ? "a name part is missing in one entry" : "name suffix differs";

  if (a.birthYear && b.birthYear && shared.length) {
    return {
      tier: "strong",
      reasons: [`same birth year ${a.birthYear}`, `same club (${shared.join(", ")})`, firstReason, nameReason],
      note: rel === "suffix" ? "Only a suffix such as (h)/Jr differs; same birth year and club, so most likely one person." : undefined,
    };
  }
  if (rel === "suffix") return null;
  if (relatedCount !== 2) return null;
  const cmA = new Set(a.handicaps.map((h) => h.list?.committeeId).filter((x): x is number => x != null));
  const sameCommittee = b.handicaps.some((h) => h.list && cmA.has(h.list.committeeId));
  if (sameCommittee && !shared.length) return null;
  const years = a.birthYear && b.birthYear ? `same birth year ${a.birthYear}` : a.birthYear || b.birthYear ? `birth year known on one side only (${a.birthYear ?? b.birthYear})` : "no birth year on either side";
  return {
    tier: "probable",
    reasons: [years, shared.length ? `same club (${shared.join(", ")})` : "no shared club", firstReason, nameReason, "no third player with a related name"],
    note: "Not confirmed by a birth year. Merge only if you accept that two different people with the same name cannot be ruled out.",
  };
}

const include = { handicaps: { select: { club: true, listId: true, category: true, list: { select: { committeeId: true } } } } };
const incPreview = { handicaps: { select: { club: true, listId: true, category: true, value: true, status: true, list: { select: { committeeId: true, validFrom: true, committee: { select: { abbreviation: true, country: true } } } } } } };

/** Zählt für jedes Paar, wie viele Spieler der Datenbank mit dem Namen verwandt sind (inkl. der beiden). */
async function relatedCounter(prisma: PrismaClient) {
  const all = await prisma.player.findMany({ select: { nameKey: true } });
  const split = (k: string) => k.split(" ").filter(Boolean);
  const toks = all.map((p) => ({ key: p.nameKey, t: new Set(split(p.nameKey)) }));
  const byToken = new Map<string, number[]>();
  toks.forEach((p, i) => { for (const t of p.t) byToken.set(t, [...(byToken.get(t) ?? []), i]); });
  return (keyA: string, keyB: string) => {
    // Kandidaten: alle Spieler, die mindestens einen Namensteil eines der beiden Namen enthalten (verwandte Namen teilen immer Namensteile)
    const idx = new Set<number>();
    for (const t of new Set([...split(keyA), ...split(keyB)])) for (const i of byToken.get(t) ?? []) idx.add(i);
    let n = 0;
    for (const i of idx) if (toks[i].key === keyA || toks[i].key === keyB || nameRelation(toks[i].key, keyA) || nameRelation(toks[i].key, keyB)) n++;
    return n;
  };
}

export async function findSafePairs(prisma: PrismaClient) {
  const cands = await prisma.duplicateCandidate.findMany({
    where: { status: "PENDING" }, orderBy: { id: "asc" },
    include: { playerA: { include: incPreview }, playerB: { include: incPreview } },
  });
  const related = await relatedCounter(prisma);
  const out = [];
  for (const c of cands) {
    const r = classifyPair(c.playerA, c.playerB, related(c.playerA.nameKey, c.playerB.nameKey));
    if (r) out.push({ id: c.id, tier: r.tier, reasons: r.reasons, note: r.note, a: c.playerA, b: c.playerB });
  }
  out.sort((x, y) => (x.tier === y.tier ? x.id - y.id : x.tier === "strong" ? -1 : 1));
  return { safe: out, pending: cands.length };
}

/** Führt die gewählten Paare zusammen; jedes Paar wird vor dem Zusammenführen erneut geprüft. Zusammenführungen werden im MergeLog protokolliert (Undo unter /admin/split). */
export async function mergeSafePairs(prisma: PrismaClient, ids: number[]) {
  let merged = 0; const skipped: { id: number; why: string }[] = [];
  const related = await relatedCounter(prisma);
  for (const id of [...new Set(ids)]) {
    const c = await prisma.duplicateCandidate.findUnique({ where: { id }, include: { playerA: { include }, playerB: { include } } });
    if (!c || c.status !== "PENDING") { skipped.push({ id, why: "no longer pending" }); continue; }
    if (!classifyPair(c.playerA, c.playerB, related(c.playerA.nameKey, c.playerB.nameKey))) { skipped.push({ id, why: "no longer meets the criteria" }); continue; }
    try { await resolveCandidate(prisma, id, "same"); merged++; } catch (e) { skipped.push({ id, why: e instanceof Error ? e.message : "failed" }); }
  }
  return { merged, skipped };
}
