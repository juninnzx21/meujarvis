import { loadJarvisPermissions } from "./permissionsService";

export type DesktopCommandResult = {
  handled: boolean;
  message?: string;
  error?: string;
};

function looksLikeLocalCommand(command: string) {
  const normalized = command
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/[,!?;:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return /^(?:jarvis\s+)?(?:abra|abrir|abre|inicie|iniciar|execute|executar|mostre|mostrar|liste|listar|crie|criar|edite|editar|exclua|excluir|apague|apagar|remova|remover|delete)\b/.test(normalized);
}

/**
 * Passa somente comandos reconhecidos pelo companion nativo do Windows.
 * Em um navegador comum retorna null e a mensagem segue para o Brain remoto.
 */
export async function executeDesktopCommand(command: string): Promise<DesktopCommandResult | null> {
  const bridge = typeof window !== "undefined" ? window.jarvisDesktop : undefined;
  if (!bridge) return null;
  // Somente comandos que parecem pedir uma ação local devem abrir o aviso de
  // permissão. Perguntas normais continuam para o Brain remoto mesmo quando o
  // usuário ainda não autorizou o controle do PC.
  if (!loadJarvisPermissions().localControl && looksLikeLocalCommand(command)) {
    window.dispatchEvent(new Event("jarvis:permissions-needed"));
    return { handled: true, error: "Permita os comandos locais na tela de permissões do JARVIS antes de controlar este PC." };
  }
  if (!loadJarvisPermissions().localControl) return null;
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

