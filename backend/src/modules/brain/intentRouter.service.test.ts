import { describe, expect, it } from "vitest";
import { intentRouterService } from "./intentRouter.service.js";

describe("IntentRouterService", () => {
  it("classifica perguntas sobre astronomia como conhecimento geral, nao status da VPS", () => {
    expect(intentRouterService.classify("Como funciona o sistema solar?").intent).toBe("general.question");
  });

  it("mantem consultas explicitas de disponibilidade como status do sistema", () => {
    expect(intentRouterService.classify("O sistema está online?").intent).toBe("system.status");
    expect(intentRouterService.classify("Meu servidor ficou fora do ar").intent).toBe("system.status");
  });

  it("classifica perguntas de perfil como memoria pessoal", () => {
    expect(intentRouterService.classify("Quem sou eu para o JARVIS?").intent).toBe("memory.query");
    expect(intentRouterService.classify("Me descreva com base no que você sabe").intent).toBe("memory.query");
    expect(intentRouterService.classify("O que sabe sobre min JARVIS?").intent).toBe("memory.query");
  });

  it("separa lista de tarefas e situação financeira do controle do PC", () => {
    expect(intentRouterService.classify("liste minhas tarefas").intent).toBe("task.query");
    expect(intentRouterService.classify("Ei Jarvis, qual minha situação financeira?").intent).toBe("finance.query");
    expect(intentRouterService.classify("quais tarefas tenho hoje?").intent).toBe("task.query");
    expect(intentRouterService.classify("gerar resumo do dia").intent).toBe("daily.summary");
    expect(intentRouterService.classify("status da casa").intent).toBe("home.action");
    expect(intentRouterService.classify("quero importar um extrato do Inter").intent).toBe("finance.statement.import");
  });
});

