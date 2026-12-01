-- AlterEnum
ALTER TYPE "HandicapCategory" ADD VALUE 'GENERAL';

-- AlterTable
ALTER TABLE "Handicap" ADD COLUMN "validUntil" DATE,
ADD COLUMN "enabled" BOOLEAN,
ADD COLUMN "club" TEXT;
