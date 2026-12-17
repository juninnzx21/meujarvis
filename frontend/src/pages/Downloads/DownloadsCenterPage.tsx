import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { AlertTriangle, Check, Clipboard, Download, FileText, MonitorDown, PackageCheck, QrCode, ShieldCheck, Smartphone } from "lucide-react";
import { Link } from "react-router-dom";
import { CURRENT_RELEASE_VERSION, detectInstallPlatform, getReleaseStatus, isStandalone, type ReleaseStatus, updatePwa } from "../../services/releaseService";

const officialBaseUrl = "https://jarvis.juninnzxtec.com.br";
const installerPath = "/downloads/JARVIS-Desktop-Setup-x64.exe";
const checksumPath = `${installerPath}.sha256.txt`;
const mobileInstallUrl = `${officialBaseUrl}/install`;
const installerSha256 = "98f4d7d9d53726b9dccc32faa75f91f08f50b46ce65cb41906c7a746ad2da9d5";

export function DownloadsCenterPage() {
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [copied, setCopied] = useState("");
  const [releaseStatus, setReleaseStatus] = useState<ReleaseStatus>(() => ({
    platform: detectInstallPlatform(),
    installed: isStandalone() || Boolean(window.jarvisDesktop?.isDesktop),
    nativeDesktop: Boolean(window.jarvisDesktop?.isDesktop),
    installedVersion: null,
    latestVersion: CURRENT_RELEASE_VERSION,
    updateAvailable: false
  }));

  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(mobileInstallUrl, { width: 184, margin: 1, errorCorrectionLevel: "M", color: { dark: "#07111f", light: "#ffffff" } })
      .then((value) => { if (active) setQrDataUrl(value); })
      .catch(() => { if (active) setQrDataUrl(""); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    void getReleaseStatus().then(setReleaseStatus);
  }, []);

  async function copyLink(label: string, path: string) {
    try {
      await navigator.clipboard.writeText(`${officialBaseUrl}${path}`);
      setCopied(`${label} copiado.`);
    } catch {
      setCopied("Não foi possível copiar automaticamente. Abra o link oficial pelo botão de download.");
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header className="glass rounded-3xl p-6 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[.22em] text-cyan-200">JARVIS · DISTRIBUIÇÃO OFICIAL</p>
        <h1 className="mt-2 text-3xl font-black text-white sm:text-4xl">Central de Downloads</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-300">Baixe apenas os artefatos verificados abaixo. O catálogo mostra formato, arquitetura, assinatura e integridade.</p>
        {copied && <p className="mt-4 rounded-xl border border-cyan-300/20 bg-cyan-400/10 p-3 text-sm text-cyan-100" role="status">{copied}</p>}
      </header>
      <section className="grid gap-5 lg:grid-cols-2" aria-label="Aplicativos disponíveis">
        <article className="glass flex flex-col rounded-3xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4"><div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-cyan-300/10 text-cyan-200"><MonitorDown size={25} /></span><div><p className="text-xs font-bold uppercase tracking-widest text-cyan-200">Aplicativo desktop</p><h2 className="text-xl font-black text-white">JARVIS para Windows</h2></div></div><span className={`rounded-full border px-3 py-1 text-xs font-bold ${releaseStatus.updateAvailable ? "border-amber-300/20 bg-amber-400/10 text-amber-200" : "border-emerald-300/20 bg-emerald-400/10 text-emerald-200"}`}>{releaseStatus.updateAvailable ? `Atualização · v${releaseStatus.latestVersion}` : releaseStatus.installed ? `Instalado · v${releaseStatus.installedVersion || releaseStatus.latestVersion}` : `Estável · v${releaseStatus.latestVersion}`}</span></div>
          <dl className="mt-5 grid grid-cols-2 gap-3 text-sm"><div className="rounded-xl bg-slate-950/50 p-3"><dt className="text-xs text-slate-400">Publicado</dt><dd className="mt-1 font-semibold text-slate-100">14/12/2026</dd></div><div className="rounded-xl bg-slate-950/50 p-3"><dt className="text-xs text-slate-400">Arquivo</dt><dd className="mt-1 font-semibold text-slate-100">EXE · Windows x64</dd></div><div className="rounded-xl bg-slate-950/50 p-3"><dt className="text-xs text-slate-400">Tamanho</dt><dd className="mt-1 font-semibold text-slate-100">111.310.729 bytes · 106 MiB</dd></div><div className="rounded-xl bg-slate-950/50 p-3"><dt className="text-xs text-slate-400">Assinatura digital</dt><dd className="mt-1 font-semibold text-amber-200">Não assinada</dd></div></dl>
          <div className="mt-4 rounded-xl border border-amber-300/20 bg-amber-400/5 p-3 text-sm text-amber-100"><p className="flex items-center gap-2 font-bold"><AlertTriangle size={17} /> Aviso de editor desconhecido</p><p className="mt-1 text-xs leading-5 text-amber-100/80">O SHA-256 permite conferir se o arquivo baixado corresponde ao publicado.</p></div>
          <div className="mt-4 rounded-xl bg-slate-950/50 p-3"><p className="flex items-center gap-2 text-xs font-bold text-slate-300"><ShieldCheck size={15} /> SHA-256</p><code className="mt-2 block break-all text-xs text-cyan-100">{installerSha256}</code><a className="mt-2 inline-flex text-xs text-cyan-200 underline" href={checksumPath} target="_blank" rel="noreferrer">Abrir arquivo de checksum</a></div>
          <div className="mt-auto flex flex-wrap gap-2 pt-5">{!releaseStatus.installed && <><a className="btn btn-primary" href={installerPath} download><Download size={17} /> Baixar instalador</a><button className="btn btn-ghost" type="button" onClick={() => void copyLink("Link do Windows", installerPath)}><Clipboard size={16} /> Copiar link</button></>}{releaseStatus.updateAvailable && releaseStatus.nativeDesktop && <><a className="btn btn-primary" href={installerPath} download><Download size={17} /> Baixar atualização</a><button className="btn btn-ghost" type="button" onClick={() => void copyLink("Link da atualização", installerPath)}><Clipboard size={16} /> Copiar link</button></>}{releaseStatus.installed && !releaseStatus.updateAvailable && <span className="install-success"><Check size={17} /> Já instalado neste dispositivo</span>}{releaseStatus.updateAvailable && !releaseStatus.nativeDesktop && <button className="btn btn-primary" type="button" onClick={() => void updatePwa()}><Download size={17} /> Atualizar JARVIS</button>}<Link className="btn btn-ghost" to="/computer"><FileText size={16} /> Guia de uso</Link></div>
        </article>
        <article className="glass flex flex-col rounded-3xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4"><div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-cyan-300/10 text-cyan-200"><Smartphone size={25} /></span><div><p className="text-xs font-bold uppercase tracking-widest text-cyan-200">Aplicativo móvel</p><h2 className="text-xl font-black text-white">JARVIS para Android</h2></div></div><span className="rounded-full border border-sky-300/20 bg-sky-400/10 px-3 py-1 text-xs font-bold text-sky-200">PWA disponível</span></div>
          <div className="mt-5 flex flex-1 flex-col items-center justify-center rounded-2xl bg-slate-950/50 p-5 text-center">{qrDataUrl ? <img className="h-48 w-48 rounded-xl bg-white p-2" src={qrDataUrl} alt="QR code da página oficial de instalação do JARVIS" /> : <div className="grid h-48 w-48 place-items-center rounded-xl bg-white/5 text-slate-400"><QrCode size={48} /></div>}<p className="mt-3 max-w-sm text-sm text-slate-300">Escaneie com o celular para abrir o guia oficial e instalar o JARVIS como PWA pelo navegador.</p></div>
          <div className="mt-4 rounded-xl border border-amber-300/20 bg-amber-400/5 p-3 text-sm text-amber-100"><p className="flex items-center gap-2 font-bold"><PackageCheck size={17} /> APK/AAB não publicado</p><p className="mt-1 text-xs leading-5 text-amber-100/80">Use o PWA; não há botão para baixar um APK inexistente.</p></div>
          <div className="mt-auto flex flex-wrap gap-2 pt-5">{!releaseStatus.installed && <><Link className="btn btn-primary" to="/install"><Smartphone size={17} /> Instruções para Android</Link><button className="btn btn-ghost" type="button" onClick={() => void copyLink("Link de instalação", "/install")}><Clipboard size={16} /> Copiar link</button></>}{releaseStatus.installed && !releaseStatus.updateAvailable && <span className="install-success"><Check size={17} /> Já instalado neste dispositivo</span>}{releaseStatus.updateAvailable && !releaseStatus.nativeDesktop && <button className="btn btn-primary" type="button" onClick={() => void updatePwa()}><Download size={17} /> Atualizar JARVIS</button>}</div>
        </article>
      </section>
      <section className="glass rounded-2xl p-5"><h2 className="flex items-center gap-2 font-bold text-white"><Check className="text-cyan-200" size={19} /> Sobre este catálogo</h2><p className="mt-2 text-sm leading-6 text-slate-300">Esta página lista os arquivos existentes e verificados no momento.</p><Link className="mt-3 inline-flex text-sm text-cyan-200 underline" to="/install">Ver a página geral de instalação</Link></section>
    </main>
  );
}
