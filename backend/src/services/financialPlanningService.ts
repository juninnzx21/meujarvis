import { Prisma, type FinancialObligationStatus, type FinancialPlanSnapshotSource } from "@prisma/client";
import { prisma } from "../prisma/client.js";
import { writeSystemLog } from "./systemLogService.js";

export type FinancialObligationInput = {
  sourceKey: string;
  creditor: string;
  description: string;
  amount: number | string;
  dueDate?: string | null;
  status?: FinancialObligationStatus;
  installmentNumber?: number | null;
  installmentTotal?: number | null;
  paidAt?: string | null;
  source?: FinancialPlanSnapshotSource;
  notes?: string | null;
  metadata?: Prisma.InputJsonValue;
};

export type FinancialSnapshotInput = {
  sourceKey: string;
  referenceDate: string;
  bankBalance?: number | string | null;
  cashBalance?: number | string | null;
  cdbBalance?: number | string | null;
  bankIncome?: number | string | null;
  bankExpenses?: number | string | null;
  grossRevenue?: number | string | null;
  estimatedProfit?: number | string | null;
  weeklyNeed?: number | string | null;
  dailyGrossTarget?: number | string | null;
  dailyNetTarget?: number | string | null;
  source?: FinancialPlanSnapshotSource;
  notes?: string | null;
  metadata?: Prisma.InputJsonValue;
};

function decimalOrNull(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return null;
  return new Prisma.Decimal(value);
}

function dateOrNull(value: string | null | undefined, field: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw Object.assign(new Error(`Data invalida em ${field}.`), { statusCode: 400 });
  return date;
}

function requiredDate(value: string, field: string) {
  const date = dateOrNull(value, field);
  if (!date) throw Object.assign(new Error(`Informe ${field}.`), { statusCode: 400 });
  return date;
}

function jsonOrUndefined(value: Prisma.InputJsonValue | undefined) {
  return value === undefined ? undefined : value;
}

export const financialPlanningService = {
  async listObligations(userId: string, status?: FinancialObligationStatus) {
    return prisma.financialObligation.findMany({
      where: { userId, ...(status ? { status } : {}) },
      orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }]
    });
  },

  async listSnapshots(userId: string) {
    return prisma.financialPlanSnapshot.findMany({ where: { userId }, orderBy: { referenceDate: "desc" }, take: 50 });
  },

  async current(userId: string) {
    const [snapshot, obligations] = await Promise.all([
      prisma.financialPlanSnapshot.findFirst({ where: { userId }, orderBy: [{ referenceDate: "desc" }, { createdAt: "desc" }] }),
      this.listObligations(userId, "pending")
    ]);
    return { snapshot, obligations };
  },

  async createObligation(userId: string, input: FinancialObligationInput, db: Prisma.TransactionClient = prisma) {
    const amount = new Prisma.Decimal(input.amount).abs();
    if (!amount.gt(0)) throw Object.assign(new Error("O valor da obrigacao deve ser maior que zero."), { statusCode: 400 });
    const obligation = await db.financialObligation.upsert({
      where: { userId_sourceKey: { userId, sourceKey: input.sourceKey } },
      update: {
        creditor: input.creditor,
        description: input.description,
        amount,
        dueDate: dateOrNull(input.dueDate, "vencimento"),
        status: input.status ?? "pending",
        installmentNumber: input.installmentNumber ?? null,
        installmentTotal: input.installmentTotal ?? null,
        paidAt: dateOrNull(input.paidAt, "data de pagamento"),
        source: input.source ?? "manual",
        notes: input.notes ?? null,
        metadata: jsonOrUndefined(input.metadata)
      },
      create: {
        userId,
        sourceKey: input.sourceKey,
        creditor: input.creditor,
        description: input.description,
        amount,
        dueDate: dateOrNull(input.dueDate, "vencimento"),
        status: input.status ?? "pending",
        installmentNumber: input.installmentNumber ?? null,
        installmentTotal: input.installmentTotal ?? null,
        paidAt: dateOrNull(input.paidAt, "data de pagamento"),
        source: input.source ?? "manual",
        notes: input.notes ?? null,
        metadata: jsonOrUndefined(input.metadata)
      }
    });
    return obligation;
  },

  async updateObligation(userId: string, id: string, input: Partial<Pick<FinancialObligationInput, "status" | "dueDate" | "paidAt" | "notes" | "amount" | "description" | "creditor">>) {
    await prisma.financialObligation.findFirstOrThrow({ where: { id, userId } });
    return prisma.financialObligation.update({
      where: { id },
      data: {
        ...(input.status ? { status: input.status } : {}),
        ...(input.creditor ? { creditor: input.creditor } : {}),
        ...(input.description ? { description: input.description } : {}),
        ...(input.amount !== undefined ? { amount: new Prisma.Decimal(input.amount).abs() } : {}),
        ...(input.dueDate !== undefined ? { dueDate: dateOrNull(input.dueDate, "vencimento") } : {}),
        ...(input.paidAt !== undefined ? { paidAt: dateOrNull(input.paidAt, "data de pagamento") } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {})
      }
    });
  },

  async upsertSnapshot(userId: string, input: FinancialSnapshotInput, db: Prisma.TransactionClient = prisma) {
    const referenceDate = requiredDate(input.referenceDate, "data de referencia");
    return db.financialPlanSnapshot.upsert({
      where: { userId_sourceKey: { userId, sourceKey: input.sourceKey } },
      update: {
        referenceDate,
        bankBalance: decimalOrNull(input.bankBalance),
        cashBalance: decimalOrNull(input.cashBalance),
        cdbBalance: decimalOrNull(input.cdbBalance),
        bankIncome: decimalOrNull(input.bankIncome),
        bankExpenses: decimalOrNull(input.bankExpenses),
        grossRevenue: decimalOrNull(input.grossRevenue),
        estimatedProfit: decimalOrNull(input.estimatedProfit),
        weeklyNeed: decimalOrNull(input.weeklyNeed),
        dailyGrossTarget: decimalOrNull(input.dailyGrossTarget),
        dailyNetTarget: decimalOrNull(input.dailyNetTarget),
        source: input.source ?? "manual",
        notes: input.notes ?? null,
        metadata: jsonOrUndefined(input.metadata)
      },
      create: {
        userId,
        sourceKey: input.sourceKey,
        referenceDate,
        bankBalance: decimalOrNull(input.bankBalance),
        cashBalance: decimalOrNull(input.cashBalance),
        cdbBalance: decimalOrNull(input.cdbBalance),
        bankIncome: decimalOrNull(input.bankIncome),
        bankExpenses: decimalOrNull(input.bankExpenses),
        grossRevenue: decimalOrNull(input.grossRevenue),
        estimatedProfit: decimalOrNull(input.estimatedProfit),
        weeklyNeed: decimalOrNull(input.weeklyNeed),
        dailyGrossTarget: decimalOrNull(input.dailyGrossTarget),
        dailyNetTarget: decimalOrNull(input.dailyNetTarget),
        source: input.source ?? "manual",
        notes: input.notes ?? null,
        metadata: jsonOrUndefined(input.metadata)
      }
    });
  },

  async importChatSnapshot(userId: string, input: { snapshot: FinancialSnapshotInput; obligations: FinancialObligationInput[] }) {
    const snapshot = await this.upsertSnapshot(userId, { ...input.snapshot, source: "chat" });
    let createdOrUpdated = 0;
    for (const obligation of input.obligations) {
      await this.createObligation(userId, { ...obligation, source: "chat" });
      createdOrUpdated += 1;
    }
    await writeSystemLog({
      userId,
      module: "finance",
      action: "chat_snapshot_import",
      message: "Snapshot financeiro da conversa importado para planejamento",
      metadata: { sourceKey: input.snapshot.sourceKey, obligations: createdOrUpdated, referenceDate: snapshot.referenceDate.toISOString().slice(0, 10) }
    });
    return { snapshot, obligations: await this.listObligations(userId), importedObligations: createdOrUpdated };
  }
};

