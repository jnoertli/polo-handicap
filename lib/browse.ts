import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { normalize } from "@/lib/text";

export const PAGE_SIZE = 50;

/** Schlüssel zur Gruppierung von Clubnamen: ohne Groß-/Kleinschreibung und doppelte Leerzeichen (Schreibweisen bleiben sonst getrennt). */
export const clubKey = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * Pro Spieler die "aktuelle" Liste im Komitee: die neueste mit "Gültig ab" bis heute, sonst die nächstliegende künftige
 * (wie auf der Spielerseite; Schnelländerungs-Listen enthalten nur einzelne Spieler, daher nicht pro Komitee).
 */
const currentLists = (committeeId: number) => Prisma.sql`
  SELECT DISTINCT ON (h."playerId") h."playerId", l.id AS "listId", l."validFrom"
  FROM "Handicap" h JOIN "HandicapList" l ON l.id = h."listId"
  WHERE l."committeeId" = ${committeeId}
  ORDER BY h."playerId", (l."validFrom" <= CURRENT_DATE) DESC,
           CASE WHEN l."validFrom" <= CURRENT_DATE THEN l."validFrom" END DESC,
           l."validFrom" ASC, l.id DESC`;

export type ClubRow = { key: string; label: string; count: number; raws: string[] };

export async function getCommitteeOverview(committeeId: number) {
  const committee = await prisma.committee.findUnique({ where: { id: committeeId } });
  if (!committee) return null;
  const rows = await prisma.$queryRaw<{ playerId: number; club: string | null; category: string; validFrom: Date; newest: Date }[]>`
    WITH cur AS (${currentLists(committeeId)})
    SELECT cur."playerId", h.club, h.category::text AS category, cur."validFrom",
           (SELECT MAX(l2."validFrom") FROM "HandicapList" l2 WHERE l2."committeeId" = ${committeeId} AND l2."validFrom" <= CURRENT_DATE) AS newest
    FROM cur JOIN "Handicap" h ON h."listId" = cur."listId" AND h."playerId" = cur."playerId"`;
  const players = new Set(rows.map((r) => r.playerId));
  const cats = [...new Set(rows.map((r) => r.category))].sort();
  const byKey = new Map<string, { players: Set<number>; raws: Map<string, Set<number>> }>();
  for (const r of rows) {
    if (!r.club || !r.club.trim()) continue;
    const k = clubKey(r.club);
    const e = byKey.get(k) ?? { players: new Set<number>(), raws: new Map<string, Set<number>>() };
    e.players.add(r.playerId);
    e.raws.set(r.club, (e.raws.get(r.club) ?? new Set<number>()).add(r.playerId));
    byKey.set(k, e);
  }
  const clubs: ClubRow[] = [...byKey].map(([key, e]) => ({
    key, count: e.players.size, raws: [...e.raws.keys()],
    label: [...e.raws].sort((a, b) => b[1].size - a[1].size)[0][0].trim().replace(/\s+/g, " "),
  })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  const withoutClub = [...players].length - new Set(rows.filter((r) => r.club && r.club.trim()).map((r) => r.playerId)).size;
  const listDate = rows.reduce<Date | null>((m, r) => (!m || r.validFrom > m ? r.validFrom : m), null);
  return { committee, playerCount: players.size, categories: cats, clubs, withoutClub, listDate };
}

export type BrowseParams = { q?: string; club?: string; cat?: string; min?: number | null; max?: number | null; sort?: "name" | "high" | "low"; page?: number };
export type BrowseRow = {
  id: number; name: string; listDate: Date; club: string | null;
  handicaps: { category: string; value: number | null; status: string | null; temporary: boolean }[];
};

/** Spielerliste eines Komitees (nur für eingeloggte Nutzer aufrufen: enthält Namen und Werte). */
export async function browseCommittee(committeeId: number, clubs: ClubRow[], p: BrowseParams) {
  const page = Math.max(1, p.page ?? 1);
  const where: Prisma.Sql[] = [];
  for (const t of normalize(p.q ?? "").split(" ").filter(Boolean).slice(0, 5)) where.push(Prisma.sql`pl."searchName" LIKE ${"%" + t.replace(/[\\%_]/g, "\\$&") + "%"}`);
  const sel = clubs.find((c) => c.key === (p.club ? clubKey(p.club) : ""));
  const cat = p.cat && /^[A-Z_]+$/.test(p.cat) ? p.cat : null;
  const catCond = cat ? Prisma.sql`AND hh.category = ${cat}::"HandicapCategory"` : Prisma.empty;
  if (sel) where.push(Prisma.sql`EXISTS (SELECT 1 FROM "Handicap" hh WHERE hh."listId" = cur."listId" AND hh."playerId" = cur."playerId" AND hh.club = ANY(${sel.raws}))`);
  if (cat) where.push(Prisma.sql`EXISTS (SELECT 1 FROM "Handicap" hh WHERE hh."listId" = cur."listId" AND hh."playerId" = cur."playerId" AND hh.category = ${cat}::"HandicapCategory")`);
  if (p.min != null) where.push(Prisma.sql`EXISTS (SELECT 1 FROM "Handicap" hh WHERE hh."listId" = cur."listId" AND hh."playerId" = cur."playerId" ${catCond} AND hh.value >= ${p.min})`);
  if (p.max != null) where.push(Prisma.sql`EXISTS (SELECT 1 FROM "Handicap" hh WHERE hh."listId" = cur."listId" AND hh."playerId" = cur."playerId" ${catCond} AND hh.value <= ${p.max})`);
  const whereSql = where.length ? Prisma.sql`WHERE ${Prisma.join(where, " AND ")}` : Prisma.empty;
  const best = Prisma.sql`(SELECT MAX(hh.value) FROM "Handicap" hh WHERE hh."listId" = cur."listId" AND hh."playerId" = cur."playerId" ${catCond})`;
  const worst = Prisma.sql`(SELECT MIN(hh.value) FROM "Handicap" hh WHERE hh."listId" = cur."listId" AND hh."playerId" = cur."playerId" ${catCond})`;
  const order = p.sort === "high" ? Prisma.sql`${best} DESC NULLS LAST, pl."searchName"` : p.sort === "low" ? Prisma.sql`${worst} ASC NULLS LAST, pl."searchName"` : Prisma.sql`pl."searchName"`;
  const ids = await prisma.$queryRaw<{ playerId: number; listId: number; total: bigint }[]>`
    WITH cur AS (${currentLists(committeeId)})
    SELECT cur."playerId", cur."listId", COUNT(*) OVER () AS total
    FROM cur JOIN "Player" pl ON pl.id = cur."playerId"
    ${whereSql}
    ORDER BY ${order}
    LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`;
  const total = ids.length ? Number(ids[0].total) : 0;
  const hs = await prisma.handicap.findMany({
    where: { OR: ids.map((i) => ({ playerId: i.playerId, listId: i.listId })) },
    include: { player: { select: { id: true, fullName: true } }, list: { select: { validFrom: true } } },
  });
  const byPlayer = new Map<number, typeof hs>();
  for (const h of hs) byPlayer.set(h.playerId, [...(byPlayer.get(h.playerId) ?? []), h]);
  const rows: BrowseRow[] = ids.flatMap((i) => {
    const l = byPlayer.get(i.playerId) ?? [];
    if (!l.length) return [];
    return [{
      id: i.playerId, name: l[0].player.fullName, listDate: l[0].list.validFrom, club: l.find((h) => h.club)?.club ?? null,
      handicaps: l.map((h) => ({ category: h.category, value: h.value, status: h.status, temporary: h.temporary })),
    }];
  });
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

/** Alle Komitees mit Liste: Spielerzahl und Stand (für die Länderübersicht). */
export async function listCommittees() {
  const committees = await prisma.committee.findMany({ where: { lists: { some: {} } }, orderBy: [{ country: "asc" }, { name: "asc" }], include: { lists: { select: { validFrom: true } } } });
  const counts = await prisma.$queryRaw<{ committeeId: number; n: bigint }[]>`
    SELECT l."committeeId", COUNT(DISTINCT h."playerId") AS n FROM "Handicap" h JOIN "HandicapList" l ON l.id = h."listId" GROUP BY l."committeeId"`;
  const n = new Map(counts.map((c) => [c.committeeId, Number(c.n)]));
  const now = new Date();
  return committees.map((c) => {
    const dates = c.lists.map((l) => l.validFrom).sort((a, b) => b.getTime() - a.getTime());
    return { id: c.id, country: c.country, countryCode: c.countryCode, abbreviation: c.abbreviation, name: c.name, players: n.get(c.id) ?? 0, listDate: dates.find((d) => d <= now) ?? dates[dates.length - 1] };
  });
}
