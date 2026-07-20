-- CreateTable
CREATE TABLE "CanonicalRole" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "family" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CanonicalRole_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResumeTemplate" (
    "id" TEXT NOT NULL,
    "canonicalRoleId" TEXT NOT NULL,
    "sourcePersonId" INTEGER NOT NULL,
    "content" JSONB NOT NULL,
    "isEnriched" BOOLEAN NOT NULL DEFAULT false,
    "qualityScore" DOUBLE PRECISION,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'published',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ResumeTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CanonicalRole_name_key" ON "CanonicalRole"("name");

-- CreateIndex
CREATE UNIQUE INDEX "CanonicalRole_slug_key" ON "CanonicalRole"("slug");

-- CreateIndex
CREATE INDEX "CanonicalRole_slug_idx" ON "CanonicalRole"("slug");

-- CreateIndex
CREATE INDEX "ResumeTemplate_canonicalRoleId_isEnriched_qualityScore_idx" ON "ResumeTemplate"("canonicalRoleId", "isEnriched", "qualityScore");

-- CreateIndex
CREATE INDEX "ResumeTemplate_status_idx" ON "ResumeTemplate"("status");

-- CreateIndex
CREATE UNIQUE INDEX "ResumeTemplate_canonicalRoleId_sourcePersonId_key" ON "ResumeTemplate"("canonicalRoleId", "sourcePersonId");

-- AddForeignKey
ALTER TABLE "ResumeTemplate" ADD CONSTRAINT "ResumeTemplate_canonicalRoleId_fkey" FOREIGN KEY ("canonicalRoleId") REFERENCES "CanonicalRole"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
