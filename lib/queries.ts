import { prisma } from "@/lib/prisma";
import { normalize } from "@/lib/text";
import { buildHistory, currentChanges } from "@/lib/history";

type WithList = { listId: number; list: { committeeId: number; validFrom: Date } };

/**
 * Pro Komitee: die aktuell gültige Liste (neueste mit "Gültig ab" bis heute) und die nächste angekündigte Liste.
 * Gibt es noch keine gültige, gilt die nächste angekündigte als Hauptliste.
 */
export function pickLists<T extends WithList>(hs: T[], now = new Date()) {
  const byC = new Map<number, Map<number, T[]>>();
  for (const h of hs) {
    const lists = byC.get(h.list.committeeId) ?? new Map<number, T[]>();
    lists.set(h.listId, [...(lists.get(h.listId) ?? []), h]);
    byC.set(h.list.committeeId, lists);
  }
  return [...byC.values()].map((lists) => {
    const all = [...lists.values()].sort((a, b) => b[0].list.validFrom.getTime() - a[0].list.validFrom.getTime());
    const current = all.find((l) => l[0].list.validFrom <= now);
    const future = all.filter((l) => l[0].list.validFrom > now).pop(); // nächstliegende
    return current ? { main: current, upcoming: future ?? null, mainIsUpcoming: false } : { main: future as T[], upcoming: null, mainIsUpcoming: true };
  });
}

export type SearchHit = {
  id: number;
  name: string;
  nationality: string | null;
  handicaps: { committee: string; countryCode: string | null; category: string; value: number | null; status: string | null }[];
};

/** Alle Suchwörter müssen im Namen vorkommen (Reihenfolge egal, ohne Akzente und Groß-/Kleinschreibung). */
/** Ohne `reveal` (nicht eingeloggt) werden nur die Komitees genannt, nie die Werte. */
export async function searchPlayers(q: string, limit = 8, reveal = false): Promise<SearchHit[]> {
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
    const handicaps = pickLists(p.handicaps).flatMap(({ main }) =>
      (reveal ? main : main.slice(0, 1)).map((h) => ({
        committee: h.list.committee.abbreviation || h.list.committee.name,
        countryCode: h.list.committee.countryCode,
        category: reveal ? h.category : "UNSPECIFIED",
        value: reveal ? h.value : null,
        status: reveal ? h.status : null,
      })),
    );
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

  const history = buildHistory(player.handicaps);
  const cards = pickLists(player.handicaps).map(({ main: hs, upcoming, mainIsUpcoming }) => {
    const { list } = hs[0];
    const hist = history.get(list.committeeId);
    return {
      history: [...(hist ?? [])].map(([category, entries]) => ({ category, entries })),
      changes: mainIsUpcoming ? [] : currentChanges(hist),
      committee: list.committee,
      validFrom: list.validFrom,
      note: list.note,
      sourceFile: list.sourceFile,
      isTestData: list.isTestData,
      mainIsUpcoming,
      club: hs.find((h) => h.club)?.club ?? null,
      validUntil: hs.find((h) => h.validUntil)?.validUntil ?? null,
      enabled: hs.find((h) => h.enabled !== null)?.enabled ?? null,
      statusText: hs.find((h) => h.statusText)?.statusText ?? null,
      values: hs.map((h) => ({ category: h.category, value: h.value, status: h.status, temporary: h.temporary })),
      upcoming: upcoming && {
        validFrom: upcoming[0].list.validFrom,
        note: upcoming[0].list.note,
        values: upcoming.map((h) => ({ category: h.category, value: h.value, status: h.status, temporary: h.temporary })),
      },
    };
  });
  cards.sort((a, b) => a.committee.country.localeCompare(b.committee.country));
  return { player, cards };
}
