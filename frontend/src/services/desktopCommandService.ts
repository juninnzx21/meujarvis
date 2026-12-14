import { loadJarvisPermissions } from "./permissionsService";

export type DesktopCommandResult = {
  handled: boolean;
  message?: string;
  error?: string;
};

/**
 * Passa somente comandos reconhecidos pelo companion nativo do Windows.
 * Em um navegador comum retorna null e a mensagem segue para o Brain remoto.
 */
export async function executeDesktopCommand(command: string): Promise<DesktopCommandResult | null> {
  const bridge = typeof window !== "undefined" ? window.jarvisDesktop : undefined;
  if (!bridge) return null;
  if (!loadJarvisPermissions().localControl) {
    window.dispatchEvent(new Event("jarvis:permissions-needed"));
    return { handled: true, error: "Permita os comandos locais na tela de permissões do JARVIS antes de controlar este PC." };
  }
  try {
    const result = await bridge.executeLocalCommand(command);
    return result?.handled ? result : null;
  } catch {
    return null;
  }
}

export function hasDesktopCompanion() {
  return typeof window !== "undefined" && Boolean(window.jarvisDesktop);
}

