-- Listen-Übersicht: Arbeitsstand, Datei-Link, Kontakt-E-Mail und nächster Schritt je Verband.
CREATE TYPE "SourceStage" AS ENUM ('NOT_STARTED', 'REQUESTED', 'RECEIVED', 'IMPORTED', 'VERIFIED');

ALTER TABLE "Source"
  ADD COLUMN "stage" "SourceStage" NOT NULL DEFAULT 'NOT_STARTED',
  ADD COLUMN "fileLink" TEXT,
  ADD COLUMN "contactEmail" TEXT,
  ADD COLUMN "nextStep" TEXT;
