import { Router, urlencoded, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "../../prisma/client.js";
import { env } from "../../config/env.js";
import { authMiddleware } from "../../middlewares/auth.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { financialPlanningService } from "../../services/financialPlanningService.js";
import { financeLedgerService } from "../../services/financeLedgerService.js";
import { chatImportSchema, importChatPlanning, previewChatImport } from "./planning.js";

export const chatgptRouter = Router();
const ISSUER = "https://apijarvis.juninnzxtec.com.br";
const BASE = ISSUER + "/api/chatgpt";
const RESOURCE = BASE + "/mcp";
const METADATA = ISSUER + "/.well-known/oauth-protected-resource/api/chatgpt/mcp";
const CLIENT = "https://chatgpt.com/oauth/client.json";
const REDIRECT = "https://chatgpt.com/connector_platform_oauth_redirect";
const SCOPE = "finance.read finance.write";
const opaque = () => randomBytes(32).toString("base64url");
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const challenge = (value: string) => createHash("sha256").update(value).digest("base64url");
const until = (seconds: number) => new Date(Date.now() + seconds * 1000);
const scopes = (value: string) => new Set(value.split(/\s+/).filter(Boolean));
const safeEqual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const escape = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const shortString = z.string().min(1).max(512);
const authorization = z.object({
  client_id: z.literal(CLIENT), redirect_uri: z.literal(REDIRECT),
  response_type: z.literal("code"), state: shortString,
  code_challenge: z.string().regex(/^[A-Za-z0-9_-]{43}$/), code_challenge_method: z.literal("S256"),
  resource: z.literal(RESOURCE).optional(),
  scope: z.string().max(100).default(SCOPE).refine(v => [...scopes(v)].length > 0 && [...scopes(v)].every(s => scopes(SCOPE).has(s)))
});
const login = authorization.extend({ email: z.string().email().max(254), password: z.string().min(1).max(254), consent: z.literal("yes") });
const consent = authorization.extend({ consent: z.literal("yes") });
const cancel = authorization.extend({ cancel: z.literal("yes") });
const tokenRequest = z.discriminatedUnion("grant_type", [
  z.object({ grant_type: z.literal("authorization_code"), client_id: z.literal(CLIENT), redirect_uri: z.literal(REDIRECT),
    code: shortString, code_verifier: z.string().regex(/^[A-Za-z0-9._~-]{43,128}$/), resource: z.literal(RESOURCE).optional() }),
  z.object({ grant_type: z.literal("refresh_token"), client_id: z.literal(CLIENT), refresh_token: shortString,
    resource: z.literal(RESOURCE).optional() })
]);
type SessionPayload = { sub: string; email: string; name: string; role: string };
function sessionUser(req: Request) {
  const header = req.get("authorization");
  const cookie = req.get("cookie")?.split(";").map(v => v.trim()).find(v => v.startsWith("jarvis_session="))?.slice("jarvis_session=".length);
  const raw = header?.startsWith("Bearer ") ? header.slice(7) : cookie;
  if (!raw) return null;
  try { return jwt.verify(raw, env.JWT_SECRET) as SessionPayload; } catch { return null; }
}
const meta = {
  issuer: ISSUER, authorization_endpoint: BASE + "/authorize", token_endpoint: BASE + "/token",
  response_types_supported: ["code"], grant_types_supported: ["authorization_code", "refresh_token"],
  code_challenge_methods_supported: ["S256"], token_endpoint_auth_methods_supported: ["none"],
  scopes_supported: [...scopes(SCOPE)], client_id_metadata_document_supported: true,
  authorization_response_iss_parameter_supported: true
};
const resourceMeta = { resource: RESOURCE, authorization_servers: [ISSUER], scopes_supported: [...scopes(SCOPE)], bearer_methods_supported: ["header"] };
export const oauthDiscovery = Router();
oauthDiscovery.get("/.well-known/oauth-authorization-server", (_req, res) => res.json(meta));
oauthDiscovery.get("/.well-known/oauth-protected-resource/api/chatgpt/mcp", (_req, res) => res.json(resourceMeta));
oauthDiscovery.get("/.well-known/oauth-protected-resource", (_req, res) => res.json(resourceMeta));
chatgptRouter.use((_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
chatgptRouter.get("/resource-metadata", (_req, res) => res.json(resourceMeta));
chatgptRouter.get("/authorization-metadata", (_req, res) => res.json(meta));

const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });
const tokenLimit = rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false });
chatgptRouter.get("/authorize", authLimit, asyncHandler(async (req, res) => {
  const parsed = authorization.safeParse(req.query);
  if (!parsed.success) return res.status(400).send("Solicitação de autorização inválida.");
  // Only the known HTTPS metadata URL is fetched; no arbitrary URLs or redirects.
  const clientResponse = await fetch(CLIENT, { redirect: "error", signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!clientResponse?.ok) return res.status(503).send("Não foi possível validar o cliente ChatGPT.");
  const client = await clientResponse.json() as { client_id?: string; redirect_uris?: unknown; token_endpoint_auth_methods_supported?: unknown; token_endpoint_auth_method?: unknown };
  if (client.client_id !== CLIENT || !Array.isArray(client.redirect_uris) || !client.redirect_uris.includes(REDIRECT) ||
      !(Array.isArray(client.token_endpoint_auth_methods_supported) && client.token_endpoint_auth_methods_supported.includes("none")) &&
      client.token_endpoint_auth_method !== "none") {
    return res.status(400).send("Metadados do cliente ChatGPT não autorizados.");
  }
  const d = parsed.data;
  const session = sessionUser(req);
  const fields = Object.entries(d).filter(([, v]) => typeof v === "string").map(([k, v]) => '<input type="hidden" name="' + escape(k) + '" value="' + escape(String(v)) + '">').join("");
  // A no-referrer document causes browsers to send Origin: null on form POSTs.
  // Keep the same-origin form usable without allowing referrers across origins.
  res.set("Referrer-Policy", "same-origin").type("html").send(
    '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Autorizar ChatGPT · JARVIS</title>' +
    '<h1>Conectar ChatGPT ao JARVIS</h1><p>Autorize apenas sua conta financeira. A conexão não terá acesso administrativo, WhatsApp, senhas ou automações.</p>' +
    '<p>Permissões: ' + escape(d.scope) + '. Leitura e importação de planejamento; não realiza pagamentos nem importa extratos automaticamente.</p>' +
    '<form method="post" action="/api/chatgpt/authorize">' + fields +
    (session ? '<p>Conta JARVIS: <strong>' + escape(session.email) + '</strong></p>' : '<p>Não há sessão válida neste navegador. Informe seu login do JARVIS para continuar.</p><p><label>Email <input name="email" type="email" autocomplete="username" required></label></p><p><label>Senha <input name="password" type="password" autocomplete="current-password" required></label></p>') +
    '<p><label><input type="checkbox" name="consent" value="yes" required> Confirmo que autorizo estas permissões.</label></p>' +
    '<button type="submit">Autorizar</button> <button type="submit" name="cancel" value="yes" formnovalidate>Cancelar</button></form></html>'
  );
}));
chatgptRouter.post("/authorize", authLimit, urlencoded({ extended: false, limit: "8kb" }), asyncHandler(async (req, res) => {
  if (req.get("origin") !== ISSUER) return res.status(403).send("Origem inválida.");
  const base = authorization.safeParse(req.body);
  if (!base.success) return res.status(400).send("Solicitação inválida. Abra a conexão novamente.");
  if (cancel.safeParse(req.body).success) {
    const target = new URL(REDIRECT); target.searchParams.set("error", "access_denied"); target.searchParams.set("error_description", "Autorização cancelada"); target.searchParams.set("state", base.data.state); return res.redirect(303, target.toString());
  }
  const session = sessionUser(req);
  let d: z.infer<typeof authorization>;
  let user;
  if (session) {
    const parsed = consent.safeParse(req.body);
    if (!parsed.success) return res.status(400).send("Solicitação inválida. Abra a conexão novamente.");
    d = parsed.data;
    user = await prisma.user.findUnique({ where: { id: session.sub } });
    if (!user || (!env.ALLOW_DEMO_LOGIN && user.email.toLowerCase() === "admin@jarvis.local")) {
      return res.status(401).send("Sessão inválida. Entre novamente no JARVIS.");
    }
  } else {
    const parsed = login.safeParse(req.body);
    if (!parsed.success) return res.status(400).send("Solicitação inválida. Abra a conexão novamente.");
    const credentials = parsed.data;
    d = credentials;
    user = await prisma.user.findUnique({ where: { email: credentials.email } });
    if (!user || (!env.ALLOW_DEMO_LOGIN && user.email.toLowerCase() === "admin@jarvis.local") || !(await bcrypt.compare(credentials.password, user?.passwordHash ?? ""))) {
      return res.status(401).send("Email ou senha inválidos. Reinicie a conexão.");
    }
  }
  const code = opaque();
  await prisma.chatgptGrant.create({ data: { digest: digest(code), userId: user.id,
    family: opaque(), kind: "code", scope: d.scope, challenge: d.code_challenge, expiresAt: until(120) } });
  const target = new URL(REDIRECT);
  target.searchParams.set("code", code);
  target.searchParams.set("state", d.state);
  target.searchParams.set("iss", ISSUER);
  return res.redirect(303, target.toString());
}));
chatgptRouter.post("/token", tokenLimit, urlencoded({ extended: false, limit: "8kb" }), asyncHandler(async (req, res) => {
  const parsed = tokenRequest.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid_request" });
  const d = parsed.data;
  const code = d.grant_type === "authorization_code";
  const hashed = digest(code ? d.code : d.refresh_token);
  const result = await prisma.$transaction(async db => {
    const first = await db.chatgptGrant.findUnique({ where: { digest: hashed } });
    if (!first) return null;
    await db.$queryRaw`SELECT id FROM "User" WHERE id = ${first.userId} FOR UPDATE`;
    const grant = await db.chatgptGrant.findUnique({ where: { digest: hashed } });
    if (!grant || grant.kind !== (code ? "code" : "refresh") || grant.expiresAt <= new Date()) return null;
    if (d.grant_type === "authorization_code" && (!grant.challenge || !safeEqual(grant.challenge, challenge(d.code_verifier)))) return null;
    // Claim the credential exactly once, even under competing requests.
    const claimed = await db.chatgptGrant.deleteMany({ where: { digest: hashed, expiresAt: { gt: new Date() } } });
    if (claimed.count !== 1) return null;
    await db.chatgptGrant.deleteMany({ where: { userId: grant.userId, family: grant.family, kind: "access" } });
    const access = opaque(), refresh = opaque();
    await db.chatgptGrant.createMany({ data: [
      { digest: digest(access), userId: grant.userId, family: grant.family, kind: "access", scope: grant.scope, expiresAt: until(3600) },
      { digest: digest(refresh), userId: grant.userId, family: grant.family, kind: "refresh", scope: grant.scope, expiresAt: until(30 * 86400) }
    ] });
    return { access_token: access, token_type: "Bearer", expires_in: 3600, refresh_token: refresh, scope: grant.scope };
  });
  res.set("Pragma", "no-cache");
  return result ? res.json(result) : res.status(400).json({ error: "invalid_grant" });
}));
chatgptRouter.get("/connection", authMiddleware, asyncHandler(async (req, res) => {
  const count = await prisma.chatgptGrant.count({ where: { userId: req.user!.id, kind: "refresh", expiresAt: { gt: new Date() } } });
  res.json({ status: count ? "connected" : "not_configured", mcpUrl: RESOURCE });
}));
chatgptRouter.delete("/connection", authMiddleware, asyncHandler(async (req, res) => {
  await prisma.$transaction(async db => {
    await db.$queryRaw`SELECT id FROM "User" WHERE id = ${req.user!.id} FOR UPDATE`;
    await db.chatgptGrant.deleteMany({ where: { userId: req.user!.id } });
  });
  res.json({ status: "revoked" });
}));

const statusInput = z.strictObject({ status: z.enum(["pending", "paid", "canceled"]).optional() });
const ledgerInput = z.strictObject({ from: z.iso.date(), to: z.iso.date() });
const empty = z.strictObject({});
const confirmation = z.strictObject({ ...chatImportSchema.shape, confirm: z.literal(true) });
const reminderInput = z.strictObject({
  obligationId: shortString,
  reminderAt: z.iso.datetime({ offset: true }),
  reminderChannels: z.array(z.enum(["app", "whatsapp"])).min(1).max(2).default(["app"]),
  whatsappPhone: z.string().regex(/^\d{10,15}$/).nullable().optional()
});
const paymentConfirmationInput = z.strictObject({ obligationId: shortString, paidAt: z.iso.datetime({ offset: true }).optional() });
const defs = [
  { name: "finance_current", description: "Consulta saldo estimado do planejamento e compromissos pendentes. Não é saldo bancário em tempo real.", schema: empty, write: false },
  { name: "finance_obligations", description: "Lista seus compromissos, inclusive pagos e cancelados.", schema: statusInput, write: false },
  { name: "finance_ledger_summary", description: "Consulta totais do livro-caixa confirmado no mês, sem identificadores bancários.", schema: empty, write: false },
  { name: "finance_ledger", description: "Consulta até 200 movimentações em intervalo. Datas YYYY-MM-DD; fim exclusivo.", schema: ledgerInput, write: false },
  { name: "finance_preview_import", description: "Verifica duplicidades e conflitos antes de importar planejamento. Não altera dados.", schema: chatImportSchema, write: false },
  { name: "finance_import_planning", description: "Importa planejamento financeiro da conversa após prévia e confirmação do usuário. Não altera o livro-caixa nem executa pagamentos.", schema: confirmation, write: true },
  { name: "finance_prepare_payment_reminder", description: "Agenda lembrete de compromisso financeiro e entrega interna. O WhatsApp nunca é enviado automaticamente.", schema: reminderInput, write: true },
  { name: "finance_confirm_payment", description: "Marca um compromisso como pago e registra a confirmação interna. Não envia WhatsApp automaticamente.", schema: paymentConfirmationInput, write: true }
];
const toolList = defs.map(t => {
  const securitySchemes = [{ type: "oauth2", scopes: [t.write ? "finance.write" : "finance.read"] }];
  const inputSchema = z.toJSONSchema(t.schema, { target: "draft-7" });
  return { name: t.name, description: t.description, inputSchema,
    annotations: { readOnlyHint: !t.write, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    securitySchemes, _meta: { securitySchemes } };
});
const rpc = z.object({ jsonrpc: z.literal("2.0"), id: z.union([z.string(), z.number(), z.null()]).optional(), method: z.string(), params: z.unknown().optional() });
const callInput = z.object({ name: z.string(), arguments: z.unknown().optional() });
const versions = ["2025-03-26", "2025-06-18", "2025-11-25"];
function authRequired(res: Response) {
  return res.set("WWW-Authenticate", 'Bearer resource_metadata="' + METADATA + '", scope="' + SCOPE + '"').status(401).json({ error: "invalid_token" });
}
chatgptRouter.get("/mcp", (_req, res) => res.status(405).end());
chatgptRouter.post("/mcp", asyncHandler(async (req, res) => {
  const origin = req.get("origin");
  if (origin && origin !== "https://chatgpt.com") return res.status(403).end();
  const parsed = rpc.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request" } });
  const r = parsed.data;
  const send = (result: unknown) => res.json({ jsonrpc: "2.0", id: r.id ?? null, result });
  const fail = (code: number, message: string) => res.json({ jsonrpc: "2.0", id: r.id ?? null, error: { code, message } });
  if (r.method.startsWith("notifications/")) return res.status(202).end();
  if (r.method === "initialize") {
    const requested = z.object({ protocolVersion: z.string() }).safeParse(r.params);
    return send({ protocolVersion: requested.success && versions.includes(requested.data.protocolVersion) ? requested.data.protocolVersion : versions[2],
      serverInfo: { name: "jarvis-finance", version: "1.0.0" }, capabilities: { tools: {} } });
  }
  if (r.method === "ping") return send({});
  if (r.method === "tools/list") return send({ tools: toolList });
  if (r.method !== "tools/call") return fail(-32601, "Method not found");
  if (r.id === undefined) return res.status(202).end();
  const call = callInput.safeParse(r.params);
  if (!call.success) return fail(-32602, "Invalid params");
  const tool = defs.find(t => t.name === call.data.name);
  if (!tool) return fail(-32602, "Unknown tool");
  const header = req.get("authorization");
  if (!header?.startsWith("Bearer ") || header.length > 512) return authRequired(res);
  const grant = await prisma.chatgptGrant.findUnique({ where: { digest: digest(header.slice(7)) } });
  if (!grant || grant.kind !== "access" || grant.expiresAt <= new Date()) return authRequired(res);
  const required = tool.write ? "finance.write" : "finance.read";
  if (!scopes(grant.scope).has(required)) return res.set("WWW-Authenticate", 'Bearer error="insufficient_scope", scope="' + required + '", resource_metadata="' + METADATA + '"').status(403).end();
  const arg = call.data.arguments ?? {};
  if (!tool.schema.safeParse(arg).success) return fail(-32602, "Dados inválidos; confira o esquema da ferramenta.");
  let result: unknown;
  const userId = grant.userId;
  switch (tool.name) {
    case "finance_current": result = await financialPlanningService.current(userId); break;
    case "finance_obligations": result = await financialPlanningService.listObligations(userId, statusInput.parse(arg).status); break;
    case "finance_ledger_summary": {
      const s = await financeLedgerService.summary(userId);
      result = { totalBalance: s.totalBalance, monthIncome: s.monthIncome, monthExpenses: s.monthExpenses, pendingReview: s.pendingReview };
      break;
    }
    case "finance_ledger": {
      const { from, to } = ledgerInput.parse(arg);
      if (from >= to || new Date(to).getTime() - new Date(from).getTime() > 92 * 86400000) return fail(-32602, "Intervalo inválido (máximo 92 dias).");
      result = await prisma.financialTransaction.findMany({ where: { userId, date: { gte: new Date(from), lt: new Date(to) } },
        select: { id: true, date: true, description: true, amount: true, direction: true, type: true, status: true }, orderBy: { date: "desc" }, take: 200 });
      break;
    }
    case "finance_preview_import": result = await previewChatImport(prisma, userId, chatImportSchema.parse(arg)); break;
    case "finance_import_planning": {
      const { confirm: _confirm, ...payload } = confirmation.parse(arg);
      result = await importChatPlanning(userId, payload); break;
    }
    case "finance_prepare_payment_reminder": {
      const input = reminderInput.parse(arg);
      result = await financialPlanningService.updateObligation(userId, input.obligationId, input);
      break;
    }
    case "finance_confirm_payment": {
      const input = paymentConfirmationInput.parse(arg);
      result = await financialPlanningService.confirmPayment(userId, input.obligationId, input.paidAt);
      break;
    }
  }
  return send({ content: [{ type: "text", text: JSON.stringify(result) }] });
}));
