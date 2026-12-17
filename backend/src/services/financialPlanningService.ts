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
  reminderAt?: string | null;
  reminderChannels?: string[];
  whatsappPhone?: string | null;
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

const reminderChannelSet = new Set(["app", "whatsapp"]);

function normalizeReminderChannels(value: string[] | undefined, reminderAt: string | null | undefined) {
  if (!reminderAt && !value?.length) return [];
  const channels = [...new Set(value?.length ? value : ["app"])]
    .map((channel) => channel.trim().toLowerCase());
  if (!channels.length || channels.some((channel) => !reminderChannelSet.has(channel))) {
    throw Object.assign(new Error("Canais de lembrete invalidos. Use app e/ou whatsapp."), { statusCode: 400 });
  }
  if (!channels.includes("app")) channels.unshift("app");
  return channels;
}

function normalizeWhatsAppPhone(value: string | null | undefined, channels: string[]) {
  if (!value) {
    if (channels.includes("whatsapp")) throw Object.assign(new Error("Informe o numero de WhatsApp com DDI para o lembrete."), { statusCode: 400 });
    return null;
  }
  const phone = value.replace(/\D/g, "");
  if (!/^\d{10,15}$/.test(phone)) throw Object.assign(new Error("Numero de WhatsApp invalido. Use DDI e DDD."), { statusCode: 400 });
  return phone;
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

  async getObligation(userId: string, id: string) {
    return prisma.financialObligation.findFirstOrThrow({ where: { id, userId } });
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
    const reminderChannels = normalizeReminderChannels(input.reminderChannels, input.reminderAt);
    const reminderAt = dateOrNull(input.reminderAt, "lembrete");
    const whatsappPhone = normalizeWhatsAppPhone(input.whatsappPhone, reminderChannels);
    const reminderWasProvided = input.reminderAt !== undefined || input.reminderChannels !== undefined || input.whatsappPhone !== undefined;
    const reminderUpdate = reminderWasProvided ? {
      reminderAt,
      reminderSentAt: null,
      reminderChannels,
      whatsappPhone,
      whatsappReminderStatus: reminderChannels.includes("whatsapp") ? "scheduled" : null,
      lastReminderError: null
    } : {};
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
        ...reminderUpdate,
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
        reminderAt: reminderWasProvided ? reminderAt : null,
        reminderChannels: reminderWasProvided ? reminderChannels : [],
        whatsappPhone: reminderWasProvided ? whatsappPhone : null,
        whatsappReminderStatus: reminderWasProvided && reminderChannels.includes("whatsapp") ? "scheduled" : null,
        source: input.source ?? "manual",
        notes: input.notes ?? null,
        metadata: jsonOrUndefined(input.metadata)
      }
    });
    return obligation;
  },

  async updateObligation(userId: string, id: string, input: Partial<Pick<FinancialObligationInput, "status" | "dueDate" | "paidAt" | "notes" | "amount" | "description" | "creditor" | "reminderAt" | "reminderChannels" | "whatsappPhone">>) {
    await prisma.financialObligation.findFirstOrThrow({ where: { id, userId } });
    const current = await this.getObligation(userId, id);
    const reminderAt = input.reminderAt !== undefined ? dateOrNull(input.reminderAt, "lembrete") : current.reminderAt;
    const reminderChannels = input.reminderChannels !== undefined
      ? normalizeReminderChannels(input.reminderChannels, input.reminderAt)
      : input.reminderAt === null
        ? []
        : current.reminderChannels;
    const whatsappPhone = input.whatsappPhone !== undefined
      ? normalizeWhatsAppPhone(input.whatsappPhone, reminderChannels)
      : current.whatsappPhone;
    const clearWhatsAppPhone = input.reminderAt === null
      || (input.reminderChannels !== undefined && !reminderChannels.includes("whatsapp"));
    return prisma.financialObligation.update({
      where: { id },
      data: {
        ...(input.status ? { status: input.status } : {}),
        ...(input.creditor ? { creditor: input.creditor } : {}),
        ...(input.description ? { description: input.description } : {}),
        ...(input.amount !== undefined ? { amount: new Prisma.Decimal(input.amount).abs() } : {}),
        ...(input.dueDate !== undefined ? { dueDate: dateOrNull(input.dueDate, "vencimento") } : {}),
        ...(input.paidAt !== undefined ? { paidAt: dateOrNull(input.paidAt, "data de pagamento") } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
        ...(input.reminderAt !== undefined ? { reminderAt, reminderSentAt: null } : {}),
        ...(input.reminderChannels !== undefined ? { reminderChannels, reminderSentAt: null, whatsappReminderStatus: reminderChannels.includes("whatsapp") ? "scheduled" : null } : {}),
        ...(input.whatsappPhone !== undefined || clearWhatsAppPhone
          ? { whatsappPhone: clearWhatsAppPhone && input.whatsappPhone === undefined ? null : whatsappPhone }
          : {})
      }
    });
  },

  async confirmPayment(userId: string, id: string, paidAt?: string | null) {
    await this.getObligation(userId, id);
    return prisma.financialObligation.update({
      where: { id },
      data: { status: "paid", paidAt: dateOrNull(paidAt ?? new Date().toISOString(), "data de pagamento") }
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

