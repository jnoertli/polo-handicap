-- AlterTable
ALTER TABLE "User" ADD COLUMN "notifyChanges" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN "lastDigestAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "PlayerFollow" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "playerId" INTEGER NOT NULL,
    "reported" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlayerFollow_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PlayerFollow_userId_playerId_key" ON "PlayerFollow"("userId", "playerId");
CREATE INDEX "PlayerFollow_playerId_idx" ON "PlayerFollow"("playerId");

-- AddForeignKey
ALTER TABLE "PlayerFollow" ADD CONSTRAINT "PlayerFollow_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlayerFollow" ADD CONSTRAINT "PlayerFollow_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
