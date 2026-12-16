import { useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, Bot, Brain, CheckCircle2, Clock3, Database, Home, ListTodo, MessageSquare, Mic, Plus, RefreshCw, ScrollText, Share2, Smartphone, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import { MetricCard } from "../../components/MetricCard";
import { StatusPill } from "../../components/StatusPill";
import { api } from "../../services/api";

function integrationState(provider: any, fallback?: unknown) {
  if (typeof provider?.status === "string") return provider.status;
  if (provider?.configured === true) return "configured";
  if (fallback !== undefined) return fallback;
  return "not_configured";
}

function isOperational(status: unknown) {
  return ["success", "configured", "ok"].includes(String(status));
}

export function DashboardPage() {
  const [health, setHealth] = useState<Record<string, any>>({});
  const [integrationData, setIntegrationData] = useState<Record<string, any>>({});
  const [counts, setCounts] = useState({ conversations: 0, tasks: 0, memories: 0, logs: [] as any[] });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefreshAt, setLastRefreshAt] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function loadDashboard(initial = false) {
    if (initial) setLoading(true); else setRefreshing(true);
    try {
      const [h, c, t, m, l, integration] = await Promise.all([
        api.get("/health/full"),
        api.get("/chat/conversations"),
        api.get("/tasks"),
        api.get("/memories"),
        api.get("/logs"),
        api.get("/integrations/status")
      ]);
      setHealth(h.data);
      setIntegrationData(integration.data);
      setCounts({ conversations: c.data.conversations.length, tasks: t.data.tasks.length, memories: m.data.memories.length, logs: l.data.logs.slice(0, 5) });
      setLastRefreshAt(new Date().toISOString());
      setError("");
    } catch {
      setError("Nao foi possivel carregar todos os indicadores agora.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    void loadDashboard(true);
    const timer = window.setInterval(() => { void loadDashboard(false); }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const integrationProviders = integrationData.providers || {};
  const openAiStatus = integrationState(integrationProviders.openai, health.openaiConfigured ? "configured" : "missing_key");
  const geminiStatus = integrationState(integrationProviders.gemini, health.geminiConfigured ? "configured" : "missing_key");
  const aiStatus = isOperational(openAiStatus) || isOperational(geminiStatus) ? "configured" : openAiStatus === "missing_key" && geminiStatus === "missing_key" ? "missing_key" : "not_configured";
  const homeAssistantStatus = integrationState(integrationProviders.home_assistant, health.homeAssistantConfigured ? "configured" : "not_configured");
  const n8nStatus = integrationState(integrationProviders.n8n, health.n8nConfigured ? "configured" : "not_configured");
  const whatsappStatus = integrationState(integrationProviders.whatsapp, health.whatsappConfigured ? "configured" : "not_configured");
  const statuses = [
    ["IA", aiStatus, Bot],
    ["Banco", health.database, Database],
    ["Home Assistant", homeAssistantStatus, Home],
    ["n8n", n8nStatus, Share2],
    ["WhatsApp", whatsappStatus, Smartphone]
  ] as const;
  const attentionItems = loading ? [] : [
    !isOperational(homeAssistantStatus) ? { label: "Home Assistant ainda não está vinculado.", to: "/smart-home/setup" } : null,
    !isOperational(n8nStatus) ? { label: "n8n precisa de configuração ou teste.", to: "/integrations" } : null,
    !isOperational(whatsappStatus) ? { label: "WhatsApp/Evolution precisa de configuração.", to: "/whatsapp" } : null,
    health.scheduler?.enabled === false ? { label: "Scheduler desativado neste ambiente de validação.", to: "/status" } : null
  ].filter((item): item is { label: string; to: string } => Boolean(item));

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-3xl font-black text-white">Painel de Controle</h2>
          <p className="text-slate-400">Visao operacional do JARVIS Home AI.</p>
        </div>
        <div className="flex items-center gap-3">
          {lastRefreshAt && <span className="flex items-center gap-1 text-xs text-slate-500"><Clock3 size={14} /> {new Date(lastRefreshAt).toLocaleTimeString("pt-BR")}</span>}
          <button type="button" className="btn btn-ghost" onClick={() => void loadDashboard(false)} disabled={refreshing}><RefreshCw size={16} className={refreshing ? "animate-spin" : ""} /> {refreshing ? "Atualizando..." : "Atualizar"}</button>
        </div>
      </div>
      {loading && <div className="glass rounded-2xl p-4 text-sm text-cyan-100">Carregando telemetria operacional...</div>}
      {error && <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 p-4 text-sm text-rose-100">{error}</div>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Status do JARVIS" value="online" icon={Zap} />
        <MetricCard title="Conversas" value={counts.conversations} icon={MessageSquare} tone="blue" />
        <MetricCard title="Tarefas" value={counts.tasks} icon={ListTodo} tone="violet" />
        <MetricCard title="Memorias" value={counts.memories} icon={Brain} />
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <Link className="btn btn-ghost" to="/voice"><Mic size={18} /> Falar com JARVIS</Link>
        <Link className="btn btn-ghost" to="/tasks"><Plus size={18} /> Nova tarefa</Link>
        <Link className="btn btn-ghost" to="/memory"><Brain size={18} /> Nova memoria</Link>
        <Link className="btn btn-ghost" to="/n8n"><Share2 size={18} /> Testar integracoes</Link>
        <Link className="btn btn-ghost" to="/logs"><ScrollText size={18} /> Abrir logs</Link>
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        {statuses.map(([label, status, Icon]) => (
          <div key={label} className="glass rounded-2xl p-5">
            <Icon className="mb-4 text-cyanx" />
            <p className="mb-3 font-bold text-white">{label}</p>
            <StatusPill status={status === true ? "configured" : status === "ok" ? "ok" : String(status)} />
          </div>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="glass rounded-2xl p-5 xl:col-span-2">
          <h3 className="mb-4 flex items-center gap-2 font-bold text-white"><ScrollText size={18} /> Ultimos comandos e logs</h3>
          <div className="space-y-3">
            {!loading && counts.logs.length === 0 && <p className="rounded-xl bg-white/5 p-3 text-sm text-slate-400">Ainda nao ha logs recentes para exibir.</p>}
            {counts.logs.map((log) => <div key={log.id} className="rounded-xl bg-white/5 p-3 text-sm text-slate-300"><strong className="text-cyan-100">{log.module}</strong> {log.message}</div>)}
          </div>
        </div>
        <div className="glass rounded-2xl p-5">
          <h3 className="mb-4 flex items-center gap-2 font-bold text-white"><AlertTriangle size={18} /> Atenção operacional</h3>
          {attentionItems.length === 0
            ? <p className="flex items-center gap-2 text-emerald-200"><CheckCircle2 size={17} /> Nenhuma pendência crítica identificada.</p>
            : <div className="space-y-3">{attentionItems.map((item) => <Link key={item.to} to={item.to} className="flex items-center justify-between gap-3 rounded-xl bg-amber-400/10 p-3 text-sm text-amber-100 transition hover:bg-amber-400/20"><span>{item.label}</span><ArrowRight size={16} /></Link>)}</div>}
          <p className="mt-4 text-sm text-slate-400">IA usa OpenAI primeiro, Gemini como fallback e modo local seguro se provedores externos falharem. OpenAI: {openAiStatus}; Gemini: {geminiStatus}.</p>
        </div>
      </div>
    </section>
  );
}

