import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { AppLayout } from "./AppLayout";
import { markInstalledVersion } from "../services/releaseService";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock("../contexts/AuthContext", () => ({
  useAuth: () => ({ user: { name: "Junior Rodrigues" }, logout: vi.fn() })
}));

vi.mock("../services/api", () => ({ api: { get } }));

describe("AppLayout download navigation", () => {
  beforeEach(() => {
    localStorage.clear();
    get.mockImplementation((url: string) => {
      if (url === "/health") return Promise.resolve({ data: { version: "2.1.0" } });
      return Promise.resolve({ data: { unreadCount: 0, notifications: [] } });
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("oculta a Central de Downloads quando a versão instalada está atualizada", async () => {
    markInstalledVersion("2.1.0");
    render(<MemoryRouter><AppLayout /></MemoryRouter>);
    await waitFor(() => expect(screen.queryByRole("link", { name: "Central de Downloads" })).not.toBeInTheDocument());
    expect(screen.queryByRole("link", { name: "Instalar JARVIS" })).not.toBeInTheDocument();
  });

  it("mantém a Central de Downloads quando existe uma versão nova", async () => {
    markInstalledVersion("2.0.0");
    get.mockImplementation((url: string) => {
      if (url === "/health") return Promise.resolve({ data: { version: "2.1.0" } });
      return Promise.resolve({ data: { unreadCount: 0, notifications: [] } });
    });
    render(<MemoryRouter><AppLayout /></MemoryRouter>);
    expect(await screen.findByRole("link", { name: "Central de Downloads" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Instalar JARVIS" })).toBeInTheDocument();
  });
});

