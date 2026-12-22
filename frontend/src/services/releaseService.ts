import { api } from "./api";

export type InstallPlatform = "android" | "ios" | "desktop";

export type ReleaseStatus = {
  platform: InstallPlatform;
  installed: boolean;
  nativeDesktop: boolean;
  installedVersion: string | null;
  latestVersion: string;
  updateAvailable: boolean;
};

const installVersionKey = "jarvis_install_version";

export const CURRENT_RELEASE_VERSION = import.meta.env.VITE_APP_VERSION || "2.1.0";

export function detectInstallPlatform(): InstallPlatform {
  const agent = navigator.userAgent.toLowerCase();
  if (/android/.test(agent)) return "android";
  if (/iphone|ipad|ipod/.test(agent)) return "ios";
  return "desktop";
}

export function isStandalone() {
  return (typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches) || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
}

function versionParts(version: string) {
  return version.replace(/^v/i, "").split(/[.-]/).map((part) => Number.parseInt(part, 10) || 0);
}

export function compareVersions(left: string, right: string) {
  const a = versionParts(left);
  const b = versionParts(right);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

export function markInstalledVersion(version = CURRENT_RELEASE_VERSION) {
  try { localStorage.setItem(installVersionKey, version); } catch { /* storage indisponível não impede o app */ }
}

function storedInstallVersion() {
  try { return localStorage.getItem(installVersionKey); } catch { return null; }
}

function desktopVersion() {
  return window.jarvisDesktop?.isDesktop ? window.jarvisDesktop.version || null : null;
}

export async function getReleaseStatus(): Promise<ReleaseStatus> {
  const platform = detectInstallPlatform();
  const nativeDesktopVersion = desktopVersion();
  const rememberedVersion = storedInstallVersion();
  const installed = Boolean(nativeDesktopVersion) || isStandalone() || Boolean(rememberedVersion);
  const installedVersion = nativeDesktopVersion || rememberedVersion || (installed ? CURRENT_RELEASE_VERSION : null);
  let latestVersion = CURRENT_RELEASE_VERSION;

  try {
    const response = await api.get("/health");
    const serverVersion = typeof response.data?.version === "string" ? response.data.version : "";
    if (serverVersion && compareVersions(serverVersion, latestVersion) > 0) latestVersion = serverVersion;
  } catch {
    // A falha de rede não transforma uma instalação existente em download pendente.
  }

  return {
    platform,
    installed,
    nativeDesktop: Boolean(nativeDesktopVersion),
    installedVersion,
    latestVersion,
    updateAvailable: Boolean(installedVersion && compareVersions(latestVersion, installedVersion) > 0)
  };
}

export async function updatePwa() {
  if ("serviceWorker" in navigator) {
    const registration = await navigator.serviceWorker.getRegistration();
    if (registration) {
      await registration.update();
      registration.waiting?.postMessage({ type: "SKIP_WAITING" });
    }
  }
  window.location.reload();
}

