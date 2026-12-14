# Auditoria multiplataforma do JARVIS — 2026-10-14

## Escopo e fonte

Auditoria do checkout local `E:\jarvis-home-assistant`, dos fluxos de voz, companion Windows, PWA/Android, integrações Home Assistant e Waze, configuração Docker e health público da API. Os prompts anexados foram tratados como requisitos, não como evidência de que recursos estejam prontos. Nenhum segredo foi lido ou incluído neste relatório.

O diretório de trabalho não contém `.git`; não foi possível confirmar branch, commits, origem remota nem estado de publicação GitHub. Há um workflow em `.github/workflows/ci.yml`. Não foi feita alteração de banco, container, rede ou segredo durante a auditoria. Depois de testar a nova tela de navegação, apenas o frontend foi publicado; backend e bancos não foram reiniciados.

## Arquitetura observada

- Frontend React 18, TypeScript 5 e Vite 6; PWA servido pelo container `jarvis-frontend`.
- Backend Express 4, TypeScript, Prisma 5 e PostgreSQL 16. A configuração de ambiente valida `DATABASE_URL` e `JWT_SECRET` por Zod.
- Docker Compose contém PostgreSQL e backend do JARVIS, frontend, PostgreSQL do n8n e n8n. O backend participa da rede externa `homeassistant_private`; isso dá conectividade de rede, mas não autentica a instalação.
- Companion Windows existente usa Electron 44, com bridge local de superfície pequena e allowlist de ações do Windows. Há testes da política de comandos; não é um terminal remoto e não dá acesso irrestrito ao sistema.
- A interface móvel existente é PWA/web: usa reconhecimento de fala do navegador acionado pelo usuário e TTS do navegador/provedor configurado. Conversas passam por `/chat/send` ou `/voice/process`, conforme a tela.

## Estado e critérios

| Capacidade | Estado observado | Evidência e lacuna |
|---|---|---|
| Aplicação web/PWA | Implementada; smoke test online | Health público da API em 2026-10-14: app e banco `ok`; uptime e scheduler ativos. Isso não certifica cada rota ou integração. |
| Companion Windows | Implementado parcialmente e testado | Instalador x64 publicado e instalado. Ações locais usam regras restritas; testes automatizados não substituem login, microfone e operação em um usuário real. Instalador sem assinatura de código. |
| Voz | Parcial | Reconhecimento é iniciado por clique; não há wake word contínua. Provedores dependem de chave e suporte do navegador/dispositivo. Nenhum teste de microfone físico nesta auditoria. |
| Android nativo | Pendente | Há instruções PWA, mas não há módulo Android/Capacitor/Kotlin no projeto. Nesta máquina `java`, `gradle`, `adb`, `ANDROID_HOME` e `ANDROID_SDK_ROOT` não estão disponíveis; APK/AAB não podem ser gerados/testados localmente neste ambiente. |
| Pareamento de dispositivos | Pendente | Não foi encontrado protocolo de dispositivo com tokens individuais, expiração/rotação/revogação, heartbeat, fila/idempotência ou painel de dispositivos. O bridge Electron local não é esse protocolo. |
| Home Assistant | UI e serviço parcialmente implementados; integração não configurada | `/smart-home/setup` permite URL/token e o backend armazena token usando criptografia. O health público consultado informou `homeAssistantConfigured=false`. A resposta HTTP 200 previamente observada não comprova token, entidades nem execução de ações. |
| IA | Chaves presentes segundo health; conectividade não comprovada | Health indicou OpenAI/Gemini configurados. Isso significa configuração presente, não prova de chamada real, quota ou resposta bem-sucedida nesta auditoria. |
| n8n/Evolution/WhatsApp | Pendente de configuração real | Health indicou n8n e WhatsApp não configurados. Fluxos de WhatsApp existentes têm verificações, mas não há prova de entrega real ou pareamento atual. |
| Waze | Implementado e testado nesta etapa | Novo cartão na tela `JARVIS Mobile` abre busca de destino ou favoritos Casa/Trabalho por deep link oficial. Frases explícitas para casa/trabalho preparam uma confirmação visível antes de sair para o Waze; perguntas ambíguas seguem para a IA. O destino não é persistido pelo JARVIS. Favoritos devem existir no próprio Waze. |
| VPS e outros sistemas | Parcial | O stack do JARVIS tem endpoints de health/status e configuração de integrações. Não foi encontrado agente pareado com privilégio mínimo que opere os serviços da VPS a partir do LLM. Não foi autorizado nem executado comando de produção nesta auditoria. |

## Verificação online sem credenciais

Consulta somente leitura a `https://apijarvis.juninnzxtec.com.br/api/health` em 2026-10-14 às 19:05 UTC retornou `app=ok`, `database=ok`, scheduler habilitado/rodando sem erro recente, `homeAssistantConfigured=false`, `n8nConfigured=false` e `whatsappConfigured=false`. Os indicadores de OpenAI e Gemini vieram como configurados; não foi enviada chamada de teste aos provedores. A rota não expõe credenciais.

## Implementação incremental entregue

Foi acrescentado na tela `/mobile-assistant` um cartão de navegação: destino digitado e links para favoritos `home` e `work` do Waze. Usa `https://waze.com/ul`, monta query com `URLSearchParams`, limita entrada a 300 caracteres e abre a ligação somente após toque em botão. Frases muito explícitas como “Jarvis, trace o caminho para casa” exibem um botão de confirmação e não são enviadas à IA; perguntas gerais permanecem no fluxo normal. Não solicita coordenadas nem grava endereços. Os testes cobrem URL/codificação, vazio, favoritos e reconhecimento estrito das intenções.

O deep link permite que o sistema abra o app Waze em dispositivos móveis compatíveis ou a página Waze se não houver app; isso não equivale a validar localização GPS, cálculo final ou início de rota em telefone real. Favoritos dependem da conta Waze do usuário.

## Validação executada

- Frontend `npm run validate`: TypeScript aprovado, 31 testes aprovados e build aprovado. Vite ainda emite aviso de bundle principal acima de 500 kB.
- Companion Windows `npm run validate`: typecheck, build e 3 testes de política aprovados.
- Backend `npm run validate`: Prisma Client gerado e typechecks principal/seed aprovados; suíte de testes não inicia neste checkout porque faltam `DATABASE_URL` e `JWT_SECRET`. O build TypeScript foi executado separadamente e passou. Não foi importado `.env` de produção para contornar o bloqueio dos testes.
- Android: build indisponível pelo toolchain ausente descrito acima.
- Produção: frontend alterado foi recriado separadamente após os testes; smoke tests de `/mobile-assistant`, `/install`, `/computer` e `/downloads/JARVIS-Desktop-Setup-x64.exe` responderam HTTP 200. O bundle publicado contém a UI Waze e os deep links. Os containers backend, bancos e n8n não foram reiniciados. O instalador existente e seu SHA-256 foram preservados.

## Plano por fases e aceite

1. **Concluir base de auditoria** — resolvido neste documento; para backend, disponibilizar configuração de teste local segura e executar suíte sem usar segredos de produção.
2. **Protocolo de dispositivos** — definir API versionada, cadastro/pareamento com código de curta duração, tokens por dispositivo revogáveis, heartbeat, idempotência, expiração e auditoria; revisar ameaças e testar replay, revogação e isolamento antes de parear agentes.
3. **Android nativo** — instalar toolchain em ambiente de build controlado ou criar pipeline CI; implementar primeiro cliente autenticado e permissões explícitas, produzir APK/AAB assinados com segredo de assinatura fora do repositório. Não afirmar elegibilidade como assistente padrão ou wake word em background sem validação da versão Android.
4. **Windows** — validar manualmente login, permissões de microfone, ações confirmadas e cancelamento. Depois planejar overlay opcional, autostart opt-in e atualizações assinadas; obter certificado de assinatura antes de tratar a distribuição como confiável.
5. **Home Assistant e Waze** — configurar token proprietário do HA e testar autenticação, descoberta de entidades, consulta e ação não sensível; depois validar rota Waze em Android com app instalado/ausente e favoritos cadastrados.
6. **VPS/WhatsApp e sistemas** — criar ferramentas explícitas de menor privilégio com aprovação/auditoria e testar Evolution/n8n após pareamento real; não expor socket Docker ou SSH root ao modelo.
7. **Entrega** — recuperar checkout Git/remoto para mudanças rastreáveis, CI Android e releases assinadas; executar testes E2E em dispositivos reais. Manter rollback do frontend em imagem Docker anterior.

## Riscos e pendências

- Sem Android SDK/Java não há APK/AAB validado. O PWA permanece alternativa funcional.
- Backend sem ambiente de teste impede validar a suíte completa local. Não usar credenciais de produção como workaround.
- Não houve validação manual de microfone, GPS/Waze, ação Home Assistant autenticada, chamada real de IA ou entrega WhatsApp nesta etapa.
- A ausência de `.git` impede criar commit, identificar remoto confiável e garantir sincronização com GitHub; o workflow existente não substitui esse estado de versionamento.
- O instalador Windows atual não tem assinatura digital; SmartScreen pode alertar.

