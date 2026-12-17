import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "./api";
import { compareVersions, getReleaseStatus, markInstalledVersion } from "./releaseService";

vi.mock("./api", () => ({ api: { get: vi.fn() } }));

describe("releaseService", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(api.get).mockReset();
    Object.defineProperty(window, "matchMedia", { configurable: true, value: () => ({ matches: false }) });
    Object.defineProperty(window, "jarvisDesktop", { configurable: true, value: undefined });
  });

  it("compara versões sem confundir 2.10 com 2.2", () => {
    expect(compareVersions("2.10.0", "2.2.0")).toBeGreaterThan(0);
    expect(compareVersions("2.0.0", "2.0.0")).toBe(0);
  });

  it("detecta a instalação desktop e libera somente a atualização nova", async () => {
    Object.defineProperty(window, "jarvisDesktop", { configurable: true, value: { isDesktop: true, version: "2.0.0" } });
    vi.mocked(api.get).mockResolvedValue({ data: { version: "2.1.0" } } as never);

    await expect(getReleaseStatus()).resolves.toMatchObject({ installed: true, nativeDesktop: true, installedVersion: "2.0.0", latestVersion: "2.1.0", updateAvailable: true });
  });

  it("mantém o download oculto depois que a instalação PWA foi registrada", async () => {
    markInstalledVersion("2.1.0");
    vi.mocked(api.get).mockResolvedValue({ data: { version: "2.1.0" } } as never);

    await expect(getReleaseStatus()).resolves.toMatchObject({ installed: true, nativeDesktop: false, installedVersion: "2.1.0", updateAvailable: false });
  });
});

