import { prisma } from "@/lib/prisma";
import { getDirectory } from "@/lib/fip";

export const STAGES = ["NOT_STARTED", "REQUESTED", "RECEIVED", "IMPORTED", "VERIFIED"] as const;
export type StageKey = (typeof STAGES)[number] | "NO_LIST";
export const STAGE_ORDER: StageKey[] = ["NOT_STARTED", "REQUESTED", "RECEIVED", "IMPORTED", "VERIFIED", "NO_LIST"];
export const STAGE_LABEL: Record<StageKey, string> = {
  NOT_STARTED: "Not started",
  REQUESTED: "Requested",
  RECEIVED: "List received",
  IMPORTED: "Imported",
  VERIFIED: "Verified",
  NO_LIST: "No list available",
};

/** Stufen nur in CI-Farben (Schwarz, Orange, Weiss): Stufe steht immer auch als Text daneben. Farben je Stufe (hier statt in der Client-Komponente, damit die Server-Seite sie lesen kann). */
export const STAGE_COLOR: Record<StageKey, { bar: string; badge: string }> = {
  NOT_STARTED: { bar: "border border-black bg-white", badge: "border border-black bg-white text-black" },
  REQUESTED: { bar: "border border-brand bg-white", badge: "border border-brand bg-white text-black" },
  RECEIVED: { bar: "bg-brand", badge: "border border-brand bg-white text-black" },
  IMPORTED: { bar: "bg-black", badge: "border border-black bg-white text-black" },
  VERIFIED: { bar: "bg-black", badge: "bg-black text-white" },
  NO_LIST: { bar: "border border-black bg-white", badge: "border border-black bg-white text-black" },
};

export type OverviewRow = {
  fipName: string;
  countryCode: string | null;
  countryName: string;
  short: string;
  statusLabel: string;
  website: string | null;
  stage: StageKey;
  /** true = Stand folgt aus vorhandenen Listen in der Datenbank */
  derived: boolean;
  url: string;
  fileLink: string;
  contactEmail: string;
  nextStep: string;
  players: number;
  latest: string | null;
  checked: string | null;
  changed: boolean;
};

export type Overview = {
  rows: OverviewRow[];
  counts: Record<StageKey, number>;
  total: number;
  countriesTotal: number;
  countriesWithList: number;
  players: number;
  handicaps: number;
  stale: number;
};

const DAY = 86_400_000;

export async function loadOverview(): Promise<Overview> {
  const entries = getDirectory().entries;
  const [committees, sources, perCommittee, totals] = await Promise.all([
    prisma.committee.findMany({ include: { lists: { select: { validFrom: true }, orderBy: { validFrom: "desc" } } } }),
    prisma.source.findMany(),
    prisma.$queryRaw<{ committeeId: number; n: number }[]>`
      SELECT l."committeeId", COUNT(DISTINCT h."playerId")::int AS n
      FROM "Handicap" h JOIN "HandicapList" l ON l.id = h."listId" GROUP BY l."committeeId"`,
    prisma.$queryRaw<{ players: number; handicaps: number }[]>`
      SELECT (SELECT COUNT(*)::int FROM "Player") AS players, (SELECT COUNT(*)::int FROM "Handicap") AS handicaps`,
  ]);
  const byName = new Map(sources.map((s) => [s.fipName, s]));
  const nPlayers = new Map(perCommittee.map((c) => [c.committeeId, c.n]));
  const now = new Date();

  const rows: OverviewRow[] = entries.map((e) => {
    const cs = committees.filter((c) => c.countryCode && c.countryCode === e.countryCode && c.lists.length);
    const lists = cs.flatMap((c) => c.lists);
    const inForce = lists.filter((l) => l.validFrom <= now).map((l) => l.validFrom.getTime());
    const latest = inForce.length ? new Date(Math.max(...inForce)) : lists[0]?.validFrom ?? null;
    const src = byName.get(e.name);
    let stage: StageKey = src?.stage ?? "NOT_STARTED";
    let derived = false;
    if (lists.length) {
      if (stage !== "VERIFIED") { derived = stage !== "IMPORTED"; stage = "IMPORTED"; }
    } else if (src?.kind === "NOT_PUBLISHED") stage = "NO_LIST";
    return {
      fipName: e.name, countryCode: e.countryCode, countryName: e.countryName, short: e.short, statusLabel: e.statusLabel, website: e.website ?? null,
      stage, derived, url: src?.url ?? "", fileLink: src?.fileLink ?? "", contactEmail: src?.contactEmail ?? "", nextStep: src?.nextStep ?? "",
      players: cs.reduce((n, c) => n + (nPlayers.get(c.id) ?? 0), 0),
      latest: latest ? latest.toISOString().slice(0, 10) : null,
      checked: src?.lastCheckedAt ? src.lastCheckedAt.toISOString().slice(0, 10) : null,
      changed: !!src?.changeDetectedAt,
    };
  });

  const counts = Object.fromEntries(STAGE_ORDER.map((k) => [k, 0])) as Record<StageKey, number>;
  for (const r of rows) counts[r.stage]++;
  const codes = new Set(rows.map((r) => r.countryCode).filter(Boolean) as string[]);
  const withList = new Set(rows.filter((r) => r.latest && r.countryCode).map((r) => r.countryCode as string));
  const stale = rows.filter((r) => r.latest && now.getTime() - new Date(r.latest).getTime() > 365 * DAY).length;
  return { rows, counts, total: rows.length, countriesTotal: codes.size, countriesWithList: withList.size, players: totals[0]?.players ?? 0, handicaps: totals[0]?.handicaps ?? 0, stale };
}
