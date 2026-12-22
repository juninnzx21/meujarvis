import axios from "axios";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { env } from "../config/env.js";
import { prisma } from "../prisma/client.js";
import { decryptSettingValue, encryptSettingValue, maskSecret, publicSettingValue } from "./encryptionService.js";
import { getAiPrimaryProvider, saveAiPrimaryProvider, saveAiProviderConfig, saveOllamaConfig } from "./aiProviderConfigService.js";
import { financeIntegrationService } from "./financeIntegrationService.js";
import { geminiService } from "./geminiService.js";
import { homeAssistantService } from "./homeAssistantService.js";
import { n8nService } from "./n8nService.js";
import { openAiService } from "./openAiService.js";
import { ollamaService } from "./ollamaService.js";
import { writeSystemLog } from "./systemLogService.js";
import { whatsappService } from "./whatsappService.js";
import { redactSensitive } from "../utils/redact.js";
import { emitJarvisEvent } from "./eventBusService.js";
import { ttsService } from "./ttsService.js";

export const publicIntegrationUrls = {
  frontendPublicUrl: "https://jarvis.juninnzxtec.com.br",
  apiPublicUrl: "https://apijarvis.juninnzxtec.com.br/api",
  whatsappWebhookUrl: "https://apijarvis.juninnzxtec.com.br/api/whatsapp/webhook",
  n8nPublicUrl: "https://n8njarvis.juninnzxtec.com.br",
  publicHealthUrl: "https://apijarvis.juninnzxtec.com.br/api/health/public",
  fullHealthUrl: "https://apijarvis.juninnzxtec.com.br/api/health/full"
};

const globalKeys = {
  frontendPublicUrl: "public_frontend_url",
  apiPublicUrl: "public_api_url",
  whatsappWebhookUrl: "public_whatsapp_webhook_url",
  n8nPublicUrl: "public_n8n_url",
  backupOffsiteEnabled: "backup_offsite_enabled",
  monitoringAlertsEnabled: "monitoring_alerts_enabled"
};

export const integrationProviders = [
  "ai_selection",
  "openai",
  "gemini",
  "ollama",
  "n8n",
  "whatsapp",
  "evolution",
  "home_assistant",
  "finance",
  "tts",
  "monitoring",
  "backup",
  "api_public"
] as const;

export const safeAuditProviders = ["api_public", "monitoring", "n8n", "whatsapp", "home_assistant"] as const;

export type IntegrationProvider = typeof integrationProviders[number];

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function configuredStatus(configured: boolean, degraded = false) {
  if (degraded) return "degraded";
  return configured ? "configured" : "not_configured";
}

/**
 * Integration diagnostics must never hold the request open indefinitely when
 * an external provider, private VPN endpoint or webhook is offline.  A
 * timed-out check is reported as degraded instead of turning the whole page
 * into a network error.
 */
async function withDiagnosticTimeout<T>(task: Promise<T>, timeoutMs = 5_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      task,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error("integration diagnostic timeout")), timeoutMs);
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function sanitizeIntegrationConfig(config: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(config).map(([key, value]) => {
    if (/(apiKey|token|secret|password|jwt|authorization|basicAuthPassword)/i.test(key)) {
      const plain = typeof value === "string" ? value : "";
      return [key, { configured: Boolean(plain), masked: plain ? maskSecret(plain) : "" }];
    }
    return [key, value];
  }));
}

export function validatePublicUrl(value: string) {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("URL publica invalida.");
  return url.toString().replace(/\/+$/, "");
}

export function validateWebhookUrl(value: string) {
  const normalized = validatePublicUrl(value);
  if (!/\/webhook|\/api\/whatsapp\/webhook/i.test(normalized)) throw new Error("Webhook deve apontar para uma rota de webhook.");
  return normalized;
}

export function assertNoSecretInResponse<T>(response: T): T {
  const serialized = JSON.stringify(response);
  const openAiProjectPrefix = ["s", "k", "-", "p", "r", "o", "j", "-"].join("");
  const openAiPrefix = ["s", "k", "-"].join("");
  const geminiPrefix = ["A", "I", "z", "a"].join("");
  const secretPattern = new RegExp(`${openAiProjectPrefix}|${openAiPrefix}[A-Za-z0-9_-]{20,}|${geminiPrefix}[0-9A-Za-z_-]{20,}|Bearer\\s+[A-Za-z0-9._~+/=-]+`, "i");
  if (secretPattern.test(serialized)) {
    throw new Error("Resposta segura bloqueada por conter padrao de segredo.");
  }
  return response;
}

async function settingMap(userId: string, keys: string[]) {
  const rows = await prisma.setting.findMany({ where: { userId, key: { in: keys } } });
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

async function globalUrls(userId: string) {
  const settings = await settingMap(userId, Object.values(globalKeys));
  return {
    frontendPublicUrl: asString(settings[globalKeys.frontendPublicUrl]) || publicIntegrationUrls.frontendPublicUrl,
    apiPublicUrl: asString(settings[globalKeys.apiPublicUrl]) || publicIntegrationUrls.apiPublicUrl,
    whatsappWebhookUrl: asString(settings[globalKeys.whatsappWebhookUrl]) || publicIntegrationUrls.whatsappWebhookUrl,
    n8nPublicUrl: asString(settings[globalKeys.n8nPublicUrl]) || publicIntegrationUrls.n8nPublicUrl,
    publicHealthUrl: publicIntegrationUrls.publicHealthUrl,
    fullHealthUrl: publicIntegrationUrls.fullHealthUrl
  };
}

export async function listLocalN8nWorkflows() {
  const dir = join(process.cwd(), "..", "n8n", "workflows");
  const files = await readdir(dir);
  return files.filter((file) => file.endsWith(".json")).sort().map((file) => ({
    name: file,
    template: file.replace(/^jarvis-/, "").replace(/\.json$/, "").replace(/-/g, "."),
    path: `n8n/workflows/${file}`
  }));
}

export const integrationConfigService = {
  async status(userId: string) {
    const urls = await globalUrls(userId);
    const [primaryProvider, openai, gemini, ollama, n8n, whatsapp, finance, homeAssistant, tts, pendingImports, pendingRows, lastBackup] = await Promise.all([
      getAiPrimaryProvider(userId),
      openAiService.statusForUser(userId),
      geminiService.statusForUser(userId),
      ollamaService.statusForUser(userId),
      n8nService.userStatus(userId),
      whatsappService.status(userId),
      financeIntegrationService.status(userId),
      homeAssistantService.status(userId),
      ttsService.status(userId),
      prisma.statementImport.count({ where: { userId, status: { in: ["uploaded", "parsed", "review_required"] } } }),
      prisma.statementImportRow.count({ where: { import: { userId }, status: "pending" } }),
      prisma.systemLog.findFirst({ where: { module: "backup" }, orderBy: { createdAt: "desc" }, select: { createdAt: true } })
    ]);
    const data = {
      urls,
      providers: {
        api_public: { status: "configured", configured: true, url: urls.apiPublicUrl, webhookUrl: urls.whatsappWebhookUrl },
        ai_selection: { primaryProvider },
        openai,
        gemini,
        ollama,
        n8n: { ...n8n, publicUrl: urls.n8nPublicUrl },
        whatsapp: { ...whatsapp, webhookUrl: urls.whatsappWebhookUrl, wakePhraseRequired: true, wakePhrase: "ei jarvis", ignoreGroups: true },
        evolution: { ...whatsapp, webhookUrl: urls.whatsappWebhookUrl },
        home_assistant: homeAssistant,
        tts,
        finance: { ...finance, pendingImports, pendingReviewRows: pendingRows, requireImportReview: true, externalAiCategorization: false },
        monitoring: { configured: true, status: "configured", publicHealthUrl: urls.publicHealthUrl, fullHealthUrl: urls.fullHealthUrl, alertsConfigured: false },
        backup: { configured: true, status: "configured", localConfigured: true, offsiteConfigured: false, lastBackupAt: lastBackup?.createdAt ?? null }
      }
    };
    return assertNoSecretInResponse(data);
  },
  async config(userId: string) {
    const status = await this.status(userId);
    return status;
  },
  async saveProvider(userId: string, provider: IntegrationProvider, input: Record<string, unknown>) {
    if (provider === "ai_selection") {
      const primaryProvider = await saveAiPrimaryProvider(userId, input);
      await writeSystemLog({ userId, module: "integrations", action: "ai_primary_provider_saved", message: "Provedor principal de IA atualizado.", metadata: { primaryProvider } });
      return this.status(userId);
    }
    if (provider === "openai" || provider === "gemini") {
      const saved = await saveAiProviderConfig(provider, userId, input);
      await writeSystemLog({ userId, module: "integrations", action: `${provider}_settings_saved`, message: `${provider === "openai" ? "OpenAI" : "Gemini"} configurado pelo painel.`, metadata: { keyConfigured: saved.configured, source: saved.source, model: saved.model } });
      return this.status(userId);
    }
    if (provider === "ollama") {
      const saved = await saveOllamaConfig(userId, input);
      await writeSystemLog({ userId, module: "integrations", action: "ollama_settings_saved", message: "Ollama configurado pelo painel.", metadata: { configured: saved.configured, model: saved.model } });
      return this.status(userId);
    }
    if (provider === "api_public") {
      const entries = [
        [globalKeys.frontendPublicUrl, validatePublicUrl(asString(input.frontendPublicUrl) || publicIntegrationUrls.frontendPublicUrl)],
        [globalKeys.apiPublicUrl, validatePublicUrl(asString(input.apiPublicUrl) || publicIntegrationUrls.apiPublicUrl)],
        [globalKeys.whatsappWebhookUrl, validateWebhookUrl(asString(input.whatsappWebhookUrl) || publicIntegrationUrls.whatsappWebhookUrl)],
        [globalKeys.n8nPublicUrl, validatePublicUrl(asString(input.n8nPublicUrl) || publicIntegrationUrls.n8nPublicUrl)]
      ] as const;
      await Promise.all(entries.map(([key, value]) => prisma.setting.upsert({
        where: { userId_key: { userId, key } },
        update: { value },
        create: { userId, key, value }
      })));
      await writeSystemLog({ userId, module: "integrations", action: "api_public_save", message: "URLs publicas atualizadas", metadata: { keys: entries.map(([key]) => key) } });
      return this.status(userId);
    }
    if (provider === "n8n") {
      return n8nService.saveConfig(userId, {
        webhookUrl: asString(input.webhookUrl || input.url || input.publicUrl),
        apiKey: asString(input.apiKey || input.token),
        webhookSecret: asString(input.webhookSecret || input.secret),
        enabled: typeof input.enabled === "boolean" ? input.enabled : true
      });
    }
    if (provider === "whatsapp" || provider === "evolution") {
      return whatsappService.saveConfig(userId, {
        apiUrl: asString(input.apiUrl),
        apiKey: asString(input.apiKey),
        instance: asString(input.instance),
        autoReply: Boolean(input.autoReply)
      });
    }
    if (provider === "home_assistant") {
      return homeAssistantService.saveConfig(userId, {
        url: asString(input.url),
        token: asString(input.token)
      });
    }
    if (provider === "finance") {
      return financeIntegrationService.saveConfig(userId, {
        apiUrl: asString(input.apiUrl),
        token: asString(input.token),
        defaultAccountName: asString(input.defaultAccountName),
        defaultAccountId: asString(input.defaultAccountId)
      });
    }
    if (provider === "tts") return ttsService.save(userId, input);
    if (provider === "monitoring" || provider === "backup") {
      const key = provider === "monitoring" ? globalKeys.monitoringAlertsEnabled : globalKeys.backupOffsiteEnabled;
      await prisma.setting.upsert({
        where: { userId_key: { userId, key } },
        update: { value: Boolean(input.enabled) },
        create: { userId, key, value: Boolean(input.enabled) }
      });
      return this.status(userId);
    }
    return { status: "manual_action_required", message: "Essa integracao usa variaveis de ambiente no backend. Configure pelo .env/secret manager e valide pelo health." };
  },
  async listAiModels(userId: string, provider: "openai" | "gemini" | "ollama") {
    if (provider === "openai") return openAiService.listModelsForUser(userId);
    if (provider === "gemini") return geminiService.listModelsForUser(userId);
    return ollamaService.listModels(userId);
  },
  async testProvider(userId: string, provider: IntegrationProvider) {
    if (provider === "openai") return openAiService.testConnection(userId);
    if (provider === "gemini") return geminiService.testConnection(userId);
    if (provider === "ollama") return ollamaService.testConnection(userId);
    if (provider === "n8n") return n8nService.test(userId);
    if (provider === "whatsapp" || provider === "evolution") return whatsappService.testConnection(userId);
    if (provider === "home_assistant") return homeAssistantService.testConnection(userId);
    if (provider === "finance") return financeIntegrationService.testConnection(userId);
    if (provider === "tts") return ttsService.test(userId);
    if (provider === "api_public" || provider === "monitoring") {
      const urls = await globalUrls(userId);
      const response = await axios.get(`${urls.apiPublicUrl}/health`, { timeout: 15000 });
      return { status: response.status === 200 ? "success" : "error", httpStatus: response.status };
    }
    if (provider === "backup") return { status: "manual_action_required", message: "Use backup-jarvis.ps1 para executar backup local seguro." };
    return { status: "not_configured" };
  },
  async safeAudit(userId: string) {
    const checkedAt = new Date().toISOString();
    const providers = await Promise.all(safeAuditProviders.map(async (provider) => {
      const startedAt = Date.now();
      try {
        const result = await withDiagnosticTimeout(this.testProvider(userId, provider));
        const rawStatus = typeof result === "object" && result ? (result as { status?: unknown }).status : undefined;
        const status = typeof rawStatus === "string" ? rawStatus : "unknown";
        return {
          provider,
          status,
          httpStatus: typeof result === "object" && result && typeof (result as { httpStatus?: unknown }).httpStatus === "number" ? (result as { httpStatus: number }).httpStatus : null,
          durationMs: Date.now() - startedAt
        };
      } catch {
        return { provider, status: "error", httpStatus: null, durationMs: Date.now() - startedAt };
      }
    }));
    const operationalStatuses = ["success", "configured", "ok"];
    const hasPending = providers.some((item) => !operationalStatuses.includes(item.status));
    return assertNoSecretInResponse({
      status: hasPending ? "degraded" : "success",
      checkedAt,
      providers,
      guarantees: ["connectivity_only", "no_real_whatsapp_message", "no_home_assistant_action", "no_scheduler_start"]
    });
  },
  async bootstrapProvider(userId: string, provider: IntegrationProvider) {
    if (provider === "n8n") return n8nService.bootstrapWorkflows();
    if (provider === "whatsapp" || provider === "evolution") return whatsappService.configureWebhook(userId, publicIntegrationUrls.whatsappWebhookUrl);
    return { status: "manual_action_required", message: "Bootstrap automatico nao disponivel para este provider." };
  },
  async logs(userId: string) {
    const modules = ["integrations", "n8n", "whatsapp", "finance", "home-assistant", "backup", "monitoring", "event-bus"];
    const logs = await prisma.systemLog.findMany({
      where: { OR: [{ userId }, { userId: null }], module: { in: modules } },
      orderBy: { createdAt: "desc" },
      take: 80,
      select: { id: true, level: true, module: true, action: true, message: true, metadata: true, createdAt: true }
    });
    return { logs };
  },
  async wizard(userId: string) {
    const status = await this.status(userId);
    return {
      steps: [
        { id: "api", title: "API publica", status: status.providers.api_public.status, url: status.urls.apiPublicUrl },
        { id: "n8n", title: "n8n", status: status.providers.n8n.status, url: status.urls.n8nPublicUrl },
        { id: "evolution", title: "Evolution API", status: status.providers.whatsapp.status, webhookUrl: status.urls.whatsappWebhookUrl },
        { id: "whatsapp", title: "WhatsApp", status: status.providers.whatsapp.status, wakePhrase: "ei jarvis" },
        { id: "finance", title: "Financeiro", status: status.providers.finance.status, requireImportReview: true },
        { id: "monitoring", title: "Monitoramento", status: status.providers.monitoring.status, url: status.urls.publicHealthUrl }
      ],
      status
    };
  },
  async events(userId: string) {
    const events = await prisma.integrationEvent.findMany({
      where: { OR: [{ userId }, { userId: null }] },
      orderBy: { createdAt: "desc" },
      take: 100
    });
    return { events };
  },
  async retryEvent(userId: string, id: string) {
    const event = await prisma.integrationEvent.findFirstOrThrow({ where: { id, OR: [{ userId }, { userId: null }] } });
    if (["homeassistant.action.executed", "whatsapp.file.received"].includes(event.type)) {
      return { status: "confirmation_required", message: "Esse evento exige revisao manual antes de reenviar." };
    }
    return emitJarvisEvent({ userId: event.userId ?? userId, type: event.type, payload: event.payloadRedacted, target: event.target, notify: false });
  }
};

