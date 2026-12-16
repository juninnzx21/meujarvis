-- Separate planning obligations and chat snapshots from confirmed bank transactions.
CREATE TYPE "FinancialObligationStatus" AS ENUM ('pending', 'paid', 'canceled');
CREATE TYPE "FinancialPlanSnapshotSource" AS ENUM ('chat', 'manual', 'import');

CREATE TABLE "FinancialObligation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "creditor" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "dueDate" TIMESTAMP(3),
    "status" "FinancialObligationStatus" NOT NULL DEFAULT 'pending',
    "installmentNumber" INTEGER,
    "installmentTotal" INTEGER,
    "paidAt" TIMESTAMP(3),
    "source" "FinancialPlanSnapshotSource" NOT NULL DEFAULT 'manual',
    "notes" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinancialObligation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FinancialPlanSnapshot" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "referenceDate" TIMESTAMP(3) NOT NULL,
    "bankBalance" DECIMAL(14,2),
    "cashBalance" DECIMAL(14,2),
    "cdbBalance" DECIMAL(14,2),
    "bankIncome" DECIMAL(14,2),
    "bankExpenses" DECIMAL(14,2),
    "grossRevenue" DECIMAL(14,2),
    "estimatedProfit" DECIMAL(14,2),
    "weeklyNeed" DECIMAL(14,2),
    "dailyGrossTarget" DECIMAL(14,2),
    "dailyNetTarget" DECIMAL(14,2),
    "source" "FinancialPlanSnapshotSource" NOT NULL DEFAULT 'manual',
    "notes" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinancialPlanSnapshot_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "FinancialObligation_userId_sourceKey_key" ON "FinancialObligation"("userId", "sourceKey");
CREATE INDEX "FinancialObligation_userId_status_dueDate_idx" ON "FinancialObligation"("userId", "status", "dueDate");
CREATE UNIQUE INDEX "FinancialPlanSnapshot_userId_sourceKey_key" ON "FinancialPlanSnapshot"("userId", "sourceKey");
CREATE INDEX "FinancialPlanSnapshot_userId_referenceDate_idx" ON "FinancialPlanSnapshot"("userId", "referenceDate");

ALTER TABLE "FinancialObligation" ADD CONSTRAINT "FinancialObligation_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FinancialPlanSnapshot" ADD CONSTRAINT "FinancialPlanSnapshot_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
