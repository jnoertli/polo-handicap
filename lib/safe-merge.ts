import type { PrismaClient } from "@prisma/client";
import { nationalitiesAgree } from "@/lib/import/values";
import { resolveCandidate } from "@/lib/merge";
import { firstGiven, nameRelation } from "@/lib/text";

type H = { club: string | null; listId: number; category: string };
export type SafeP = { firstName: string; nameKey: string; birthYear: number | null; nationality: string | null; handicaps: H[] };

const club = (c: string | null) => (c ?? "").trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Streng: nur Paare, bei denen alles Bekannte übereinstimmt, werden vorgeschlagen.
 * Nötig sind: gleiches (bekanntes) Geburtsjahr, mindestens ein gemeinsamer Club, gleicher erster Vorname,
 * verwandte Namen (gleich, ein Namensteil fehlt oder nur Zusatz wie (h) verschieden), keine widersprüchliche Nationalität
 * und kein Handicap in derselben Liste und Kategorie. Vater und Sohn haben nie dasselbe Geburtsjahr.
 * Gibt die Gründe zurück (leer = nicht sicher) und einen Hinweis, wenn nur ein Namenszusatz abweicht.
 */
export function safeReason(a: SafeP, b: SafeP): { reasons: string[]; note?: string } | null {
  if (!a.birthYear || !b.birthYear || a.birthYear !== b.birthYear) return null;
  const rel = nameRelation(a.nameKey, b.nameKey);
  if (!rel) return null;
  if (firstGiven(a.firstName) !== firstGiven(b.firstName)) return null;
  const ca = new Set(a.handicaps.map((h) => club(h.club)).filter(Boolean));
  const shared = [...new Set(b.handicaps.map((h) => club(h.club)).filter((c) => c && ca.has(c)))];
  if (!shared.length) return null;
  if (a.nationality && b.nationality && !nationalitiesAgree(a.nationality, b.nationality)) return null;
  if (b.handicaps.some((x) => a.handicaps.some((y) => y.listId === x.listId && y.category === x.category))) return null;
  return {
    reasons: [`same birth year ${a.birthYear}`, `same club (${shared.join(", ")})`, "same first name", rel === "equal" ? "same name" : rel === "subset" ? "a name part is missing in one entry" : "name suffix differs"],
    note: rel === "suffix" ? "Only a suffix such as (h)/Jr differs; same birth year and club, so most likely one person." : undefined,
  };
}

const include = { handicaps: { select: { club: true, listId: true, category: true } } };

export async function findSafePairs(prisma: PrismaClient) {
  const cands = await prisma.duplicateCandidate.findMany({
    where: { status: "PENDING" }, orderBy: { id: "asc" },
    include: { playerA: { include: { ...include, handicaps: { select: { club: true, listId: true, category: true, value: true, status: true, list: { select: { validFrom: true, committee: { select: { abbreviation: true, country: true } } } } } } } }, playerB: { include: { ...include, handicaps: { select: { club: true, listId: true, category: true, value: true, status: true, list: { select: { validFrom: true, committee: { select: { abbreviation: true, country: true } } } } } } } } },
  });
  const out = [];
  for (const c of cands) {
    const r = safeReason(c.playerA, c.playerB);
    if (r) out.push({ id: c.id, reasons: r.reasons, note: r.note, a: c.playerA, b: c.playerB });
  }
  return { safe: out, pending: cands.length };
}

/** Führt die gewählten Paare zusammen; jedes Paar wird vor dem Zusammenführen erneut geprüft. Zusammenführungen werden im MergeLog protokolliert (Undo unter /admin/split). */
export async function mergeSafePairs(prisma: PrismaClient, ids: number[]) {
  let merged = 0; const skipped: { id: number; why: string }[] = [];
  for (const id of [...new Set(ids)]) {
    const c = await prisma.duplicateCandidate.findUnique({ where: { id }, include: { playerA: { include }, playerB: { include } } });
    if (!c || c.status !== "PENDING") { skipped.push({ id, why: "no longer pending" }); continue; }
    if (!safeReason(c.playerA, c.playerB)) { skipped.push({ id, why: "no longer meets the safe criteria" }); continue; }
    try { await resolveCandidate(prisma, id, "same"); merged++; } catch (e) { skipped.push({ id, why: e instanceof Error ? e.message : "failed" }); }
  }
  return { merged, skipped };
}
