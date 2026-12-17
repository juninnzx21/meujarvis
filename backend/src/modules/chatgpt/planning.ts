import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "../../prisma/client.js";
import { financialPlanningService } from "../../services/financialPlanningService.js";
import { writeSystemLog } from "../../services/systemLogService.js";

const date = z.union([z.iso.date(), z.iso.datetime({ offset: true })]);
const money = z.number().finite().min(-999999999999).max(999999999999);
const key = z.string().trim().min(1).max(160);
export const chatImportSchema = z.strictObject({
  snapshot: z.strictObject({
    sourceKey: key, referenceDate: date,
    bankBalance: money.nullable().optional(), cashBalance: money.nullable().optional(),
    cdbBalance: money.nullable().optional(), bankIncome: money.nullable().optional(),
    bankExpenses: money.nullable().optional(), grossRevenue: money.nullable().optional(),
    estimatedProfit: money.nullable().optional(), weeklyNeed: money.nullable().optional(),
    dailyGrossTarget: money.nullable().optional(), dailyNetTarget: money.nullable().optional(),
    notes: z.string().max(5000).nullable().optional()
  }),
  obligations: z.array(z.strictObject({
    sourceKey: key, creditor: z.string().trim().min(1).max(120),
    description: z.string().trim().min(2).max(255), amount: money.positive(),
    dueDate: date.nullable().optional(), status: z.enum(["pending", "paid", "canceled"]).optional(),
    installmentNumber: z.number().int().positive().nullable().optional(),
    installmentTotal: z.number().int().positive().nullable().optional(),
    paidAt: date.nullable().optional(), notes: z.string().max(1000).nullable().optional()
  })).max(200)
});
export type ChatImport = z.infer<typeof chatImportSchema>;
type DB = Prisma.TransactionClient;
const normalize = (v: string) => v.normalize("NFKD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();
const day = (v?: Date | string | null) => v ? new Date(v).toISOString().slice(0, 10) : null;

export async function previewChatImport(db: DB, userId: string, input: ChatImport) {
  const existing = await db.financialObligation.findMany({ where: { userId } });
  const keys = new Set<string>();
  const fingerprints = new Set<string>();
  const items = input.obligations.map(item => {
    if (keys.has(item.sourceKey)) return { sourceKey: item.sourceKey, action: "conflict" as const, reason: "Chave repetida no arquivo." };
    keys.add(item.sourceKey);
    const fingerprint = JSON.stringify([normalize(item.creditor), normalize(item.description), day(item.dueDate), new Prisma.Decimal(item.amount).toFixed(2)]);
    if (fingerprints.has(fingerprint)) return { sourceKey: item.sourceKey, action: "conflict" as const, reason: "Compromisso repetido no arquivo." };
    fingerprints.add(fingerprint);
    const exact = existing.find(e => e.sourceKey === item.sourceKey);
    if (exact) {
      if (exact.source !== "chat" || (exact.status !== "pending" && exact.status !== (item.status ?? "pending"))) {
        return { sourceKey: item.sourceKey, action: "conflict" as const, reason: "Registro existente não pode ter seu estado sobrescrito." };
      }
      if (normalize(exact.creditor) !== normalize(item.creditor) || day(exact.dueDate) !== day(item.dueDate)) {
        return { sourceKey: item.sourceKey, action: "conflict" as const, reason: "Chave existente associada a outro compromisso." };
      }
      return { sourceKey: item.sourceKey, action: "update" as const };
    }
    if (existing.some(e => normalize(e.creditor) === normalize(item.creditor) &&
      day(e.dueDate) === day(item.dueDate) &&
      e.amount.eq(new Prisma.Decimal(item.amount)))) {
      return { sourceKey: item.sourceKey, action: "conflict" as const, reason: "Possível duplicidade com outra chave; revise antes de importar." };
    }
    return { sourceKey: item.sourceKey, action: "create" as const };
  });
  const snapshot = await db.financialPlanSnapshot.findUnique({
    where: { userId_sourceKey: { userId, sourceKey: input.snapshot.sourceKey } }
  });
  const snapshotConflict = !!snapshot && (snapshot.source !== "chat" || day(snapshot.referenceDate) !== day(input.snapshot.referenceDate));
  return { items, snapshotConflict, canImport: !snapshotConflict && !items.some(i => i.action === "conflict") };
}

export async function importChatPlanning(userId: string, input: ChatImport) {
  const result = await prisma.$transaction(async db => {
    // Serialize imports for the same user and re-check immediately before writing.
    await db.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const preview = await previewChatImport(db, userId, input);
    if (!preview.canImport) return { status: "conflict" as const, preview };
    const snapshot = await financialPlanningService.upsertSnapshot(userId, { ...input.snapshot, source: "chat" }, db);
    for (const item of input.obligations) {
      await financialPlanningService.createObligation(userId, { ...item, source: "chat" }, db);
    }
    return { status: "imported" as const, snapshotId: snapshot.id, importedObligations: input.obligations.length };
  });
  if (result.status === "imported") await writeSystemLog({
    userId, module: "finance", action: "chatgpt_planning_import",
    message: "Planejamento importado", metadata: { count: result.importedObligations }
  });
  return result;
}
