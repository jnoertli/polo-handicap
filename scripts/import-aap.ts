/**
 * Import der AAP-Liste per Kommandozeile (Alternative zur Admin-Seite).
 *   npx tsx scripts/import-aap.ts <datei.xlsx>            # Dry-Run
 *   DATABASE_URL=... npx tsx scripts/import-aap.ts <datei.xlsx> --commit
 * Die Datei enthält personenbezogene Daten und gehört NICHT ins Repository.
 */
import { readFileSync } from "node:fs";
import * as path from "node:path";
import { PrismaClient } from "@prisma/client";
import { COMMITTEE, parseAapWorkbook, saveAapList } from "../lib/import-aap";

async function main() {
  const file = process.argv[2];
  const commit = process.argv.includes("--commit");
  if (!file) throw new Error("Aufruf: npx tsx scripts/import-aap.ts <datei.xlsx> [--commit]");

  const list = await parseAapWorkbook(readFileSync(file));
  const sourceFile = path.basename(file);
  console.log(`Komitee:   ${COMMITTEE.name} (${COMMITTEE.country})`);
  console.log(`Liste:     ${sourceFile}, gültig ab ${list.validFrom}`);
  console.log(`Spieler:   ${list.rows.length}, Handicaps: ${list.rows.reduce((n, r) => n + r.handicaps.length, 0)}`);
  if (!commit) return console.log("\nDry-Run: nichts geschrieben. Zum Speichern --commit anhängen.");

  const prisma = new PrismaClient();
  try {
    const r = await saveAapList(prisma, list, sourceFile);
    console.log(`\nGespeichert: ${r.created} neue Spieler, ${r.reused} bestehende, ${r.flagged} zur Prüfung markiert.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
