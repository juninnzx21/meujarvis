import { describe, expect, it } from "vitest";
import { financeLedgerService } from "./financeLedgerService.js";

describe("financeLedgerService operational profit classification", () => {
  it("keeps ordinary income and expense in operational profit", () => {
    expect(financeLedgerService.isProfitRelevantTransaction({
      type: "income",
      description: "Pix recebido de cliente",
      originalDescription: "Pix recebido de cliente",
      category: { name: "Recebimento de cliente", type: "income" }
    })).toBe(true);
    expect(financeLedgerService.isProfitRelevantTransaction({
      type: "expense",
      description: "Pagamento de hospedagem",
      originalDescription: "Pagamento de hospedagem",
      category: { name: "Hospedagem e servidores", type: "expense" }
    })).toBe(true);
  });

  it("excludes transfers, investments and loans from operational profit", () => {
    expect(financeLedgerService.isProfitRelevantTransaction({
      type: "transfer",
      description: "Transferencia entre contas proprias",
      originalDescription: "Transferencia entre contas proprias",
      category: { name: "Transferencia entre contas", type: "transfer" }
    })).toBe(false);
    expect(financeLedgerService.isProfitRelevantTransaction({
      type: "income",
      description: "Resgate CDB",
      originalDescription: "Resgate CDB",
      category: { name: "Investimentos", type: "transfer" }
    })).toBe(false);
    expect(financeLedgerService.isProfitRelevantTransaction({
      type: "income",
      description: "Emprestimo pessoal recebido",
      originalDescription: "Emprestimo pessoal recebido",
      category: { name: "Outros recebimentos", type: "income" }
    })).toBe(false);
  });
});
