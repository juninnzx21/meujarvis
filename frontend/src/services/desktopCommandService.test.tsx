import { describe, expect, it } from "vitest";
import { shouldRouteToDesktop } from "./desktopCommandService";

describe("desktop command routing", () => {
  it("does not intercept ordinary assistant questions", () => {
    expect(shouldRouteToDesktop("liste minhas tarefas")).toBe(false);
    expect(shouldRouteToDesktop("Ei Jarvis, qual minha situação financeira?")).toBe(false);
    expect(shouldRouteToDesktop("status do sistema")).toBe(false);
  });

  it("routes commands that clearly target the local computer", () => {
    expect(shouldRouteToDesktop("Jarvis, abra o Codex")).toBe(true);
    expect(shouldRouteToDesktop("liste arquivos da pasta Documentos")).toBe(true);
  });
});

