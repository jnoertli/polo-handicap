/**
 * Diagnose: Spieler, bei denen vermutlich zwei Personen mit gleichem Namen (z. B. Vater und Sohn) zusammengeführt wurden.
 * Reine Hinweise aus den Handicap-Daten, keine Beweise. Nichts wird verändert.
 *
 * Stark:  in derselben Liste stehen verschiedene Clubs (eine Person hat pro Liste nur einen Club).
 * Mittel: im selben Komitee und in derselben Kategorie wechselt von einer Liste zur nächsten der Club UND der Wert springt um ≥ 3.
 * Schwach: im selben Komitee und in derselben Kategorie springt der Wert um ≥ 5, oder zwei Länder zeigen zur selben Zeit (≤ 400 Tage Abstand) Werte mit ≥ 6 Unterschied.
 */
export type Row = { handicapId: number; playerId: number; listId: number; committeeId: number; committee: string; validFrom: Date; category: string; value: number | null; club: string | null };
export type Level = "strong" | "medium" | "weak";
export type Suspect = { playerId: number; level: Level; reasons: string[] };

const norm = (c: string | null) => (c ?? "").trim().toLowerCase();
export const sameClub = (a: string, b: string) => a === b || (a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a)));
const day = (d: Date) => d.toISOString().slice(0, 10);
const RANK: Record<Level, number> = { strong: 0, medium: 1, weak: 2 };

export function findSuspects(rows: Row[]): Suspect[] {
  const byPlayer = new Map<number, Row[]>();
  for (const r of rows) byPlayer.set(r.playerId, [...(byPlayer.get(r.playerId) ?? []), r]);
  const out: Suspect[] = [];

  for (const [playerId, hs] of byPlayer) {
    if (hs.length < 2) continue;
    const reasons: { level: Level; text: string }[] = [];

    // Stark: verschiedene Clubs in derselben Liste
    const byList = new Map<number, Row[]>();
    for (const h of hs) byList.set(h.listId, [...(byList.get(h.listId) ?? []), h]);
    for (const list of byList.values()) {
      const clubs = [...new Set(list.map((h) => norm(h.club)).filter(Boolean))];
      const distinct = clubs.filter((c, i) => clubs.findIndex((d) => sameClub(c, d)) === i);
      if (distinct.length > 1) reasons.push({ level: "strong", text: `${list[0].committee} ${day(list[0].validFrom)}: different clubs in one list (${distinct.join(" / ")})` });
    }

    // Mittel/Schwach: Folgelisten desselben Komitees, gleiche Kategorie
    const groups = new Map<string, Row[]>();
    for (const h of hs) groups.set(`${h.committeeId}|${h.category}`, [...(groups.get(`${h.committeeId}|${h.category}`) ?? []), h]);
    for (const g of groups.values()) {
      const s = g.slice().sort((a, b) => a.validFrom.getTime() - b.validFrom.getTime());
      for (let i = 1; i < s.length; i++) {
        const [a, b] = [s[i - 1], s[i]];
        if (a.value === null || b.value === null || a.listId === b.listId) continue;
        const jump = Math.abs(b.value - a.value);
        const ca = norm(a.club), cb = norm(b.club);
        const clubChanged = ca !== "" && cb !== "" && !sameClub(ca, cb);
        const what = `${a.committee} ${day(a.validFrom)} → ${day(b.validFrom)}: ${a.value} → ${b.value}`;
        if (clubChanged && jump >= 3) reasons.push({ level: "medium", text: `${what}, club changed (${ca} → ${cb})` });
        else if (jump >= 5) reasons.push({ level: "weak", text: `${what}, jump of ${jump}` });
      }
    }

    // Schwach: zwei Länder zur selben Zeit mit sehr verschiedenen Werten
    const num = hs.filter((h) => h.value !== null);
    for (let i = 0; i < num.length; i++) for (let j = i + 1; j < num.length; j++) {
      const [a, b] = [num[i], num[j]];
      if (a.committeeId === b.committeeId || a.category !== b.category) continue;
      if (Math.abs(a.validFrom.getTime() - b.validFrom.getTime()) > 400 * 86_400_000) continue;
      const gap = Math.abs((a.value as number) - (b.value as number));
      if (gap >= 6) reasons.push({ level: "weak", text: `${a.committee} ${a.value} vs ${b.committee} ${b.value} at about the same time (gap ${gap})` });
    }

    if (!reasons.length) continue;
    const level = reasons.reduce<Level>((m, r) => (RANK[r.level] < RANK[m] ? r.level : m), "weak");
    out.push({ playerId, level, reasons: [...new Set(reasons.map((r) => r.text))].slice(0, 6) });
  }
  return out.sort((a, b) => RANK[a.level] - RANK[b.level] || b.reasons.length - a.reasons.length);
}
