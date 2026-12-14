import { describe, expect, it } from "vitest";
import { financeIntegrationService } from "./financeIntegrationService.js";

describe("financeIntegrationService debt guard", () => {
  it("recognizes debt requests without treating them as income or expense", () => {
    expect(financeIntegrationService.isDebtRequest("Ei Jarvis, tenho uma dívida de R$ 450,00" )).toBe(true);
    expect(financeIntegrationService.isDebtRequest("Ei Jarvis, registre uma entrada pix de R$ 450,00")).toBe(false);
  });
});
