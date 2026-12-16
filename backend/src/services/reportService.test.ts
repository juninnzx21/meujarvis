import { describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.DATABASE_URL ??= "postgresql://jarvis:test@localhost:5432/jarvis_test";
  process.env.JWT_SECRET ??= "test-secret-for-report-formatting-123";
});

import { formatReportForWhatsApp } from "./reportService.js";

describe("formatReportForWhatsApp", () => {
  it("organizes a daily summary without leaking object internals", () => {
    const message = formatReportForWhatsApp("daily-summary", {
      openTasks: [1, 2],
      doneTasks: [1],
      recentMemories: [],
      recentErrors: [1],
      integrations: {
        finance: { pendingImports: 1, pendingReviewRows: 2 },
        backup: { lastBackupAt: "2026-12-16T20:00:00.000Z" }
      },
      recommendations: ["Revise os lançamentos pendentes."]
    });

    expect(message).toContain("🤖 JARVIS • Resumo das últimas 24h");
    expect(message).toContain("• Financeiro: ⚠️ 3 pendência(s)");
    expect(message).toContain("• Backup: ✅ disponível");
    expect(message).not.toContain("[object Object]");
    expect(message).toContain("📍 Próximos passos:");
  });

  it("keeps task reports concise and actionable", () => {
    const message = formatReportForWhatsApp("tasks", {
      open: [1],
      overdue: [1],
      today: [1, 2],
      doneCount: 4,
      recommendations: ["Resolva a tarefa vencida primeiro."]
    });

    expect(message).toContain("🤖 JARVIS • Pendências");
    expect(message).toContain("⚠️ Atenção: você tem 1 tarefa(s) atrasada(s).");
    expect(message).toContain("📍 Próximos passos:");
  });
});
