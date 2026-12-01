/**
 * Import der AAP-Handicapliste (Asociación Argentina de Polo) aus einer Excel-Datei.
 *
 *   npx tsx scripts/import-aap.ts <datei.xlsx>            # Dry-Run (Standard, keine Datenbank nötig)
 *   DATABASE_URL=... npx tsx scripts/import-aap.ts <datei.xlsx> --commit
 *
 * Die Datei enthält personenbezogene Daten und gehört NICHT ins Repository.
 */
import * as path from "node:path";
import * as XLSX from "xlsx";
import { HandicapCategory, PrismaClient } from "@prisma/client";

const COMMITTEE = {
  country: "Argentinien",
  countryCode: "ARG",
  name: "Asociación Argentina de Polo (AAP)",
  website: "https://aapolo.com",
};

const NATIONALITY: Record<string, string> = {
  Alemania: "Deutschland",
  Suiza: "Schweiz",
  Austria: "Österreich",
};

type Row = {
  fullName: string;
  firstName: string;
  lastName: string;
  searchName: string;
  nationality: string | null;
  birthYear: number | null;
  club: string | null;
  validUntil: Date | null;
  enabled: boolean | null;
  handicaps: { category: HandicapCategory; value: number }[];
};

export function normalize(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

function cell(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

function parseDate(s: string, where: string): Date {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(s);
  if (!m) throw new Error(`${where}: ungültiges Datum "${s}"`);
  return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
}

function parseValue(s: string, where: string): number {
  const n = Number(s.replace(",", "."));
  if (!Number.isFinite(n)) throw new Error(`${where}: ungültiger Handicap-Wert "${s}"`);
  return n;
}

function readList(file: string) {
  const ws = XLSX.readFile(file, { cellDates: false }).Sheets[XLSX.readFile(file).SheetNames[0]];
  const grid = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: false, defval: null });
  const header = (grid[0] ?? []).map((h) => cell(h));
  const col = (name: string) => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`Spalte "${name}" fehlt. Gefunden: ${header.join(", ")}`);
    return i;
  };
  const c = {
    name: col("Name"),
    nat: col("Nationalität"),
    birth: col("Geburtsdatum"),
    club: col("Club"),
    general: col("HCP General"),
    women: col("HCP Femenino"),
    until: col("Gültig bis"),
    enabled: col("Habilitado"),
  };

  const rows: Row[] = [];
  let validFrom: Date | null = null;
  const problems: string[] = [];

  grid.slice(1).forEach((r, idx) => {
    const line = idx + 2;
    const name = cell(r[c.name]);
    if (!name) return;
    const stand = /Stand:\s*(\d{2}\.\d{2}\.\d{4})/.exec(name);
    if (stand) {
      validFrom = parseDate(stand[1], "Quellzeile");
      return;
    }
    try {
      const parts = name.split(/\s+/);
      const natRaw = cell(r[c.nat]);
      const birth = cell(r[c.birth]);
      const until = cell(r[c.until]);
      const ena = cell(r[c.enabled]);
      const clubRaw = cell(r[c.club]);
      const handicaps: Row["handicaps"] = [];
      const g = cell(r[c.general]);
      const w = cell(r[c.women]);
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
        birthYear: birth ? parseDate(birth, `Zeile ${line} Geburtsdatum`).getUTCFullYear() : null,
        club: clubRaw && clubRaw !== "No informado" ? clubRaw : null,
        validUntil: until ? parseDate(until, `Zeile ${line} Gültig bis`) : null,
        enabled: ena === null ? null : ena === "Ja",
        handicaps,
      });
    } catch (e) {
      problems.push((e as Error).message);
    }
  });

  if (!validFrom) problems.push('Kein "Stand: TT.MM.JJJJ" in der Quellzeile gefunden.');
  if (problems.length) throw new Error("Datei nicht importierbar:\n - " + problems.join("\n - "));
  return { rows, validFrom: validFrom as unknown as Date };
}

async function main() {
  const file = process.argv[2];
  const commit = process.argv.includes("--commit");
  if (!file) throw new Error("Aufruf: npx tsx scripts/import-aap.ts <datei.xlsx> [--commit]");

  const { rows, validFrom } = readList(file);
  const sourceFile = path.basename(file);
  const withHcp = rows.filter((r) => r.handicaps.length);
  const noHcp = rows.filter((r) => !r.handicaps.length);

  console.log(`Komitee:    ${COMMITTEE.name} (${COMMITTEE.country})`);
  console.log(`Liste:      ${sourceFile}, gültig ab ${validFrom.toISOString().slice(0, 10)}`);
  console.log(`Spieler:    ${rows.length} (${withHcp.length} mit Handicap, ${noHcp.length} ohne Handicap-Wert)`);
  console.log(`Handicaps:  ${rows.reduce((n, r) => n + r.handicaps.length, 0)}`);
  for (const r of noHcp) console.log(`  ohne Handicap-Wert, wird nicht importiert: ${r.fullName}`);

  if (!commit) {
    console.log("\nDry-Run: nichts geschrieben. Zum Speichern --commit anhängen.");
    return;
  }

  const prisma = new PrismaClient();
  try {
    await prisma.$transaction(async (tx) => {
      const committee = await tx.committee.upsert({
        where: { country_name: { country: COMMITTEE.country, name: COMMITTEE.name } },
        create: COMMITTEE,
        update: {},
      });
      const exists = await tx.handicapList.findUnique({
        where: { committeeId_validFrom_sourceFile: { committeeId: committee.id, validFrom, sourceFile } },
      });
      if (exists) throw new Error("Diese Liste wurde schon importiert. Abbruch, nichts geändert.");

      const list = await tx.handicapList.create({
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
            playerId: player!.id, listId: list.id, value: h.value, category: h.category,
            validUntil: r.validUntil, enabled: r.enabled, club: r.club,
          })),
        });
      }
      console.log(`\nGespeichert: ${created} neue Spieler, ${reused} bestehende, ${flagged} zur Prüfung markiert.`);
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
