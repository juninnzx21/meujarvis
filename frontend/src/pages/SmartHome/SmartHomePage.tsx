import { FormEvent, useEffect, useMemo, useState } from "react";
import { FlaskConical, Home, Plus, RefreshCw, ShieldAlert, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { StatusPill } from "../../components/StatusPill";
import { api, friendlyError } from "../../services/api";

const domains = ["light", "switch", "sensor", "climate", "scene"];

type HomeDevice = {
  id: string;
  entityId: string;
  name: string;
  area?: string | null;
  domain: string;
  enabled: boolean;
};

type DiscoveredDevice = {
  entity_id: string;
  name: string;
  area?: string | null;
  domain: string;
};

export function SmartHomePage() {
  const [status, setStatus] = useState<any>({});
  const [entities, setEntities] = useState<any[]>([]);
  const [grouped, setGrouped] = useState<Record<string, any[]>>({});
  const [devices, setDevices] = useState<HomeDevice[]>([]);
  const [discovered, setDiscovered] = useState<DiscoveredDevice[]>([]);
  const [devicesBusy, setDevicesBusy] = useState(false);
  const [text, setText] = useState("");
  const [reply, setReply] = useState("");

  async function load() {
    const [statusRes, entitiesRes, devicesRes] = await Promise.all([api.get("/home-assistant/status"), api.get("/home-assistant/entities"), api.get("/home-assistant/devices")]);
    setStatus(statusRes.data);
    setEntities(entitiesRes.data.entities?.slice?.(0, 48) || []);
    setGrouped(entitiesRes.data.grouped || {});
    setDevices(devicesRes.data.devices || []);
    if (statusRes.data.configured) {
      const discoveredRes = await api.get("/home-assistant/devices/discover");
      setDiscovered(discoveredRes.data.devices || []);
    } else {
      setDiscovered([]);
    }
  }

  useEffect(() => { load().catch((error) => setReply(friendlyError(error))); }, []);

  async function send(event: FormEvent) {
    event.preventDefault();
    try {
      const res = await api.post("/home-assistant/conversation", { text });
      setReply(res.data.message || res.data.status);
    } catch (error) {
      setReply(friendlyError(error));
    }
  }

  async function testConnection() {
    try {
      const res = await api.post("/home-assistant/test-connection");
      setReply(res.data.message || (res.data.status === "success" ? "Home Assistant respondeu com sucesso." : res.data.status));
      await load();
    } catch (error) {
      setReply(friendlyError(error));
    }
  }

  async function claimDevice(entityId: string) {
    setDevicesBusy(true);
    try {
      await api.post("/home-assistant/devices", { entityId });
      await load();
      setReply("Dispositivo autorizado para este usuario. O JARVIS agora pode controlá-lo dentro do escopo configurado.");
    } catch (error) {
      setReply(friendlyError(error));
    } finally {
      setDevicesBusy(false);
    }
  }

  async function unclaimDevice(id: string) {
    setDevicesBusy(true);
    try {
      await api.delete(`/home-assistant/devices/${id}`);
      await load();
      setReply("Dispositivo removido do escopo deste usuário.");
    } catch (error) {
      setReply(friendlyError(error));
    } finally {
      setDevicesBusy(false);
    }
  }

  const visibleGroups = useMemo(() => {
    if (Object.keys(grouped).length > 0) return grouped;
    return entities.reduce<Record<string, any[]>>((acc, entity) => {
      const domain = String(entity.entity_id || "other").split(".")[0];
      acc[domain] = [...(acc[domain] || []), entity];
      return acc;
    }, {});
  }, [entities, grouped]);

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-3xl font-black text-white">Casa Inteligente</h2><p className="text-sm text-slate-400">Consulte dispositivos e envie comandos ao Home Assistant.</p></div>
        <div className="flex items-center gap-2"><StatusPill status={status.status} /><Link to="/smart-home/setup" className="btn btn-primary">{status.configured ? "Gerenciar vínculo" : "Vincular Home Assistant"}</Link></div>
      </div>
      {!status.configured && <div className="glass rounded-2xl p-4 text-sm text-slate-300">O Home Assistant ainda não está vinculado. Use o assistente para informar a URL, salvar o token com segurança e descobrir os dispositivos.</div>}
      <div className="glass flex items-start gap-3 rounded-2xl p-4 text-sm text-amber-100">
        <ShieldAlert className="mt-0.5 shrink-0" size={18} />
        <p>Fechaduras, alarmes, garagem, portoes e covers exigem confirmacao explicita no backend antes de qualquer acionamento.</p>
      </div>
      <form onSubmit={send} className="glass flex flex-col gap-3 rounded-2xl p-4 md:flex-row">
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Ex: ligar luz da sala" />
        <button className="btn btn-primary"><Home size={18} /> Enviar</button>
        <button type="button" onClick={testConnection} className="btn btn-ghost"><FlaskConical size={18} /> Testar conexao</button>
      </form>
      {reply && <p className="glass rounded-2xl p-4 text-slate-300">{reply}</p>}
      <section className="glass space-y-4 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-white"><ShieldAlert size={18} className="text-cyan-300" /> Dispositivos autorizados para este usuário</h2>
            <p className="mt-1 text-sm text-slate-400">Somente os dispositivos adicionados aqui podem receber comandos pelo JARVIS.</p>
          </div>
          <button type="button" className="btn btn-ghost" onClick={() => void load()} disabled={devicesBusy}><RefreshCw size={16} /> Atualizar</button>
        </div>
        {devices.length > 0 ? <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{devices.map((device) => <article key={device.id} className="rounded-xl border border-emerald-300/20 bg-emerald-400/5 p-3"><div className="flex items-start justify-between gap-2"><div><strong className="text-white">{device.name}</strong><p className="text-xs text-slate-400">{device.entityId}{device.area ? ` · ${device.area}` : ""}</p></div><button type="button" className="rounded-lg p-2 text-rose-200 hover:bg-rose-400/10" onClick={() => void unclaimDevice(device.id)} disabled={devicesBusy} aria-label={`Remover ${device.name}`}><Trash2 size={16} /></button></div><p className="mt-2 text-xs uppercase tracking-wide text-emerald-200">Autorizado</p></article>)}</div> : <p className="rounded-xl bg-white/5 p-3 text-sm text-amber-100">Nenhum dispositivo autorizado ainda. Adicione abaixo para liberar comandos do JARVIS.</p>}
        {status.configured && <div className="space-y-2"><h3 className="text-sm font-bold text-slate-200">Descobertos nesta conta Home Assistant</h3><div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">{discovered.filter((item) => !devices.some((device) => device.entityId === item.entity_id)).slice(0, 24).map((device) => <div key={device.entity_id} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/35 p-3"><div><strong className="text-sm text-white">{device.name}</strong><p className="text-xs text-slate-500">{device.entity_id}{device.area ? ` · ${device.area}` : ""}</p></div><button type="button" className="btn btn-ghost px-2 py-1 text-xs" onClick={() => void claimDevice(device.entity_id)} disabled={devicesBusy}><Plus size={14} /> Autorizar</button></div>)}{discovered.filter((item) => !devices.some((device) => device.entityId === item.entity_id)).length === 0 && <p className="text-sm text-slate-500">Todos os dispositivos descobertos já estão autorizados.</p>}</div></div>}
      </section>
      {domains.map((domain) => (
        <div key={domain} className="space-y-3">
          <h3 className="text-lg font-bold text-white">{domain}</h3>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {(visibleGroups[domain] || []).slice(0, 12).map((entity) => (
              <div className="glass rounded-2xl p-4" key={entity.entity_id}>
                <strong className="text-white">{entity.attributes?.friendly_name || entity.entity_id}</strong>
                <p className="text-sm text-slate-400">{entity.entity_id}</p>
                <p className="mt-2 text-sm text-cyan-100">{entity.state}</p>
              </div>
            ))}
            {(visibleGroups[domain] || []).length === 0 && <p className="rounded-xl bg-white/5 p-3 text-sm text-slate-400">Nenhuma entidade {domain} disponivel.</p>}
          </div>
        </div>
      ))}
    </section>
  );
}

