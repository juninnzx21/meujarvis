import { env } from "../config/env.js";
import { prisma } from "../prisma/client.js";
import { homeAssistantService } from "./homeAssistantService.js";
import { n8nService } from "./n8nService.js";
import { openAiService } from "./openAiService.js";
import { schedulerService } from "./schedulerService.js";
import { geminiService } from "./geminiService.js";
import { whatsappService } from "./whatsappService.js";
import { publicIntegrationUrls } from "./integrationConfigService.js";

export async function getHealth(full = false) {
  let database = "ok";
  let logsCount = 0;
  let recentFailures: unknown[] = [];
  const recentFailureSince = new Date(Date.now() - 24 * 60 * 60 * 1000);
  try {
    await prisma.$queryRaw`SELECT 1`;
    if (full) {
      // Keep this intentionally sequential. The health endpoint is polled
      // frequently, and running both queries in parallel can consume the
      // entire small Prisma pool while authentication or scheduler work is
      // active, making an otherwise healthy login time out.
      const count = await prisma.systemLog.count();
      const failures = await prisma.systemLog.findMany({
        // Security/audit events such as a confirmation_required or an
        // invalid login are intentionally kept in the Logs page, but they
        // are not application failures. Restrict this dashboard list to
        // actionable error/warning events from the last 24 hours so stale
        // incidents do not look like a current outage.
        where: { level: { in: ["error", "warning"] }, createdAt: { gte: recentFailureSince } },
        orderBy: { createdAt: "desc" },
        take: 8,
        select: { id: true, level: true, module: true, action: true, message: true, createdAt: true }
      });
      logsCount = count;
      recentFailures = failures;
    }
  } catch {
    database = "error";
  }

  // Do not fan out more database work here than the configured pool can
  // safely serve. These values are health metadata, so a short sequential
  // read is preferable to starving the login and application requests.
  const whatsappStatus = await whatsappService.status();
  const homeAssistantStatus = await homeAssistantService.status();
  const pendingImports = await prisma.statementImport.count({ where: { status: { in: ["uploaded", "parsed", "review_required"] } } });
  const pendingReviewRows = await prisma.statementImportRow.count({ where: { status: "pending" } });
  const lastBackup = await prisma.systemLog.findFirst({ where: { module: "backup" }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
  const base = {
    app: "ok",
    database,
    openaiConfigured: openAiService.configured,
    geminiConfigured: geminiService.configured,
    n8nConfigured: n8nService.configured,
    whatsappConfigured: whatsappStatus.configured,
    homeAssistantConfigured: homeAssistantStatus.configured,
    uptimeSeconds: Math.round(process.uptime()),
    scheduler: schedulerService.status(),
    timestamp: new Date().toISOString(),
    version: env.APP_VERSION
  };

  if (!full) return base;
  return {
    ...base,
    integrations: {
      apiPublic: { url: publicIntegrationUrls.apiPublicUrl, status: "configured" },
      n8n: { ...n8nService.status(), urlMasked: publicIntegrationUrls.n8nPublicUrl, reachable: undefined, lastTestAt: undefined },
      whatsapp: { ...whatsappStatus, webhookUrl: publicIntegrationUrls.whatsappWebhookUrl, wakePhraseRequired: true, autoReply: whatsappStatus.autoReply, lastTestAt: undefined },
      evolution: { configured: whatsappStatus.configured, reachable: undefined, instanceStatus: whatsappStatus.status },
      homeAssistant: homeAssistantStatus,
      finance: { pendingImports, pendingReviewRows, requireImportReview: true },
      backup: { lastBackupAt: lastBackup?.createdAt ?? null },
      monitoring: { publicHealthUrl: publicIntegrationUrls.publicHealthUrl },
      openai: openAiService.status()
      ,
      gemini: geminiService.status()
    },
    observability: {
      uptimeSeconds: base.uptimeSeconds,
      logsCount,
      recentFailures
    }
  };
}
