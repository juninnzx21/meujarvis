# Arquitetura

## Visao geral

O sistema e dividido em frontend React/Vite e backend Express/TypeScript. O backend expoe API REST em `/api`, usa Prisma para persistencia em PostgreSQL e centraliza integracoes em servicos isolados.

## Mobile/PWA

O frontend tambem opera como PWA instalavel:

- `public/manifest.webmanifest`: nome, tema, orientacao portrait, icones e shortcuts.
- `public/sw.js`: service worker manual para cache seguro de assets estaticos.
- `public/offline.html`: fallback offline simples.
- `src/pwa/registerServiceWorker.ts`: registro progressivo do service worker fora do modo dev.
- `src/components/PwaInstallPrompt.tsx`: prompt de instalacao quando o navegador permite.
- `src/pages/MobileAssistant/MobileAssistantPage.tsx`: experiencia mobile focada em voz, texto rapido e atalhos.

O service worker nao cacheia `/api/*`, requisicoes com Authorization, cookies ou metodos diferentes de GET. O microfone e acionado somente por interacao explicita do usuario.

## Backend

- `src/app.ts`: Express, middlewares globais, rotas e erro global.
- `src/modules/*`: rotas por dominio.
- `src/services/*`: orquestracao, integracoes externas, memoria, health, logs e tool registry.
- `src/prisma/client.ts`: Prisma Client compartilhado.
- `src/middlewares/*`: auth JWT, validacao Zod, rate limit, seguranca e erros.

## Frontend

- `src/pages/*`: telas principais.
- `src/layouts`: layout autenticado com sidebar/header.
- `src/components`: componentes reutilizaveis.
- `src/services/api.ts`: cliente Axios.
- `src/contexts`: estado de autenticacao.

## Fluxo de chat

1. Frontend envia `POST /api/chat/send` com `content`.
2. Backend cria ou reutiliza uma conversa.
3. Mensagem do usuario e salva.
4. `AiOrchestratorService` detecta intencao por regras.
5. Acoes seguras podem executar diretamente.
6. Acoes sensiveis retornam confirmacao exigida.
7. Resposta do assistente e salva.

Chat, voz, mobile e WhatsApp fornecem ao Brain as últimas mensagens da conversa persistida. O Brain limita o histórico a 8 mensagens e 3.000 caracteres por mensagem, preservando contexto sem deixar a solicitação crescer sem limite. A busca web também recebe esse histórico, inclusive em acompanhamentos curtos; consultas financeiras e de status continuam usando suas ferramentas locais.

Tambem existe `/api/chat/stream`, que retorna eventos SSE com fallback de streaming. A estrutura esta pronta para streaming token a token futuro.

## Orquestracao de IA e tools

`intentDetectorService` classifica intencoes como chat normal, memoria, tarefa, health, n8n, WhatsApp e Home Assistant. `toolRegistryService` descreve tools com nivel de seguranca (`safe`, `confirmation_required`, `forbidden`) para evoluir para function calling real sem abrir brecha para acoes perigosas.

No Brain, intenções `memory.create` e `task.create` somente preparam uma proposta e retornam `needsConfirmation`; nenhuma escrita é feita durante a interpretação. A rota autenticada `/api/brain/execute-draft` valida a estrutura do pedido e permanece deliberadamente sem executor até haver autorização vinculada ao usuário, alvo imutável, expiração e uso único. Login do JARVIS continua baseado em senha e JWT, sem MFA ou revogação individual de sessões nesta versão; a tela pública não pré-carrega nem revela credenciais demo.

## OpenAI

`openAiService` usa OpenAI quando `OPENAI_API_KEY` existe. Se a API falhar por quota, rede ou credencial, o backend registra log e retorna fallback local seguro, sem derrubar chat ou voz.
O health full expoe somente status operacional e modelo, nunca a chave.

## Gemini fallback

`geminiService` e acionado automaticamente quando OpenAI esta sem chave ou falha. A ordem e: OpenAI, Gemini, fallback local seguro. O frontend recebe apenas status e modelo, nunca a API key.

## Memoria

`memorySearchService` faz busca relevante por termos normalizados e tags. Pgvector esta planejado para memoria semantica futura sem ser dependencia obrigatoria da versao atual.

## Voz

A pagina Voz usa Web Speech API quando disponivel, envia transcricao para `POST /api/voice/process`, le resposta com `SpeechSynthesis`, mostra historico e aviso de privacidade. Cada turno é persistido e reutiliza a conversa autorizada do usuário. A opcao visivel de conversa com consentimento reativa o microfone depois da resposta falada; sem essa opcao, cada captura exige clique. Wake word "Ei Jarvis" fica apenas planejada.

## Integracoes

- n8n: `N8nService` envia payload para `N8N_WEBHOOK_URL`; sem URL retorna `not_configured`.
- n8n teste: `POST /api/n8n/test` envia payload seguro e grava logs redigidos.
- WhatsApp: `WhatsAppService` usa Evolution API, exige confirmacao para envio, valida telefone e nao faz disparo em massa.
- WhatsApp webhook: auto reply ignora mensagens do proprio JARVIS e grupos para reduzir risco de loop.
- Mensagens de relatório são formatadas por tipo, com resumo, alertas e próximos passos; o texto enviado não inclui conteúdo bruto de tarefas, credenciais ou payloads.
- Relatorios WhatsApp: `POST /api/reports/:kind/whatsapp` exige `confirmed=true`, usa o ultimo inbound do proprio usuario como destino quando nenhum telefone e informado e envia somente um resumo redigido. Pedidos com `ei jarvis` no webhook seguem o mesmo caminho automaticamente.
- Evolution manager: `modules/whatsapp/evolutionManagerService.ts` gerencia conexao pelo painel, normaliza QR Code/pairing code, normaliza estado de conexao, tenta endpoints alternativos da Evolution e retorna `manual_action_required` quando a versao nao suportar automacao.
- WhatsApp QR flow: `/api/whatsapp/evolution/*` expoe rotas admin protegidas para status, instancia, QR, polling de conexao, logout/restart, reset seguro e configuracao de webhook sem retornar API key real.
- Reset Evolution: o reset de instancia exige confirmacao textual `RESETAR EVOLUTION`, tenta logout/delete por endpoints conhecidos e retorna `manual_action_required` quando a versao da Evolution nao permite automacao.
- Controle Financeiro: `FinanceIntegrationService` guarda URL/token por usuario em `Setting`, retorna token apenas mascarado, testa `/api/v1/me`, consulta `/api/v1/summary/month` e cria lancamentos em `/api/v1/transactions`.
- Controle Financeiro via WhatsApp: antes do orquestrador geral, o webhook tenta interpretar mensagens financeiras com entrada/saida e valor; se reconhecer, registra no sistema externo ou pede complemento sem expor segredo.
- Home Assistant: `HomeAssistantService` lista somente entidades autorizadas pelo usuario, permite descoberta separada, chama servicos com verificacao de propriedade e conversa via comandos mapeados; dominios sensiveis exigem confirmacao.
- Escopo por usuario: `HomeAssistantDevice` relaciona cada entidade ao usuario autenticado. O JARVIS nao aciona entidade sem registro ativo para aquele usuario e nunca usa configuracao de outro usuario.
- Vinculo Home Assistant: `/smart-home/setup` guia a criação do Long-Lived Access Token, salva URL/token pela configuração protegida de integração, testa `/api/` e consulta `/api/states` somente para descoberta. A tela não executa serviços durante o pareamento.
- Home Assistant sensivel: `lock`, `alarm_control_panel`, `cover`, garagem, portao, abrir/destravar e termos similares exigem confirmacao.

## Seguranca

- JWT protege rotas privadas.
- Senhas usam bcrypt.
- Zod valida entradas.
- Helmet, CORS e rate limit protegem a API.
- Logger redige senha, hash, token, authorization, cookies e API keys.
- `writeSystemLog` tambem redige metadata antes de persistir no banco.
- Middleware global nao vaza stack em producao.
- Shell arbitrario, acoes destrutivas, spam e dispositivos criticos sem confirmacao sao bloqueados.
- No companion Windows, o JWT da sessão é criptografado com `safeStorage`/DPAPI e acessado pelo renderer somente via IPC com validação de origem. Logout e tokens expirados removem o arquivo protegido; o renderer não persiste credenciais em texto claro como mecanismo de restauração.

## Banco de dados

Modelos Prisma: User, Conversation, Message, Memory, Task, Automation, AutomationLog, SystemLog, Setting, HomeAssistantDevice e WhatsAppMessage.

## Testes

- Backend: Vitest + Supertest cobre auth, health, chat, memoria, tarefas, automacoes, logs e fallbacks.
- Frontend: Vitest + Testing Library cobre componentes e base visual reutilizavel.

## Operacao local

Scripts PowerShell na raiz controlam ciclo local:

- `start-jarvis.ps1`: sobe PostgreSQL, aplica migrations deploy e inicia backend/frontend.
- `stop-jarvis.ps1`: encerra processos Node do projeto.
- `status-jarvis.ps1`: mostra containers, portas, health e frontend.
- `backup-jarvis.ps1`: gera `pg_dump` no diretorio `backups`.
- `restore-jarvis.ps1`: restaura backup apos confirmacao manual `RESTORE`.
- `validate-jarvis.ps1`: roda auditoria local completa.

## Observabilidade

`GET /api/health/full` retorna uptime, status do banco, status OpenAI/Gemini/n8n/WhatsApp/Home Assistant, contagem de logs e ultimas falhas. A tela `/status` consome esses dados sem expor segredos.

`GET /api/logs` retorna a linha do tempo operacional autenticada com filtros por nivel, modulo, periodo e busca. Administradores conseguem enxergar logs globais e por usuario; usuarios comuns ficam restritos aos seus registros. `GET /api/logs/summary` alimenta o painel `/logs` com totais por nivel, modulos mais ativos e ultimos pontos de atencao.

O webhook do WhatsApp grava eventos operacionais redigidos em `SystemLog`: recebimento, ignorado por falta de `ei jarvis`, `fromMe`, grupo, processamento, previa de extrato e resposta automatica desativada. Isso permite diagnosticar se a Evolution chamou a API sem expor telefone completo, payload bruto, token ou conteudo sensivel.

## Base de conhecimento pessoal

A base pessoal do JARVIS fica em `backend/prisma/personal-profile/profile-data.ts` e e importada por `backend/prisma/seed-personal-profile.ts`. O importador grava 47 memorias em `Memory` de forma idempotente usando `userId + title + type`, reconhece aliases de titulos antigos, atualiza o conteudo canonico, remove duplicatas equivalentes, bloqueia padroes sensiveis e registra `SystemLog` sem imprimir segredos. O backend nao importa esses arquivos em runtime de producao; nesta fase o uso oficial e via script `npm run seed:personal`.

As memorias cobrem identidade, stack, preferencias de resposta, validacao, prompts Codex, infraestrutura, JARVIS, n8n, WhatsApp/Evolution, financeiro, PWA/mobile, projetos comerciais, deploy e prioridades futuras. O chat consulta memorias relevantes pelo `aiOrchestratorService` antes de montar a resposta.

## Fase 5

- `commands`: central declarativa de comandos com safety e execucao auditada.
- `routines`: rotinas persistidas com `Routine` e `RoutineRun`.
- `reports`: relatorios de resumo diario, tarefas, sistema e atividade.
- `notifications`: notificacoes internas por usuario com leitura individual ou em massa.
- `tasks`: campo `reminderAt` e filtros para vencidas/hoje.
- `whatsapp`: comandos de IA preparam mensagem e exigem confirmacao antes de envio.
- `n8n`: templates padronizados para eventos operacionais.

## Fase 6

- `SchedulerService` inicializa com o backend quando `SCHEDULER_ENABLED=true`.
- Intervalo configuravel por `SCHEDULER_INTERVAL_SECONDS`.
- Rotinas agendadas usam `Routine.triggerType=schedule`, `Routine.config.schedule` e `Routine.lastRunAt`.
- Lembretes usam `Task.reminderAt` e `Task.reminderSentAt`.
- Alertas de vencimento usam `Task.dueDate` e `Task.overdueNotifiedAt`.
- Cada execucao segura cria `RoutineRun`, `SystemLog` e `Notification`.
- O scheduler bloqueia WhatsApp direto, Home Assistant sensivel, shell, envio em massa e acoes destrutivas.
- `/api/health/full` inclui status do scheduler para a tela `/status` e scripts operacionais.

## Fase 7 - Financeiro inteligente

- `financeLedgerService`: contas bancarias, categorias, regras, lancamentos, saldos, duplicatas e relatorios.
- `statementImportService`: upload seguro, armazenamento temporario em `backend/storage/imports`, parser CSV/OFX/TXT e revisao obrigatoria.
- `financialAssistantService`: fluxo multi-etapa para lancamentos financeiros via chat, com coleta de dados faltantes e confirmacao antes de salvar.
- `financialPlanningService`: obrigações e snapshots financeiros importados de conversas, com `sourceKey` idempotente e sem alterar transações confirmadas.
- Modelos Prisma: `BankAccount`, `FinancialCategory`, `FinancialTransaction`, `StatementImport`, `StatementImportRow`, `FinancialRule`, `AssistantDraftAction`, `FinancialObligation` e `FinancialPlanSnapshot`.
- Frontend: `/finance`, `/finance/accounts`, `/finance/transactions`, `/finance/categories`, `/finance/import`, `/finance/import/:id/review` e `/finance/reports`.
- Segurança: extratos nao sao versionados, nao sao enviados para IA externa por padrao, logs recebem apenas metadados resumidos/redigidos e nenhuma importacao grava transacoes sem aprovacao.

## Hardening Fase 7

- `encryptionService`: criptografia AES-256-GCM para segredos salvos em `Setting`.
- Compatibilidade com legado: valores antigos em texto puro sao descriptografados como texto normal e passam a ser criptografados no proximo save.
- `ALLOW_DEMO_LOGIN=false`: bloqueia o usuario demo `admin@jarvis.local` em producao.
- `create:admin`: script operacional para criar/atualizar admin real sem registrar senha.
- `GET /api/health/public`: endpoint minimo para monitor externo sem detalhes sensiveis.
- API publica oficial: `https://apijarvis.juninnzxtec.com.br/api`.
## Importacao bancaria por WhatsApp

O fluxo financeiro usa parsers locais dedicados para OFX e CSV do Banco Inter PJ:

1. Evolution API envia o webhook para `POST /api/whatsapp/webhook`.
2. O backend detecta anexos `.ofx`, `.csv` ou `.txt`.
3. A midia e baixada em memoria e salva em `backend/storage/imports/whatsapp`, pasta ignorada pelo Git.
4. `statementImportService` chama `parseStatementContent`.
5. OFX e priorizado por conter `FITID`, `DTPOSTED`, `TRNAMT`, `TRNTYPE`, `MEMO`, conta e saldo.
6. CSV do Inter e lido a partir do cabecalho `Data Lancamento;Historico;Descricao;Valor;Saldo`.
7. O sistema cria `StatementImport` e `StatementImportRow`.
8. Duplicatas usam `FITID` ou hash deterministico.
9. A tela `/finance/import/:id/review` exibe resumo e exige aprovacao antes de criar `FinancialTransaction`.

O extrato bruto nunca deve ser enviado para OpenAI/Gemini sem consentimento explicito.

## Fase 10 - Plataforma 100000

- `n8n` local/producao: `docker-compose.yml` inclui `n8n`, `n8n-postgres` e volumes persistentes, com portas presas em `127.0.0.1` e variaveis obrigatorias em `.env.example`.
- Workflows n8n: a pasta `n8n/workflows/` contem templates importaveis para alertas, tarefas, backups, financeiro, WhatsApp, health monitor e Evolution API, sem credenciais reais.
- EventBus interno: `EventBusService` registra eventos em `IntegrationEvent`, cria `SystemLog`, pode criar `Notification` e tenta disparar n8n sem quebrar o JARVIS quando a integracao esta indisponivel.
- Memoria semantica preparada: `MemoryEmbedding` e `embeddingService` usam embedding local deterministico por padrao e mantem fallback textual.
- RAG/documentos: modulo `/api/documents` aceita upload seguro, cria `Document`/`DocumentChunk`, busca em conteudo redigido e mantem arquivos em `backend/storage/documents`, ignorado pelo Git.
- Frontend: novas telas/atalhos para `Documentos`, melhorias em `/n8n` e `/mobile-assistant`.
- Monitoramento: `/api/health/public` permanece como endpoint publico minimo; `jarvis-health-monitor.json` prepara monitoramento via n8n.
- Seguranca: segredos continuam em `Setting` criptografado, arquivos sensiveis ficam fora do Git, PWA nao cacheia API e WhatsApp continua exigindo `ei jarvis`.

Ressalvas tecnicas da Fase 10: pgvector real, embeddings externos, deploy do subdominio `n8njarvis`, credenciais reais do n8n/Evolution/Home Assistant, E2E Playwright completo e backup offsite automatizado ainda dependem de configuracao operacional segura.

## Central de Integracoes

`IntegrationConfigService` centraliza status, configuracao segura, testes, bootstrap, logs e eventos das integracoes. A rota `/api/integrations` agrega n8n, WhatsApp/Evolution, Home Assistant, Financeiro, Monitoramento, Backup, OpenAI, Gemini e URLs publicas.

Credenciais sensiveis sao persistidas em `Setting` usando AES-256-GCM via `encryptSettingValue` e sao expostas ao frontend apenas como `configured` e mascara. O painel usa `/integrations`, `/settings/integrations`, `/integrations/setup-wizard` e `/integrations/events`.

OpenAI e Gemini tambem podem ser configurados por usuario em `/settings/integrations`. `aiProviderConfigService` le as chaves criptografadas e modelos da tabela `Setting`; `openAiService` e `geminiService` recebem o ID da conta nas chamadas de chat e Brain. Variaveis de ambiente continuam como fallback para compatibilidade. `ai_primary_provider` guarda `auto`, `openai` ou `gemini`; `auto` preserva OpenAI primeiro e Gemini como reserva. A rota administrativa autenticada `GET /api/integrations/models/:provider` consulta os modelos disponiveis para a chave, filtra OpenAI para IDs de modelos conversacionais e Gemini para modelos com `generateContent`. A escolha usa o provedor selecionado primeiro, tenta o outro quando configurado e termina no fallback local. O frontend recebe apenas status, origem e nomes de modelo; nunca recebe chaves.

## Assistente Universal de Configuracao

`IntegrationSetupService` alimenta `/api/integrations/setup/*`, `/integrations/setup-wizard` e `/integrations/setup-summary`. O servico padroniza provider, status, campos mascarados, URLs publicas, acoes disponiveis e checklist manual para API publica, IA, n8n, WhatsApp/Evolution, Home Assistant, financeiro, documentos/RAG, monitoramento, backup, mobile/PWA e seguranca.

O Controle Financeiro externo e vinculado por `POST /api/finance/auth/login`; se a API exigir 2FA, o frontend guarda apenas o desafio temporario em memoria e confirma por `POST /api/finance/auth/challenge`. O backend troca as credenciais por token, armazena somente o token criptografado em `Setting` e nunca devolve o token. `/api/finance/test-connection` valida a sessao consultando `/api/v1/me`. A senha e o codigo TOTP nao sao persistidos nem registrados em logs.

## Fase 14 - JARVIS Super Intelligence Core

O JARVIS agora possui um Brain interno em `/api/brain/*` e painel em `/brain`, com agentes especialistas, roteador de intencoes, ferramentas internas seguras, contexto por memorias/documentos/financeiro/status, feedback/aprendizado e verificador de resposta. O Brain nao treina modelo do zero; ele orquestra OpenAI/Gemini/fallback local com limites de seguranca.

Rotas principais: `/brain`, `/brain/agents`, `/brain/tools`, `/brain/memory`, `/brain/feedback`. Chat e voz usam o Brain mantendo compatibilidade. WhatsApp continua exigindo `ei jarvis` e OFX/CSV continuam exigindo revisao.

## Fase 3.0 - operacao real

A arquitetura de producao fica dividida em:

- Frontend estatico na Fabweb/DirectAdmin em `jarvis.juninnzxtec.com.br`.
- API oficial em `apijarvis.juninnzxtec.com.br/api`.
- n8n via Docker/Caddy em `n8njarvis.juninnzxtec.com.br`, proxy para `127.0.0.1:15678`.
- PostgreSQL local da aplicacao em porta interna.
- n8n-postgres separado em porta interna.
- Integracoes reais configuradas pela Central, com segredos criptografados em `Setting` ou `.env`.

Deploy remoto, monitoramento externo, Evolution API, Home Assistant e backup offsite permanecem etapas operacionais com `manual_action_required` enquanto nao houver credenciais reais seguras.

## Pesquisa web do JARVIS

O Brain aciona Google Search Grounding do Gemini para perguntas de conhecimento e pedidos de informação atual. A busca ocorre no backend, usa a chave Gemini já configurada e devolve URLs e títulos associados à resposta para exibição nos clientes web e WhatsApp. Resultados externos são tratados como dados não confiáveis; segredos e credenciais não são encaminhados à busca. Se o grounding falhar, a resposta segue pelo provedor normal e não é apresentada como pesquisada. O recurso pode consumir quota/cobrança da conta Gemini.
# Síntese de voz (TTS)

As credenciais Speechma, ElevenLabs e Fish Audio ficam em `Setting` criptografadas por `encryptSettingValue`; o endpoint de status retorna apenas indicador e chave mascarada. Em modo automático, `ttsService` consulta as cotas ao solicitar fala e tenta os provedores configurados pela preferência salva, pulando contas sem saldo/cota. A consulta manual `/api/integrations/tts/quotas` mostra somente uso e disponibilidade, sem credenciais. O frontend envia texto autenticado para `/api/voice/speech`, recebe áudio sem cache e reproduz localmente; a resposta inclui o nome do provedor que sintetizou. Se nenhum serviço remoto funcionar, o sistema não muda silenciosamente para uma voz aleatória do navegador. O administrador pode selecionar um provedor fixo ou explicitamente escolher a voz local em `/settings/integrations`.

## Instalacao e assistente flutuante

`/install` apresenta a instalacao do PWA em Android/iOS e distribui o companion nativo x64 para Windows; o PWA continua instalavel por Chrome/Edge no desktop. O componente `JarvisFloatingAssistant` pertence ao `AppLayout`, usa `/voice/process` e `speakJarvis`, e so inicia captura depois de ativacao manual. O modo conversa e visivel e para quando o painel fecha ou a aba fica oculta.

## Companion local do Windows

`desktop/` e um shell Electron para Windows que abre apenas o dominio oficial do JARVIS em HTTPS. O renderer tem `nodeIntegration=false`, `contextIsolation=true`, sandbox, navegacao restrita e acesso IPC verificado pela origem; o preload expoe apenas comandos locais tipados, abertura da janela e autorizacao temporaria do microfone. `commandPolicy.ts` aceita uma gramatica curta e fechada. O processo principal mapeia somente apps internos, atalhos exatos do menu Iniciar e pastas pessoais conhecidas; leitura de nomes de arquivos aparece apenas em dialogo nativo local. Criacoes, abertura de atalhos/documentos e exclusoes pedem confirmacao; exclusoes usam a Lixeira. O companion nao expoe shell, terminal, caminhos arbitrarios ou permissoes administrativas. Hotword sempre ativa nao existe: `Ctrl+Shift+J` abre a janela, e voz exige clique explicito que libera audio por 60 segundos para o dominio confiavel.

O painel flutuante possui modo imersivo com Fullscreen API e fallback visual em janela, HUD responsivo e saida por `Esc`. A tela cheia e da janela JARVIS, nao uma sobreposicao sobre outros jogos.

## Versao da aplicacao

Desde 2026-10-14, os pacotes frontend, backend e desktop usam a versao de release `2.0.0`; o manifesto PWA, os titulos web e a janela Electron exibem JARVIS 2.0. A versao publicada na Central de Downloads e mantida separada dos artefatos locais para nao afirmar que uma release nao publicada esta disponivel.
# Auditoria de dispositivos e navegação — 2026-10-14

O estado implementado e as lacunas de pareamento autenticado, Android nativo, Home Assistant e Waze estão em [PROJECT_AUDIT_MULTIPLATFORM.md](PROJECT_AUDIT_MULTIPLATFORM.md). A navegação Waze do PWA usa deep links oficiais sem armazenar destino no backend. O bridge Electron continua local; ainda não há protocolo de agente remoto/dispositivo no backend.
# Central de Downloads — 2026-10-14

`/downloads` é um catálogo frontend autenticado da release Windows validada e do PWA Android. Não há persistência ou API administrativa de releases; novos arquivos não podem ser publicados pelo painel. A assinatura é exibida como ausente. QR code é gerado no cliente para a página oficial `/install`. Envio por e-mail/WhatsApp e atualização automática ainda não fazem parte do fluxo. Manual em [DOWNLOADS_CENTER_GUIDE.md](DOWNLOADS_CENTER_GUIDE.md).

### Abertura de aplicativos e jogos

`parseLocalCommand` continua usando uma gramática local fechada. `findStartMenuShortcut` consolida atalhos com o mesmo alvo/argumentos para evitar falsos conflitos entre atalhos do usuário e globais. Rust é a única integração de jogo dedicada: o processo principal encontra o Steam via atalho confiável, verifica `appmanifest_252490.acf` e `RustClient.exe` nas bibliotecas em `libraryfolders.vdf`, solicita confirmação nativa e chama `steam.exe -applaunch 252490` com `shell: false`. O navegador/PWA não tem essa permissão local.
## Distribuicao multiplataforma — 2026-10-14

- Windows: companion Electron x64, instalador NSIS por usuário, autenticado pelo site JARVIS. A janela abre o origin HTTPS remoto e exige internet.
- Android: aplicativo TWA com package `br.com.juninnzxtec.jarvis.twa`, versão 2.0.0, Android mínimo 24 e target 36. O conteúdo é servido pelo mesmo site; a chave de upload fica local e fora do Git.
- A associação TWA é servida por `frontend/public/.well-known/assetlinks.json`; a produção ainda precisa publicar esse recurso e incluir a impressão digital da chave App Signing do Google Play.
- A publicação em Microsoft Store/Play Console depende da conta do publicador, identidade reservada, ficha da loja, declarações legais e certificação da loja.

## CI multiplataforma — 2026-10-14

O workflow `.github/workflows/ci.yml` valida web/API e, por commit em `main` ou pull request, também compila o companion Windows e um APK Android de validação. Os artefatos de web, Windows e APK ficam anexados à execução do commit por 30 dias. O APK de CI é de teste, não um pacote de Play Store. O deploy VPS e upload às lojas dependem de repositório remoto, credenciais/identidades e configuração de release ainda ausentes neste checkout; ver `CI_CD_GUIDE.md`.

Web, Windows e TWA Android carregam a interface do domínio JARVIS. Uma publicação do frontend/API na VPS propaga as mudanças web para esses clientes ao recarregar. Alterações no companion nativo ou no wrapper Android requerem uma nova release e aprovação/distribuição pelas respectivas lojas.

## IA local híbrida (2026-10-14)

O roteador central `openAiService.complete()` agora tenta Ollama primeiro no modo `auto`, seguido de OpenAI e Gemini. A preferência explícita Ollama também mantém os dois provedores cloud como fallback. `ollamaService` usa `/api/tags` para verificar/listar modelos e `/api/chat` sem streaming, contexto limitado a 4096, timeout de 90 s e descarrega o modelo após 30 s sem atividade. A configuração por usuário/admin fica na tabela `Setting`; somente status e URL privada aparecem no frontend. O backend aceita `localhost`, o nome interno Compose `ollama`, loopback, RFC1918 e Tailscale CGNAT; exige URL raiz e bloqueia redirects. Nunca exponha a porta 11434 à internet, pois Ollama não autentica chamadas. A instalação na VPS está suspensa enquanto a memória disponível continuar em 3,4 GiB e o swap em uso; ver `LOCAL_AI_AUDIT.md`.

### TTS Fish Audio com referência de voz
O serviço `ttsService` armazena a chave Fish Audio criptografada e o ID da voz. O endpoint administrativo `/api/integrations/tts/fish-audio/clone` recebe somente áudio MP3 (limite de 8 MB), valida o cabeçalho, envia a amostra ao endpoint oficial `/model` com visibilidade privada e grava o ID retornado. A síntese usa `/v1/tts` com `reference_id`; o MP3 não é salvo em disco nem em logs.

## WhatsApp/Evolution — operação consolidada — 2026-12-14

O backend mantém as duas chaves lógicas (`whatsapp` e `evolution`) por compatibilidade de API, mas a interface apresenta uma única configuração para evitar duplicidade. O JARVIS conversa com a instância própria `Geraldo Júnior`; `meta-locadora` não é usada pelo JARVIS. O webhook público permanece `https://apijarvis.juninnzxtec.com.br/api/whatsapp/webhook`. A URL de serviço usada pelo backend fica em rede Docker privada entre JARVIS e Evolution; nenhum segredo é devolvido ao frontend.

A Central de Integrações também oferece um diagnóstico seguro agregado. Os testes são somente de saúde/conectividade e não executam comandos domésticos sensíveis nem enviam mensagens reais.

## Acompanhamento operacional da Central — 2026-12-14

`IntegrationsPage` combina `/integrations/status` e `/health/full` para exibir a última leitura, backend, scheduler e pendências manuais. A leitura é repetida a cada 60 segundos e pode ser disparada pelo administrador. Essa camada é somente observabilidade: não liga scheduler, não altera configurações e não envia WhatsApp automaticamente.

O histórico visual mantém no máximo cinco snapshots no `localStorage` do navegador. Cada snapshot guarda somente timestamp e status por provedor, sem mensagens de erro, URLs privadas, tokens ou payloads.

Os cartões de integração derivam um próximo passo seguro por provedor. A repetição individual reutiliza `POST /integrations/test/:provider` e permanece limitada a conectividade/saúde.

O diagnóstico agregado usa `POST /integrations/audit/safe`. O serviço executa `api_public`, `monitoring`, `n8n`, `whatsapp` e `home_assistant` em paralelo, captura falhas por provedor e aplica `assertNoSecretInResponse`; a resposta não contém mensagens externas nem credenciais.

O frontend apresenta somente `checkedAt`, `httpStatus` e `durationMs` desses resultados, mantendo o conteúdo das respostas fora da interface.

`POST /integrations/audit/safe` possui rate limit próprio de três chamadas por minuto, além do limite global da API, porque cada execução consulta múltiplos serviços.

O status agregado é derivado dos cinco resultados: somente `success`, `configured` ou `ok` em todos os itens produz `success`; qualquer outro estado produz `degraded`.

`whatsappService` e `evolutionManagerService` aplicam uma guarda de instância antes de salvar configuração, gerar QR, consultar estado, configurar webhook, reiniciar, remover ou enviar mensagens. `meta-locadora` nunca é controlada pelo JARVIS.

`WhatsAppPage` replica a guarda no cliente para evitar cliques acidentais; a proteção real continua no backend e não depende do navegador.

`StatusPill` traduz `forbidden_instance` para o estado visual `bloqueado`, evitando que a política de isolamento pareça uma falha de conectividade.

`DashboardPage` deriva uma lista de atenção a partir de `/health/full`; são links de navegação, não ações automáticas, e o estado inicial não gera falsos alertas enquanto a telemetria carrega.

O carregamento do Dashboard é reutilizado para a primeira leitura, atualização manual e intervalo de 60 segundos; contagens e health são substituídos juntos para evitar uma visão parcialmente antiga.

`StatusPage` consulta `/health/full` no mesmo intervalo de 60 segundos, expõe o horário da leitura e mantém o estado de scheduler como `loading` até receber telemetria.

`DashboardPage` usa `/integrations/status` para os cartões e alertas por usuário, mantendo `/health/full` para banco, scheduler e uptime. Os dois contratos são combinados sem expor credenciais.

`ContextBuilderService` serializa valores estruturados com `JSON.stringify(redactSensitive(...))` antes de montar excerpts do Brain; fontes de feedback e integrações continuam limitadas ao tamanho seguro.

`desktop/src/main.ts` configura o login automático do companion no Windows com `app.setLoginItemSettings`, passando `--jarvis-start-hidden` para iniciar apenas na bandeja. A janela só é exibida por interação do usuário, pelo ícone da bandeja ou por `Ctrl+Shift+J`; nenhum shell arbitrário é executado. O preload mantém `contextIsolation` e `nodeIntegration` desativado; `sandbox` fica desativado somente para permitir que o `contextBridge` funcione no pacote NSIS instalado em disco alternativo.

O mesmo módulo cria uma janela transparente, sem moldura e sempre no topo para o botão flutuante do canto inferior direito. Essa janela só expõe `showAssistant` ao próprio `webContents` e não possui acesso a comandos locais ou microfone.

O companion empacota `frontend/dist` em `renderer-dist` e serve essa cópia por uma porta HTTP local em `127.0.0.1`, evitando que a interface principal seja um webview do domínio público. O renderer identifica o bridge nativo e usa a API oficial HTTPS. `trustedSender` aceita somente a origem local criada pelo próprio processo ou o domínio oficial; a permissão de mídia continua restrita a áudio e a uma autorização temporária disparada pelo usuário.

## Dívidas recebidas pelo WhatsApp

O `financeIntegrationService` identifica pedidos de dívida antes do parser de entradas e saídas. O planejamento nativo agora aceita obrigações em `FinancialObligation` e snapshots em `FinancialPlanSnapshot` pela rota autenticada `POST /api/finance/planning/import-chat`; o JARVIS não cria uma transação bancária confirmada para uma previsão ou dívida. O `sourceKey` impede duplicação quando o mesmo resumo da conversa é reenviado.

## Voz e comandos locais

`desktopCommandService` classifica a intenção local antes de exigir `localControl`, mantendo o fallback de perguntas para `/voice/process`. `speechRecognitionService` captura falhas síncronas de `start()` e diferencia bloqueios do microfone de bloqueios do serviço. `JarvisFloatingAssistant` e `VoicePage` desligam o modo de conversa e param a captura quando o reconhecimento falha, preservando a solicitação opt-in do microfone.



## Integração ChatGPT financeira — candidata (2026-12-17)

MCP OAuth/PKCE com escopo financeiro, prévia/confirmacão transacional de planejamento e diagnóstico independente dos relatórios. Consulte [guia de integração](integrations/chatgpt/README.md). A publicação e a conexão de conta dependem da validação CI e da autorização do usuário. Não há dados financeiros pessoais versionados.

### Correção do formulário OAuth (2026-12-17)

A página de autorização usa `Referrer-Policy: same-origin`: navegadores podem enviar `Origin: null` em POSTs de formulário quando a política é `no-referrer`. O POST continua exigindo a origem HTTPS exata do JARVIS; não são aceitas origens nulas, ausentes ou externas. O teste de regressão cobre a política, o formulário e a rejeição de origens não autorizadas. Validação CI e publicação em produção ainda precisam ser confirmadas.
# OAuth no navegador

A autorização ChatGPT pode identificar a sessão web por cookie HttpOnly; o desktop continua isolado. Consentimento, validação de origem e PKCE permanecem obrigatórios.

O cliente Axios usa `withCredentials` para que o login servido pelo frontend e a API em subdomínios diferentes compartilhem o cookie de sessão. Login e cadastro definem `jarvis_session`; `POST /api/auth/logout` o remove. O endpoint OAuth valida o JWT do cookie e consulta o usuário no banco antes de omitir os campos de senha; cookie ausente, inválido, expirado ou usuário inexistente cai no login de fallback.
