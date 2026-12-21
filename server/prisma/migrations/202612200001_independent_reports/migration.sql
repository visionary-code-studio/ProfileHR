-- Preserve all existing reports and candidate relations. Standalone reports need no synthetic candidate consent.
ALTER TABLE "Report" ALTER COLUMN "candidateId" DROP NOT NULL;
ALTER TABLE "Report" ADD COLUMN "sourceUrl" TEXT, ADD COLUMN "createdByUserId" TEXT,
ADD COLUMN "requestKey" TEXT, ADD COLUMN "requestHash" TEXT, ADD COLUMN "retentionUntil" TIMESTAMP(3);
CREATE UNIQUE INDEX "Report_organizationId_requestKey_key" ON "Report"("organizationId", "requestKey");
CREATE INDEX "Report_retentionUntil_idx" ON "Report"("retentionUntil");
