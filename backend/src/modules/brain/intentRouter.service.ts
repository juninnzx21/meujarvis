import { agentForIntent } from "./agentRegistry.service.js";
import type { BrainIntent, IntentClassification } from "./brain.types.js";

const normalized = (text: string) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const personalProfilePattern = /o que (?:voce )?sabe (?:sobre|de) m(?:im|in)\b|quem sou eu\b|me descreva\b|meu perfil\b|o que tem salvo sobre mim\b|meus projetos\b|minha stack\b|minhas prioridades\b|minhas preferencias\b/;

export function isPersonalProfileQuery(text: string) {
  return personalProfilePattern.test(normalized(text));
}

function match(text: string, pattern: RegExp, intent: BrainIntent, confidence: number, domain: string, reason: string): IntentClassification | null {
  if (!pattern.test(text)) return null;
  return { intent, confidence, domain, agent: agentForIntent(intent), reason };
}

export class IntentRouterService {
  classify(message: string): IntentClassification {
    const text = normalized(message);
    const matches: Array<IntentClassification | null> = [
      match(text, /lembre que|guarde que|salve como memoria|atualize minha preferencia/, "memory.create", 0.88, "memoria", "memory write keyword"),
      match(text, personalProfilePattern, "memory.query", 0.9, "memoria", "personal profile keyword"),
      match(text, /crie uma tarefa|criar tarefa|me lembre de|criar lembrete/, "task.create", 0.9, "tarefas", "task creation keyword"),
      match(text, /liste (?:as )?minhas tarefas|listar (?:as )?minhas tarefas|minhas tarefas|quais tarefas tenho hoje|o que tenho para hoje|tarefas? (?:de )?hoje|tarefas? pendentes|tarefas? atrasadas|pendencias|pendências/, "task.query", 0.9, "tarefas", "task list keyword"),
      match(text, /resumo do dia|resumo diario|como esta meu dia|como está meu dia/, "daily.summary", 0.88, "organizacao", "daily summary keyword"),
      match(text, /status (?:da|do) (?:casa|home assistant)|como esta a casa|como está a casa|dispositivos da casa/, "home.action", 0.9, "casa inteligente", "home status keyword"),
      match(text, /\b(abra|abrir|iniciar|execute|executar|ligar|desligar|acender|apagar|aumentar|diminuir|silenciar|pausar|continuar|parar|proxima|anterior)\b.*\b(codex|steam|google|youtube|netflix|volume|pc|computador|luz|claro|tv|dispositivo)/, "home.action", 0.96, "casa inteligente", "explicit device command"),
      match(text, /status|saude|health|(?:esta|ta|ficou) (?:fora do ar|offline|online)|(?:meu )?servidor|vps|containers?|docker|como (?:esta|ta) (?:meu )?sistema|sistema (?:esta|ta) (?:funcionando|online|offline)/, "system.status", 0.92, "sistema", "status query"),
      match(text, /quanto entrou|quanto saiu|saldo|financ(?:eiro|eira)|situacao financeira|situacao do financeiro|lucro|categoria|duplicata|extrato|ofx|csv|pj do inter|dividas|compromissos financeiros|metas? de faturamento/, /extrato|ofx|csv|importar/.test(text) ? "finance.statement.import" : "finance.query", 0.9, "financeiro", "finance keyword"),
      match(text, /documento|arquivo|rag|pdf|resuma|quais documentos/, "document.query", 0.82, "documentos", "document keyword"),
      match(text, /codex|prompt|codigo|programa|debug|typescript|laravel|react|vue|node|php/, /prompt|codex/.test(text) ? "codex.prompt" : "code.help", 0.84, "programacao", "developer keyword"),
      match(text, /deploy|vps|docker|caddy|dns|directadmin|producao|backup|monitoramento/, "deploy.help", 0.84, "devops", "devops keyword"),
      match(text, /integracao|configurar|wizard|openai|gemini|home assistant/, "integration.configure", 0.75, "integracoes", "integration keyword"),
      match(text, /whatsapp|evolution|qr|webhook/, "whatsapp.configure", 0.88, "whatsapp", "whatsapp keyword"),
      match(text, /n8n|workflow|automacao|evento/, "n8n.workflow", 0.86, "n8n", "n8n keyword"),
      match(text, /luz|sensor|casa|fechadura|portao|alarme|climate|switch/, "home.action", 0.82, "casa inteligente", "home assistant keyword"),
      match(text, /proposta|cliente|vendas|saas|landing|precificacao|contrato/, "business.proposal", 0.82, "negocios", "business keyword"),
      match(text, /me ensine|plano de estudo|aprender|explica|como estudar/, "learning.plan", 0.86, "aprendizado", "learning keyword"),
      match(text, /isso esta errado|corrige isso|prefiro que|nao responda mais|salve isso como padrao/, "feedback.learning", 0.9, "feedback", "feedback keyword")
    ];
    return matches.find(Boolean) ?? { intent: "general.question", confidence: 0.55, domain: "geral", agent: "GeneralAssistantAgent", reason: "fallback local" };
  }
}

export const intentRouterService = new IntentRouterService();

