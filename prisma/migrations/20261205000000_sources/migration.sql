-- CreateEnum
CREATE TYPE "SourceKind" AS ENUM ('UNKNOWN', 'WEB_PAGE', 'FILE_URL', 'ON_REQUEST', 'NOT_PUBLISHED');

-- CreateTable
CREATE TABLE "Source" (
    "id" SERIAL NOT NULL,
    "fipName" TEXT NOT NULL,
    "kind" "SourceKind" NOT NULL DEFAULT 'UNKNOWN',
    "url" TEXT,
    "note" TEXT,
    "lastCheckedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Source_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Source_fipName_key" ON "Source"("fipName");
