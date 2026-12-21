import axios from "axios";

const productionApiUrl =
  typeof window !== "undefined" && window.jarvisDesktop
    ? "/api"
    : typeof window !== "undefined" && window.location.hostname === "jarvis.juninnzxtec.com.br"
      ? "https://apijarvis.juninnzxtec.com.br/api"
      : "/api";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || productionApiUrl,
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

