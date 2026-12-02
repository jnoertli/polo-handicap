import data from "@/data/fip-members.json";
import type { FipMember } from "@/lib/fip-parse";
import { ABBREVIATION, FIP_COUNTRY_CODE } from "@/lib/countries";

export type DirectoryEntry = FipMember & {
  id: string;
  countryName: string;
  countryCode: string | null;
  /** Kürzel, falls bekannt, sonst ISO-Ländercode. */
  short: string;
  statusLabel: string;
  /** Sortierrang: Vollmitglieder A < B < C < Corresponding < Contact. */
  rank: number;
};

const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s,'-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

export function statusLabel(m: Pick<FipMember, "status" | "category">): string {
  if (m.status === "full") return `Full Member ${m.category ?? ""}`.trim();
  return m.status === "corresponding" ? "Corresponding Member" : "Contact Member";
}

export function getDirectory(): { source: string; retrievedAt: string; statedCount: number | null; entries: DirectoryEntry[] } {
  const entries = (data.members as FipMember[]).map((m, i): DirectoryEntry => {
    const code = FIP_COUNTRY_CODE[m.country] ?? null;
    const rank = m.status === "full" ? ({ A: 0, B: 1, C: 2 }[m.category ?? "C"] ?? 2) : m.status === "corresponding" ? 3 : 4;
    return {
      ...m,
      id: `${i}`,
      countryName: titleCase(m.country),
      countryCode: code,
      short: (code && ABBREVIATION[code]) || code || "",
      statusLabel: statusLabel(m),
      rank,
    };
  });
  entries.sort((a, b) => a.rank - b.rank || a.countryName.localeCompare(b.countryName) || a.name.localeCompare(b.name));
  return { source: data.source, retrievedAt: data.retrievedAt, statedCount: data.statedCount, entries };
}
