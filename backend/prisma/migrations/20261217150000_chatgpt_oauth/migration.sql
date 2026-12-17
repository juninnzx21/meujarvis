CREATE TABLE "ChatgptGrant" (
  "digest" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "family" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "scope" TEXT NOT NULL,
  "challenge" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ChatgptGrant_pkey" PRIMARY KEY ("digest"),
  CONSTRAINT "ChatgptGrant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ChatgptGrant_userId_family_idx" ON "ChatgptGrant"("userId", "family");
CREATE INDEX "ChatgptGrant_expiresAt_idx" ON "ChatgptGrant"("expiresAt");
