import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../services/api";
import type { User } from "../types";

type AuthContextValue = {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  ready: boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const desktop = typeof window !== "undefined" ? window.jarvisDesktop : undefined;
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function restore() {
      let restored: string | null = null;
      if (desktop?.isDesktop && desktop.loadSession) {
        try { restored = await desktop.loadSession(); } catch { restored = null; }
      } else {
        restored = localStorage.getItem("jarvis_token");
      }
      if (cancelled) return;
      if (desktop?.isDesktop) localStorage.removeItem("jarvis_token");
      if (restored) {
        localStorage.setItem("jarvis_token", restored);
        setToken(restored);
      }
      setReady(true);
    }
    void restore();
    return () => { cancelled = true; };
  }, [desktop]);

  useEffect(() => {
    if (!ready) return;
    if (!token) {
      setUser(null);
      return;
    }
    api.get("/auth/me")
      .then((res) => setUser(res.data.user))
      .catch(() => {
        localStorage.removeItem("jarvis_token");
        if (desktop?.isDesktop && desktop.clearSession) void desktop.clearSession().catch(() => undefined);
        setToken(null);
      });
  }, [desktop, ready, token]);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    token,
    ready,
    async login(email, password) {
      const response = await api.post("/auth/login", { email, password });
      const nextToken = response.data.token as string;
      if (desktop?.isDesktop && desktop.saveSession) {
        const persisted = await desktop.saveSession(nextToken);
        if (!persisted) throw new Error("Não foi possível proteger a sessão neste computador.");
      }
      localStorage.setItem("jarvis_token", nextToken);
      setToken(nextToken);
      setUser(response.data.user);
    },
    logout() {
      void api.post("/auth/logout").catch(() => undefined);
      localStorage.removeItem("jarvis_token");
      if (desktop?.isDesktop && desktop.clearSession) void desktop.clearSession().catch(() => undefined);
      setToken(null);
      setUser(null);
    }
  }), [ready, token, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return ctx;
}
