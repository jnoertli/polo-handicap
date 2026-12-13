-- AlterTable: Statuscodes (NR, NC, SNP ...) statt eines Werts speichern
ALTER TABLE "Handicap" ALTER COLUMN "value" DROP NOT NULL;
ALTER TABLE "Handicap" ADD COLUMN     "status" TEXT;
ALTER TABLE "Handicap" ADD CONSTRAINT "Handicap_value_or_status" CHECK (("value" IS NOT NULL) <> ("status" IS NOT NULL));
