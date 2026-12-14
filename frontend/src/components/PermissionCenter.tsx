import { Check, Mic, Monitor, ShieldCheck, X } from "lucide-react";
import { useEffect, useState } from "react";
import { requestMicrophonePermission } from "../services/speechRecognitionService";
import { loadJarvisPermissions, markPermissionPromptSeen, saveJarvisPermission, type JarvisPermissions } from "../services/permissionsService";

export function PermissionCenter() {
  const isDesktop = typeof window !== "undefined" && Boolean(window.jarvisDesktop);
  const [permissions, setPermissions] = useState<JarvisPermissions>(() => loadJarvisPermissions());
  const [open, setOpen] = useState(() => isDesktop && !loadJarvisPermissions().promptSeen);
  const [busy, setBusy] = useState<"microphone" | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isDesktop) return;
    const reopen = () => setOpen(true);
    window.addEventListener("jarvis:permissions-needed", reopen);
    return () => window.removeEventListener("jarvis:permissions-needed", reopen);
  }, [isDesktop]);

  if (!isDesktop || !open) return null;

  async function allowMicrophone() {
    setBusy("microphone");
    setError("");
    const granted = await requestMicrophonePermission();
    if (granted) {
      saveJarvisPermission("microphone", true);
      setPermissions((current) => ({ ...current, microphone: true }));
    } else {
      setError("O microfone não foi autorizado. Você pode permitir depois em Privacidade e segurança > Microfone no Windows.");
    }
    setBusy(null);
  }

  function allowLocalControl() {
    saveJarvisPermission("localControl", true);
    setPermissions((current) => ({ ...current, localControl: true }));
  }

  function close() {
    markPermissionPromptSeen();
    setOpen(false);
  }

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="jarvis-permissions-title">
      <section className="glass w-full max-w-xl rounded-3xl border border-cyan-300/20 p-6 shadow-2xl shadow-cyan-950/40">
        <header className="flex items-start justify-between gap-4">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-cyan-400/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-cyan-200"><ShieldCheck size={15} /> Primeiro acesso</div>
            <h2 id="jarvis-permissions-title" className="text-2xl font-black text-white">Permissões do JARVIS</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">Escolha o que o aplicativo poderá usar neste computador. Nada fica ativo sem a sua confirmação.</p>
          </div>
          <button type="button" className="btn btn-ghost" onClick={close} aria-label="Fechar permissões"><X size={18} /></button>
        </header>
        <div className="mt-6 grid gap-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cyan-400/10 text-cyan-200"><Mic size={20} /></span>
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-white">Microfone</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-400">Usado somente quando você ativa o modo Voz. O áudio não é salvo pelo JARVIS. O Windows poderá mostrar uma confirmação.</p>
                <button type="button" className="btn btn-primary mt-3" onClick={() => void allowMicrophone()} disabled={busy === "microphone" || permissions.microphone}>
                  {permissions.microphone ? <><Check size={16} /> Permitido</> : busy === "microphone" ? "Solicitando..." : "Permitir microfone"}
                </button>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-400/10 text-violet-200"><Monitor size={20} /></span>
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-white">Comandos locais seguros</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-400">Permite abrir aplicativos conhecidos, pastas pessoais e atalhos aprovados. Não libera shell, acesso total, exclusão automática ou execução arbitrária.</p>
                <button type="button" className="btn btn-ghost mt-3" onClick={allowLocalControl} disabled={permissions.localControl}>
                  {permissions.localControl ? <><Check size={16} /> Permitido</> : "Permitir comandos locais"}
                </button>
              </div>
            </div>
          </div>
        </div>
        {error && <p role="alert" className="mt-4 rounded-xl border border-rose-300/20 bg-rose-500/10 p-3 text-sm text-rose-100">{error}</p>}
        <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <p className="text-xs text-slate-500">Você poderá revisar estas permissões em Configurações quando quiser.</p>
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost" onClick={close}>Pular por enquanto</button>
            <button type="button" className="btn btn-primary" onClick={close}>Concluir</button>
          </div>
        </footer>
      </section>
    </div>
  );
}

