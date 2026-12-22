import { loadJarvisPermissions } from "./permissionsService";

export type DesktopCommandResult = {
  handled: boolean;
  message?: string;
  error?: string;
};

/**
 * The desktop bridge must receive only commands that clearly target the local
 * computer. Without this guard, parseLocalCommand intentionally returns a
 * safe "blocked" result for ordinary phrases such as "liste minhas tarefas",
 * and the chat incorrectly turns them into desktop.action responses.
 */
export function shouldRouteToDesktop(command: string) {
  const text = command
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^[\s,]*(?:jarvis)[\s,]*/, "")
    .trim();
  const localVerb = /^(?:abra|abrir|abre|inicie|iniciar|execute|executar|mostre|mostrar|liste|listar|crie|criar|edite|editar|exclua|excluir|apague|apagar)\b/.test(text);
  const localTarget = /\b(?:arquivo|pasta|diretorio|aplicativo|programa|jogo|calculadora|calculator|notepad|bloco de notas|explorer|explorador|steam|rust|google|youtube|gmail|codex|documentos|downloads|desktop|area de trabalho|imagens|fotos|musicas|videos)\b/.test(text);
  return localVerb && localTarget;
}

/**
 * Passa somente comandos reconhecidos pelo companion nativo do Windows.
 * Em um navegador comum retorna null e a mensagem segue para o Brain remoto.
 */
export async function executeDesktopCommand(command: string): Promise<DesktopCommandResult | null> {
  const bridge = typeof window !== "undefined" ? window.jarvisDesktop : undefined;
  if (!bridge) return null;
  if (!shouldRouteToDesktop(command)) return null;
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

