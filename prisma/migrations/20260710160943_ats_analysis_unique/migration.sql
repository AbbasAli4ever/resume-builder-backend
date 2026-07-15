-- AlterTable
ALTER TABLE "ResumeAnalysis" ADD COLUMN     "scoreVersion" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "ResumeAnalysis_documentId_key" ON "ResumeAnalysis"("documentId");

