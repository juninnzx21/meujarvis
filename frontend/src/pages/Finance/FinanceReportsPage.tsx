import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BarChart3, PieChart } from "lucide-react";
import { api, friendlyError } from "../../services/api";

type Summary = { totalBalance: string; monthIncome: string; monthExpenses: string; estimatedProfit: string; pendingReview: number; duplicates: number };
type CategoryTotal = { category: string; type: string; total: string };
type Cashflow = { date: string; income: string; expense: string; net: string };
const money = (value: string | number) => Number(value || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function FinanceReportsPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [categories, setCategories] = useState<CategoryTotal[] | null>(null);
  const [cashflow, setCashflow] = useState<Cashflow[] | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setErrors([]);
      setLoading(true);
      const results = await Promise.allSettled([api.get("/finance/reports/summary"), api.get("/finance/reports/categories"), api.get("/finance/reports/cashflow")]);
      const [sum, cat, cash] = results;
      if (sum.status === "fulfilled") setSummary(sum.value.data);
      if (cat.status === "fulfilled") setCategories(cat.value.data.categories);
      if (cash.status === "fulfilled") setCashflow(cash.value.data.cashflow);
      setErrors(results.flatMap((r, i) => r.status === "rejected" ? [(["Resumo", "Categorias", "Fluxo de caixa"][i]) + ": " + friendlyError(r.reason)] : []));
      setLoading(false);
    };
    void load();
  }, []);


  return (
    <section className="space-y-5">
      <div className="glass rounded-2xl p-5">
        <h2 className="flex items-center gap-3 text-3xl font-black text-white"><BarChart3 className="text-cyanx" /> Relatórios financeiros</h2>
        <p className="text-slate-400">Resumo mensal, categorias, fluxo de caixa e pendências de revisão.</p>
        {errors.length > 0 && <div role="alert" className="mt-4 rounded-xl bg-red-500/10 p-3 text-red-200">{errors.map(e => <p key={e}>{e}</p>)}</div>}
        {loading && <p role="status" className="mt-3 text-slate-400">Carregando dados financeiros…</p>}
        {!loading && summary && !Number(summary.monthIncome) && !Number(summary.monthExpenses) && !Number(summary.totalBalance) && <p className="mt-3 text-slate-300">Nenhuma movimentação confirmada no período. <Link className="text-cyanx underline" to="/finance/import">Importar ou revisar extrato</Link> · <Link className="text-cyanx underline" to="/finance">Ver planejamento</Link></p>}
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="glass rounded-2xl p-5"><p className="text-slate-400">Saldo</p><strong className="text-2xl text-white">{summary ? money(summary.totalBalance) : "—"}</strong></div>
        <div className="glass rounded-2xl p-5"><p className="text-slate-400">Entradas</p><strong className="text-2xl text-emerald-300">{summary ? money(summary.monthIncome) : "—"}</strong></div>
        <div className="glass rounded-2xl p-5"><p className="text-slate-400">Saídas</p><strong className="text-2xl text-purple-300">{summary ? money(summary.monthExpenses) : "—"}</strong></div>
        <div className="glass rounded-2xl p-5"><p className="text-slate-400">Revisar</p><strong className="text-2xl text-cyanx">{summary?.pendingReview ?? "—"}</strong></div>
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <div className="glass rounded-2xl p-5">
          <h3 className="mb-3 flex items-center gap-2 font-black text-white"><PieChart className="text-cyanx" /> Categorias</h3>
          {categories?.map((item) => <div key={item.category} className="flex justify-between border-t border-white/10 py-3 text-slate-300"><span>{item.category}</span><strong>{money(item.total)}</strong></div>)}
          {categories?.length === 0 && <p className="text-slate-400">Sem dados por categoria.</p>}
        </div>
        <div className="glass rounded-2xl p-5">
          <h3 className="mb-3 font-black text-white">Fluxo de caixa</h3>
          {cashflow?.map((item) => <div key={item.date} className="grid grid-cols-4 border-t border-white/10 py-3 text-sm text-slate-300"><span>{item.date}</span><span>{money(item.income)}</span><span>{money(item.expense)}</span><strong>{money(item.net)}</strong></div>)}
          {cashflow?.length === 0 && <p className="text-slate-400">Sem fluxo de caixa no período.</p>}
        </div>
      </div>
    </section>
  );
}

