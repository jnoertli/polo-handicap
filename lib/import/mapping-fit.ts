import type { Mapping } from "./engine";

/**
 * Passt eine gespeicherte Zuordnung an die Spalten einer neuen Datei an: optionale Spalten, die es in der Datei nicht gibt
 * (z. B. Club, Valid until), werden weggelassen und gemeldet, statt den Import abzubrechen. Fehlt eine Pflichtspalte (Name)
 * oder bleibt kein Handicap übrig, ist die Zuordnung unbrauchbar (ok = false) und der Aufrufer nimmt die Vermutung aus den Überschriften.
 * Die Zuordnung im Wizard ist eine Vorbelegung; gespeichert wird erst beim Import.
 */
export function fitMapping(m: Mapping, headers: string[], guessed?: Mapping): { mapping: Mapping; dropped: string[]; added: string[]; ok: boolean } {
  const has = (c?: string) => !!c && headers.includes(c);
  const dropped: string[] = [];
  const added: string[] = [];
  const keep = (label: string, c?: string) => {
    if (!c) return undefined;
    if (has(c)) return c;
    dropped.push(`${label} ("${c}")`);
    return undefined;
  };
  const mapping: Mapping = {
    ...m,
    clubColumn: keep("Club", m.clubColumn),
    nationalityColumn: keep("Nationality", m.nationalityColumn),
    birthColumn: keep("Birth date / year", m.birthColumn),
    validUntilColumn: keep("Valid until", m.validUntilColumn),
    enabledColumn: keep("Eligible", m.enabledColumn),
    statusTextColumn: keep("Handicap status", m.statusTextColumn),
    handicaps: m.handicaps.filter((h) => {
      if (has(h.column)) return true;
      dropped.push(`${h.category} ("${h.column}")`);
      return false;
    }),
  };
  // Felder, die die gespeicherte Zuordnung nicht (mehr) abdeckt, aber die Überschriften dieser Datei nahelegen, werden ergänzt.
  if (guessed) {
    const fill = (label: string, field: "clubColumn" | "nationalityColumn" | "birthColumn" | "validUntilColumn" | "enabledColumn" | "statusTextColumn") => {
      if (!mapping[field] && guessed[field] && has(guessed[field])) { mapping[field] = guessed[field]; added.push(`${label} ("${guessed[field]}")`); }
    };
    fill("Club", "clubColumn"); fill("Nationality", "nationalityColumn"); fill("Birth date / year", "birthColumn");
    fill("Valid until", "validUntilColumn"); fill("Eligible", "enabledColumn"); fill("Handicap status", "statusTextColumn");
    for (const g of guessed.handicaps) {
      if (mapping.handicaps.some((h) => h.category === g.category || h.column === g.column)) continue;
      mapping.handicaps = [...mapping.handicaps, g]; added.push(`${g.category} ("${g.column}")`);
    }
  }
  const namesOk = m.nameMode === "full" ? has(m.nameColumn) : has(m.lastNameColumn) && has(m.firstNameColumn);
  return { mapping, dropped, added, ok: namesOk && mapping.handicaps.length > 0 };
}
