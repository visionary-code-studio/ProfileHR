-- Retain existing subscription rows; allow history without overwriting provider identifiers.
ALTER TYPE "SubscriptionStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';
DROP INDEX "Subscription_organizationId_key";
CREATE INDEX "Subscription_organizationId_createdAt_idx" ON "Subscription"("organizationId", "createdAt");
ALTER TABLE "Subscription" ADD COLUMN "checkoutUrl" TEXT, ADD COLUMN "pendingPlanKey" TEXT;
CREATE TABLE "PaymentRecord" ("id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "providerId" TEXT NOT NULL, "subscriptionId" TEXT NOT NULL, "amountPaise" INTEGER NOT NULL, "currency" TEXT NOT NULL, "status" TEXT NOT NULL, "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "PaymentRecord_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "PaymentRecord_providerId_key" ON "PaymentRecord"("providerId");
CREATE INDEX "PaymentRecord_organizationId_recordedAt_idx" ON "PaymentRecord"("organizationId", "recordedAt");
ALTER TABLE "PaymentRecord" ADD CONSTRAINT "PaymentRecord_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
