import { Router } from "express";
import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { authMiddleware } from "../../middlewares/auth.js";
import { env } from "../../config/env.js";
import { validate } from "../../middlewares/validate.js";
import { brainService } from "../brain/brain.service.js";
import { prisma } from "../../prisma/client.js";
import { financeIntegrationService } from "../../services/financeIntegrationService.js";
import { getHealth } from "../../services/healthService.js";
import { statementImportService } from "../../services/statementImportService.js";
import { writeSystemLog } from "../../services/systemLogService.js";
import { whatsappService } from "../../services/whatsappService.js";
import { buildReport, formatReportForWhatsApp, reportKindFromText } from "../../services/reportService.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { redactSensitive } from "../../utils/redact.js";
import { evolutionManagerService } from "./evolutionManagerService.js";

const router = Router();

function requireAdmin(req: Parameters<typeof authMiddleware>[0], res: Parameters<typeof authMiddleware>[1]) {
  if (req.user?.role !== "admin") {
    res.status(403).json({ message: "Apenas administradores podem gerenciar a Evolution API." });
    return false;
  }
  return true;
}

async function getLocalWhatsAppReply(content: string) {
  if (/status|sa[uú]de|sistema|health/i.test(content)) {
    const health = await getHealth(false);
    return [
      "Status do JARVIS:",
      `App: ${health.app}`,
      `Banco: ${health.database}`,
      `Scheduler: ${health.scheduler.running ? "rodando" : "parado"}`,
      `OpenAI: ${health.openaiConfigured ? "configurado" : "ausente"}`,
      `Gemini: ${health.geminiConfigured ? "configurado" : "ausente"}`,
      `n8n: ${health.n8nConfigured ? "configurado" : "pendente"}`,
      `WhatsApp: ${health.whatsappConfigured ? "configurado" : "pendente"}`
    ].join("\n");
  }
  return "";
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, fallback: T): Promise<T> {
  let timeout: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timeout = setTimeout(() => resolve(fallback), timeoutMs);
      })
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

async function safeSendWhatsApp(phone: string, content: string, userId?: string) {
  try {
    return await whatsappService.send(phone, content, userId);
  } catch (error) {
    const safeError = error instanceof Error
      ? { name: error.name, message: redactSensitive(error.message) }
      : { message: redactSensitive(String(error)) };
    await writeSystemLog({
      userId,
      level: "warning",
      module: "whatsapp",
      action: "webhook_reply_failed",
      message: "Falha ao enviar resposta WhatsApp sem derrubar webhook",
      metadata: safeError as never
    });
    return { status: "send_failed", message: "Resposta processada, mas nao consegui enviar pelo WhatsApp agora." };
  }
}

function maskPhoneForLog(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length <= 4) return digits ? "****" : "";
  return `***${digits.slice(-4)}`;
}

function hasValidWebhookSecret(received: string | undefined, expected: string) {
  if (!received || !expected) return false;
  const receivedBuffer = Buffer.from(received);
  const expectedBuffer = Buffer.from(expected);
  return receivedBuffer.length === expectedBuffer.length && timingSafeEqual(receivedBuffer, expectedBuffer);
}

async function loadWhatsAppConversation(userId: string, phone: string, firstMessage: string) {
  const phoneHash = createHash("sha256").update(phone.replace(/\D/g, "")).digest("hex").slice(0, 24);
  const key = `whatsapp_conversation_${phoneHash}`;
  const saved = await prisma.setting.findUnique({ where: { userId_key: { userId, key } }, select: { value: true } });
  let conversation = typeof saved?.value === "string"
    ? await prisma.conversation.findFirst({ where: { id: saved.value, userId } })
    : null;
  if (!conversation) {
    conversation = await prisma.conversation.create({ data: { userId, title: `WhatsApp: ${firstMessage.slice(0, 36)}` } });
    await prisma.setting.upsert({
      where: { userId_key: { userId, key } },
      update: { value: conversation.id },
      create: { userId, key, value: conversation.id }
    });
  }
  const history = await prisma.message.findMany({ where: { conversationId: conversation.id, role: { in: ["user", "assistant"] } }, orderBy: { createdAt: "desc" }, take: 12, select: { role: true, content: true } });
  return { conversation, history: history.reverse().map((item) => ({ role: item.role as "user" | "assistant", content: item.content })) };
}

const configSchema = z.object({
  apiUrl: z.string().url("Informe a URL da Evolution API.").transform((value) => value.replace(/\/+$/, "")),
  apiKey: z.string().optional().refine((value) => !value || !/^https?:\/\//i.test(value), "API key nao pode ser uma URL. Cole a chave da Evolution API."),
  instance: z.string().min(1, "Informe a instancia."),
  autoReply: z.boolean().default(false)
});

const authorizedSenderSchema = z.object({
  phone: z.string().min(10),
  confirmed: z.boolean().optional()
});

const instanceSchema = z.object({
  instanceName: z.string().min(1).max(80).regex(/^[a-zA-Z0-9_-]+$/, "Use apenas letras, numeros, hifen ou underline.")
});

const optionalInstanceSchema = z.object({
  instanceName: z.string().min(1).max(80).optional()
});

const resetInstanceSchema = optionalInstanceSchema.extend({
  confirmation: z.literal("RESETAR EVOLUTION")
});

router.get("/status", authMiddleware, asyncHandler(async (req, res) => res.json(await whatsappService.status(req.user!.id))));
router.get("/config", authMiddleware, asyncHandler(async (req, res) => res.json(await whatsappService.getConfig(req.user!.id))));
router.put("/config", authMiddleware, validate(configSchema), asyncHandler(async (req, res) => {
  res.json(await whatsappService.saveConfig(req.user!.id, req.body));
}));
router.delete("/config", authMiddleware, asyncHandler(async (req, res) => {
  res.json(await whatsappService.clearConfig(req.user!.id));
}));
router.get("/authorized-sender", authMiddleware, asyncHandler(async (req, res) => {
  const status = await whatsappService.status(req.user!.id);
  res.json({ configured: status.authorizedSenderConfigured, phoneMasked: status.authorizedSenderMasked });
}));
router.put("/authorized-sender", authMiddleware, validate(authorizedSenderSchema), asyncHandler(async (req, res) => {
  if (!req.body.confirmed) return res.status(409).json({ message: "Autorizar um remetente exige confirmacao explicita." });
  res.json(await whatsappService.authorizeSender(req.user!.id, req.body.phone));
}));
router.delete("/authorized-sender", authMiddleware, asyncHandler(async (req, res) => {
  res.json(await whatsappService.revokeAuthorizedSender(req.user!.id));
}));
router.post("/test-connection", authMiddleware, asyncHandler(async (req, res) => res.json(await whatsappService.testConnection(req.user!.id))));
router.post("/configure-webhook", authMiddleware, asyncHandler(async (req, res) => {
  const webhookUrl = typeof req.body?.webhookUrl === "string" ? req.body.webhookUrl : "https://apijarvis.juninnzxtec.com.br/api/whatsapp/webhook";
  res.json(await evolutionManagerService.configureWebhook(req.user!.id, undefined, webhookUrl));
}));

router.get("/evolution/status", authMiddleware, asyncHandler(async (req, res) => {
  if (!requireAdmin(req, res)) return;
  res.json(await evolutionManagerService.getSafeStatus(req.user!.id));
}));
router.get("/evolution/instances", authMiddleware, asyncHandler(async (req, res) => {
  if (!requireAdmin(req, res)) return;
  res.json(await evolutionManagerService.listInstances(req.user!.id));
}));
router.post("/evolution/instances", authMiddleware, validate(instanceSchema), asyncHandler(async (req, res) => {
  if (!requireAdmin(req, res)) return;
  res.json(await evolutionManagerService.createInstance(req.user!.id, req.body.instanceName));
}));
router.post("/evolution/connect", authMiddleware, validate(optionalInstanceSchema), asyncHandler(async (req, res) => {
  if (!requireAdmin(req, res)) return;
  res.json(await evolutionManagerService.connectInstance(req.user!.id, req.body.instanceName));
}));
router.get("/evolution/connection-state", authMiddleware, validate(optionalInstanceSchema, "query"), asyncHandler(async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const instanceName = typeof req.query.instanceName === "string" ? req.query.instanceName : undefined;
  res.json(await evolutionManagerService.getConnectionState(req.user!.id, instanceName));
}));
router.post("/evolution/logout", authMiddleware, validate(optionalInstanceSchema), asyncHandler(async (req, res) => {
  if (!requireAdmin(req, res)) return;
  res.json(await evolutionManagerService.logoutInstance(req.user!.id, req.body.instanceName));
}));
router.post("/evolution/restart", authMiddleware, validate(optionalInstanceSchema), asyncHandler(async (req, res) => {
  if (!requireAdmin(req, res)) return;
  res.json(await evolutionManagerService.restartInstance(req.user!.id, req.body.instanceName));
}));
router.delete("/evolution/instances", authMiddleware, validate(resetInstanceSchema), asyncHandler(async (req, res) => {
  if (!requireAdmin(req, res)) return;
  res.json(await evolutionManagerService.deleteInstance(req.user!.id, req.body.instanceName));
}));
router.post("/evolution/reset", authMiddleware, validate(resetInstanceSchema), asyncHandler(async (req, res) => {
  if (!requireAdmin(req, res)) return;
  res.json(await evolutionManagerService.resetInstance(req.user!.id, req.body.instanceName));
}));
router.post("/evolution/configure-webhook", authMiddleware, validate(optionalInstanceSchema.extend({ webhookUrl: z.string().url().optional() })), asyncHandler(async (req, res) => {
  if (!requireAdmin(req, res)) return;
  res.json(await evolutionManagerService.configureWebhook(req.user!.id, req.body.instanceName, req.body.webhookUrl));
}));
router.post("/evolution/test-connection", authMiddleware, asyncHandler(async (req, res) => {
  if (!requireAdmin(req, res)) return;
  res.json(await evolutionManagerService.testConnection(req.user!.id));
}));
router.post("/send", authMiddleware, validate(z.object({ phone: z.string().regex(/^\d{10,15}$/, "Numero deve conter apenas digitos, com DDI."), content: z.string().min(1), confirmed: z.boolean().optional() })), asyncHandler(async (req, res) => {
  if (!req.body.confirmed) return res.status(409).json({ message: "Envio de WhatsApp exige confirmacao." });
  res.json(await whatsappService.send(req.body.phone, req.body.content, req.user!.id));
}));

router.post("/webhook", asyncHandler(async (req, res) => {
  const webhookSecret = req.get("x-jarvis-webhook-secret") ?? req.get("x-evolution-webhook-secret") ?? req.get("x-webhook-secret");
  if (!env.EVOLUTION_WEBHOOK_SECRET) {
    await writeSystemLog({ level: "warning", module: "whatsapp", action: "webhook_authentication_unconfigured", message: "Webhook WhatsApp bloqueado: segredo de origem nao configurado" });
    res.status(503).json({ received: false, ignored: "webhook_authentication_unconfigured", message: "O webhook está bloqueado até que a origem da Evolution API seja autenticada." });
    return;
  }
  if (!hasValidWebhookSecret(webhookSecret, env.EVOLUTION_WEBHOOK_SECRET)) {
    await writeSystemLog({ level: "warning", module: "whatsapp", action: "webhook_authentication_failed", message: "Webhook WhatsApp rejeitado: origem nao autenticada" });
    res.status(401).json({ received: false, ignored: "webhook_authentication_failed" });
    return;
  }
  const inbound = whatsappService.extractInbound(req.body);
  if (inbound.messageId) {
    const previous = await prisma.whatsAppMessage.findUnique({ where: { messageId: inbound.messageId } });
    if (previous) {
      await writeSystemLog({ userId: previous.userId ?? undefined, level: "warning", module: "whatsapp", action: "webhook_duplicate", message: "Webhook WhatsApp duplicado ignorado", metadata: { messageId: inbound.messageId, phoneMasked: maskPhoneForLog(inbound.cleanPhone || inbound.phone) } as never });
      res.json({ received: true, duplicate: true, ignored: "duplicate_message", processedText: false });
      return;
    }
  }

  const ownerId = await whatsappService.resolveAuthorizedUserId(inbound.cleanPhone);
  if (!ownerId) {
    try {
      await prisma.whatsAppMessage.create({ data: { messageId: inbound.messageId, userId: null, phone: inbound.phone, content: inbound.text || "", direction: "inbound", status: "ignored_sender_not_authorized", rawPayload: redactSensitive(req.body) as never } });
    } catch (error) {
      if (!inbound.messageId || (error as { code?: string }).code !== "P2002") throw error;
    }
    await writeSystemLog({ level: "warning", module: "whatsapp", action: "webhook_unauthorized_sender", message: "Webhook WhatsApp ignorado: remetente nao autorizado", metadata: { messageId: inbound.messageId, phoneMasked: maskPhoneForLog(inbound.cleanPhone || inbound.phone) } as never });
    res.json({ received: true, ignored: "sender_not_authorized", processedText: false });
    return;
  }

  let content = inbound.text;
  let transcriptionStatus = "";
  let statementImportId = "";
  let wakePhraseDetected = whatsappService.hasWakePhrase(content);

  if (!content && inbound.hasAudio && !inbound.attachment.hasAttachment) {
    const transcription = await whatsappService.transcribeInboundAudio(req.body, ownerId);
    content = transcription.text;
    transcriptionStatus = transcription.status;
    wakePhraseDetected = whatsappService.hasWakePhrase(content);
  }

  await writeSystemLog({
    userId: ownerId,
    module: "whatsapp",
    action: "webhook_received",
    message: "Webhook WhatsApp recebido",
    metadata: { phoneMasked: maskPhoneForLog(inbound.cleanPhone || inbound.phone), hasText: Boolean(content), hasAttachment: inbound.attachment.hasAttachment, hasAudio: inbound.hasAudio, fromMe: inbound.fromJarvis, isGroup: inbound.isGroup, wakePhraseDetected, messageId: inbound.messageId } as never
  });

  try {
    await prisma.whatsAppMessage.create({ data: { messageId: inbound.messageId, userId: ownerId, phone: inbound.phone, content: content || (inbound.hasAudio ? "[audio recebido sem transcricao]" : inbound.attachment.hasAttachment ? "[arquivo recebido sem wake phrase]" : ""), direction: "inbound", status: wakePhraseDetected ? "received" : "ignored_wake_phrase_required", rawPayload: redactSensitive(req.body) as never } });
  } catch (error) {
    if (inbound.messageId && (error as { code?: string }).code === "P2002") {
      res.json({ received: true, duplicate: true, ignored: "duplicate_message", processedText: false });
      return;
    }
    throw error;
  }

  if (!wakePhraseDetected || inbound.fromJarvis || inbound.isGroup) {
    await writeSystemLog({ userId: ownerId, level: "warning", module: "whatsapp", action: "webhook_ignored", message: !wakePhraseDetected ? "Webhook WhatsApp ignorado: frase ei jarvis ausente" : inbound.fromJarvis ? "Webhook WhatsApp ignorado: mensagem enviada pelo proprio numero" : "Webhook WhatsApp ignorado: mensagem de grupo", metadata: { phoneMasked: maskPhoneForLog(inbound.cleanPhone || inbound.phone), reason: !wakePhraseDetected ? "wake_phrase_required" : inbound.fromJarvis ? "from_me" : "group_message", hasAttachment: inbound.attachment.hasAttachment, hasAudio: inbound.hasAudio, messageId: inbound.messageId } as never });
    res.json({ received: true, ignored: "wake_phrase_required", processedText: false, transcriptionStatus: transcriptionStatus || undefined });
    return;
  }

  content = whatsappService.stripWakePhrase(content);
  await writeSystemLog({ userId: ownerId, module: "whatsapp", action: "webhook_processing", message: "Webhook WhatsApp processando comando com ei jarvis", metadata: { phoneMasked: maskPhoneForLog(inbound.cleanPhone || inbound.phone), hasAttachment: inbound.attachment.hasAttachment, hasAudio: inbound.hasAudio, contentLength: content.length, messageId: inbound.messageId } as never });

  if (inbound.attachment.hasAttachment) {
    const file = await whatsappService.downloadInboundAttachment(req.body, ownerId);
    if (file.status === "success") {
      const statement = await statementImportService.uploadFromWhatsApp(ownerId, { fileName: file.fileName, content: file.content, phone: inbound.cleanPhone, confirmedAccount: false });
      statementImportId = statement.id;
      await writeSystemLog({ userId: ownerId, module: "whatsapp", action: "statement_preview_created", message: "Previa de extrato criada via WhatsApp", metadata: { statementImportId: statement.id, fileType: statement.fileType, totalRows: statement.totalRows, phoneMasked: maskPhoneForLog(inbound.cleanPhone || inbound.phone) } as never });
      await safeSendWhatsApp(inbound.cleanPhone || inbound.phone, `Recebi seu extrato. Detectei ${statement.fileType.toUpperCase()}, ${statement.bankNameDetected ?? "banco em revisao"}, conta ${statement.accountDetected ?? "a confirmar"} e ${statement.totalRows} movimentacoes. Preparei uma previa segura antes de importar: /finance/import/${statement.id}/review`, ownerId);
    } else if (file.status !== "no_attachment") {
      await safeSendWhatsApp(inbound.cleanPhone || inbound.phone, file.message ?? "Recebi o arquivo, mas nao consegui ler com seguranca. Envie OFX ou CSV.", ownerId);
    }
  }

  const config = await whatsappService.runtimeConfig(ownerId);
  if (config.autoReply && content) {
    const reportKind = reportKindFromText(content);
    if (reportKind) {
      const report = await buildReport(ownerId, reportKind);
      await safeSendWhatsApp(inbound.cleanPhone || inbound.phone, formatReportForWhatsApp(reportKind, report), ownerId);
      await writeSystemLog({ userId: ownerId, module: "reports", action: "whatsapp_delivery", message: "Relatorio solicitado pelo WhatsApp enviado", metadata: { reportKind, phoneMasked: maskPhoneForLog(inbound.cleanPhone || inbound.phone) } as never });
    } else {
      const financeReply = await financeIntegrationService.handleWhatsAppText(ownerId, content);
      if (financeReply) {
        await safeSendWhatsApp(inbound.cleanPhone || inbound.phone, financeReply, ownerId);
      } else {
        const localReply = await getLocalWhatsAppReply(content);
        const whatsappConversation = localReply ? null : await loadWhatsAppConversation(ownerId, inbound.cleanPhone || inbound.phone, content);
        if (whatsappConversation) await prisma.message.create({ data: { conversationId: whatsappConversation.conversation.id, role: "user", content } });
        const response: { reply: string; sources?: Array<{ type: string; title: string; url?: string }> } = localReply
          ? { reply: localReply, sources: [] }
          : await withTimeout<{ reply: string; sources?: Array<{ type: string; title: string; url?: string }> }>(brainService.ask({ userId: ownerId, message: content, source: "whatsapp", mode: "quick", allowExternalAI: true, allowTools: true, history: whatsappConversation?.history }).then((result) => ({ reply: result.reply, sources: result.usedSources })), 50000, { reply: "A pesquisa ou resposta demorou mais que o limite. Tente novamente em instantes.", sources: [] });
        const webSources = (response.sources ?? []).filter((source) => source.type === "web" && source.url).slice(0, 3);
        const messageWithSources = webSources.length ? `${response.reply}\n\nFontes consultadas:\n${webSources.map((source) => `• ${source.title}: ${source.url}`).join("\n")}` : response.reply;
        if (whatsappConversation) await prisma.message.create({ data: { conversationId: whatsappConversation.conversation.id, role: "assistant", content: messageWithSources, metadata: { source: "whatsapp", usedSources: webSources } } });
        await safeSendWhatsApp(inbound.cleanPhone || inbound.phone, messageWithSources, ownerId);
      }
    }
  } else if (inbound.hasAudio && !content) {
    await safeSendWhatsApp(inbound.cleanPhone || inbound.phone, "Recebi seu audio, mas nao consegui transcrever agora. Pode me enviar em texto?", ownerId);
  } else {
    await writeSystemLog({ userId: ownerId, level: "warning", module: "whatsapp", action: "auto_reply_disabled", message: "Comando WhatsApp recebido, mas resposta automatica esta desativada", metadata: { phoneMasked: maskPhoneForLog(inbound.cleanPhone || inbound.phone), processedText: Boolean(content) } as never });
  }
  res.json({ received: true, processedText: Boolean(content), statementImportId: statementImportId || undefined, transcriptionStatus: transcriptionStatus || undefined });
}));

router.get("/messages", authMiddleware, asyncHandler(async (req, res) => {
  const messages = await prisma.whatsAppMessage.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: "desc" }, take: 100 });
  res.json({ messages });
}));

export default router;

