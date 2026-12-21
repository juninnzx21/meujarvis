import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "./AuthContext";

const { apiGet, apiPost } = vi.hoisted(() => ({ apiGet: vi.fn(), apiPost: vi.fn() }));

vi.mock("../services/api", () => ({
  api: { get: apiGet, post: apiPost }
}));

function Probe() {
  const auth = useAuth();
  return <>
    <output data-testid="ready">{String(auth.ready)}</output>
    <output data-testid="user">{auth.user?.name ?? "sem usuario"}</output>
    <button onClick={() => void auth.login("junior@example.test", "password")}>Entrar</button>
    <button onClick={auth.logout}>Sair</button>
  </>;
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
  delete window.jarvisDesktop;
});

describe("AuthContext", () => {
  it("restaura uma sessão do companion e valida o usuário", async () => {
    const loadSession = vi.fn().mockResolvedValue("persisted-jwt");
    const clearSession = vi.fn().mockResolvedValue(true);
    window.jarvisDesktop = {
      isDesktop: true,
      executeLocalCommand: vi.fn(),
      showAssistant: vi.fn(),
      authorizeMicrophone: vi.fn(),
      loadSession,
      saveSession: vi.fn(),
      clearSession
    };
    apiGet.mockResolvedValue({ data: { user: { id: "u1", name: "Junior", email: "junior@example.test", role: "admin" } } });
    apiPost.mockResolvedValue({ data: {} });

    render(<AuthProvider><Probe /></AuthProvider>);

    await waitFor(() => expect(screen.getByTestId("user")).toHaveTextContent("Junior"));
    expect(loadSession).toHaveBeenCalledOnce();
    expect(apiGet).toHaveBeenCalledWith("/auth/me");
    expect(localStorage.getItem("jarvis_token")).toBe("persisted-jwt");

    fireEvent.click(screen.getByRole("button", { name: "Sair" }));
    await waitFor(() => expect(clearSession).toHaveBeenCalledOnce());
    expect(apiPost).toHaveBeenCalledWith("/auth/logout");
    expect(screen.getByTestId("user")).toHaveTextContent("sem usuario");
  });

  it("salva a sessão no armazenamento protegido após o login", async () => {
    const saveSession = vi.fn().mockResolvedValue(true);
    window.jarvisDesktop = {
      isDesktop: true,
      executeLocalCommand: vi.fn(),
      showAssistant: vi.fn(),
      authorizeMicrophone: vi.fn(),
      loadSession: vi.fn().mockResolvedValue(null),
      saveSession,
      clearSession: vi.fn()
    };
    apiPost.mockResolvedValue({ data: { token: "new-jwt", user: { id: "u1", name: "Junior", email: "junior@example.test", role: "admin" } } });

    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(screen.getByTestId("ready")).toHaveTextContent("true"));
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() => expect(saveSession).toHaveBeenCalledWith("new-jwt"));
    expect(localStorage.getItem("jarvis_token")).toBe("new-jwt");
  });
});
