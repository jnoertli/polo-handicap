-- AlterTable
ALTER TABLE "Committee" ADD COLUMN "abbreviation" TEXT NOT NULL DEFAULT '';

-- Ländercode von Alpha-3 auf Alpha-2 (falls das Import-Skript schon lief)
UPDATE "Committee" SET "countryCode" = 'AR' WHERE "countryCode" = 'ARG';
UPDATE "Committee" SET "abbreviation" = 'AAP' WHERE "name" LIKE '%Argentina de Polo%' AND "abbreviation" = '';
