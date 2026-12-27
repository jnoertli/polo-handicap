import { prisma } from "@/lib/prisma";
import { buildHistory } from "@/lib/history";
import { CATEGORY_LABEL, displayName, formatHcp } from "@/lib/text";
import { sendMail } from "@/lib/mail";
import { signToken } from "@/lib/user-auth";

export const MAX_FOLLOWS = 200;
/** Marker: Stand wurde festgelegt (auch bei Spielern ohne Handicap). Fehlt er, wird still neu festgelegt (z. B. nach Zusammenführung). */
const BASE = "_";
export type Snapshot = Record<string, string>;
type Entry = { key: string; committee: string; category: string; text: string; date: string; announced: boolean };

/** Neuester Eintrag (auch angekündigt) je Komitee und Kategorie für mehrere Spieler. */
export async function currentEntries(playerIds: number[], now = new Date()) {
  const hs = await prisma.handicap.findMany({
    where: { playerId: { in: playerIds } },
    include: { list: { include: { committee: { select: { id: true, country: true, abbreviation: true } } } } },
  });
  const out = new Map<number, Map<string, Entry>>();
  for (const id of playerIds) {
    const mine = hs.filter((h) => h.playerId === id);
    const names = new Map(mine.map((h) => [h.list.committeeId, h.list.committee.abbreviation || h.list.committee.country]));
    const m = new Map<string, Entry>();
    for (const [cid, cats] of buildHistory(mine)) for (const [cat, entries] of cats) {
      const e = entries[0];
      m.set(`${cid}|${cat}`, { key: `${cid}|${cat}`, committee: names.get(cid) ?? "?", category: cat, text: formatHcp(e.value, e.status) + (e.temporary ? " (temporary)" : ""), date: e.date.toISOString().slice(0, 10), announced: e.date > now });
    }
    out.set(id, m);
  }
  return { entries: out };
}

/** Stand eines Spielers als Snapshot "Komitee|Kategorie" -> kodierter Wert mit Datum. */
export function toSnapshot(cur: Map<string, Entry>): Snapshot {
  const s: Snapshot = { [BASE]: "1" };
  for (const [k, e] of cur) s[k] = `${e.text}@${e.date}`;
  return s;
}

/** Änderungen gegenüber dem zuletzt gemeldeten Stand. Entfallene Einträge werden nicht gemeldet. */
export function diff(cur: Map<string, Entry>, reported: Snapshot) {
  if (reported[BASE] !== "1") return null; // noch kein Stand: still festlegen
  const out: { entry: Entry; from: string | null }[] = [];
  for (const [k, e] of cur) {
    const now = `${e.text}@${e.date}`;
    if (reported[k] === now) continue;
    out.push({ entry: e, from: reported[k] ? reported[k].split("@")[0] : null });
  }
  return out;
}

const fmtDate = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const line = (c: { entry: Entry; from: string | null }) =>
  `  ${c.entry.committee}${CATEGORY_LABEL[c.entry.category] ? " " + CATEGORY_LABEL[c.entry.category] : ""}: ${c.from === null ? "new, " : c.from + " → "}${c.entry.text} (${c.entry.announced ? "announced for " : "from "}${fmtDate(c.entry.date)})`;

/** Hinweis: der Wert stand auf der Liste, die Bedeutung eines Statuscodes bleibt unverändert beim Verband. */
export function buildDigest(items: { playerId: number; name: string; changes: { entry: Entry; from: string | null }[] }[], base: string, unsubscribe: string) {
  const n = items.reduce((a, i) => a + i.changes.length, 0);
  const body = items.map((i) => `${displayName(i.name)}\n${i.changes.map(line).join("\n")}\n  ${base}/player/${i.playerId}`).join("\n\n");
  return {
    subject: `HandicAPP: ${n} handicap ${n === 1 ? "change" : "changes"} for players you follow`,
    text: `Hello,\n\nthese handicaps changed on the lists we hold for players you follow:\n\n${body}\n\nValues are shown exactly as published by each national committee.\nYour followed players: ${base}/following\n\nStop these emails with one click: ${unsubscribe}\n\nHandicAPP, by Standing Rock`,
  };
}

/** Legt beim Folgen den Ausgangsstand fest (keine Mail zu bestehenden Werten). */
export async function baselineFor(playerId: number): Promise<Snapshot> {
  const { entries } = await currentEntries([playerId]);
  return toSnapshot(entries.get(playerId) ?? new Map());
}

/** Tägliche Zusammenfassung. dryRun: nichts senden, nichts speichern. send=false (kein Mail-Dienst): wie dryRun. */
export async function runDigests(opts: { base: string; dryRun: boolean; canSend: boolean }) {
  const users = await prisma.user.findMany({
    where: { notifyChanges: true, follows: { some: {} }, OR: [{ lastDigestAt: null }, { lastDigestAt: { lt: new Date(Date.now() - 20 * 3600 * 1000) } }] },
    include: { follows: { include: { player: { select: { id: true, fullName: true } } } } },
  });
  const result: { userId: number; changes: number; sent: boolean; subject?: string; text?: string }[] = [];
  for (const u of users) {
    const { entries } = await currentEntries(u.follows.map((f) => f.playerId));
    const items: { playerId: number; name: string; changes: { entry: Entry; from: string | null }[] }[] = [];
    const updates: { id: number; snap: Snapshot }[] = [];
    for (const f of u.follows) {
      const cur = entries.get(f.playerId) ?? new Map();
      const d = diff(cur, f.reported as Snapshot);
      if (d === null) updates.push({ id: f.id, snap: toSnapshot(cur) });
      else if (d.length) { items.push({ playerId: f.playerId, name: f.player.fullName, changes: d }); updates.push({ id: f.id, snap: toSnapshot(cur) }); }
    }
    const count = items.reduce((a, i) => a + i.changes.length, 0);
    if (!count) {
      if (!opts.dryRun) for (const x of updates) await prisma.playerFollow.update({ where: { id: x.id }, data: { reported: x.snap } });
      continue;
    }
    const mail = buildDigest(items, opts.base, `${opts.base}/unsubscribe?t=${signToken("unsub", u.id)}`);
    if (opts.dryRun || !opts.canSend) { result.push({ userId: u.id, changes: count, sent: false, subject: mail.subject, text: opts.dryRun ? mail.text : undefined }); continue; }
    const ok = await sendMail(u.email, mail.subject, mail.text);
    if (ok) {
      for (const x of updates) await prisma.playerFollow.update({ where: { id: x.id }, data: { reported: x.snap } });
      await prisma.user.update({ where: { id: u.id }, data: { lastDigestAt: new Date() } });
    }
    result.push({ userId: u.id, changes: count, sent: ok });
  }
  return result;
}
