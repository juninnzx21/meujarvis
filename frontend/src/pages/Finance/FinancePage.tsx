import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight, Bell, CalendarClock, CheckCircle2, FileText, Landmark, ListChecks, MessageCircle, PieChart, Plus, ShieldCheck, WalletCards } from "lucide-react";
import { api, friendlyError } from "../../services/api";
import { ChatPlanningImport } from "./ChatPlanningImport";

type Summary = {
  totalBalance: string;
  monthIncome: string;
  monthExpenses: string;
  estimatedProfit: string;
  pendingReview: number;
  duplicates: number;
  accounts: Array<{ id: string; accountName: string; bankName: string; currentBalance: string }>;
  recent: Array<{ id: string; description: string; amount: string; direction: "in" | "out"; bankAccount?: { accountName: string } }>;
};
type Planning = {
  snapshot: { referenceDate: string; bankBalance?: string | null; grossRevenue?: string | null; estimatedProfit?: string | null; dailyGrossTarget?: string | null } | null;
  obligations: Array<{ id: string; creditor: string; description: string; amount: string; dueDate?: string | null; status: string; reminderAt?: string | null; reminderSentAt?: string | null; reminderChannels?: string[]; whatsappPhone?: string | null; whatsappReminderStatus?: string | null }>;
};

function money(value: string | number) {
  return Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function FinancePage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [planning, setPlanning] = useState<Planning | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyObligation, setBusyObligation] = useState<string | null>(null);
  const [editingReminder, setEditingReminder] = useState<string | null>(null);
  const [reminderAt, setReminderAt] = useState("");
  const [reminderWhatsapp, setReminderWhatsapp] = useState(false);
  const [reminderPhone, setReminderPhone] = useState("");

  async function loadFinance() {
    return Promise.allSettled([api.get("/finance/reports/summary"), api.get("/finance/planning/current")])
      .then(([ledger, plan]) => {
        if (ledger.status === "fulfilled") setSummary(ledger.value.data);
        if (plan.status === "fulfilled") setPlanning(plan.value.data);
        setMessage([ledger.status === "rejected" ? "Livro-caixa: " + friendlyError(ledger.reason) : "", plan.status === "rejected" ? "Planejamento: " + friendlyError(plan.reason) : ""].filter(Boolean).join(" · "));
        setLoading(false);
      });
  }

  useEffect(() => { void loadFinance(); }, []);

  function openReminder(item: Planning["obligations"][number]) {
    const suggested = item.dueDate ? new Date(new Date(item.dueDate).getTime() - 24 * 60 * 60 * 1000) : new Date(Date.now() + 24 * 60 * 60 * 1000);
    const local = new Date(suggested.getTime() - suggested.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    setEditingReminder(item.id);
    setReminderAt(local);
    setReminderWhatsapp(Boolean(item.reminderChannels?.includes("whatsapp")));
    setReminderPhone(item.whatsappPhone ?? "");
  }

  async function saveReminder() {
    if (!editingReminder || !reminderAt) return;
    setBusyObligation(editingReminder);
    try {
      await api.post(`/finance/planning/obligations/${editingReminder}/reminder`, {
        reminderAt: new Date(reminderAt).toISOString(),
        reminderChannels: reminderWhatsapp ? ["app", "whatsapp"] : ["app"],
        whatsappPhone: reminderWhatsapp ? reminderPhone : null
      });
      setMessage("Lembrete salvo. O aviso aparecerá no JARVIS; o WhatsApp sempre pede confirmação antes do envio.");
      setEditingReminder(null);
      await loadFinance();
    } catch (error) { setMessage(friendlyError(error)); }
    finally { setBusyObligation(null); }
  }

  async function sendWhatsAppReminder(item: Planning["obligations"][number]) {
    if (!window.confirm(`Enviar o aviso de pagamento de ${item.creditor} pelo WhatsApp agora?`)) return;
    setBusyObligation(item.id);
    try {
      await api.post(`/finance/planning/obligations/${item.id}/whatsapp-reminder`, { confirmed: true });
      setMessage("Aviso de pagamento enviado pelo WhatsApp.");
      await loadFinance();
    } catch (error) { setMessage(friendlyError(error)); }
    finally { setBusyObligation(null); }
  }

  async function confirmPayment(item: Planning["obligations"][number]) {
    const sendWhatsApp = Boolean(item.reminderChannels?.includes("whatsapp"));
    const text = sendWhatsApp ? "Marcar como pago e enviar a confirmação pelo WhatsApp?" : "Marcar este compromisso como pago?";
    if (!window.confirm(text)) return;
    setBusyObligation(item.id);
    try {
      await api.post(`/finance/planning/obligations/${item.id}/confirm-payment`, { sendWhatsApp, confirmed: sendWhatsApp });
      setMessage(sendWhatsApp ? "Pagamento confirmado e mensagem enviada pelo WhatsApp." : "Pagamento confirmado no JARVIS.");
      await loadFinance();
    } catch (error) { setMessage(friendlyError(error)); }
    finally { setBusyObligation(null); }
  }

  const cards = [
    { label: "Saldo total", value: summary ? money(summary.totalBalance) : "—", icon: WalletCards, tone: "text-cyanx" },
    { label: "Entradas do mês", value: summary ? money(summary.monthIncome) : "—", icon: ArrowUpRight, tone: "text-emerald-300" },
    { label: "Saídas do mês", value: summary ? money(summary.monthExpenses) : "—", icon: ArrowDownRight, tone: "text-purple-300" },
    { label: "Resultado estimado", value: summary ? money(summary.estimatedProfit) : "—", icon: PieChart, tone: "text-blue-300" }
  ];

  return (
    <section className="space-y-5">
      <div className="glass rounded-2xl p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-cyan-400/15 text-cyanx"><WalletCards /></div>
            <div>
              <h2 className="text-3xl font-black text-white">Financeiro JARVIS</h2>
              <p className="text-slate-400">Contas, lançamentos, importação de extratos e relatórios com revisão segura.</p>
            </div>
          </div>
          <Link to="/finance/transactions" className="btn btn-primary"><Plus size={18} /> Novo lançamento</Link>
        </div>
        {message && <p className="mt-4 rounded-xl bg-white/5 p-3 text-slate-300">{message}</p>}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="glass rounded-2xl p-5">
            <Icon className={tone} />
            <p className="mt-4 text-sm text-slate-400">{label}</p>
            <strong className="text-2xl text-white">{value}</strong>
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <div className="glass rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-xl font-black text-white">Lançamentos recentes</h3>
            <Link to="/finance/transactions" className="text-sm font-semibold text-cyanx">ver todos</Link>
          </div>
          <div className="space-y-3">
            {summary?.recent?.length ? summary.recent.map((item) => (
              <div key={item.id} className="flex items-center justify-between rounded-xl bg-white/5 p-3">
                <div>
                  <p className="font-semibold text-white">{item.description}</p>
                  <p className="text-xs text-slate-400">{item.bankAccount?.accountName ?? "Conta"}</p>
                </div>
                <strong className={item.direction === "in" ? "text-emerald-300" : "text-purple-300"}>{item.direction === "in" ? "+" : "-"} {money(item.amount)}</strong>
              </div>
            )) : <p className="rounded-xl bg-white/5 p-4 text-slate-400">{loading ? "Carregando lançamentos…" : summary ? "Nenhum lançamento financeiro cadastrado ainda." : "Lançamentos indisponíveis."}</p>}
          </div>
        </div>

        <aside className="space-y-4">
          <Link to="/finance/accounts" className="glass flex items-center gap-3 rounded-2xl p-4 text-slate-200"><Landmark className="text-cyanx" /> Gerenciar contas</Link>
          <Link to="/finance/categories" className="glass flex items-center gap-3 rounded-2xl p-4 text-slate-200"><ListChecks className="text-cyanx" /> Categorias e regras</Link>
          <Link to="/finance/import" className="glass flex items-center gap-3 rounded-2xl p-4 text-slate-200"><FileText className="text-cyanx" /> Importar extrato</Link>
          <Link to="/finance/reports" className="glass flex items-center gap-3 rounded-2xl p-4 text-slate-200"><PieChart className="text-cyanx" /> Relatórios financeiros</Link>
          <div className="glass rounded-2xl p-4 text-sm text-slate-400">
            <div className="mb-2 flex items-center gap-2 font-semibold text-white"><ShieldCheck size={18} className="text-cyanx" /> Segurança</div>
            Extratos passam por prévia e revisão. Dados bancários completos não são enviados para IA externa por padrão.
          </div>
        </aside>
      </div>

      <ChatPlanningImport onImported={async () => { const res = await api.get("/finance/planning/current"); setPlanning(res.data); }} />
      <div className="glass rounded-2xl p-5">
        <div className="mb-4 flex items-center gap-2">
          <CalendarClock className="text-cyanx" />
          <div>
            <h3 className="text-xl font-black text-white">Planejamento e compromissos</h3>
            <p className="text-sm text-slate-400">Estimativas da conversa ficam separadas do livro-caixa confirmado.</p>
          </div>
        </div>
        {planning?.snapshot && <div className="mb-4 grid gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-white/5 p-3"><p className="text-xs text-slate-400">Snapshot</p><strong className="text-white">{new Date(planning.snapshot.referenceDate).toLocaleDateString("pt-BR", { timeZone: "UTC" })}</strong></div>
          <div className="rounded-xl bg-white/5 p-3"><p className="text-xs text-slate-400">Saldo informado na conversa</p><strong className="text-white">{planning.snapshot.bankBalance == null ? "—" : money(planning.snapshot.bankBalance)}</strong></div>
          <div className="rounded-xl bg-white/5 p-3"><p className="text-xs text-slate-400">Faturamento registrado</p><strong className="text-emerald-300">{planning.snapshot.grossRevenue == null ? "—" : money(planning.snapshot.grossRevenue)}</strong></div>
          <div className="rounded-xl bg-white/5 p-3"><p className="text-xs text-slate-400">Meta bruta diária</p><strong className="text-cyanx">{planning.snapshot.dailyGrossTarget == null ? "—" : money(planning.snapshot.dailyGrossTarget)}</strong></div>
        </div>}
        {planning?.obligations?.length ? <div className="grid gap-3 md:grid-cols-2">
          {planning.obligations.map((item) => <div key={item.id} className="rounded-xl bg-white/5 p-3">
            <div className="flex items-start justify-between gap-3">
              <div><p className="font-semibold text-white">{item.creditor}</p><p className="text-xs text-slate-400">{item.description}{item.dueDate ? ` · vence ${new Date(item.dueDate).toLocaleDateString("pt-BR", { timeZone: "UTC" })}` : ""}</p></div>
              <strong className="text-amber-200">{money(item.amount)}</strong>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              {item.reminderAt && <span className="inline-flex items-center gap-1"><Bell size={13} /> {new Date(item.reminderAt).toLocaleString("pt-BR")}</span>}
              {item.reminderChannels?.includes("whatsapp") && <span className="inline-flex items-center gap-1 text-emerald-300"><MessageCircle size={13} /> WhatsApp {item.whatsappReminderStatus === "awaiting_confirmation" ? "aguardando confirmação" : item.whatsappReminderStatus === "sent" ? "enviado" : "preparado"}</span>}
            </div>
            {editingReminder === item.id ? <div className="mt-3 space-y-2 rounded-xl border border-cyan-400/20 bg-slate-950/30 p-3">
              <label className="block text-xs text-slate-400">Quando lembrar<input className="input mt-1" type="datetime-local" value={reminderAt} onChange={(event) => setReminderAt(event.target.value)} /></label>
              <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={reminderWhatsapp} onChange={(event) => setReminderWhatsapp(event.target.checked)} /> Preparar aviso pelo WhatsApp</label>
              {reminderWhatsapp && <label className="block text-xs text-slate-400">Número com DDI e DDD<input className="input mt-1" inputMode="numeric" placeholder="5511999999999" value={reminderPhone} onChange={(event) => setReminderPhone(event.target.value.replace(/\D/g, ""))} /></label>}
              <div className="flex gap-2"><button className="btn btn-primary" disabled={busyObligation === item.id} onClick={() => void saveReminder()}><Bell size={15} /> Salvar lembrete</button><button className="btn btn-ghost" onClick={() => setEditingReminder(null)}>Cancelar</button></div>
            </div> : <div className="mt-3 flex flex-wrap gap-2">
              {item.status === "pending" && <button className="btn btn-ghost" onClick={() => openReminder(item)}><Bell size={15} /> {item.reminderAt ? "Editar lembrete" : "Criar lembrete"}</button>}
              {item.status === "pending" && item.reminderChannels?.includes("whatsapp") && <button className="btn btn-ghost" disabled={busyObligation === item.id} onClick={() => void sendWhatsAppReminder(item)}><MessageCircle size={15} /> Enviar WhatsApp</button>}
              {item.status === "pending" && <button className="btn btn-ghost" disabled={busyObligation === item.id} onClick={() => void confirmPayment(item)}><CheckCircle2 size={15} /> Marcar pago</button>}
            </div>}
          </div>)}
        </div> : <p className="rounded-xl bg-white/5 p-4 text-slate-400">{loading ? "Carregando planejamento…" : planning ? "Nenhum compromisso pendente." : "Planejamento indisponível."}</p>}
      </div>
    </section>
  );
}

