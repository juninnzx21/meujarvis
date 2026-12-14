import axios from "axios";
import type { Prisma } from "@prisma/client";
import { env } from "../config/env.js";
import { isSensitiveHomeAction, sensitiveHomeDomains } from "../middlewares/security.js";
import { prisma } from "../prisma/client.js";
import { decryptSettingValue, encryptSettingValue, maskSecret } from "./encryptionService.js";
import { writeSystemLog } from "./systemLogService.js";

const keys = {
  url: "home_assistant_url",
  token: "home_assistant_token"
};

const entityIdPattern = /^[a-z0-9_]+\.[a-z0-9_]+$/i;
const commandStopWords = new Set(["jarvis", "home", "assistant", "computador", "pc", "o", "a", "os", "as", "do", "da", "dos", "das", "de", "no", "na", "nos", "nas", "por", "favor", "me", "para", "que", "um", "uma"]);

type HomeAssistantEntity = {
  entity_id: string;
  state?: string;
  attributes?: Record<string, unknown>;
};

type OwnedDevice = {
  id: string;
  entityId: string;
  name: string;
  area: string | null;
  domain: string;
  enabled: boolean;
  capabilities: unknown;
};

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

async function runtimeConfig(userId?: string) {
  if (userId) {
    const rows = await prisma.setting.findMany({ where: { userId, key: { in: Object.values(keys) } } });
    const settings = Object.fromEntries(rows.map((row) => [row.key, row.value]));
    const url = asString(settings[keys.url]);
    const token = asString(decryptSettingValue(keys.token, settings[keys.token]));
    if (url || token) return { url, token, source: "settings" as const };
    if (env.NODE_ENV === "test" && homeAssistantService.configured) return { url: "http://home-assistant.test", token: "test-token", source: "env" as const };
    return { url: "", token: "", source: "settings" as const };
  }
  return { url: env.HOME_ASSISTANT_URL, token: env.HOME_ASSISTANT_TOKEN, source: "env" as const };
}

const headers = (token: string) => ({ Authorization: `Bearer ${token}`, "Content-Type": "application/json" });

function entityDomain(entityId: string) {
  return entityId.split(".")[0] || "other";
}

function normalizeText(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function words(value: string) {
  return normalizeText(value).split(/[^a-z0-9_]+/).filter((word) => word.length > 2 && !commandStopWords.has(word));
}

function safeEntity(entity: HomeAssistantEntity) {
  const attributes = entity.attributes || {};
  return {
    entity_id: entity.entity_id,
    state: entity.state,
    attributes: {
      friendly_name: attributes.friendly_name,
      device_class: attributes.device_class,
      unit_of_measurement: attributes.unit_of_measurement,
      supported_features: attributes.supported_features,
      area_id: attributes.area_id
    }
  };
}

function entityIdsFromData(value: unknown, result = new Set<string>()): string[] {
  if (Array.isArray(value)) {
    value.forEach((item) => entityIdsFromData(item, result));
    return [...result];
  }
  if (!value || typeof value !== "object") return [...result];
  for (const [key, item] of Object.entries(value)) {
    if (key === "entity_id") {
      if (typeof item === "string") item.split(",").map((id) => id.trim()).filter((id) => entityIdPattern.test(id)).forEach((id) => result.add(id));
      if (Array.isArray(item)) item.filter((id): id is string => typeof id === "string" && entityIdPattern.test(id)).forEach((id) => result.add(id));
    } else if (typeof item === "object") {
      entityIdsFromData(item, result);
    }
  }
  return [...result];
}

function groupedEntities(entities: HomeAssistantEntity[]) {
  return entities.reduce<Record<string, unknown[]>>((acc, entity) => {
    const domain = entityDomain(entity.entity_id);
    if (!acc[domain]) acc[domain] = [];
    acc[domain].push(safeEntity(entity));
    return acc;
  }, {});
}

function matchScore(text: string, device: Pick<OwnedDevice, "entityId" | "name" | "area">) {
  const query = normalizeText(text);
  const queryWords = new Set(words(text));
  const candidates = [device.entityId, device.name, device.area || ""];
  let score = 0;
  for (const candidate of candidates) {
    const normalized = normalizeText(candidate);
    if (normalized && query.includes(normalized)) score += 20;
    for (const word of words(candidate)) if (queryWords.has(word)) score += 1;
  }
  return score;
}

function actionForDevice(text: string, domain: string) {
  const normalized = normalizeText(text);
  if (domain === "button") return { domain: "button", service: "press" } as const;
  if (domain === "light" || domain === "switch") {
    return { domain, service: /deslig|apague|parar|stop/.test(normalized) ? "turn_off" : "turn_on" } as const;
  }
  if (domain === "media_player") {
    if (/aument|subir|mais volume/.test(normalized)) return { domain, service: "volume_up" } as const;
    if (/diminu|baixar|menos volume/.test(normalized)) return { domain, service: "volume_down" } as const;
    if (/silenc|mute/.test(normalized)) return { domain, service: "volume_mute" } as const;
    if (/paus|play|continuar/.test(normalized)) return { domain, service: "media_play_pause" } as const;
  }
  return null;
}

export const homeAssistantService = {
  configured: Boolean(env.HOME_ASSISTANT_URL && env.HOME_ASSISTANT_TOKEN),
  async runtimeConfig(userId?: string) {
    return runtimeConfig(userId);
  },
  async status(userId?: string) {
    const config = await runtimeConfig(userId);
    const configured = Boolean(config.url && config.token);
    return {
      configured,
      status: configured ? "configured" : "not_configured",
      source: config.source,
      urlConfigured: Boolean(config.url),
      tokenConfigured: Boolean(config.token),
      tokenMasked: maskSecret(config.token)
    };
  },
  async saveConfig(userId: string, input: { url: string; token?: string }) {
    const current = await runtimeConfig(userId);
    const token = input.token?.trim() ? input.token.trim() : current.token;
    const entries: Array<[string, Prisma.InputJsonValue]> = [
      [keys.url, input.url.trim().replace(/\/+$/, "")],
      [keys.token, encryptSettingValue(keys.token, token) as Prisma.InputJsonValue]
    ];
    await Promise.all(entries.map(([key, value]) => prisma.setting.upsert({
      where: { userId_key: { userId, key } },
      update: { value },
      create: { userId, key, value }
    })));
    await writeSystemLog({ userId, module: "home-assistant", action: "config_save", message: "Configuracao Home Assistant atualizada", metadata: { urlConfigured: Boolean(input.url), tokenConfigured: Boolean(token) } });
    return this.status(userId);
  },
  requiresConfirmation(domain?: string) {
    return Boolean(domain && sensitiveHomeDomains.includes(domain));
  },
  async testConnection(userId?: string) {
    const config = await runtimeConfig(userId);
    if (!config.url || !config.token) return { status: "not_configured", message: "Home Assistant nao configurado." };
    const response = await axios.get(`${config.url}/api/`, { headers: headers(config.token), timeout: 15000 });
    await writeSystemLog({ userId, module: "home-assistant", action: "test_connection", message: "Conexao Home Assistant testada", metadata: { status: response.status } });
    return { status: "success", data: response.data };
  },
  async entities(userId?: string) {
    const config = await runtimeConfig(userId);
    if (!config.url || !config.token) return { status: "not_configured", entities: [] };
    const response = await axios.get(`${config.url}/api/states`, { headers: headers(config.token), timeout: 15000 });
    const discovered = (Array.isArray(response.data) ? response.data : []) as HomeAssistantEntity[];
    if (!userId) return { status: "scope_required", entities: [], grouped: {} };
    const owned = await prisma.homeAssistantDevice.findMany({ where: { userId, enabled: true }, orderBy: { name: "asc" } });
    const allowed = new Set(owned.map((device) => device.entityId));
    const entities = discovered.filter((entity) => allowed.has(entity.entity_id)).map(safeEntity);
    return { status: "success", entities, grouped: groupedEntities(discovered.filter((entity) => allowed.has(entity.entity_id))), authorizedDeviceCount: owned.length };
  },
  async discoverDevices(userId: string) {
    const config = await runtimeConfig(userId);
    if (!config.url || !config.token) return { status: "not_configured", devices: [] };
    const response = await axios.get(`${config.url}/api/states`, { headers: headers(config.token), timeout: 15000 });
    const devices = (Array.isArray(response.data) ? response.data : [])
      .filter((entity: HomeAssistantEntity) => entityIdPattern.test(entity.entity_id))
      .map((entity: HomeAssistantEntity) => ({
        ...safeEntity(entity),
        domain: entityDomain(entity.entity_id),
        name: typeof entity.attributes?.friendly_name === "string" ? entity.attributes.friendly_name : entity.entity_id,
        area: typeof entity.attributes?.area_id === "string" ? entity.attributes.area_id : null
      }));
    return { status: "success", devices };
  },
  async listDevices(userId: string) {
    return { status: "success", devices: await prisma.homeAssistantDevice.findMany({ where: { userId }, orderBy: [{ enabled: "desc" }, { name: "asc" }] }) };
  },
  async claimDevice(userId: string, input: { entityId: string; name?: string; area?: string | null }) {
    if (!entityIdPattern.test(input.entityId)) return { status: "invalid_entity", message: "Entidade Home Assistant invalida." };
    const discovered = await this.discoverDevices(userId);
    if (discovered.status !== "success") return discovered;
    const entity = discovered.devices.find((item) => item.entity_id === input.entityId);
    if (!entity) return { status: "not_found", message: "Essa entidade nao foi encontrada no Home Assistant configurado por este usuario." };
    const device = await prisma.homeAssistantDevice.upsert({
      where: { userId_entityId: { userId, entityId: input.entityId } },
      update: { name: input.name?.trim() || entity.name, area: input.area?.trim() || entity.area, domain: entity.domain, enabled: true, capabilities: entity.attributes as Prisma.InputJsonValue },
      create: { userId, entityId: input.entityId, name: input.name?.trim() || entity.name, area: input.area?.trim() || entity.area, domain: entity.domain, capabilities: entity.attributes as Prisma.InputJsonValue }
    });
    await writeSystemLog({ userId, module: "home-assistant", action: "device_claim", message: "Dispositivo autorizado para o usuario", metadata: { deviceId: device.id, entityId: device.entityId } });
    return { status: "success", device };
  },
  async unclaimDevice(userId: string, deviceId: string) {
    const deleted = await prisma.homeAssistantDevice.deleteMany({ where: { id: deviceId, userId } });
    if (!deleted.count) return { status: "not_found", message: "Dispositivo nao encontrado." };
    await writeSystemLog({ userId, module: "home-assistant", action: "device_unclaim", message: "Dispositivo removido do escopo do usuario", metadata: { deviceId } });
    return { status: "success" };
  },
  async callService(domain: string, service: string, data: Record<string, unknown>, userId?: string, confirmed = false) {
    const config = await runtimeConfig(userId);
    if (!config.url || !config.token) return { status: "not_configured", message: "Home Assistant nao configurado." };
    if (!userId) return { status: "scope_required", message: "O comando precisa estar vinculado a um usuario autenticado." };
    const entityIds = entityIdsFromData(data);
    if (!entityIds.length) return { status: "device_required", message: "Selecione um dispositivo autorizado antes de executar o comando." };
    const owned = await prisma.homeAssistantDevice.findMany({ where: { userId, entityId: { in: entityIds }, enabled: true }, select: { entityId: true } });
    if (owned.length !== entityIds.length) {
      await writeSystemLog({ userId, level: "security", module: "home-assistant", action: "device_scope_denied", message: "Tentativa de acionar entidade fora do escopo do usuario", metadata: { entityIds } });
      return { status: "device_not_authorized", message: "Um ou mais dispositivos nao estao autorizados para este usuario." };
    }
    if ((this.requiresConfirmation(domain) || isSensitiveHomeAction({ domain, service, data })) && !confirmed) {
      await writeSystemLog({ userId, level: "security", module: "home-assistant", action: "confirmation_required", message: "Acao sensivel bloqueada sem confirmacao" });
      return { status: "confirmation_required", message: "Essa acao e sensivel e exige confirmacao explicita." };
    }
    const response = await axios.post(`${config.url}/api/services/${domain}/${service}`, data, { headers: headers(config.token), timeout: 15000 });
    await writeSystemLog({ userId, module: "home-assistant", action: "call_service", message: `${domain}.${service} executado` });
    return { status: "success", data: response.data };
  },
  async setLight(entityId: string, action: "turn_on" | "turn_off", userId?: string) {
    if (!/^light\.[a-zA-Z0-9_]+$/.test(entityId)) return { status: "invalid_entity", message: "Use uma entidade light valida." };
    return this.callService("light", action, { entity_id: entityId }, userId, true);
  },
  async executeDeviceCommand(userId: string, text: string) {
    const listed = await this.listDevices(userId);
    const devices = listed.devices.filter((device) => device.enabled);
    if (!devices.length) return { status: "device_selection_required", message: "Nenhum dispositivo foi autorizado para este usuario. Abra Casa Inteligente e adicione um dispositivo." };
    const actionable = devices.filter((device) => actionForDevice(text, device.domain));
    const scored = (actionable.length ? actionable : devices).map((device) => ({ device, score: matchScore(text, device) })).filter((item) => item.score > 0).sort((a, b) => b.score - a.score);
    if (!scored.length) return { status: "device_selection_required", message: "Nao identifiquei qual dispositivo autorizado voce quer controlar." };
    if (scored.length > 1 && scored[0].score === scored[1].score) return { status: "device_selection_required", message: `Encontrei mais de um dispositivo. Seja mais especifico: ${scored.slice(0, 4).map((item) => item.device.name).join(", ")}.` };
    const selected = scored[0].device;
    const action = actionForDevice(text, selected.domain);
    if (!action) return { status: "unsupported_action", message: `O dispositivo ${selected.name} esta autorizado, mas ainda nao possui esta acao mapeada.` };
    return this.callService(action.domain, action.service, { entity_id: selected.entityId }, userId, false);
  },
  async conversation(text: string, userId?: string) {
    if (!userId) return { status: "scope_required", message: "O comando precisa estar vinculado a um usuario autenticado." };
    return this.executeDeviceCommand(userId, text);
  }
};

