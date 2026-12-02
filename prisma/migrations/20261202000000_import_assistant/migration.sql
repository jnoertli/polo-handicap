-- AlterEnum
ALTER TYPE "HandicapCategory" ADD VALUE 'MIXED';

-- CreateEnum
CREATE TYPE "CandidateStatus" AS ENUM ('PENDING', 'MERGED', 'DISTINCT');

-- AlterTable
ALTER TABLE "Committee" ADD COLUMN "importMapping" JSONB;

-- Länderbezeichnung einheitlich auf Englisch (wie im FIP-Verzeichnis)
UPDATE "Committee" SET "country" = 'Argentina' WHERE "country" = 'Argentinien';

-- AlterTable
ALTER TABLE "Player" ADD COLUMN "nameKey" TEXT NOT NULL DEFAULT '';

-- Bestehende Spieler: Namensteile alphabetisch sortiert
UPDATE "Player" p SET "nameKey" = COALESCE((
  SELECT string_agg(t, ' ' ORDER BY t)
  FROM (SELECT DISTINCT unnest(string_to_array(p."searchName", ' ')) AS t) x
  WHERE t <> ''
), '');

-- CreateTable
CREATE TABLE "DuplicateCandidate" (
    "id" SERIAL NOT NULL,
    "playerAId" INTEGER NOT NULL,
    "playerBId" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "CandidateStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DuplicateCandidate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Player_nameKey_idx" ON "Player"("nameKey");

-- CreateIndex
CREATE INDEX "DuplicateCandidate_status_idx" ON "DuplicateCandidate"("status");

-- CreateIndex
CREATE UNIQUE INDEX "DuplicateCandidate_playerAId_playerBId_key" ON "DuplicateCandidate"("playerAId", "playerBId");

-- AddForeignKey
ALTER TABLE "DuplicateCandidate" ADD CONSTRAINT "DuplicateCandidate_playerAId_fkey" FOREIGN KEY ("playerAId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DuplicateCandidate" ADD CONSTRAINT "DuplicateCandidate_playerBId_fkey" FOREIGN KEY ("playerBId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
