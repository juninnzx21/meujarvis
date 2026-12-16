export type JarvisPermissionKey = "microphone" | "localControl";

export type JarvisPermissions = {
  microphone: boolean;
  localControl: boolean;
  promptSeen: boolean;
};

const STORAGE_KEY = "jarvis_permissions_v1";
const defaultPermissions: JarvisPermissions = { microphone: false, localControl: false, promptSeen: false };

function canUseStorage() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function loadJarvisPermissions(): JarvisPermissions {
  if (!canUseStorage()) return { ...defaultPermissions };
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}") as Partial<JarvisPermissions>;
    return {
      microphone: parsed.microphone === true,
      localControl: parsed.localControl === true,
      promptSeen: parsed.promptSeen === true
    };
  } catch {
    return { ...defaultPermissions };
  }
}

export function saveJarvisPermission(key: JarvisPermissionKey, value: boolean) {
  if (!canUseStorage()) return;
  const next = { ...loadJarvisPermissions(), [key]: value };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export function markPermissionPromptSeen() {
  if (!canUseStorage()) return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...loadJarvisPermissions(), promptSeen: true }));
}

export function resetJarvisPermissions() {
  if (!canUseStorage()) return;
  window.localStorage.removeItem(STORAGE_KEY);
}

