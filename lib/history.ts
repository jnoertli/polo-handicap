import { formatHcp } from "@/lib/text";

type H = {
  listId: number;
  category: string;
  value: number | null;
  status: string | null;
  temporary: boolean;
  list: { committeeId: number; validFrom: Date; importedAt: Date; sourceFile: string };
};

export type HistoryEntry = { date: Date; value: number | null; status: string | null; temporary: boolean; sourceFile: string; manual: boolean };
export type Change = { category: string; kind: "up" | "down" | "changed"; delta: number | null; from: string; fromDate: Date };

const sameVal = (a: HistoryEntry, b: HistoryEntry) => a.value === b.value && a.status === b.status && a.temporary === b.temporary;

/**
 * Verlauf pro Komitee und Kategorie, neueste zuerst. Aufeinanderfolgende Listen mit demselben Wert werden zusammengefasst
 * (es zählt der erste Zeitpunkt, ab dem der Wert in einer Liste steht). Mehrere Listen mit gleichem "Gültig ab": die zuletzt importierte gilt.
 */
export function buildHistory(hs: H[]): Map<number, Map<string, HistoryEntry[]>> {
  const out = new Map<number, Map<string, HistoryEntry[]>>();
  const sorted = [...hs].sort((a, b) =>
    a.list.validFrom.getTime() - b.list.validFrom.getTime() || a.list.importedAt.getTime() - b.list.importedAt.getTime() || a.listId - b.listId);
  const raw = new Map<string, HistoryEntry[]>(); // "committee|category" -> aufsteigend
  for (const h of sorted) {
    const k = `${h.list.committeeId}|${h.category}`;
    const arr = raw.get(k) ?? [];
    const e: HistoryEntry = { date: h.list.validFrom, value: h.value, status: h.status, temporary: h.temporary, sourceFile: h.list.sourceFile, manual: h.list.sourceFile.startsWith("Manual update ") };
    if (arr.length && arr[arr.length - 1].date.getTime() === e.date.getTime()) arr[arr.length - 1] = e; // gleiches Datum: die spätere Liste gilt
    else arr.push(e);
    raw.set(k, arr);
  }
  for (const [k, arr] of raw) {
    const [cid, cat] = k.split("|");
    const kept: HistoryEntry[] = [];
    for (const e of arr) if (!kept.length || !sameVal(kept[kept.length - 1], e)) kept.push(e);
    const m = out.get(Number(cid)) ?? new Map<string, HistoryEntry[]>();
    m.set(cat, kept.reverse());
    out.set(Number(cid), m);
  }
  return out;
}

/** Änderung des heute gültigen Werts gegenüber dem vorherigen anderen Wert (je Kategorie). */
export function currentChanges(cat: Map<string, HistoryEntry[]> | undefined, now = new Date()): Change[] {
  const res: Change[] = [];
  for (const [category, entries] of cat ?? []) {
    const i = entries.findIndex((e) => e.date <= now);
    if (i < 0 || i + 1 >= entries.length) continue;
    const cur = entries[i], prev = entries[i + 1];
    const delta = cur.value !== null && prev.value !== null ? cur.value - prev.value : null;
    res.push({ category, kind: delta === null ? "changed" : delta > 0 ? "up" : delta < 0 ? "down" : "changed", delta, from: formatHcp(prev.value, prev.status), fromDate: prev.date });
  }
  return res;
}

/** Spanne der Hauptwerte über mehrere Länder (nur Zahlen der Kategorien MEN/GENERAL/MIXED, keine Deutung). */
export function spread(cards: { label: string; values: { category: string; value: number | null }[] }[]) {
  const pts: { label: string; value: number }[] = [];
  for (const c of cards) {
    const v = ["MEN", "GENERAL", "MIXED"].map((k) => c.values.find((x) => x.category === k)).find((x) => x && x.value !== null);
    if (v && v.value !== null) pts.push({ label: c.label, value: v.value });
  }
  if (pts.length < 2) return null;
  const hi = pts.reduce((a, b) => (b.value > a.value ? b : a)), lo = pts.reduce((a, b) => (b.value < a.value ? b : a));
  return { hi, lo, diff: hi.value - lo.value, count: pts.length };
}
