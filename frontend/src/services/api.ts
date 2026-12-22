import axios from "axios";

const PUBLIC_FRONTEND_HOST = "jarvis.juninnzxtec.com.br";
const PUBLIC_API_URL = "https://apijarvis.juninnzxtec.com.br/api";

/**
 * Resolve the API origin without letting a Docker default of `/api` hide the
 * dedicated production API behind the static frontend host. The relative
 * route remains valid for the Electron companion (its local proxy) and for
 * local development; only the public web host is promoted to the API origin.
 */
export function resolveApiBaseUrl(
  configuredApiUrl: string | undefined,
  hostname: string | undefined,
  hasDesktopBridge: boolean
) {
  const configured = configuredApiUrl?.trim() ?? "";
  if (hasDesktopBridge) return configured || "/api";

  const isPublicWeb = hostname === PUBLIC_FRONTEND_HOST;
  if (isPublicWeb && /^\/api\/?$/.test(configured)) return PUBLIC_API_URL;
  if (configured) return configured;
  return isPublicWeb ? PUBLIC_API_URL : "/api";
}

const apiBaseUrl = resolveApiBaseUrl(
  import.meta.env.VITE_API_URL,
  typeof window !== "undefined" ? window.location.hostname : undefined,
  typeof window !== "undefined" && Boolean(window.jarvisDesktop)
);

export const api = axios.create({
  baseURL: apiBaseUrl,
  timeout: 20000,
  // The web login is served from jarvis.juninnzxtec.com.br while the API
  // session cookie belongs to apijarvis.juninnzxtec.com.br.
  withCredentials: true
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("jarvis_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export function friendlyError(error: unknown) {
  if (axios.isAxiosError(error)) return error.response?.data?.message || error.message;
  return error instanceof Error ? error.message : "Erro inesperado";
}

