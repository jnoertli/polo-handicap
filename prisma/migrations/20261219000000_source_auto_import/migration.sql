-- AlterTable
ALTER TABLE "Source" ADD COLUMN     "autoImport" BOOLEAN NOT NULL DEFAULT false;

-- Volle Automatik für Quellen mit Abruf-Parser (Wunsch des Nutzers 2026-12-12); Plausibilitätsprüfung im Code.
UPDATE "Source" SET "autoImport" = true WHERE "fipName" IN ('South African Polo Association', 'Asociacion Argentina de Polo');
