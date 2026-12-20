-- CreateTable
CREATE TABLE "MergeLog" (
    "id" SERIAL NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "keptPlayerId" INTEGER NOT NULL,
    "removed" JSONB NOT NULL,
    "kept" JSONB NOT NULL,
    "handicapIds" INTEGER[],
    "undoneAt" TIMESTAMP(3),

    CONSTRAINT "MergeLog_pkey" PRIMARY KEY ("id")
);
