CREATE TABLE "LeadgenChatConversation" (
 "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "organizationId" TEXT NOT NULL,
 "state" JSONB NOT NULL DEFAULT '{}', "version" INTEGER NOT NULL DEFAULT 0,
 "leaseUntil" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "LeadgenChatConversation_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "LeadgenChatConversation_userId_organizationId_updatedAt_idx" ON "LeadgenChatConversation"("userId", "organizationId", "updatedAt");
CREATE TABLE "LeadgenChatMessage" (
 "id" TEXT NOT NULL, "conversationId" TEXT NOT NULL, "role" TEXT NOT NULL,
 "text" TEXT NOT NULL, "payload" JSONB, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "LeadgenChatMessage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "LeadgenChatMessage_conversationId_createdAt_idx" ON "LeadgenChatMessage"("conversationId", "createdAt");
ALTER TABLE "LeadgenChatMessage" ADD CONSTRAINT "LeadgenChatMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "LeadgenChatConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeadgenChatConversation" ADD CONSTRAINT "LeadgenChatConversation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeadgenChatConversation" ADD CONSTRAINT "LeadgenChatConversation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
