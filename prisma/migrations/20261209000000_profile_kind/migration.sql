-- CreateEnum
CREATE TYPE "ProfileKind" AS ENUM ('PLAYER', 'OTHER');

-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "kind" "ProfileKind" NOT NULL DEFAULT 'PLAYER',
ADD COLUMN     "otherRole" TEXT;
