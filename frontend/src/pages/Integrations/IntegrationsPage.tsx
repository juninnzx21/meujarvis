import { useEffect, useState } from "react";
import { Activity, AlertTriangle, CheckCircle2, Clipboard, Clock3, ExternalLink, FileText, FlaskConical, History, RefreshCw, Settings, ShieldCheck, Workflow } from "lucide-react";
import { Link } from "react-router-dom";
import { StatusPill } from "../../components/StatusPill";
import { api, friendlyError } from "../../services/api";

const providerLabels: Record<string, string> = {
  api_public: "API publica",
  openai: "OpenAI",
  gemini: "Gemini",
  n8n: "n8n",
  whatsapp: "WhatsApp/Evolution",
  home_assistant: "Home Assistant",
  finance: "Financeiro",
  monitoring: "Monitoramento",
  backup: "Backup"
};

function providerStatus(provider: any) {
  return provider?.status || (provider?.configured ? "configured" : "not_configured");
}

const providerNextSteps: Record<string, string> = {
  api_public: "Conferir o health público e manter o domínio oficial da API.",
  openai: "Revisar modelo e chave somente em Configurações.",
  gemini: "Revisar modelo e chave somente em Configurações.",
  n8n: "Testar o workflow de monitoramento e revisar os logs do n8n.",
  whatsapp: "Testar a conexão; QR Code e mensagens reais exigem ação manual.",
  home_assistant: "Testar URL/token; ações de dispositivos exigem confirmação.",
  finance: "Manter revisão obrigatória antes de importar extratos.",
  monitoring: "Usar o health público em um monitor externo.",
  backup: "Configurar destino offsite e validar restauração separadamente."
};

function nextStep(provider: string, status: string) {
  if (["success", "configured", "ok"].includes(status)) return "Operacional; repetir o teste apenas quando necessário.";
  return providerNextSteps[provider] || "Abrir Configurações e revisar os campos desta integração.";
}

type AuditResult = { status: string; message?: string; httpStatus?: number | null; durationMs?: number };
type AuditSnapshot = { at: string; results: Record<string, string> };
const auditHistoryKey = "jarvis_integrations_audit_history_v1";

function readAuditHistory(): AuditSnapshot[] {
  try {
    const raw = localStorage.getItem(auditHistoryKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is AuditSnapshot => Boolean(item && typeof item === "object" && typeof (item as AuditSnapshot).at === "string" && (item as AuditSnapshot).results && typeof (item as AuditSnapshot).results === "object")).slice(0, 5);
  } catch {
    return [];
  }
}

export function IntegrationsPage() {
  const [data, setData] = useState<any>({});
  const [message, setMessage] = useState("");
  const [audit, setAudit] = useState<Record<string, AuditResult>>({});
  const [auditBusy, setAuditBusy] = useState(false);
  const [auditAt, setAuditAt] = useState<string | null>(null);
  const [auditHistory, setAuditHistory] = useState<AuditSnapshot[]>(readAuditHistory);
  const [health, setHealth] = useState<Record<string, any>>({});
  const [lastRefreshAt, setLastRefreshAt] = useState<string | null>(null);
  const [healthError, setHealthError] = useState("");
  const providers = data.providers || {};
  const urls = data.urls || {};

  async function load() {
    const res = await api.get("/integrations/status");
    setData(res.data);
    setLastRefreshAt(new Date().toISOString());
    try {
      const healthRes = await api.get("/health/full");
      setHealth(healthRes.data);
      setHealthError("");
    } catch {
      setHealthError("Status operacional indisponível neste momento.");
    }
  }

  useEffect(() => { load().catch(() => setMessage("Nao foi possivel carregar as integracoes.")); }, []);

  useEffect(() => {
    const timer = window.setInterval(() => { void load().catch(() => undefined); }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  async function test(provider: string) {
    setMessage("");
    try {
      const res = await api.post(`/integrations/test/${provider}`);
      setMessage(res.data.message || `Teste ${provider}: ${res.data.status || "ok"}`);
      await load();
    } catch (error) {
      setMessage(friendlyError(error));
    }
  }

  async function bootstrap(provider: string) {
    try {
      const res = await api.post(`/integrations/bootstrap/${provider}`);
      setMessage(res.data.message || `Bootstrap ${provider}: ${res.data.status}`);
    } catch (error) {
      setMessage(friendlyError(error));
    }
  }

  async function runSafeAudit() {
    setAuditBusy(true);
    setAudit({});
    setMessage("Executando diagnóstico seguro das integrações...");
    let auditResults: Record<string, AuditResult> = {};
    try {
      const res = await api.post("/integrations/audit/safe");
      auditResults = Object.fromEntries((res.data?.providers || []).map((item: { provider: string; status?: string; httpStatus?: number | null; durationMs?: number }) => [item.provider, { status: String(item.status || "unknown"), httpStatus: item.httpStatus ?? null, durationMs: item.durationMs }])) as Record<string, AuditResult>;
      setAuditAt(typeof res.data?.checkedAt === "string" ? res.data.checkedAt : new Date().toISOString());
      setAudit(auditResults);
      const status = String(res.data?.status || "unknown");
      setMessage(status === "success" ? "Diagnóstico seguro concluído. Nenhum envio real de WhatsApp foi executado." : "Diagnóstico concluído com pendências. Consulte os próximos passos por integração.");
    } catch (error) {
      setMessage(friendlyError(error));
      setAudit({});
    } finally {
      setAuditBusy(false);
    }
    if (Object.keys(auditResults).length > 0) {
      const snapshot: AuditSnapshot = { at: new Date().toISOString(), results: Object.fromEntries(Object.entries(auditResults).map(([provider, result]) => [provider, result.status])) };
      setAuditHistory((previous) => {
        const next = [snapshot, ...previous].slice(0, 5);
        try { localStorage.setItem(auditHistoryKey, JSON.stringify(next)); } catch { /* armazenamento local é opcional */ }
        return next;
      });
    }
    await load();
  }

  async function retryAudit(provider: string) {
    try {
      const res = await api.post(`/integrations/test/${provider}`);
      const result = { status: String(res.data?.status || "unknown"), message: res.data?.message, durationMs: undefined };
      setAudit((current) => ({ ...current, [provider]: result }));
      setMessage(`Teste seguro de ${provider} concluído. Nenhuma ação externa foi executada.`);
      await load();
    } catch (error) {
      const message = friendlyError(error);
      setAudit((current) => ({ ...current, [provider]: { status: "error", message } }));
      setMessage(message);
    }
  }

  function formatTimestamp(value?: string | null) {
    if (!value) return "Ainda não verificado";
    return new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "medium" });
  }

  const manualItems = [
    health.scheduler?.enabled === false ? "Scheduler está desativado neste ambiente; não foi iniciado automaticamente." : null,
    providers.backup?.offsiteConfigured === false ? "Backup offsite ainda precisa de destino externo e teste de restauração." : null,
    providers.monitoring?.alertsConfigured === false ? "Alertas externos de monitoramento ainda precisam de um destino." : null,
    providers.ollama && providerStatus(providers.ollama) === "not_configured" ? "Ollama local não está configurado; OpenAI/Gemini continuam disponíveis." : null
  ].filter((item): item is string => Boolean(item));

  const schedulerStatus = health.scheduler?.enabled ? (health.scheduler?.running ? "Rodando" : "Parado") : "Desativado";

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-3xl font-black text-white">Central de Integracoes</h2>
          <p className="text-slate-400">Configure, teste e acompanhe conexoes sem expor segredos no painel.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/settings/integrations" className="btn btn-primary"><Settings size={18} /> Configurar</Link>
          <button type="button" className="btn btn-ghost" disabled={auditBusy} onClick={() => void runSafeAudit()}><FlaskConical size={18} /> {auditBusy ? "Diagnosticando..." : "Diagnóstico seguro"}</button>
          <Link to="/integrations/setup-wizard" className="btn btn-ghost"><Workflow size={18} /> Wizard</Link>
          <Link to="/integrations/setup-summary" className="btn btn-ghost"><ShieldCheck size={18} /> Resumo</Link>
          <Link to="/integrations/events" className="btn btn-ghost"><Activity size={18} /> Eventos</Link>
        </div>
      </div>
      {message && <p className="rounded-xl bg-white/5 p-3 text-sm text-slate-300">{message}</p>}
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="glass rounded-2xl border border-cyan-300/15 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 font-bold text-white"><Activity size={18} className="text-cyanx" /> Acompanhamento operacional</h3>
              <p className="mt-1 text-sm text-slate-400">A tela atualiza automaticamente a cada minuto e nunca dispara ações sensíveis sozinha.</p>
            </div>
            <button type="button" className="btn btn-ghost" onClick={() => void load().catch(() => setMessage("Não foi possível atualizar o status agora."))}><RefreshCw size={16} /> Atualizar agora</button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-white/5 p-3"><p className="flex items-center gap-2 text-xs uppercase tracking-wide text-slate-500"><Clock3 size={14} /> Última leitura</p><p className="mt-1 text-sm text-slate-200">{formatTimestamp(lastRefreshAt)}</p></div>
            <div className="rounded-xl bg-white/5 p-3"><p className="text-xs uppercase tracking-wide text-slate-500">Backend</p><p className="mt-1 text-sm text-slate-200">{health.app === "ok" ? "Online" : health.app || "Aguardando"}</p></div>
            <div className="rounded-xl bg-white/5 p-3"><p className="text-xs uppercase tracking-wide text-slate-500">Scheduler</p><p className="mt-1 text-sm text-slate-200">{schedulerStatus}</p></div>
          </div>
          {healthError && <p className="mt-3 text-xs text-amber-200">{healthError}</p>}
        </div>
        <div className="glass rounded-2xl border border-amber-300/15 p-5">
          <h3 className="flex items-center gap-2 font-bold text-white"><AlertTriangle size={18} className="text-amber-300" /> Próximas ações manuais</h3>
          <div className="mt-3 space-y-2">
            {manualItems.length === 0 && <p className="flex items-center gap-2 text-sm text-emerald-200"><CheckCircle2 size={16} /> Nenhuma pendência manual identificada.</p>}
            {manualItems.map((item) => <p key={item} className="text-sm text-slate-300">• {item}</p>)}
          </div>
        </div>
      </div>
      {Object.keys(audit).length > 0 && <div className="glass rounded-2xl border border-cyan-300/15 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-bold text-white">Diagnóstico seguro</h3><p className="mt-1 text-sm text-slate-400">Consultas de saúde e conectividade; sem envio real de WhatsApp.</p>{auditAt && <p className="mt-1 text-xs text-slate-500">Executado em {formatTimestamp(auditAt)}</p>}</div><ShieldCheck size={20} className="text-cyanx" /></div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{Object.entries(audit).map(([provider, result]) => <div key={provider} className="rounded-xl bg-white/5 p-3 text-sm"><p className="font-semibold text-slate-200">{provider}</p><p className={result.status === "success" ? "text-emerald-300" : result.status === "not_configured" ? "text-amber-300" : "text-rose-300"}>{result.status}</p><p className="mt-1 text-xs text-slate-400">{result.httpStatus ? `HTTP ${result.httpStatus}` : "Sem HTTP externo"}{result.durationMs !== undefined ? ` · ${result.durationMs} ms` : ""}</p><p className="mt-1 text-xs text-slate-400">{nextStep(provider, result.status)}</p>{result.message && <p className="mt-1 text-xs text-slate-500">{result.message}</p>}<button type="button" className="btn btn-ghost mt-2" onClick={() => void retryAudit(provider)}>Repetir teste</button></div>)}</div>
      </div>}
      {auditHistory.length > 0 && <div className="glass rounded-2xl border border-white/10 p-5">
        <div className="flex items-center gap-2"><History size={18} className="text-cyanx" /><div><h3 className="font-bold text-white">Últimas verificações</h3><p className="mt-1 text-sm text-slate-400">Histórico local apenas de status; nenhuma credencial ou payload é armazenado.</p></div></div>
        <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-5">{auditHistory.map((snapshot) => {
          const values = Object.values(snapshot.results);
          const ok = values.filter((status) => ["success", "configured", "ok"].includes(status)).length;
          const failed = values.filter((status) => ["error", "network_error"].includes(status)).length;
          return <div key={snapshot.at} className="rounded-xl bg-white/5 p-3 text-sm"><p className="text-slate-300">{formatTimestamp(snapshot.at)}</p><p className="mt-1 text-xs text-emerald-200">{ok} estáveis</p>{failed > 0 && <p className="text-xs text-rose-200">{failed} com erro</p>}<p className="text-xs text-slate-500">{values.length - ok - failed} pendentes</p></div>;
        })}</div>
      </div>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Object.entries(providerLabels).map(([provider, label]) => {
          const status = providerStatus(providers[provider]);
          const endpoint = provider === "whatsapp" ? urls.whatsappWebhookUrl : provider === "api_public" ? urls.apiPublicUrl : providers[provider]?.publicUrl;
          return (
            <article key={provider} className="glass flex flex-col gap-4 rounded-2xl p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-white">{label}</p>
                  <p className="mt-1 text-xs text-slate-500">{providers[provider]?.lastError || providers[provider]?.source || "status seguro"}</p>
                </div>
                <StatusPill status={status} />
              </div>
              <div className="grid gap-2 text-sm text-slate-400">
                <span>Configurado: {String(Boolean(providers[provider]?.configured))}</span>
                {providers[provider]?.apiKeyConfigured !== undefined && <span>API key: {providers[provider].apiKeyConfigured ? providers[provider].apiKeyMasked || "configurada" : "ausente"}</span>}
                {providers[provider]?.tokenConfigured !== undefined && <span>Token: {providers[provider].tokenConfigured ? providers[provider].tokenMasked || "configurado" : "ausente"}</span>}
                {endpoint && <span className="truncate">Endpoint: {endpoint}</span>}
                <span className="text-xs text-slate-500">Próximo passo: {nextStep(provider, status)}</span>
              </div>
              <div className="mt-auto flex flex-wrap gap-2">
                <button type="button" className="btn btn-ghost" onClick={() => test(provider)}><FlaskConical size={16} /> Testar</button>
                {(provider === "n8n" || provider === "whatsapp") && <button type="button" className="btn btn-ghost" onClick={() => bootstrap(provider)}><RefreshCw size={16} /> Bootstrap</button>}
                {endpoint && <button type="button" className="btn btn-ghost" onClick={() => navigator.clipboard?.writeText(endpoint)}><Clipboard size={16} /> Copiar</button>}
                {provider === "n8n" && urls.n8nPublicUrl && <a className="btn btn-ghost" href={urls.n8nPublicUrl} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Abrir</a>}
                <Link className="btn btn-ghost" to="/logs"><FileText size={16} /> Logs</Link>
              </div>
            </article>
          );
        })}
      </div>
      <div className="glass rounded-2xl p-5 text-sm text-slate-300">
        <p className="flex items-center gap-2 font-semibold text-white"><ShieldCheck size={18} className="text-cyanx" /> Regras de seguranca</p>
        <p className="mt-2">O frontend recebe apenas flags, mascaras e status. Chaves, tokens e secrets ficam criptografados no backend. WhatsApp exige "ei jarvis" e extratos OFX/CSV sempre viram previa antes de importar.</p>
      </div>
    </section>
  );
}

