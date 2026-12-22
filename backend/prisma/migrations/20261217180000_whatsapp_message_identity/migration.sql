ALTER TABLE "WhatsAppMessage" ADD COLUMN "messageId" TEXT;

CREATE UNIQUE INDEX "WhatsAppMessage_messageId_key" ON "WhatsAppMessage"("messageId");
