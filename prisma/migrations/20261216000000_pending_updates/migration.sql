-- CreateEnum
CREATE TYPE "PendingStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "PendingUpdate" (
    "id" SERIAL NOT NULL,
    "committeeId" INTEGER NOT NULL,
    "validFrom" DATE NOT NULL,
    "sourceFile" TEXT NOT NULL,
    "sourceUrl" TEXT,
    "note" TEXT,
    "origin" TEXT NOT NULL DEFAULT 'api',
    "rows" JSONB NOT NULL,
    "mapping" JSONB NOT NULL,
    "skippedCount" INTEGER NOT NULL DEFAULT 0,
    "status" "PendingStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),
    "result" TEXT,

    CONSTRAINT "PendingUpdate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PendingUpdate_status_idx" ON "PendingUpdate"("status");

-- AddForeignKey
ALTER TABLE "PendingUpdate" ADD CONSTRAINT "PendingUpdate_committeeId_fkey" FOREIGN KEY ("committeeId") REFERENCES "Committee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
