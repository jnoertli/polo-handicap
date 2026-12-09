-- AlterTable
ALTER TABLE "Source" ADD COLUMN     "autoCheckedAt" TIMESTAMP(3),
ADD COLUMN     "autoStatus" TEXT,
ADD COLUMN     "changeDetectedAt" TIMESTAMP(3),
ADD COLUMN     "contentHash" TEXT;
