ALTER TABLE "Notification" ADD COLUMN "actionType" TEXT;
ALTER TABLE "Notification" ADD COLUMN "actionPayload" JSONB;

ALTER TABLE "FinancialObligation" ADD COLUMN "reminderAt" TIMESTAMP(3);
ALTER TABLE "FinancialObligation" ADD COLUMN "reminderSentAt" TIMESTAMP(3);
ALTER TABLE "FinancialObligation" ADD COLUMN "reminderChannels" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "FinancialObligation" ADD COLUMN "whatsappPhone" TEXT;
ALTER TABLE "FinancialObligation" ADD COLUMN "whatsappReminderStatus" TEXT;
ALTER TABLE "FinancialObligation" ADD COLUMN "lastReminderError" TEXT;

CREATE INDEX "FinancialObligation_userId_reminderAt_reminderSentAt_idx"
ON "FinancialObligation"("userId", "reminderAt", "reminderSentAt");
