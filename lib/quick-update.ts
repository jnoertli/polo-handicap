import type { HandicapCategory, PrismaClient } from "@prisma/client";
import { HCP_MAX, HCP_MIN } from "@/lib/import/values";

/** Präfix der Quelldatei aller von Hand eingetragenen Änderungen (so findet die Admin-Seite sie wieder). */
export const MANUAL_PREFIX = "Manual update ";
export const MANUAL_NOTE = "Entered by an administrator (for example a mid-season change). Categories not named in the source were copied unchanged from the previous list.";

export type QuickInput = {
  playerId: number;
  committeeId: number;
  category: HandicapCategory;
  value: number;
  temporary: boolean;
  /** YYYY-MM-DD, ab wann der neue Wert gilt */
  validFrom: string;
  /** Quelle der Änderung, Pflicht (z. B. "AAP announcement, mid-season change") */
  source: string;
};

const CATS: HandicapCategory[] = ["GENERAL", "MIXED", "MEN", "WOMEN", "ARENA", "MEN_ARENA", "WOMEN_ARENA", "AMATEUR", "YOUTH", "UNSPECIFIED"];

/**
 * Ein einzelnes Handicap eines Spielers in einem Land von Hand ändern. Es entsteht (oder wird wiederverwendet) eine kleine neue Liste
 * "Manual update <Datum> · <Quelle>" des Komitees; nichts Bestehendes wird überschrieben. Weitere Kategorien des Spielers aus der
 * bis dahin gültigen Liste werden unverändert in die neue Liste kopiert, weil die Spielerseite pro Komitee nur die neueste Liste zeigt.
 */
export async function applyQuickUpdate(prisma: PrismaClient, i: QuickInput) {
  if (!Number.isFinite(i.value) || i.value < HCP_MIN || i.value > HCP_MAX) throw new Error(`The value must be between ${HCP_MIN} and ${HCP_MAX}.`);
  if (!CATS.includes(i.category)) throw new Error("Unknown category.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.validFrom) || Number.isNaN(Date.parse(i.validFrom))) throw new Error("Enter the date as YYYY-MM-DD.");
  const validFrom = new Date(i.validFrom + "T00:00:00Z");
  if (validFrom.getTime() > Date.now() + 366 * 86_400_000) throw new Error("The date is more than a year ahead.");
  const source = i.source.replace(/\s+/g, " ").trim();
  if (source.length < 3 || source.length > 120) throw new Error("Describe the source in 3 to 120 characters (who announced the change).");
  const sourceFile = `${MANUAL_PREFIX}${i.validFrom} · ${source}`;

  return prisma.$transaction(async (tx) => {
    const player = await tx.player.findUnique({ where: { id: i.playerId }, select: { id: true, fullName: true } });
    if (!player) throw new Error("Player not found.");
    const committee = await tx.committee.findUnique({ where: { id: i.committeeId } });
    if (!committee) throw new Error("Committee not found.");

    // bis zum Datum gültige Liste des Spielers in diesem Komitee
    const mine = await tx.handicap.findMany({
      where: { playerId: i.playerId, list: { committeeId: i.committeeId, validFrom: { lte: validFrom } } },
      include: { list: true },
      orderBy: [{ list: { validFrom: "desc" } }, { list: { importedAt: "desc" } }],
    });
    if (!mine.length) throw new Error(`${player.fullName} has no handicap in ${committee.country} on or before ${i.validFrom}. Import a list first.`);
    const prevListId = mine[0].listId;
    const prev = mine.filter((h) => h.listId === prevListId);

    const list = await tx.handicapList.upsert({
      where: { committeeId_validFrom_sourceFile: { committeeId: i.committeeId, validFrom, sourceFile } },
      update: {},
      create: { committeeId: i.committeeId, validFrom, sourceFile, note: MANUAL_NOTE, isTestData: false },
    });

    const old = prev.find((h) => h.category === i.category) ?? null;
    const club = old?.club ?? prev.find((h) => h.club)?.club ?? null;
    let carried = 0;
    if (prevListId !== list.id) {
      for (const h of prev) {
        if (h.category === i.category) continue;
        await tx.handicap.upsert({
          where: { playerId_listId_category: { playerId: i.playerId, listId: list.id, category: h.category } },
          update: {},
          create: { playerId: i.playerId, listId: list.id, category: h.category, value: h.value, status: h.status, temporary: h.temporary, club: h.club },
        });
        carried++;
      }
    }
    const row = await tx.handicap.upsert({
      where: { playerId_listId_category: { playerId: i.playerId, listId: list.id, category: i.category } },
      update: { value: i.value, status: null, temporary: i.temporary, club, statusText: null, enabled: null, validUntil: null },
      create: { playerId: i.playerId, listId: list.id, category: i.category, value: i.value, temporary: i.temporary, club },
    });
    return { name: player.fullName, listId: list.id, handicapId: row.id, sourceFile, old: old ? { value: old.value, status: old.status } : null, carried };
  });
}

/** Alle Handicaps eines Spielers aus einer von Hand angelegten Liste entfernen (die frühere Liste bleibt unberührt); leere Liste wird gelöscht. */
export async function undoQuickUpdate(prisma: PrismaClient, listId: number, playerId: number) {
  return prisma.$transaction(async (tx) => {
    const list = await tx.handicapList.findUnique({ where: { id: listId } });
    if (!list || !list.sourceFile.startsWith(MANUAL_PREFIX)) throw new Error("This is not a manual update list.");
    const del = await tx.handicap.deleteMany({ where: { listId, playerId } });
    const left = await tx.handicap.count({ where: { listId } });
    if (left === 0) await tx.handicapList.delete({ where: { id: listId } });
    return { removed: del.count, listDeleted: left === 0 };
  });
}
