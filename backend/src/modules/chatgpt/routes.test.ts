import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import express from "express";
import jwt from "jsonwebtoken";
import { chatgptRouter, oauthDiscovery } from "./routes.js";
import { chatImportSchema, previewChatImport } from "./planning.js";
import { Prisma } from "@prisma/client";
import { env } from "../../config/env.js";

const app = express();
app.use(express.json());
app.use(oauthDiscovery);
app.use("/api/chatgpt", chatgptRouter);
const rpc = (method: string, params?: object) => ({ jsonrpc: "2.0", id: 1, method, params });
const fixture = {
  snapshot: { sourceKey: "test-snapshot", referenceDate: "2026-12-17", bankBalance: 12 },
  obligations: [{ sourceKey: "test-1", creditor: "Fornecedor teste", description: "Parcela teste", amount: 10, dueDate: "2026-12-20", status: "pending" as const }]
};
describe("MCP financeiro", () => {
  it("discovers OAuth and does not advertise any privileged tool", async () => {
    const meta = await request(app).get("/.well-known/oauth-authorization-server");
    expect(meta.status).toBe(200);
    expect(meta.body.code_challenge_methods_supported).toEqual(["S256"]);
    const tools = await request(app).post("/api/chatgpt/mcp").send(rpc("tools/list"));
    expect(tools.status).toBe(200);
    expect(tools.body.result.tools.map((t: {name: string}) => t.name)).toEqual([
      "finance_current", "finance_obligations", "finance_ledger_summary", "finance_ledger", "finance_preview_import", "finance_import_planning", "finance_prepare_payment_reminder", "finance_confirm_payment"
    ]);
    expect(tools.body.result.tools.every((t: { securitySchemes: unknown[] }) => t.securitySchemes.length > 0)).toBe(true);
  });
  it("rejects unauthenticated calls and untrusted origins", async () => {
    const call = rpc("tools/call", { name: "finance_current", arguments: {} });
    const denied = await request(app).post("/api/chatgpt/mcp").send(call);
    expect(denied.status).toBe(401);
    expect(denied.headers["www-authenticate"]).toContain("resource_metadata");
    expect((await request(app).post("/api/chatgpt/mcp").set("Origin", "https://invalid.example").send(call)).status).toBe(403);
  });
  it("allows the same-origin authorization form without weakening CSRF protection", async () => {
    const issuer = "https://apijarvis.juninnzxtec.com.br";
    const client = "https://chatgpt.com/oauth/client.json";
    const redirect = "https://chatgpt.com/connector_platform_oauth_redirect";
    const query = {
      client_id: client, redirect_uri: redirect, response_type: "code", state: "test-state",
      code_challenge: "A".repeat(43), code_challenge_method: "S256",
      resource: issuer + "/api/chatgpt/mcp", scope: "finance.read"
    };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(JSON.stringify({
      client_id: client, redirect_uris: [redirect], token_endpoint_auth_methods_supported: ["none"]
    }), { status: 200 }));
    try {
      const form = await request(app).get("/api/chatgpt/authorize").query(query);
      expect(form.status).toBe(200);
      expect(form.headers["referrer-policy"]).toBe("same-origin");
      expect(form.headers["cache-control"]).toBe("no-store");
      expect(form.text).toContain('action="/api/chatgpt/authorize"');
      expect(form.text).toContain('name="password"');
      for (const origin of ["null", "https://invalid.example"]) {
        expect((await request(app).post("/api/chatgpt/authorize").set("Origin", origin).type("form").send(query)).status).toBe(403);
      }
      expect((await request(app).post("/api/chatgpt/authorize").type("form").send(query)).status).toBe(403);
      // Trusted origin reaches schema validation, which still demands credentials and consent.
      expect((await request(app).post("/api/chatgpt/authorize").set("Origin", issuer).type("form").send(query)).status).toBe(400);
    } finally {
      fetchMock.mockRestore();
    }
  });
  it("shows the logged-in JARVIS account and an authorization button", async () => {
    const client = "https://chatgpt.com/oauth/client.json";
    const redirect = "https://chatgpt.com/connector_platform_oauth_redirect";
    const query = {
      client_id: client, redirect_uri: redirect, response_type: "code", state: "session-state",
      code_challenge: "B".repeat(43), code_challenge_method: "S256", scope: "finance.read"
    };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(JSON.stringify({
      client_id: client, redirect_uris: [redirect], token_endpoint_auth_methods_supported: ["none"]
    }), { status: 200 }));
    const session = jwt.sign({ sub: "logged-user", email: "junior@example.test", name: "Junior", role: "user" }, env.JWT_SECRET);
    try {
      const form = await request(app).get("/api/chatgpt/authorize").set("Cookie", `jarvis_session=${session}`).query(query);
      expect(form.status).toBe(200);
      expect(form.text).toContain("Conta JARVIS:");
      expect(form.text).toContain("junior@example.test");
      expect(form.text).toContain(">Autorizar</button>");
      expect(form.text).not.toContain('name="password"');
    } finally {
      fetchMock.mockRestore();
    }
  });
  it("rejects redirects to untrusted domains and wrong grant types", async () => {
    expect((await request(app).get("/api/chatgpt/authorize").query({ redirect_uri: "https://invalid.example" })).status).toBe(400);
    const invalid = await request(app).post("/api/chatgpt/token").type("form").send({ grant_type: "client_credentials" });
    expect(invalid.status).toBe(400);
  });
  it("rejects invalid dates and unknown fields", () => {
    expect(chatImportSchema.safeParse({ ...fixture, snapshot: { ...fixture.snapshot, referenceDate: "bad" } }).success).toBe(false);
    expect(chatImportSchema.safeParse({ ...fixture, userId: "another" }).success).toBe(false);
  });
  it("protects paid obligations and detects cross-key duplicates", async () => {
    const existing = { ...fixture.obligations[0], amount: new Prisma.Decimal(10), dueDate: new Date("2026-12-20"), source: "chat", status: "paid" };
    const db = {
      financialObligation: { findMany: vi.fn().mockResolvedValue([existing]) },
      financialPlanSnapshot: { findUnique: vi.fn().mockResolvedValue(null) }
    } as unknown as Prisma.TransactionClient;
    expect((await previewChatImport(db, "user", fixture)).canImport).toBe(false);
    expect((await previewChatImport(db, "user", { ...fixture, obligations: [{ ...fixture.obligations[0], sourceKey: "another" }] })).canImport).toBe(false);
    expect((await previewChatImport(db, "user", { ...fixture, obligations: [{ ...fixture.obligations[0], status: "paid" }] })).canImport).toBe(true);
  });
});

import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../../prisma/client.js";
import { financeLedgerService } from "../../services/financeLedgerService.js";
import { statementImportService } from "../../services/statementImportService.js";
import { directionAndType } from "../finance/parsers/helpers.js";

describe("Integração real com banco de teste", () => {
  it("preserves signed statement amounts even when text suggests the opposite direction", () => {
    expect(directionAndType("Estorno de pagamento", 12.34, "CREDIT").direction).toBe("in");
    expect(directionAndType("Pagamento de crédito", -20, "DEBIT").direction).toBe("out");
  });
  it("rotates OAuth credentials once, restricts scope and reconstructs an OFX balance", async () => {
    const user = await prisma.user.create({ data: { email: "finance-test-" + randomBytes(8).toString("hex") + "@example.invalid", name: "Teste", passwordHash: "not-a-login" } });
    try {
      const code = randomBytes(32).toString("base64url");
      const verifier = randomBytes(32).toString("base64url");
      await prisma.chatgptGrant.create({ data: {
        digest: createHash("sha256").update(code).digest("hex"), userId: user.id, family: "test",
        kind: "code", scope: "finance.read",
        challenge: createHash("sha256").update(verifier).digest("base64url"), expiresAt: new Date(Date.now() + 120000)
      } });
      const body = { grant_type: "authorization_code", client_id: "https://chatgpt.com/oauth/client.json", redirect_uri: "https://chatgpt.com/connector_platform_oauth_redirect", code, code_verifier: verifier };
      expect((await request(app).post("/api/chatgpt/token").type("form").send({ ...body, code_verifier: randomBytes(32).toString("base64url") })).status).toBe(400);
      const exchange = await request(app).post("/api/chatgpt/token").type("form").send(body);
      expect(exchange.status).toBe(200);
      expect((await request(app).post("/api/chatgpt/token").type("form").send(body)).status).toBe(400);
      const bearer = { Authorization: "Bearer " + exchange.body.access_token };
      expect((await request(app).post("/api/chatgpt/mcp").set(bearer).send(rpc("tools/call", { name: "finance_current", arguments: {} }))).status).toBe(200);
      expect((await request(app).post("/api/chatgpt/mcp").set(bearer).send(rpc("tools/call", { name: "finance_import_planning", arguments: { ...fixture, confirm: true } }))).status).toBe(403);

      const ofx = 'OFXHEADER:100\nDATA:OFXSGML\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKACCTFROM><BANKID>077<ACCTID>12345001<ACCTTYPE>CHECKING</BANKACCTFROM><BANKTRANLIST><DTSTART>20261201<DTEND>20261202' +
        '<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261201<TRNAMT>10.00<FITID>test-a<MEMO>Teste OFX</STMTTRN>' +
        '<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261201<TRNAMT>10.00<FITID>test-b<MEMO>Teste OFX</STMTTRN>' +
        '<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261202<TRNAMT>-5.00<FITID>test-c<MEMO>Teste OFX</STMTTRN>' +
        '</BANKTRANLIST><LEDGERBAL><BALAMT>115.00<DTASOF>20261202</LEDGERBAL></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>';
      const statement = await statementImportService.upload(user.id, { fileName: "test.ofx", content: ofx, confirmedAccount: true });
      expect(Number(statement.bankAccount?.currentBalance)).toBe(100);
      expect(await prisma.financialTransaction.count({ where: { userId: user.id } })).toBe(0);
      await statementImportService.approveAll(user.id, statement.id);
      const imported = await statementImportService.importApproved(user.id, statement.id);
      expect(imported.importedRows).toBe(3);
      const account = await prisma.bankAccount.findUniqueOrThrow({ where: { id: statement.bankAccountId! } });
      expect(Number(account.currentBalance)).toBe(115);
      const dupe = await financeLedgerService.createTransaction(user.id, { bankAccountId: account.id, type: "income", direction: "in", amount: 10, date: "2026-12-01", description: "Teste OFX", transactionExternalId: "test-a" });
      expect(dupe.status).toBe("duplicate");
      expect(Number((await prisma.bankAccount.findUniqueOrThrow({ where: { id: account.id } })).currentBalance)).toBe(115);
    } finally {
      await prisma.user.delete({ where: { id: user.id } });
    }
  });
});
it("keeps same-origin authorization usable while rejecting untrusted origins", async () => { const client = "https://chatgpt.com/oauth/client.json"; const redirect = "https://chatgpt.com/connector_platform_oauth_redirect"; const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ client_id: client, redirect_uris: [redirect], token_endpoint_auth_methods_supported: ["none"] }), { status: 200 })); try { const page = await request(app).get("/api/chatgpt/authorize").query({ client_id: client, redirect_uri: redirect, response_type: "code", state: "test", code_challenge: "a".repeat(43), code_challenge_method: "S256" }); expect(page.status).toBe(200); expect(page.headers["referrer-policy"]).toBe("same-origin"); expect((await request(app).post("/api/chatgpt/authorize").set("Origin", "null").send({})).status).toBe(403); expect((await request(app).post("/api/chatgpt/authorize").set("Origin", "https://invalid.example").send({})).status).toBe(403); expect((await request(app).post("/api/chatgpt/authorize").set("Origin", "https://apijarvis.juninnzxtec.com.br").send({})).status).toBe(400); } finally { fetchMock.mockRestore(); } });
