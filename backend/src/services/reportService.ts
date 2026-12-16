import { prisma } from "../prisma/client.js";
import { getHealth } from "./healthService.js";
import { whatsappService } from "./whatsappService.js";
import { writeSystemLog } from "./systemLogService.js";

export type ReportKind = "daily-summary" | "tasks" | "system" | "activity";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

function count(value: unknown) {
  return Array.isArray(value) ? value.length : 0;
}

function cleanPhone(value: string) {
  return value.replace(/@s\.whatsapp\.net|@c\.us|@g\.us/g, "").replace(/\D/g, "");
}

function maskPhone(value: string) {
  const digits = cleanPhone(value);
  return digits.length > 4 ? `***${digits.slice(-4)}` : "";
}

function integrationName(value: string) {
  return ({
    apiPublic: "API pública",
    n8n: "n8n",
    whatsapp: "WhatsApp",
    evolution: "Evolution",
    homeAssistant: "Casa inteligente",
    finance: "Financeiro",
    backup: "Backup",
    monitoring: "Monitoramento",
    openai: "OpenAI",
    gemini: "Gemini"
  } as Record<string, string>)[value] ?? value;
}

function statusText(value: unknown) {
  const record = asRecord(value);
  const raw = String(record.status ?? record.configured ?? value ?? "").toLowerCase();
  if (value === true || /^(ok|success|configured|operational|connected|running|healthy)$/.test(raw)) return "✅ ativo";
  if (value === false || /^(pending|not_configured|disabled|degraded|error|false|stopped)$/.test(raw)) return "⚠️ pendente";
  return raw ? "ℹ️ " + raw.replaceAll("_", " ") : "⚠️ pendente";
}

function integrationStatus(value: unknown) {
  const record = asRecord(value);
  if ("pendingImports" in record || "pendingReviewRows" in record) {
    const pending = Number(record.pendingImports ?? 0) + Number(record.pendingReviewRows ?? 0);
    return pending ? `⚠️ ${pending} pendência(s)` : "✅ em dia";
  }
  if ("lastBackupAt" in record) return record.lastBackupAt ? "✅ disponível" : "⚠️ pendente";
  return statusText(value);
}

function recommendationLines(data: Record<string, unknown>) {
  const recommendations = Array.isArray(data.recommendations) ? data.recommendations : [];
  return recommendations.length
    ? ["", "📍 Próximos passos:", ...recommendations.slice(0, 2).map((item) => "• " + String(item))]
    : [];
}

/** Identifies the report a user requested in a WhatsApp message. */
export function reportKindFromText(text: string): ReportKind | null {
  const normalized = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/financeir|divid|faturamento|lancamento/.test(normalized)) return null;
  if (!/relatorio|resumo|pendencia|atrasad|status do sistema|atividade/.test(normalized)) return null;
  if (/pendencia|atrasad/.test(normalized)) return "tasks";
  if (/atividade/.test(normalized)) return "activity";
  if (/status do sistema|saude|health|sistema/.test(normalized)) return "system";
  return "daily-summary";
}

/** Keeps WhatsApp reports short and free of task contents, credentials, or raw payloads. */
function formatPrettyReport(kind: ReportKind, report: unknown) {
  const data = asRecord(report);
  if (kind === "tasks") {
    const overdue = count(data.overdue);
    return [
      "🤖 JARVIS • Pendências",
      "",
      "📊 Visão geral",
      "• Abertas: " + count(data.open),
      "• Atrasadas: " + overdue,
      "• Para hoje: " + count(data.today),
      "• Concluídas: " + Number(data.doneCount ?? 0),
      "",
      overdue ? "⚠️ Atenção: você tem " + overdue + " tarefa(s) atrasada(s)." : "✅ Nenhuma tarefa atrasada no momento.",
      ...recommendationLines(data)
    ].join("\n");
  }
  if (kind === "system") {
    const health = asRecord(data.health);
    const scheduler = asRecord(health.scheduler);
    return [
      "🤖 JARVIS • Status do sistema",
      "",
      "🧠 Aplicação: " + statusText(health.app),
      "🗄️ Banco de dados: " + statusText(health.database),
      "⏱️ Agendador: " + (scheduler.running ? "✅ rodando" : "⚠️ parado"),
      "📱 WhatsApp: " + statusText(health.whatsappConfigured),
      "🔁 n8n: " + statusText(health.n8nConfigured),
      "🏠 Casa inteligente: " + statusText(health.homeAssistantConfigured),
      ...recommendationLines(data)
    ].join("\n");
  }
  if (kind === "activity") {
    return [
      "🤖 JARVIS • Atividade recente",
      "",
      "🧾 Eventos registrados: " + count(data.logs),
      "💬 Mensagens: " + count(data.messages),
      "⚙️ Rotinas executadas: " + count(data.routineRuns),
      "",
      "Consulte o painel para ver os detalhes completos.",
      ...recommendationLines(data)
    ].join("\n");
  }
  const integrations = asRecord(data.integrations);
  const integrationSummary = Object.entries(integrations)
    .slice(0, 6)
    .map(([name, value]) => "• " + integrationName(name) + ": " + integrationStatus(value));
  return [
    "🤖 JARVIS • Resumo das últimas 24h",
    "",
    "📊 Visão geral",
    "• Tarefas abertas: " + count(data.openTasks),
    "• Tarefas concluídas: " + count(data.doneTasks),
    "• Memórias novas: " + count(data.recentMemories),
    "• Alertas e falhas: " + count(data.recentErrors),
    "",
    "🔌 Integrações",
    ...(integrationSummary.length ? integrationSummary : ["• Sem dados disponíveis."]),
    count(data.recentErrors) ? "⚠️ Há alertas recentes para revisar no painel." : "✅ Nenhum alerta relevante nas últimas 24h.",
    ...recommendationLines(data)
  ].join("\n");
}

export function formatReportForWhatsApp(kind: ReportKind, report: unknown) {
  return formatPrettyReport(kind, report);
}

export function formatLegacyReportForWhatsApp(kind: ReportKind, report: unknown) {
  const data = asRecord(report);
  if (kind === "tasks") {
    return [
      "JARVIS — Relatorio de pendencias",
      `Abertas: ${count(data.open)}`,
      `Atrasadas: ${count(data.overdue)}`,
      `Para hoje: ${count(data.today)}`,
      `Concluidas: ${Number(data.doneCount ?? 0)}`,
      ...((Array.isArray(data.recommendations) ? data.recommendations : []) as unknown[]).slice(0, 2).map((item) => `• ${String(item)}`)
    ].join("\n");
  }
  if (kind === "system") {
    const health = asRecord(data.health);
    const scheduler = asRecord(health.scheduler);
    return [
      "JARVIS — Status do sistema",
      `Aplicacao: ${String(health.app ?? "desconhecido")}`,
      `Banco: ${String(health.database ?? "desconhecido")}`,
      `Scheduler: ${scheduler.running ? "rodando" : "parado"}`,
      `WhatsApp: ${health.whatsappConfigured ? "configurado" : "pendente"}`,
      `n8n: ${health.n8nConfigured ? "configurado" : "pendente"}`
    ].join("\n");
  }
  if (kind === "activity") {
    return [
      "JARVIS — Relatorio de atividade",
      `Eventos: ${count(data.logs)}`,
      `Mensagens: ${count(data.messages)}`,
      `Execucoes de rotina: ${count(data.routineRuns)}`,
      "Use o painel para consultar os detalhes completos."
    ].join("\n");
  }
  const integrations = asRecord(data.integrations);
  const integrationSummary = Object.entries(integrations)
    .slice(0, 6)
    .map(([name, value]) => `${name}: ${String(asRecord(value).status ?? (value ? "ok" : "pendente"))}`)
    .join(" | ");
  return [
    "JARVIS — Resumo das ultimas 24h",
    `Tarefas abertas: ${count(data.openTasks)}`,
    `Tarefas concluidas: ${count(data.doneTasks)}`,
    `Memorias novas: ${count(data.recentMemories)}`,
    `Falhas/alertas: ${count(data.recentErrors)}`,
    integrationSummary ? `Integracoes: ${integrationSummary}` : "Integracoes: sem dados",
    ...((Array.isArray(data.recommendations) ? data.recommendations : []) as unknown[]).slice(0, 2).map((item) => `• ${String(item)}`)
  ].join("\n");
}

export async function buildReport(userId: string, kind: ReportKind) {
  if (kind === "tasks") return buildTaskReport(userId);
  if (kind === "system") return buildSystemReport(userId);
  if (kind === "activity") return buildActivityReport(userId);
  return buildDailySummary(userId);
}

async function findLastInboundPhone(userId: string) {
  const message = await prisma.whatsAppMessage.findFirst({
    where: { userId, direction: "inbound", status: "received" },
    orderBy: { createdAt: "desc" },
    select: { phone: true }
  });
  const phone = cleanPhone(message?.phone ?? "");
  return whatsappService.isValidPhone(phone) ? phone : "";
}

export async function sendReportToWhatsApp(userId: string, kind: ReportKind, requestedPhone?: string) {
  const phone = cleanPhone(requestedPhone ?? "") || await findLastInboundPhone(userId);
  if (!whatsappService.isValidPhone(phone)) {
    return { status: "destination_required" as const, message: "Envie primeiro uma mensagem pelo WhatsApp ou informe um numero com DDI." };
  }
  const report = await buildReport(userId, kind);
  const content = formatReportForWhatsApp(kind, report);
  const delivery = await whatsappService.send(phone, content, userId);
  await writeSystemLog({
    userId,
    module: "reports",
    action: "whatsapp_delivery",
    message: "Relatorio enviado pelo WhatsApp",
    metadata: { reportKind: kind, phoneMasked: maskPhone(phone), deliveryStatus: delivery.status }
  });
  return { status: delivery.status, reportKind: kind, phoneMasked: maskPhone(phone) };
}

export async function buildDailySummary(userId: string) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [openTasks, doneTasks, memories, automationLogs, errors, health] = await Promise.all([
    prisma.task.findMany({ where: { userId, status: { notIn: ["done", "canceled"] } }, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.task.findMany({ where: { userId, status: "done", updatedAt: { gte: since } }, orderBy: { updatedAt: "desc" }, take: 20 }),
    prisma.memory.findMany({ where: { userId, createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 10 }),
    prisma.automationLog.findMany({ where: { automation: { userId }, createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 10 }),
    prisma.systemLog.findMany({ where: { userId, level: { in: ["error", "warning", "security"] }, createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 10 }),
    getHealth(true)
  ]);

  return {
    openTasks,
    doneTasks,
    recentMemories: memories,
    automationLogs,
    recentErrors: errors,
    integrations: "integrations" in health ? health.integrations : {},
    recommendations: [
      openTasks.length ? "Priorize as tarefas urgentes e vencidas antes de criar novas automacoes." : "Nenhuma tarefa aberta critica encontrada.",
      errors.length ? "Revise falhas recentes em Logs antes de acionar rotinas externas." : "Sistema sem falhas recentes relevantes nas ultimas 24h."
    ]
  };
}

export async function buildTaskReport(userId: string) {
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  const [open, overdue, today, done] = await Promise.all([
    prisma.task.findMany({ where: { userId, status: { notIn: ["done", "canceled"] } }, orderBy: { dueDate: "asc" } }),
    prisma.task.findMany({ where: { userId, status: { notIn: ["done", "canceled"] }, dueDate: { lt: now } }, orderBy: { dueDate: "asc" } }),
    prisma.task.findMany({ where: { userId, dueDate: { gte: start, lte: end } }, orderBy: { dueDate: "asc" } }),
    prisma.task.count({ where: { userId, status: "done" } })
  ]);
  return { open, overdue, today, doneCount: done, recommendations: overdue.length ? ["Resolva as tarefas vencidas primeiro."] : ["Sem atrasos no momento."] };
}

export async function buildSystemReport(userId: string) {
  const [health, logs] = await Promise.all([
    getHealth(true),
    prisma.systemLog.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 20 })
  ]);
  return { health, logs, recommendations: health.database === "ok" ? ["Banco operacional."] : ["Banco requer atencao imediata."] };
}

export async function buildActivityReport(userId: string) {
  const [logs, messages, routines] = await Promise.all([
    prisma.systemLog.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.message.findMany({ where: { conversation: { userId } }, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.routineRun.findMany({ where: { routine: { userId } }, orderBy: { createdAt: "desc" }, take: 20 })
  ]);
  return { logs, messages, routineRuns: routines, recommendations: ["Use a Central de Comandos para transformar atividades repetidas em rotinas."] };
}
