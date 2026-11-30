-- CreateEnum
CREATE TYPE "HandicapCategory" AS ENUM ('MEN', 'WOMEN', 'ARENA', 'UNSPECIFIED');

-- CreateTable
CREATE TABLE "Committee" (
    "id" SERIAL NOT NULL,
    "country" TEXT NOT NULL,
    "countryCode" VARCHAR(3),
    "name" TEXT NOT NULL,
    "contactPerson" TEXT,
    "website" TEXT,

    CONSTRAINT "Committee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Player" (
    "id" SERIAL NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "searchName" TEXT NOT NULL,
    "birthYear" INTEGER,
    "nationality" TEXT,
    "needsReview" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Player_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HandicapList" (
    "id" SERIAL NOT NULL,
    "committeeId" INTEGER NOT NULL,
    "validFrom" DATE NOT NULL,
    "sourceFile" TEXT NOT NULL,
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isTestData" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "HandicapList_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Handicap" (
    "id" SERIAL NOT NULL,
    "playerId" INTEGER NOT NULL,
    "listId" INTEGER NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "category" "HandicapCategory" NOT NULL DEFAULT 'UNSPECIFIED',

    CONSTRAINT "Handicap_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Committee_country_name_key" ON "Committee"("country", "name");

-- CreateIndex
CREATE INDEX "Player_searchName_idx" ON "Player"("searchName");

-- CreateIndex
CREATE UNIQUE INDEX "HandicapList_committeeId_validFrom_sourceFile_key" ON "HandicapList"("committeeId", "validFrom", "sourceFile");

-- CreateIndex
CREATE INDEX "Handicap_listId_idx" ON "Handicap"("listId");

-- CreateIndex
CREATE UNIQUE INDEX "Handicap_playerId_listId_category_key" ON "Handicap"("playerId", "listId", "category");

-- AddForeignKey
ALTER TABLE "HandicapList" ADD CONSTRAINT "HandicapList_committeeId_fkey" FOREIGN KEY ("committeeId") REFERENCES "Committee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Handicap" ADD CONSTRAINT "Handicap_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Handicap" ADD CONSTRAINT "Handicap_listId_fkey" FOREIGN KEY ("listId") REFERENCES "HandicapList"("id") ON DELETE CASCADE ON UPDATE CASCADE;

