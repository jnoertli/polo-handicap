/**
 * Import der AAP-Handicapliste (Asociación Argentina de Polo) aus einer Excel-Datei.
 * Gemeinsam genutzt vom Skript (scripts/import-aap.ts) und von der Admin-Seite.
 */
import ExcelJS from "exceljs";
import type { HandicapCategory, PrismaClient } from "@prisma/client";
import { normalize } from "./text";

export const COMMITTEE = {
  country: "Argentinien",
  countryCode: "AR",
  abbreviation: "AAP",
  name: "Asociación Argentina de Polo (AAP)",
  website: "https://aapolo.com",
};

const NATIONALITY: Record<string, string> = {
  Alemania: "Deutschland",
  Suiza: "Schweiz",
  Austria: "Österreich",
};

export type ParsedRow = {
  fullName: string;
  firstName: string;
  lastName: string;
  searchName: string;
  nationality: string | null;
  birthYear: number | null;
  club: string | null;
  validUntil: string | null; // YYYY-MM-DD
  enabled: boolean | null;
  handicaps: { category: HandicapCategory; value: number }[];
};

export type ParsedList = { validFrom: string; rows: ParsedRow[] };

function cellText(v: ExcelJS.CellValue): string | null {
  if (v === null || v === undefined) return null;
  let s: string;
  if (v instanceof Date) {
    s = `${String(v.getUTCDate()).padStart(2, "0")}.${String(v.getUTCMonth() + 1).padStart(2, "0")}.${v.getUTCFullYear()}`;
  } else if (typeof v === "object") {
    if ("richText" in v) s = v.richText.map((t) => t.text).join("");
    else if ("result" in v) return cellText(v.result as ExcelJS.CellValue);
    else if ("text" in v) s = String(v.text);
    else return null;
  } else s = String(v);
  s = s.trim();
  return s === "" ? null : s;
}

function parseDate(s: string, where: string): string {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(s);
  if (!m) throw new Error(`${where}: ungültiges Datum "${s}"`);
  const d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  if (d.getUTCMonth() !== +m[2] - 1) throw new Error(`${where}: ungültiges Datum "${s}"`);
  return d.toISOString().slice(0, 10);
}

function parseValue(s: string, where: string): number {
  const n = Number(s.replace(",", "."));
  if (!Number.isFinite(n) || n < -10 || n > 15) throw new Error(`${where}: ungültiger Handicap-Wert "${s}"`);
  return n;
}

export async function parseAapWorkbook(data: ArrayBuffer | Buffer): Promise<ParsedList> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data as ArrayBuffer);
  const ws = wb.worksheets[0];
  if (!ws) throw new Error("Die Datei enthält kein Tabellenblatt.");

  const header: (string | null)[] = [];
  ws.getRow(1).eachCell({ includeEmpty: true }, (c, n) => (header[n] = cellText(c.value)));
  const col = (name: string) => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`Spalte "${name}" fehlt. Gefunden: ${header.filter(Boolean).join(", ")}`);
    return i;
  };
  const c = {
    name: col("Name"), nat: col("Nationalität"), birth: col("Geburtsdatum"), club: col("Club"),
    general: col("HCP General"), women: col("HCP Femenino"), until: col("Gültig bis"), enabled: col("Habilitado"),
  };

  const rows: ParsedRow[] = [];
  let validFrom: string | null = null;
  const problems: string[] = [];

  for (let line = 2; line <= ws.rowCount; line++) {
    const r = ws.getRow(line);
    const get = (i: number) => cellText(r.getCell(i).value);
    const name = get(c.name);
    if (!name) continue;
    const stand = /Stand:\s*(\d{2}\.\d{2}\.\d{4})/.exec(name);
    if (stand) {
      try { validFrom = parseDate(stand[1], "Quellzeile"); } catch (e) { problems.push((e as Error).message); }
      continue;
    }
    try {
      const parts = name.split(/\s+/);
      const natRaw = get(c.nat), birth = get(c.birth), until = get(c.until), ena = get(c.enabled), clubRaw = get(c.club);
      const g = get(c.general), w = get(c.women);
      const handicaps: ParsedRow["handicaps"] = [];
      if (g !== null) handicaps.push({ category: "GENERAL", value: parseValue(g, `Zeile ${line} HCP General`) });
      if (w !== null) handicaps.push({ category: "WOMEN", value: parseValue(w, `Zeile ${line} HCP Femenino`) });
      if (ena !== null && ena !== "Ja" && ena !== "Nein") throw new Error(`Zeile ${line}: Habilitado "${ena}"`);
      rows.push({
        fullName: name,
        // Reihenfolge der Namensteile ist in der Quelle nicht einheitlich: nur Näherung, Anzeige nutzt fullName.
        firstName: parts.slice(0, -1).join(" "),
        lastName: parts[parts.length - 1],
        searchName: normalize(name),
        nationality: natRaw ? (NATIONALITY[natRaw] ?? natRaw) : null,
        birthYear: birth ? Number(parseDate(birth, `Zeile ${line} Geburtsdatum`).slice(0, 4)) : null,
        club: clubRaw && clubRaw !== "No informado" ? clubRaw : null,
        validUntil: until ? parseDate(until, `Zeile ${line} Gültig bis`) : null,
        enabled: ena === null ? null : ena === "Ja",
        handicaps,
      });
    } catch (e) {
      problems.push((e as Error).message);
    }
  }

  if (!validFrom) problems.push('Kein "Stand: TT.MM.JJJJ" in der Quellzeile gefunden.');
  if (rows.length === 0) problems.push("Keine Spielerzeilen gefunden.");
  if (problems.length) throw new Error("Datei nicht importierbar:\n - " + problems.join("\n - "));
  return { validFrom: validFrom as unknown as string, rows };
}

export async function saveAapList(prisma: PrismaClient, list: ParsedList, sourceFile: string) {
  const validFrom = new Date(list.validFrom + "T00:00:00Z");
  const withHcp = list.rows.filter((r) => r.handicaps.length);

  return prisma.$transaction(async (tx) => {
    const committee = await tx.committee.upsert({
      where: { country_name: { country: COMMITTEE.country, name: COMMITTEE.name } },
      create: COMMITTEE,
      update: { abbreviation: COMMITTEE.abbreviation, countryCode: COMMITTEE.countryCode },
    });
    const exists = await tx.handicapList.findUnique({
      where: { committeeId_validFrom_sourceFile: { committeeId: committee.id, validFrom, sourceFile } },
    });
    if (exists) throw new Error("Diese Liste wurde schon importiert. Abbruch, nichts geändert.");

    const dbList = await tx.handicapList.create({
      data: { committeeId: committee.id, validFrom, sourceFile, isTestData: false },
    });

    let created = 0, reused = 0, flagged = 0;
    for (const r of withHcp) {
      // Gleicher Name + gleiches Geburtsjahr = derselbe Spieler. Gleicher Name, anderes Jahr: nicht mergen, markieren.
      const same = await tx.player.findMany({ where: { searchName: r.searchName } });
      let player = same.find((p) => p.birthYear === r.birthYear);
      if (player) reused++;
      else {
        const unsure = same.length > 0;
        player = await tx.player.create({
          data: {
            fullName: r.fullName, firstName: r.firstName, lastName: r.lastName, searchName: r.searchName,
            birthYear: r.birthYear, nationality: r.nationality, needsReview: unsure,
          },
        });
        created++;
        if (unsure) {
          flagged++;
          await tx.player.updateMany({ where: { id: { in: same.map((p) => p.id) } }, data: { needsReview: true } });
        }
      }
      await tx.handicap.createMany({
        data: r.handicaps.map((h) => ({
          playerId: player!.id, listId: dbList.id, value: h.value, category: h.category,
          validUntil: r.validUntil ? new Date(r.validUntil + "T00:00:00Z") : null,
          enabled: r.enabled, club: r.club,
        })),
      });
    }
    return { created, reused, flagged, handicaps: withHcp.reduce((n, r) => n + r.handicaps.length, 0) };
  });
}
