ALTER TABLE "ConsentRequest" ADD COLUMN "consentStatement" TEXT;
ALTER TABLE "Subscription" ADD COLUMN "lastWebhookAt" TIMESTAMP(3);
