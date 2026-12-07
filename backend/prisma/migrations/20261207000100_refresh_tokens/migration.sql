DELETE FROM "RefreshToken";
/*
  Warnings:

  - You are about to drop the column `revokedAt` on the `RefreshToken` table. All the data in the column will be lost.
  - You are about to drop the column `tokenHash` on the `RefreshToken` table. All the data in the column will be lost.
  - Added the required column `familyExpiresAt` to the `RefreshToken` table without a default value. This is not possible if the table is not empty.
  - Added the required column `familyId` to the `RefreshToken` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "RefreshToken" DROP CONSTRAINT "RefreshToken_userId_fkey";

-- DropIndex
DROP INDEX "RefreshToken_tokenHash_key";

-- AlterTable
ALTER TABLE "RefreshToken" DROP COLUMN "revokedAt",
DROP COLUMN "tokenHash",
ADD COLUMN     "claims" JSONB,
ADD COLUMN     "familyExpiresAt" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "familyId" TEXT NOT NULL,
ADD COLUMN     "usedAt" TIMESTAMP(3),
ALTER COLUMN "createdAt" DROP DEFAULT;

-- CreateTable
CREATE TABLE "RevokedRefreshFamily" (
    "familyId" TEXT NOT NULL,
    "familyExpiresAt" TIMESTAMP(3),

    CONSTRAINT "RevokedRefreshFamily_pkey" PRIMARY KEY ("familyId")
);

-- CreateIndex
CREATE INDEX "RevokedRefreshFamily_familyExpiresAt_idx" ON "RevokedRefreshFamily"("familyExpiresAt");

-- CreateIndex
CREATE INDEX "RefreshToken_familyId_idx" ON "RefreshToken"("familyId");

-- CreateIndex
CREATE INDEX "RefreshToken_familyExpiresAt_idx" ON "RefreshToken"("familyExpiresAt");
