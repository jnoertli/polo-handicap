import type { HandicapCategory, Prisma, PrismaClient } from "@prisma/client";
import { NAME_SUFFIXES, nameKeyParts, nameRelation, normalize, surnameAnchor } from "../text";
import { cleanNationality, nationalitiesAgree, parseBirthYear, parseBool, parseDate, parseHandicap } from "./values";
import type { Table } from "./table";

export const CATEGORIES: HandicapCategory[] = ["GENERAL", "MIXED", "MEN", "WOMEN", "ARENA", "MEN_ARENA", "WOMEN_ARENA", "AMATEUR", "YOUTH"];

/** Spaltenzuordnung. Spalten werden über ihre Überschrift angesprochen, damit sie bei der nächsten Liste wieder passt. */
export type Mapping = {
  nameMode: "full" | "split";
  nameColumn?: string;
  lastNameColumn?: string;
  firstNameColumn?: string;
  handicaps: { column: string; category: HandicapCategory }[];
  clubColumn?: string;
  nationalityColumn?: string;
  birthColumn?: string;
  validUntilColumn?: string;
  enabledColumn?: string;
  /** Spalte mit einem Statustext je Spieler (z. B. AAP „Handicap expired“); wird unverändert gespeichert und angezeigt. */
  statusTextColumn?: string;
  /** Werte mit Zusatz „T“ (z. B. „-1T“) gelten als vorläufig und werden als solche gespeichert. */
  temporarySuffix?: boolean;
  /** Eine Namensspalte, aber „Nachname Vorname“ (z. B. Schweizer Liste). Der Nachname ist das erste Wort (plus Partikel wie Le, Van, Del). */
  surnameFirst?: boolean;
  /// Statuscodes, die statt eines Werts gespeichert werden (z. B. ["NR","NC","SNP"]); die Bedeutung legt der Verband fest.
  statusCodes?: string[];
};

export function validateMapping(m: Mapping, headers: string[]): string[] {
  const errs: string[] = [];
  const has = (c?: string) => !c || headers.includes(c);
  if (m.nameMode === "full" && !m.nameColumn) errs.push("Choose the column with the full name.");
  if (m.nameMode === "split" && (!m.lastNameColumn || !m.firstNameColumn)) errs.push("Choose the surname and given-name columns.");
  if (!m.handicaps.length) errs.push("Choose at least one handicap column.");
  const cats = m.handicaps.map((h) => h.category);
  if (new Set(cats).size !== cats.length) errs.push("Each category can only be used by one column.");
  const cols = [m.nameColumn, m.lastNameColumn, m.firstNameColumn, m.clubColumn, m.nationalityColumn, m.birthColumn, m.validUntilColumn, m.enabledColumn, m.statusTextColumn, ...m.handicaps.map((h) => h.column)];
  for (const c of cols) if (!has(c)) errs.push(`Column "${c}" does not exist in this file.`);
  return errs;
}

/** Erste Vermutung für die Zuordnung anhand der Überschriften. */
export function guessMapping(headers: string[]): Mapping {
  const find = (re: RegExp) => headers.find((h) => re.test(h));
  const last = find(/^(last ?name|surname|cognome|apellido|nachname|familienname)$/i);
  const first = find(/^(first ?name|given ?name|nome|nombre|vorname)$/i);
  const full = find(/^(name|player|nombre completo|spieler|jugador)$/i);
  const handicaps: Mapping["handicaps"] = [];
  const add = (re: RegExp, category: HandicapCategory, not?: RegExp) => {
    const c = headers.find((h) => re.test(h) && !(not && not.test(h)) && !handicaps.some((x) => x.column === h));
    if (c) handicaps.push({ column: c, category });
  };
  const W = "women|woman|ladies|femen|femm|damen|female", M = "\\bmens?\\b|\\bman\\b|herren|masc|\\bmale\\b";
  // Arena zuerst und getrennt nach Herren/Damen (z. B. USPA: Outdoor und Arena je für Herren und Damen)
  add(new RegExp(`(${W}).*arena|arena.*(${W})`, "i"), "WOMEN_ARENA");
  add(new RegExp(`(${M}).*arena|arena.*(${M})`, "i"), "MEN_ARENA");
  add(new RegExp(`(${W})`, "i"), "WOMEN", /arena/i);
  add(new RegExp(`(${M})|men$`, "i"), "MEN", /arena|women|woman/i);
  add(/(general|handicap|hcp|hdcp|h'?cap)$/i, "GENERAL", new RegExp(`arena|${W}|${M}`, "i"));
  add(/(misto|mixed|mixto)/i, "MIXED");
  add(/arena/i, "ARENA");
  add(/amateur/i, "AMATEUR");
  add(/(juvenil|youth|junior)/i, "YOUTH");
  const res: Mapping = {
    nameMode: last && first ? "split" : "full",
    nameColumn: full ?? (last && first ? undefined : headers[0]),
    lastNameColumn: last,
    firstNameColumn: first,
    handicaps,
    clubColumn: find(/^(clubs?|verein)$/i),
    nationalityColumn: find(/(national|nazion|paese|country)/i),
    birthColumn: find(/(birth|geburt|nacimiento|nascita|nato)/i),
    validUntilColumn: find(/(bis|until|valid to|vencim|scadenza)/i),
    enabledColumn: find(/(habilitad|enabled|eligible|aktiv|active)/i),
    statusTextColumn: find(/^(handicap )?status( text)?$/i),
  };
  // "Name" gefolgt von einer unbenannten Spalte: Vorname und Nachname stehen getrennt
  const fi = full ? headers.indexOf(full) : -1;
  if (!last && !first && fi >= 0 && /^\(column \d+\)$/.test(headers[fi + 1] ?? "")) {
    res.nameMode = "split";
    res.firstNameColumn = full;
    res.lastNameColumn = headers[fi + 1];
    res.nameColumn = undefined;
  }
  return res;
}

/** Namenszusätze am Ende (nur für die Aufteilung in Vor- und Nachname). */
const SPLIT_SUFFIXES = new Set([...NAME_SUFFIXES, "i", "md", "dvm", "phd", "esq", "dr", "usmc", "ret", "null"]);

const NAME_PARTICLES = new Set(["van", "von", "der", "den", "de", "del", "della", "di", "da", "dos", "das", "do", "du", "la", "le", "ten", "ter", "st", "san"]);

export type Row = {
  line: number;
  fullName: string;
  firstName: string;
  lastName: string;
  searchName: string;
  key: string;
  nationality: string | null;
  birthYear: number | null;
  club: string | null;
  validUntil: string | null;
  enabled: boolean | null;
  statusText: string | null;
  handicaps: { category: HandicapCategory; value: number | null; status?: string; temporary?: boolean }[];
};

export type Warning = { line: number; name: string; text: string };

export type Built = { rows: Row[]; skipped: Warning[]; notes: Warning[] };

/** Tabelle + Zuordnung → Zeilen. Nichts wird geschätzt; Unlesbares wird übersprungen und gemeldet. */
export function buildRows(t: Table, m: Mapping): Built {
  const idx = (c?: string) => (c ? t.headers.indexOf(c) : -1);
  const get = (r: string[], c?: string) => (idx(c) >= 0 ? r[idx(c)] : "");
  const rows: Row[] = [];
  const skipped: Warning[] = [];
  const notes: Warning[] = [];
  const seen = new Map<string, number>(); // dupKey → Index in rows

  t.rows.forEach((r, i) => {
    const line = t.lines[i];
    let first = "", last = "", full = "";
    if (m.nameMode === "split") {
      last = get(r, m.lastNameColumn).trim();
      first = get(r, m.firstNameColumn).trim();
      full = `${last} ${first}`.trim();
    } else {
      full = get(r, m.nameColumn).replace(/\s+/g, " ").trim();
      const parts = full.split(" ");
      if (m.surnameFirst) {
        // Nachname zuerst: erstes Wort (+ Partikel davor/danach), Rest = Vornamen inkl. Zusätze (Jr., sr …). Bei mehr als einem Vornamen nicht eindeutig, bleibt dann Näherung.
        let ei = 1;
        while (ei < parts.length - 1 && NAME_PARTICLES.has(parts[ei - 1].toLowerCase())) ei++;
        last = parts.slice(0, ei).join(" ");
        first = parts.slice(ei).join(" ");
      } else {
      // Zusätze am Ende (Jr., Sr., III, MD, PhD …) gehören zum Nachnamen-Teil, der Nachname ist das Wort davor
      let end = parts.length;
      while (end > 1 && SPLIT_SUFFIXES.has(parts[end - 1].toLowerCase().replace(/[^a-z0-9]/g, ""))) end--;
      let si = Math.max(end - 1, 0);
      while (si > 0 && NAME_PARTICLES.has(parts[si - 1].toLowerCase())) si--; // van der Burgt, de la Cruz …
      first = parts.slice(0, si).join(" ");
      last = parts.slice(si).join(" ");
      }
    }
    if (!full || /Stand:\s*\d{2}\.\d{2}\.\d{4}/i.test(full)) return; // Leer- und Quellzeilen
    if (m.nameMode === "split" && (!last || !first)) {
      skipped.push({ line, name: full, text: "Surname or given name is missing." });
      return;
    }

    const handicaps: Row["handicaps"] = [];
    const unreadable: string[] = [];
    for (const h of m.handicaps) {
      const p = parseHandicap(get(r, h.column), m.temporarySuffix, m.statusCodes);
      if (p.kind === "status") handicaps.push({ category: h.category, value: null, status: p.status });
      else if (p.kind === "value") handicaps.push({ category: h.category, value: p.value, ...(p.temporary ? { temporary: true } : {}) });
      else if (p.kind === "unknown") unreadable.push(`${h.column}: "${p.raw}"`);
      else if (p.kind === "invalid") unreadable.push(`${h.column}: "${p.raw}" is not a valid handicap`);
    }
    if (unreadable.length) {
      notes.push({ line, name: full, text: `No value stored (${unreadable.join("; ")}).` });
    }
    if (!handicaps.length) {
      skipped.push({ line, name: full, text: "No readable handicap in this row, so the player is not imported." });
      return;
    }

    const birthRaw = get(r, m.birthColumn);
    const birthYear = parseBirthYear(birthRaw);
    if (birthRaw.trim() && birthYear === null) notes.push({ line, name: full, text: `Birth date "${birthRaw}" not readable, ignored.` });
    const untilRaw = get(r, m.validUntilColumn);
    const validUntil = parseDate(untilRaw);
    if (untilRaw.trim() && !validUntil) notes.push({ line, name: full, text: `"Valid until" "${untilRaw}" not readable, ignored.` });
    const enRaw = get(r, m.enabledColumn);
    const enabled = parseBool(enRaw);
    if (enabled === undefined) notes.push({ line, name: full, text: `"${enRaw}" not understood as yes/no, ignored.` });
    const statusText = get(r, m.statusTextColumn).trim().slice(0, 200) || null;
    const clubRaw = get(r, m.clubColumn).trim();

    const key = nameKeyParts(first, last);
    const dupKey = `${key}|${birthYear ?? ""}`;
    const club = clubRaw && !/^no informado$/i.test(clubRaw) ? clubRaw : null;
    const prevIdx = seen.get(dupKey);
    if (prevIdx !== undefined) {
      const prev = rows[prevIdx];
      const same = (a: string | null, b: string | null) => {
        const x = (a ?? "").toLowerCase(), y = (b ?? "").toLowerCase();
        return !x || !y || x === y || x.includes(y) || y.includes(x);
      };
      const sameValues = prev.handicaps.length === handicaps.length && prev.handicaps.every((h) => handicaps.some((g) => g.category === h.category && g.value === h.value && g.status === h.status));
      if (sameValues && same(prev.club, club)) {
        skipped.push({ line, name: full, text: `Listed twice with identical handicap (see line ${prev.line}). Second entry skipped.` });
        return;
      }
      notes.push({ line, name: full, text: `Same name as line ${prev.line} but different handicap or club. Kept as a separate player and flagged for manual review.` });
    } else {
      seen.set(dupKey, rows.length);
    }

    rows.push({
      line, fullName: full, firstName: first, lastName: last, searchName: normalize(full), key,
      nationality: cleanNationality(get(r, m.nationalityColumn)),
      birthYear,
      club,
      validUntil,
      enabled: enabled === undefined ? null : enabled,
      statusText,
      handicaps,
    });
  });
  return { rows, skipped, notes };
}

// ---------- Spieler-Zuordnung ----------

export type KnownPlayer = { id: number; key: string; birthYear: number | null; nationality: string | null; inCommittee: boolean; clubs?: string[]; anchor?: string };
export type Decision =
  | { type: "link"; playerId: number; why: string }
  | { type: "new"; similar: number[] }; // ähnliche (gleicher Namensschlüssel) → Prüfliste

/**
 * Sicher gleich: gleicher Namensschlüssel UND gleiches Geburtsjahr.
 * Ebenfalls: gleicher Name UND gleicher Club in einer früheren Liste desselben Komitees (genau ein Treffer, Geburtsjahre ohne Widerspruch).
 * Alles andere, auch gleicher Name + gleiche Nationalität: neuer Spieler + Prüfliste, niemals automatisch mergen (Vater und Sohn).
 */
export function decide(known: KnownPlayer[], r: Row): Decision {
  const same = known.filter((k) => k.key === r.key);
  const byYear = r.birthYear !== null ? same.find((k) => k.birthYear === r.birthYear) : undefined;
  if (byYear) return { type: "link", playerId: byYear.id, why: "same name and birth year" };
  // Gleicher Name reicht nie (Vater und Sohn heißen oft gleich): in einer früheren Liste desselben Komitees nur über denselben Club
  // und nur bei genau einem Treffer. Fehlt der Club auf einer Seite oder gibt es mehrere Treffer: neuer Spieler + Prüfliste.
  const prev = same.filter((k) => k.inCommittee && (k.birthYear === null || r.birthYear === null || k.birthYear === r.birthYear));
  if (prev.length && r.club) {
    const rc = r.club.toLowerCase();
    const byClub = prev.filter((k) => k.clubs?.some((c) => c === rc || c.includes(rc) || rc.includes(c)));
    if (byClub.length === 1) return { type: "link", playerId: byClub[0].id, why: "same name and club in an earlier list of this committee" };
  }
  // Verwandte Namen (fehlender zweiter Vorname, Zusätze wie (H)/(N)/Jnr): nur zur Prüfung vormerken
  const anchor = surnameAnchor(r.lastName);
  const near = anchor ? known.filter((k) => k.key !== r.key && (k.anchor ?? "") === anchor && nameRelation(k.key, r.key) !== null) : [];
  return { type: "new", similar: [...same, ...near].map((k) => k.id) };
}

export async function loadKnown(db: PrismaClient | Prisma.TransactionClient, committeeId: number | null): Promise<KnownPlayer[]> {
  const players = await db.player.findMany({ select: { id: true, nameKey: true, lastName: true, birthYear: true, nationality: true } });
  const inC = new Map<number, Set<string>>();
  if (committeeId) {
    const hs = await db.handicap.findMany({ where: { list: { committeeId } }, select: { playerId: true, club: true } });
    for (const h of hs) {
      const s = inC.get(h.playerId) ?? new Set<string>();
      if (h.club) s.add(h.club.toLowerCase());
      inC.set(h.playerId, s);
    }
  }
  return players.map((p) => ({
    id: p.id, key: p.nameKey, anchor: surnameAnchor(p.lastName), birthYear: p.birthYear, nationality: p.nationality,
    inCommittee: inC.has(p.id), clubs: [...(inC.get(p.id) ?? [])],
  }));
}

export type RowPlan = { line: number; name: string; status: "linked" | "new" | "review"; detail: string };

/** Trockenlauf der Zuordnung für die Vorschau (ohne zu schreiben). */
export async function planMatches(db: PrismaClient, committeeId: number | null, rows: Row[]): Promise<RowPlan[]> {
  const known = await loadKnown(db, committeeId);
  return rows.map((r, i) => {
    const d = decide(known, r);
    if (d.type === "link") return { line: r.line, name: r.fullName, status: "linked", detail: `existing player (${d.why})` };
    known.push({ id: -(i + 1), key: r.key, anchor: surnameAnchor(r.lastName), birthYear: r.birthYear, nationality: r.nationality, inCommittee: false });
    return d.similar.length
      ? { line: r.line, name: r.fullName, status: "review", detail: "new player, similar name exists: flagged for manual review" }
      : { line: r.line, name: r.fullName, status: "new", detail: "new player" };
  });
}

// ---------- Speichern ----------

export type CommitteeInput =
  | { id: number }
  | { country: string; countryCode: string; abbreviation: string; name: string; website?: string | null };

export async function saveList(
  prisma: PrismaClient,
  args: { committee: CommitteeInput; validFrom: string; sourceFile: string; note?: string | null; mapping: Mapping; rows: Row[] },
) {
  const validFrom = new Date(args.validFrom + "T00:00:00Z");
  return prisma.$transaction(
    async (tx) => {
      const committee =
        "id" in args.committee
          ? await tx.committee.findUniqueOrThrow({ where: { id: args.committee.id } })
          : (await tx.committee.findUnique({ where: { country_name: { country: args.committee.country, name: args.committee.name } } })) ??
            (await tx.committee.create({ data: { ...args.committee, website: args.committee.website || null } }));
      await tx.committee.update({ where: { id: committee.id }, data: { importMapping: args.mapping as unknown as Prisma.InputJsonValue } });

      const exists = await tx.handicapList.findUnique({
        where: { committeeId_validFrom_sourceFile: { committeeId: committee.id, validFrom, sourceFile: args.sourceFile } },
      });
      if (exists) throw new Error("This list was already imported (same committee, date and file). Nothing changed.");
      const list = await tx.handicapList.create({
        data: { committeeId: committee.id, validFrom, sourceFile: args.sourceFile, note: args.note?.trim() || null, isTestData: false },
      });

      const known = await loadKnown(tx, committee.id);
      let created = 0, linked = 0, flagged = 0, handicaps = 0;
      const pending: Prisma.HandicapCreateManyInput[] = [];
      const used = new Set<string>(); // `${playerId}|${category}`: ein Spieler hat pro Liste und Kategorie nur ein Handicap
      for (const r of args.rows) {
        let d = decide(known, r);
        if (d.type === "link" && r.handicaps.some((h) => used.has(`${d.type === "link" ? d.playerId : 0}|${h.category}`))) {
          // Zweite Zeile derselben Liste würde auf denselben Spieler zeigen (z. B. gleicher Name, ein Eintrag mit Geburtsdatum, einer ohne):
          // nie stillschweigend überschreiben, sondern als neuer Spieler anlegen und zur Prüfung vormerken.
          d = { type: "new", similar: [d.playerId] };
        }
        let playerId: number;
        if (d.type === "link") {
          playerId = d.playerId;
          linked++;
          const k = known.find((x) => x.id === playerId)!;
          // Fehlende Angaben ergänzen, vorhandene nie überschreiben
          const fill: Prisma.PlayerUpdateInput = {};
          if (k.birthYear === null && r.birthYear !== null) fill.birthYear = r.birthYear;
          if (!k.nationality && r.nationality) fill.nationality = r.nationality;
          if (Object.keys(fill).length) {
            await tx.player.update({ where: { id: playerId }, data: fill });
            if (fill.nationality) k.nationality = r.nationality;
          }
          if (k.birthYear === null && r.birthYear !== null) k.birthYear = r.birthYear;
        } else {
          const p = await tx.player.create({
            data: {
              fullName: r.fullName, firstName: r.firstName, lastName: r.lastName, searchName: r.searchName, nameKey: r.key,
              birthYear: r.birthYear, nationality: r.nationality, needsReview: d.similar.length > 0,
            },
          });
          playerId = p.id;
          created++;
          known.push({ id: p.id, key: r.key, anchor: surnameAnchor(r.lastName), birthYear: r.birthYear, nationality: r.nationality, inCommittee: false });
          if (d.similar.length) {
            flagged++;
            await tx.player.updateMany({ where: { id: { in: d.similar } }, data: { needsReview: true } });
            await tx.duplicateCandidate.createMany({
              data: d.similar.map((s) => {
                const [a, b] = [s, p.id].sort((m, n) => m - n);
                return { playerAId: a, playerBId: b, reason: `Same name parts "${r.key}" (or a middle name, spelling like ue/u or suffix like H/N/Jnr differs), birth year differs or is unknown (list: ${args.sourceFile}, line ${r.line})` };
              }),
              skipDuplicates: true,
            });
          }
        }
        for (const h of r.handicaps) {
          used.add(`${playerId}|${h.category}`);
          pending.push({
            playerId, listId: list.id, value: h.value, status: h.status ?? null, category: h.category, temporary: !!h.temporary,
            validUntil: r.validUntil ? new Date(r.validUntil + "T00:00:00Z") : null,
            enabled: r.enabled, club: r.club, statusText: r.statusText,
          });
        }
        handicaps += r.handicaps.length;
      }
      for (let i = 0; i < pending.length; i += 1000) await tx.handicap.createMany({ data: pending.slice(i, i + 1000) });
      return { committeeId: committee.id, created, linked, flagged, handicaps };
    },
    { timeout: 600_000, maxWait: 20_000 },
  );
}
