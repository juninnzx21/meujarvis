import { useEffect, useState } from "react";
import { api, friendlyError } from "../../services/api";

type Preview = { canImport: boolean; snapshotConflict: boolean; items: Array<{ sourceKey: string; action: string; reason?: string }> };
type Payload = { snapshot: { sourceKey: string; referenceDate: string; bankBalance?: number | null }; obligations: Array<{ sourceKey: string; creditor: string; description: string; amount: number; dueDate?: string | null; status?: string }> };
const money = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function ChatPlanningImport({ onImported }: { onImported: () => Promise<void> }) {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [connection, setConnection] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  useEffect(() => { api.get("/chatgpt/connection").then(r => setConnection(r.data.status)).catch(() => setConnection("unavailable")); }, []);
  async function select(file?: File) {
    setPayload(null); setPreview(null); setConsent(false); setMessage("");
    if (!file) return;
    if (file.size > 500000) return setMessage("Arquivo muito grande.");
    setBusy(true);
    try {
      const data = JSON.parse(await file.text()) as Payload;
      const r = await api.post("/finance/planning/preview-chat", data);
      setPayload(data); setPreview(r.data);
    } catch (e) { setMessage(friendlyError(e)); }
    finally { setBusy(false); }
  }
  async function submit() {
    if (!payload || !preview?.canImport || !consent || busy) return;
    setBusy(true);
    try {
      const r = await api.post("/finance/planning/confirm-chat", payload);
      setMessage(r.data.importedObligations + " compromissos sincronizados. O livro-caixa não foi alterado.");
      setPayload(null); setPreview(null); setConsent(false);
      await onImported();
    } catch (e) { setMessage(friendlyError(e)); }
    finally { setBusy(false); }
  }
  async function disconnect() {
    if (!window.confirm("Revogar a conexão do ChatGPT com seu financeiro?")) return;
    try { await api.delete("/chatgpt/connection"); setConnection("revoked"); }
    catch (e) { setMessage(friendlyError(e)); }
  }
  return <section className="glass rounded-2xl p-5 space-y-3">
    <h3 className="text-xl font-black text-white">Sincronização do ChatGPT</h3>
    <p className="text-sm text-slate-400">Importe o planejamento em JSON. Movimentações reais devem ser enviadas como extrato OFX/CSV e revisadas separadamente.</p>
    <div className="text-sm text-slate-300">Conexão: {connection === "connected" ? "Autorizada" : connection === "unavailable" ? "Indisponível" : connection ? "Não conectada" : "Verificando…"}</div>
    {connection === "connected" && <button type="button" className="btn btn-ghost" onClick={disconnect}>Revogar acesso</button>}
    <label className="block text-sm text-slate-300">Arquivo de planejamento <input className="input mt-2" type="file" accept=".json,application/json" disabled={busy} onChange={e => void select(e.target.files?.[0])} /></label>
    {message && <p role="status" className="text-sm text-slate-300">{message}</p>}
    {preview && payload && <div className="space-y-3">
      <p className="text-sm text-slate-300">Data de referência: {payload.snapshot.referenceDate.slice(0, 10)} · {payload.obligations.length} compromissos</p>
      {preview.snapshotConflict && <p role="alert" className="text-red-300">Existe um conflito no snapshot.</p>}
      <div className="max-h-72 overflow-y-auto space-y-2">{payload.obligations.map((o, i) => <div key={i} className="rounded-xl bg-white/5 p-3 text-sm text-slate-200">
        <div className="flex justify-between gap-2"><span>{o.creditor} — {o.description}</span><strong>{money(o.amount)}</strong></div>
        <p className="text-slate-400">{o.dueDate?.slice(0, 10) || "Sem data"} · {o.status === "paid" ? "Pago" : o.status === "canceled" ? "Cancelado" : "Pendente"} · {preview.items[i]?.action === "create" ? "Novo" : preview.items[i]?.action === "update" ? "Atualizar" : preview.items[i]?.reason}</p>
      </div>)}</div>
      {preview.canImport ? <label className="flex gap-2 text-sm text-slate-300"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> Conferi os dados e autorizo gravar o planejamento.</label> : <p role="alert" className="text-red-300">Revise os conflitos antes de importar. Nenhum dado foi alterado.</p>}
      <button disabled={busy || !preview.canImport || !consent} className="btn btn-primary" onClick={() => void submit()}>Confirmar importação</button>
    </div>}
  </section>;
}
