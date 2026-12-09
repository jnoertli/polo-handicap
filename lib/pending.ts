import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { readTable } from "@/lib/import/table";
import { buildRows, saveList, validateMapping, type Mapping, type Row } from "@/lib/import/engine";

export type SubmitInput = {
  committeeId: number;
  validFrom: string;
  sourceFile: string;
  sourceUrl?: string | null;
  note?: string | null;
  csv: string;
  origin?: string;
};

/** Liste in den Wartebereich legen (mit der gespeicherten Spalten-Zuordnung des Komitees). Schreibt nichts in die Spielerdaten. */
export async function submitPending(i: SubmitInput) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.validFrom)) throw new Error("validFrom must be YYYY-MM-DD.");
  if (!i.sourceFile.trim()) throw new Error("sourceFile is required.");
  const committee = await prisma.committee.findUnique({ where: { id: i.committeeId } });
  if (!committee) throw new Error("Unknown committee.");
  const mapping = committee.importMapping as Mapping | null;
  if (!mapping) throw new Error("This committee has no saved column mapping yet. Import one list via /admin first.");
  const table = await readTable(Buffer.from(i.csv, "utf8"), "list.csv");
  const errs = validateMapping(mapping, table.headers);
  if (errs.length) throw new Error("Saved mapping does not fit this file: " + errs.join(" "));
  const built = buildRows(table, mapping);
  if (!built.rows.length) throw new Error("No importable rows.");
  const row = await prisma.pendingUpdate.create({
    data: {
      committeeId: committee.id,
      validFrom: new Date(i.validFrom + "T00:00:00Z"),
      sourceFile: i.sourceFile.trim().slice(0, 200),
      sourceUrl: i.sourceUrl?.trim() || null,
      note: i.note?.trim() || null,
      origin: (i.origin ?? "api").slice(0, 40),
      rows: built.rows as unknown as Prisma.InputJsonValue,
      mapping: mapping as unknown as Prisma.InputJsonValue,
      skippedCount: built.skipped.length,
    },
  });
  return { id: row.id, players: built.rows.length, skipped: built.skipped.length };
}

export type Diff = {
  currentValidFrom: string | null;
  total: number;
  added: { name: string; values: string }[];
  removed: { name: string; values: string }[];
  changed: { name: string; from: string; to: string }[];
  unchanged: number;
};

const fmt = (hs: { category: string; value: number; temporary?: boolean }[]) =>
  [...hs].sort((a, b) => a.category.localeCompare(b.category)).map((h) => `${h.category} ${h.value}${h.temporary ? " (temp.)" : ""}`).join(", ");

/** Vergleich mit der aktuell neuesten Liste des Komitees (Näherung über Namensschlüssel + Geburtsjahr). */
export async function diffPending(committeeId: number, rows: Row[]): Promise<Diff> {
  const latest = await prisma.handicapList.findFirst({ where: { committeeId }, orderBy: { validFrom: "desc" } });
  const diff: Diff = { currentValidFrom: latest ? latest.validFrom.toISOString().slice(0, 10) : null, total: rows.length, added: [], removed: [], changed: [], unchanged: 0 };
  if (!latest) { diff.added = rows.map((r) => ({ name: r.fullName, values: fmt(r.handicaps) })); return diff; }
  const hs = await prisma.handicap.findMany({ where: { listId: latest.id }, include: { player: { select: { fullName: true, nameKey: true, birthYear: true } } } });
  const cur = new Map<string, { name: string; hs: { category: string; value: number; temporary?: boolean }[] }>();
  for (const h of hs) {
    const k = `${h.player.nameKey}|${h.player.birthYear ?? ""}`;
    const e = cur.get(k) ?? { name: h.player.fullName, hs: [] };
    e.hs.push({ category: h.category, value: Number(h.value), temporary: h.temporary });
    cur.set(k, e);
  }
  const seen = new Set<string>();
  for (const r of rows) {
    const k = `${r.key}|${r.birthYear ?? ""}`;
    const c = cur.get(k);
    if (!c) { diff.added.push({ name: r.fullName, values: fmt(r.handicaps) }); continue; }
    seen.add(k);
    const a = fmt(c.hs), b = fmt(r.handicaps);
    if (a === b) diff.unchanged++; else diff.changed.push({ name: r.fullName, from: a, to: b });
  }
  for (const [k, c] of cur) if (!seen.has(k)) diff.removed.push({ name: c.name, values: fmt(c.hs) });
  return diff;
}

/** Freigabe: legt eine neue HandicapList an (nie bestehende Listen überschreiben). */
export async function approvePending(id: number) {
  const p = await prisma.pendingUpdate.findUnique({ where: { id } });
  if (!p || p.status !== "PENDING") throw new Error("Not pending.");
  const saved = await saveList(prisma, {
    committee: { id: p.committeeId },
    validFrom: p.validFrom.toISOString().slice(0, 10),
    sourceFile: p.sourceFile,
    note: p.note,
    mapping: p.mapping as unknown as Mapping,
    rows: p.rows as unknown as Row[],
  });
  const result = `Imported: ${saved.created} new, ${saved.linked} linked, ${saved.flagged} flagged for review, ${saved.handicaps} handicaps.`;
  await prisma.pendingUpdate.update({ where: { id }, data: { status: "APPROVED", decidedAt: new Date(), result } });
  return result;
}

export async function rejectPending(id: number, reason?: string) {
  const r = await prisma.pendingUpdate.updateMany({ where: { id, status: "PENDING" }, data: { status: "REJECTED", decidedAt: new Date(), result: reason?.trim().slice(0, 300) || "Rejected." } });
  if (!r.count) throw new Error("Not pending.");
}
