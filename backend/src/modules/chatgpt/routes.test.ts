import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import express from "express";
import { chatgptRouter, oauthDiscovery } from "./routes.js";
import { chatImportSchema, previewChatImport } from "./planning.js";
import { Prisma } from "@prisma/client";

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
      "finance_current", "finance_obligations", "finance_ledger_summary", "finance_ledger", "finance_preview_import", "finance_import_planning"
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
