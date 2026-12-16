export function StatusPill({ status }: { status?: string | boolean }) {
  const ok = status === true || status === "ok" || status === "configurado" || status === "configured" || status === "success";
  const blocked = status === "forbidden_instance";
  const label = ok ? "operacional" : blocked ? "bloqueado" : String(status ?? "pendente");
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-bold ${ok ? "bg-cyan-400/15 text-cyan-200" : blocked ? "bg-rose-400/15 text-rose-200" : "bg-amber-400/15 text-amber-200"}`}>
      {label}
    </span>
  );
}

