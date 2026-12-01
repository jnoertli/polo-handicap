import { prisma } from "@/lib/prisma";
import { normalize } from "@/lib/text";

export type SearchHit = {
  id: number;
  name: string;
  nationality: string | null;
  handicaps: { committee: string; countryCode: string | null; category: string; value: number }[];
};

/** Alle Suchwörter müssen im Namen vorkommen (Reihenfolge egal, ohne Akzente und Groß-/Kleinschreibung). */
export async function searchPlayers(q: string, limit = 8): Promise<SearchHit[]> {
  const tokens = normalize(q).split(" ").filter(Boolean).slice(0, 5);
  if (tokens.length === 0 || normalize(q).length < 2) return [];

  const players = await prisma.player.findMany({
    where: { AND: tokens.map((t) => ({ searchName: { contains: t } })) },
    orderBy: { searchName: "asc" },
    take: limit,
    include: {
      handicaps: {
        orderBy: { list: { validFrom: "desc" } },
        include: { list: { include: { committee: true } } },
      },
    },
  });

  return players.map((p) => {
    const seen = new Set<string>();
    const handicaps = p.handicaps
      .filter((h) => {
        const k = `${h.list.committeeId}:${h.category}`;
        if (seen.has(k)) return false; // nur die neueste Liste je Komitee und Kategorie
        seen.add(k);
        return true;
      })
      .map((h) => ({
        committee: h.list.committee.abbreviation || h.list.committee.name,
        countryCode: h.list.committee.countryCode,
        category: h.category,
        value: h.value,
      }));
    return { id: p.id, name: p.fullName, nationality: p.nationality, handicaps };
  });
}

export async function getStats() {
  const [players, committees] = await Promise.all([
    prisma.player.count({ where: { handicaps: { some: {} } } }),
    prisma.committee.findMany({
      where: { lists: { some: {} } },
      orderBy: { abbreviation: "asc" },
      select: { id: true, abbreviation: true, name: true, countryCode: true },
    }),
  ]);
  return { players, committees };
}

export async function getPlayerProfile(id: number) {
  const player = await prisma.player.findUnique({
    where: { id },
    include: {
      handicaps: {
        orderBy: { list: { validFrom: "desc" } },
        include: { list: { include: { committee: true } } },
      },
    },
  });
  if (!player) return null;

  // Pro Komitee die neueste Liste; alle Kategorien dieser Liste.
  const byCommittee = new Map<number, typeof player.handicaps>();
  for (const h of player.handicaps) {
    const cur = byCommittee.get(h.list.committeeId);
    if (!cur) byCommittee.set(h.list.committeeId, [h]);
    else if (cur[0].listId === h.listId) cur.push(h);
  }
  const cards = [...byCommittee.values()].map((hs) => {
    const { list } = hs[0];
    return {
      committee: list.committee,
      validFrom: list.validFrom,
      sourceFile: list.sourceFile,
      isTestData: list.isTestData,
      club: hs.find((h) => h.club)?.club ?? null,
      validUntil: hs.find((h) => h.validUntil)?.validUntil ?? null,
      enabled: hs.find((h) => h.enabled !== null)?.enabled ?? null,
      values: hs.map((h) => ({ category: h.category, value: h.value })),
    };
  });
  cards.sort((a, b) => a.committee.country.localeCompare(b.committee.country));
  return { player, cards };
}
