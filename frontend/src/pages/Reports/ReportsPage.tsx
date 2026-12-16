import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { api } from "../../services/api";

const endpoints = [
  ["Resumo do dia", "/reports/daily-summary"],
  ["Tarefas", "/reports/tasks"],
  ["Sistema", "/reports/system"],
  ["Atividade", "/reports/activity"]
];

export function ReportsPage() {
  const [reports, setReports] = useState<Record<string, any>>({});
  const [delivery, setDelivery] = useState("");
  useEffect(() => {
    Promise.all(endpoints.map(([label, url]) => api.get(url).then((res) => [label, res.data]))).then((items) => setReports(Object.fromEntries(items)));
  }, []);
  async function sendToWhatsApp(url: string, label: string) {
    if (!window.confirm("Enviar o " + label.toLowerCase() + " para o ultimo numero que falou com o JARVIS no WhatsApp?")) return;
    try {
      const kind = url.split("/").pop();
      const response = await api.post("/reports/" + kind + "/whatsapp", { confirmed: true });
      setDelivery(label + " enviado com sucesso para o numero final " + (response.data.phoneMasked?.slice(-4) ?? "configurado") + ".");
    } catch (error: any) {
      setDelivery(error?.response?.data?.message || "Nao foi possivel enviar o relatorio pelo WhatsApp.");
    }
  }
  return (
    <section className="space-y-5">
      <h2 className="text-3xl font-black text-white">Relatorios</h2>
      {delivery && <div className="glass rounded-2xl p-4 text-sm text-cyan-200">{delivery}</div>}
      <div className="grid gap-4 xl:grid-cols-2">
        {endpoints.map(([label, url]) => (
          <div key={label} className="glass rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="font-bold text-white">{label}</h3>
              <button className="btn btn-secondary text-xs" onClick={() => sendToWhatsApp(url, label)} title="Enviar este relatorio pelo WhatsApp">
                <Send size={15} /> WhatsApp
              </button>
            </div>
            <pre className="max-h-96 overflow-auto text-sm text-slate-300">{JSON.stringify(reports[label] || {}, null, 2)}</pre>
          </div>
        ))}
      </div>
    </section>
  );
}
