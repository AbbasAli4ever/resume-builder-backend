/*
  Warnings:

  - You are about to drop the column `lastResendAt` on the `VerificationCode` table. All the data in the column will be lost.
  - You are about to drop the column `resendCount` on the `VerificationCode` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "User" ADD COLUMN     "is_verifyed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "password" TEXT;

-- AlterTable
ALTER TABLE "VerificationCode" DROP COLUMN "lastResendAt",
DROP COLUMN "resendCount";
