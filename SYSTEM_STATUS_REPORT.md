## Atualizacao 2026-10-14 - Contexto conversacional do JARVIS

Status: **PUBLICADO NA VPS E VERIFICADO COM RESSALVAS**.

- O Brain inclui o historico recente tambem nas chamadas normais a IA; antes o historico so era enviado no ramo de busca web.
- Voz, modo JARVIS e assistente mobile reutilizam uma conversa persistente, em vez de iniciar um contexto novo a cada transcricao ou mensagem.
- WhatsApp guarda uma conversa por usuario e remetente e inclui o historico no Brain, sem relaxar o requisito `ei jarvis`.
- Perguntas curtas de continuacao podem manter a pesquisa web no assunto quando a intencao anterior e conhecimento geral.
- O modo de conversa por voz volta a escutar apos resposta somente quando a opcao de consentimento esta marcada; a ativacao inicial ainda exige clique.

Limite: a qualidade final depende de provedor de IA e credenciais validas. Deploy em 2026-10-14: backup remoto criado e verificado; backend e frontend reconstruidos sem reiniciar bancos ou n8n. API publica e frontend responderam HTTP 200; health retornou app e banco OK, scheduler ativo.
# SYSTEM_STATUS_REPORT

## Escopo por usuario para comandos Home Assistant - 2026-12-13

Status: **PUBLICADO NA VPS E VALIDADO COM RESSALVAS**.

- Adicionado o modelo `HomeAssistantDevice`, vinculado ao usuario autenticado e a entidade Home Assistant.
- Descoberta (`/api/home-assistant/devices/discover`) nao concede acesso; a autorizacao e explicita por dispositivo em `/api/home-assistant/devices`.
- Entidades, servicos, Brain, chat, voz e comandos do JARVIS passam a respeitar o `userId` e rejeitam entidades fora do escopo.
- A configuracao Home Assistant deixa de cair em credencial global para rotas autenticadas: cada conta precisa configurar sua propria URL/token.
- O PC e o Claro Box podem ser cadastrados como dispositivos distintos na conta que os possui; a Meta Locadora permanece fora desse vinculo.
- A imagem nova do backend e o frontend com a tela de autorizacao por usuario estao ativos nos containers publicos do JARVIS.
- Health publico confirmou aplicacao e banco OK; chamadas sem autenticacao retornam `401` e nao executam comandos.
- O canario confirmou que conta sem Home Assistant fica `not_configured`, enquanto entidades nao autorizadas retornam `device_not_authorized`.
- Os containers anteriores foram mantidos parados para rollback; nenhuma acao real foi enviada ao PC ou ao Claro Box durante a homologacao.

## Vinculo assistido Home Assistant - validacao de publicacao 2026-10-14

Status: **TELA PUBLICADA E ACESSIVEL; INSTANCIA HOME ASSISTANT AINDA NAO VINCULADA**.

- A rota publica `https://jarvis.juninnzxtec.com.br/smart-home/setup` respondeu HTTP 200.
- O bundle publicado `/assets/index-CLLzw8qs.js` respondeu HTTP 200 (544250 bytes).
- Isso valida a entrega da interface; nao confirma autenticacao nem descoberta de entidades de uma instancia Home Assistant real.
- O backend guarda o token pelo fluxo de integracao existente, criptografado. O token real nao foi fornecido e nenhum dispositivo foi acionado.
- Backup pre-deploy verificado na VPS: `/opt/backups/jarvis-home-assistant-link-predeploy-20261014-114623.tar.gz`, SHA-256 `96e3a33b8f7d9041f6f5e3094d505fdcf7de83059143a3496432561a7df4c1a4`.

Proximo passo operacional: entrar no painel e concluir o assistente com uma URL alcancavel pela VPS e um Long-Lived Access Token criado no perfil do Home Assistant.

## Atualizacao 2026-10-14 - Vinculo assistido Home Assistant

Status: **VALIDADO LOCALMENTE; publicado na VPS**.

- Nova tela `/smart-home/setup`, acessível por botão na área Casa Inteligente.
- Guia os passos para criar um token de longa duração no perfil do Home Assistant, configurar URL e token e salvar pelo backend criptografado.
- Após salvar, testa a API e descobre entidades por domínio sem acionar dispositivos.
- O token fica mascarado e é limpo do campo depois do salvamento.
- Frontend `npm run validate`: 17 testes passaram e build concluído; há apenas aviso existente de bundle acima de 500 kB.

Limite: vínculo real depende da URL e do token da instância do usuário. Nenhuma credencial foi fornecida nesta tarefa, então o teste de conexão real ainda depende de completar o assistente no painel.

## Atualizacao 2026-05-18 - Reset seguro da Evolution

Status: **APROVADO** para correcao operacional local.

- O painel `/whatsapp` agora possui reset seguro de instancia Evolution para casos em que o manager falha ao deletar ou a sessao nao sincroniza mensagens.
- Backend adicionou rotas protegidas para `POST /api/whatsapp/evolution/reset` e `DELETE /api/whatsapp/evolution/instances`, ambas exigindo confirmacao `RESETAR EVOLUTION`.
- O reset tenta logout e delete por endpoints conhecidos da Evolution e retorna `manual_action_required` se a versao da API nao permitir automacao.
- API key real continua criptografada em `Setting`; frontend recebe apenas status/mensagem segura.
- Testes atualizados cobrem reset com sucesso e rejeicao de confirmacao incorreta.

Ressalva real: a limpeza da instancia em producao depende da API key real e das permissoes/versao da Evolution. Se a Evolution bloquear delete via API, seguir checklist manual no painel.

## Atualizacao 2026-05-18 - CMD online de logs

Status: **APROVADO** para observabilidade local.

- `/logs` foi ampliado para funcionar como CMD online do JARVIS, com auto-refresh, filtros por nivel/modulo/busca, cards de resumo e linha do tempo.
- `GET /api/logs/summary` foi adicionado para totalizar as ultimas 12 horas por nivel e modulo.
- Webhook WhatsApp agora registra eventos seguros em `SystemLog`: `webhook_received`, `webhook_ignored`, `webhook_processing`, `statement_preview_created` e `auto_reply_disabled`.
- Logs nao exibem API key, token, senha, payload bruto do WhatsApp ou telefone completo.
- Diagnostico atual observado: WhatsApp/Evolution e n8n seguem `not_configured`; mensagens enviadas do proprio numero conectado podem ser ignoradas como `fromMe`.

Proximo passo: configurar Evolution API em producao, conectar QR no painel e validar se ao enviar mensagem aparece `whatsapp.webhook_received` em `/logs`.

## Checagem publica de URLs 2026-05-17

Status: **APROVADO** para disponibilidade HTTP basica.

| URL | HTTP | Tipo | Status operacional |
| --- | ---: | --- | --- |
| `https://jarvis.juninnzxtec.com.br` | 200 | HTML | Frontend publico online. |
| `https://apijarvis.juninnzxtec.com.br/api/health` | 200 | JSON | API oficial online. |
| `https://apijarvis.juninnzxtec.com.br/api/health/public` | 200 | JSON | Health publico online. |
| `https://apijarvis.juninnzxtec.com.br/api/health/full` | 200 | JSON | Health full online. |
| `https://n8njarvis.juninnzxtec.com.br` | 200 | HTML | n8n online; nao aparenta placeholder simples. |

Ressalva: nao foram testados login, webhook, rotas privadas, payloads, credenciais ou integracoes reais nesta rodada.

Data/hora da auditoria: 2026-05-16 16:29:54 -03:00

Diretorio usado: `E:\jarvis-home-assistant`

Status final: **APROVADO COM RESSALVAS**

## Validação completa 2026-05-16 19:11

- Commit validado: `8188a4c feat: enrich personal profile memory base`.
- Tag recente: `v1.1.1-personal-memory-base`.
- Backend: `npm install`, `npm audit --omit=dev`, `prisma generate`, `prisma validate`, `prisma migrate status`, `npm run seed:personal`, `npm run test`, `npm run validate` e `npm run build` passaram.
- Frontend: `npm install`, `npm audit --omit=dev`, `npm run test`, `npm run validate` e `npm run build` passaram.
- Banco/Prisma: PostgreSQL principal healthy, porta `127.0.0.1:5432`, migrations em sincronia.
- n8n local: `jarvis-n8n` e `jarvis-n8n-postgres` rodando; `status-n8n.ps1` retornou HTTP 200.
- Produção: frontend `jarvis` 200, API oficial `apijarvis` 200 JSON em `/health`, `/health/public` e `/health/full`, n8njarvis 200 HTML.
- Memórias pessoais: seed idempotente `created=0 updated=0 skipped=0 total=47`.
- Segurança: arquivos sensíveis ignorados; varredura não encontrou segredo real versionado.
- Ressalvas: backend/frontend dev locais offline no status, `jarvis/api` retorna frontend, `health/full` ainda usa flags env-based para n8n/WhatsApp/Home Assistant, E2E Playwright completo segue planejado.

Atualizacao operacional desta rodada:

- API publica oficial: `https://apijarvis.juninnzxtec.com.br/api`.
- Webhook WhatsApp/Evolution oficial: `https://apijarvis.juninnzxtec.com.br/api/whatsapp/webhook`.
- Diagnostico OpenAI/Gemini refinado para `missing_key`, `invalid_key`, `quota_exceeded`, `model_not_found`, `network_error` e `api_error`.
- Scheduler passa a registrar erro de `tick_error` com detalhe redigido.
- WhatsApp nao trata OFX/CSV como audio; anexos geram previa de importacao.
- Guia `WHATSAPP_PRODUCTION_SETUP.md` criado.
- Fase Mobile/PWA adicionada com manifest, service worker seguro, icones, atalhos e tela `/mobile-assistant`, validada por testes, build e checagem local do manifest/service worker.
- Rodada WhatsApp/Evolution: guia de producao ampliado, payload bruto do webhook redigido antes de persistir, endpoints revisados e producao validada via health dedicado.
- Auditoria final completa: Docker Desktop foi iniciado, PostgreSQL subiu em `127.0.0.1:5432`, backend/frontend passaram em testes/validate/build, scripts status/validate/backup passaram e producao API dedicada respondeu health/full.
- Proximo passo operacional: estado local confirmado, backend/frontend revalidados, scripts reexecutados, producao validada pela API oficial, guia `DEPLOY_NEXT_STEPS.md` criado e configuracao Evolution/WhatsApp mantida como pendencia de credenciais reais.
- Fase 10: n8n proprio, scripts n8n, workflows, EventBus, IntegrationEvent, memoria semantica local, documentos/RAG preparado, CI inicial e documentacao 100000 adicionados.
- Base pessoal enriquecida: 47 memorias canonicas sobre Junior Rodrigues / Juninnzx, projetos, stack, preferencias, JARVIS, n8n, WhatsApp, financeiro, mobile/PWA, deploys e roadmap. O seed atualiza aliases antigos, remove duplicatas equivalentes e bloqueia conteudo sensivel.
- WhatsApp QR in-app: implementado fluxo local para conectar Evolution API pelo painel `/whatsapp`, com QR Code/pairing code, polling de status, configuracao automatica de webhook e fallback `manual_action_required` para variacoes de versao da Evolution.

## Ambiente

- Sistema local: Windows PowerShell.
- Docker: `29.4.3`.
- Docker Compose: `v5.1.3`.
- Node: `v24.15.0`.
- npm: `11.12.1`.
- PostgreSQL local: container `jarvis-postgres` healthy.
- Porta 5432: OK em `127.0.0.1`.
- Porta 3001: nao havia backend local ativo.
- Porta 5173: nao havia frontend local ativo.

## Git

- Repositorio: `https://github.com/juninnzx21/meujarvis.git`.
- Branch: `main`.
- Commit atual validado: `b09a7d6 test: run full jarvis system validation`.
- Status inicial: limpo.
- Status apos auditoria: relatorios atualizados localmente.

## Seguranca

Arquivos ignorados confirmados:

- `.env`
- `backend/.env`
- `backups/`
- `backend/node_modules/`
- `frontend/node_modules/`
- `frontend/dist/`
- `backend/storage/imports/`

Varredura de segredos:

- Foram encontrados padroes em `.env` locais ignorados, `.env.example`, documentacao com placeholders e codigo/testes com nomes de variaveis/mocks.
- Nao foi identificado segredo real versionado nesta auditoria.
- Recomendacao: rotacionar segredos compartilhados anteriormente em conversas ou ambientes externos ao Git.

## Comandos executados e resultados

### Estrutura/Git

- `Get-Location`: OK.
- `git status --short`: OK, limpo no inicio.
- `git remote -v`: OK.
- `git branch --show-current`: OK, `main`.
- `git log --oneline -n 10`: OK.
- `Get-ChildItem -Force`: OK.
- `Get-ChildItem .\backend -Force`: OK.
- `Get-ChildItem .\frontend -Force`: OK.

### Ambiente

- `docker --version`: OK.
- `docker compose version`: OK.
- `node --version`: OK.
- `npm --version`: OK.
- `docker compose ps`: OK, Postgres healthy em `127.0.0.1:5432`.
- `Test-NetConnection localhost -Port 5432`: OK.
- `Test-NetConnection localhost -Port 3001`: indisponivel, backend local nao iniciado.
- `Test-NetConnection localhost -Port 5173`: indisponivel, frontend local nao iniciado.

### WhatsApp/Evolution

- `GET /api/whatsapp/status`: coberto por testes e retorna `not_configured` com seguranca quando faltam credenciais.
- `GET /api/whatsapp/config`: protegido por JWT e retorna somente flags/mascara, nunca API key real.
- `PUT /api/whatsapp/config`: protegido por JWT, valida URL/instancia/API key e salva API key criptografada.
- `POST /api/whatsapp/test-connection`: protegido por JWT e testa Evolution sem expor credenciais.
- `POST /api/whatsapp/webhook`: publico para Evolution, exige `ei jarvis`, ignora `fromMe` e grupos, trata OFX/CSV como anexo e gera previa de importacao.
- Payload bruto recebido no webhook passa por redaction antes de ser persistido em `WhatsAppMessage.rawPayload`.

### Backend

- `npm install`: OK.
- `npm audit --omit=dev`: OK, 0 vulnerabilidades.
- `npx prisma generate`: OK.
- `npx prisma validate`: OK.
- `npx prisma migrate status`: OK, banco em sincronia.
- `npm run test`: OK, 34 testes aprovados.
- `npm run validate`: OK, typecheck, seed typecheck, testes e build aprovados.

### Frontend

- `npm install`: OK.
- `npm audit --omit=dev`: OK, 0 vulnerabilidades.
- `npm run test`: OK, 10 testes aprovados.
- `npm run validate`: OK, typecheck, testes e build aprovados.

### Scripts

- `.\status-jarvis.ps1`: OK com ressalva; Postgres healthy, backend/frontend locais indisponiveis por nao estarem iniciados.
- `.\validate-jarvis.ps1`: OK.
- `.\backup-jarvis.ps1`: OK, backup criado em `backups/` ignorado pelo Git.

### Producao

- `https://jarvis.juninnzxtec.com.br`: OK, HTTP 200, frontend HTML.
- `https://jarvis.juninnzxtec.com.br/api/health`: ressalva, HTTP 200 mas retorna HTML do frontend.
- `https://jarvis.juninnzxtec.com.br/api/health/full`: ressalva, HTTP 200 mas retorna HTML do frontend.
- `https://apijarvis.juninnzxtec.com.br/api/health`: OK, HTTP 200 JSON.
- `https://apijarvis.juninnzxtec.com.br/api/health/full`: OK, HTTP 200 JSON.

## Evidencias de producao

API dedicada:

- app: OK.
- database: OK.
- scheduler: enabled/running, intervalo 60s.
- OpenAI: configurada, status atual `configured`.
- Gemini: configurado, status atual `configured`.
- n8n: `not_configured`.
- WhatsApp: `not_configured`, `autoReply=false`.
- Home Assistant: `not_configured`.
- Logs recentes: warnings de transcricao de audio WhatsApp e registros anteriores de `scheduler tick_error`.

## Status por modulo

- Auth: funcional nos testes.
- Health/status: funcional na API dedicada; rota `/api` no dominio principal precisa correcao/decisao.
- Chat: funcional nos testes, com fallback seguro.
- IA OpenAI/Gemini: estrutura funcional; producao retornou status `configured` na validacao atual.
- Voz: tela/modulo existem; transcricao WhatsApp teve warnings recentes.
- Memorias: funcional nos testes.
- Tarefas: funcional nos testes, incluindo vencidas/lembretes.
- Automacoes: funcional nos testes com bloqueio de acao perigosa.
- Comandos: funcional nos testes.
- Rotinas: funcional nos testes.
- Scheduler: funcional nos testes e running em producao; houve `tick_error` anterior.
- Notificacoes: funcional nos testes.
- Relatorios: funcional nos testes.
- Logs: funcional nos testes.
- Settings: funcional; exige cuidado permanente com redaction.
- n8n: preparado; producao sem credenciais.
- WhatsApp/Evolution: preparado; producao sem credenciais; wake phrase implementada no codigo/testes; OFX/CSV via WhatsApp gera previa e nao importacao direta.
- Mobile/PWA: implementado no frontend; sem escuta continua; service worker nao cacheia API.
- Home Assistant: preparado; producao sem credenciais.
- Financeiro: funcional nos testes, incluindo contas, categorias, transacoes, assistente e importacao; planejamento separado para obrigações e snapshots de conversas foi adicionado.
- Planejamento financeiro: `FinancialObligation`/`FinancialPlanSnapshot` e `/api/finance/planning/*` preservam estimativas fora do livro-caixa confirmado e usam chaves idempotentes.
- Importacao bancaria: OFX/CSV e revisao obrigatoria implementadas/testadas.
- Scripts: validate/backup/status funcionam. `status-jarvis.ps1` mostra backend/frontend locais indisponiveis quando os servidores dev nao estao iniciados, o que nao bloqueia build/testes.

## O que esta funcionando

- Validacao local backend/frontend.
- Banco local healthy em `127.0.0.1:5432`.
- Prisma generate/validate/migrate status.
- Testes automatizados.
- Build backend/frontend.
- Scripts validate e backup.
- Frontend de producao.
- API dedicada de producao.
- Scheduler rodando em producao.
- Fallbacks n8n/WhatsApp/Home Assistant sem quebrar.

## Parcialmente funcionando

- IA externa em producao: configurada e retornando `configured` no health atual.
- API no dominio principal: frontend OK, `/api/*` nao roteia para backend.
- WhatsApp/Evolution: codigo pronto, mas producao `not_configured`.
- n8n: codigo pronto, mas producao `not_configured`.
- Home Assistant: codigo pronto, mas producao `not_configured`.
- Observabilidade: health full mostra dados uteis, mas precisa monitoramento externo.

## Nao validado nesta auditoria

- Login real em producao, para evitar alteracao/criacao de dados.
- Fluxos destrutivos ou restore.
- E2E real no navegador.
- Deploy do commit mais recente na VPS/Fabweb, alem do que a producao expoe no health/frontend.

## Pendencias reais

1. Rotacionar segredos compartilhados anteriormente.
2. Corrigir ou oficializar roteamento de API.
3. Monitorar OpenAI para `invalid_key`, `quota_exceeded`, `model_not_found`, `network_error` ou `api_error`.
4. Monitorar Gemini para `invalid_key`, `quota_exceeded`, `model_not_found`, `network_error` ou `api_error`.
5. Configurar n8n real.
6. Configurar Evolution API/WhatsApp real.
7. Configurar Home Assistant real.
8. Investigar warnings de transcricao de audio.
9. Revisar `scheduler tick_error` historico.
10. Criar E2E Playwright e monitoramento externo.

## Resultado final

**APROVADO COM RESSALVAS**

O sistema esta funcional e validado localmente, com producao respondendo pela API dedicada. As ressalvas sao reais e devem ser tratadas antes de considerar o ambiente pronto para uso diario sem supervisao ou producao comercial.

## Fase 10 - Validacao 2026-05-16

Resultado: **APROVADO COM RESSALVAS**.

Comandos executados e aprovados:

- `docker compose config --quiet`
- `docker compose ps`
- `npm audit --omit=dev` no backend e frontend: 0 vulnerabilidades.
- `npx prisma generate`
- `npx prisma validate`
- `npx prisma migrate status`
- `npm run test`, `npm run validate` e `npm run build` no backend.
- `npm run test`, `npm run validate` e `npm run build` no frontend.
- `.\status-jarvis.ps1`
- `.\validate-jarvis.ps1`
- `.\backup-jarvis.ps1`
- `.\start-n8n.ps1`
- `.\status-n8n.ps1`
- `.\backup-n8n.ps1`

Evidencias:

- Backend: 35 testes aprovados.
- Frontend: 11 testes aprovados.
- PostgreSQL local: healthy em `127.0.0.1:5432`.
- n8n local: container `jarvis-n8n` ativo em `127.0.0.1:15678` e HTTP 200.
- n8n Postgres: `jarvis-n8n-postgres` healthy em `127.0.0.1:15433`.
- Producao frontend: `https://jarvis.juninnzxtec.com.br` HTTP 200.
- API oficial: `https://apijarvis.juninnzxtec.com.br/api/health` HTTP 200 JSON.
- Health full: scheduler running; n8n/WhatsApp/Home Assistant retornam `not_configured` sem quebrar.
- Git ignore: `.env`, backups, imports, documentos de upload, `node_modules`, `dist` e dados n8n locais estao ignorados.

Ressalvas:

- n8n producao ainda nao foi exposto por subdominio/HTTPS.
- Workflows n8n foram criados como templates importaveis, sem credenciais reais.
- RAG/documentos e memoria semantica usam indexacao local segura; pgvector/IA externa nao foram ativados por padrao.
- E2E Playwright completo ficou planejado.
- Rotacao de credenciais compartilhadas anteriormente continua recomendada.

## Central de Integracoes - 2026-05-16

Status: **APROVADO COM RESSALVAS**.

Implementado:

- Backend `IntegrationConfigService`.
- Rotas `/api/integrations/*`.
- Tela `/integrations`.
- Tela `/settings/integrations`.
- Wizard `/integrations/setup-wizard`.
- Eventos `/integrations/events`.
- Listagem/importacao manual de workflows n8n locais.
- `POST /api/whatsapp/configure-webhook` com retorno `success`, `manual_action_required` ou `not_configured`.
- Home Assistant configuravel por `Setting` criptografado, com fallback para `.env`.

Ressalvas:

- n8n producao ainda depende de DNS/Caddy/HTTPS e `.env` real.
- Evolution pode exigir configuracao manual do webhook no manager.
- OpenAI/Gemini seguem via ambiente/secret manager para evitar expor chaves no painel.


## Assistente Universal - 2026-05-17

Implementado em `/integrations/setup-wizard` com backend `/api/integrations/setup/*`, status padronizado, checklists manuais e resumo final em `/integrations/setup-summary`. Segredos continuam fora do frontend.

Atualizado para exibir informativos operacionais dos proximos passos reais: preencher n8n, preencher Evolution API, gerar QR do WhatsApp, configurar webhook, testar `ei jarvis status do sistema`, configurar Home Assistant, configurar backup offsite, revisar erros antigos do scheduler, rotacionar credenciais compartilhadas e validar importacao OFX/CSV criando previa.


## Voz premium original 2026-05-17

Status: implementado localmente.

- Voz/preset: `JARVIS BR Premium`, original do projeto.
- Rotas: `/voice`, `/jarvis-mode`, `/settings/voice`, `/mobile-assistant`.
- TTS: SpeechSynthesis local do navegador.
- Reconhecimento: SpeechRecognition quando disponivel, sempre por clique explicito.
- Privacidade: sem escuta continua oculta e sem audio bruto em logs.
- Ressalva: qualidade da voz depende das vozes instaladas no navegador/sistema.

## Fase 14 - JARVIS Super Intelligence Core

O JARVIS agora possui um Brain interno em `/api/brain/*` e painel em `/brain`, com agentes especialistas, roteador de intencoes, ferramentas internas seguras, contexto por memorias/documentos/financeiro/status, feedback/aprendizado e verificador de resposta. O Brain nao treina modelo do zero; ele orquestra OpenAI/Gemini/fallback local com limites de seguranca.

Rotas principais: `/brain`, `/brain/agents`, `/brain/tools`, `/brain/memory`, `/brain/feedback`. Chat e voz usam o Brain mantendo compatibilidade. WhatsApp continua exigindo `ei jarvis` e OFX/CSV continuam exigindo revisao.

Auditoria incremental de segurança (2026-10-14): pedidos do Brain para criar memórias/tarefas agora são apenas propostas que exigem revisão, sem gravação direta. O endpoint de drafts valida a forma do corpo e segue sem executar ações; falta implementar confirmação vinculada e de uso único antes de habilitar efeitos. O login do JARVIS usa senha + JWT; não há MFA próprio, gestão/revogação de sessões nem dispositivos confiáveis no módulo de autenticação. Nenhum teste real de e-mail ou TOTP foi feito.

## Vinculo direto do Controle Financeiro — 2026-10-14

Foi completado o fluxo para autenticar o JARVIS diretamente na API `controlefinanceiro.juninnzxtec.com.br`, incluindo desafio TOTP quando o Financeiro exigir. O segredo de acesso persistido e apenas o token emitido pela API e fica criptografado; senha e codigo 2FA sao usados somente durante as respectivas requisicoes. A confirmacao real da conta ainda depende do administrador concluir o login no painel com suas credenciais.

## Fase Suprema - status 2026-05-17

Status operacional: **APROVADO COM RESSALVAS**.

## Atualizacao operacional — 2026-10-14

A Central de Integracoes agora permite selecionar OpenAI, Gemini ou modo automatico como provedor principal das conversas e carregar dinamicamente os modelos que cada chave disponibiliza. Chat, Brain e respostas faladas usam o roteamento escolhido; a transcricao Whisper e a sintese de voz permanecem configuracoes separadas. Chaves continuam criptografadas no backend e a rota de modelos exige autenticacao administrativa.

Validacao local: backend TypeScript e build passaram; 3 testes direcionados de selecao/fallback/lista de modelos passaram. A suíte completa de backend executou 42 testes, com 36 aprovados e 6 falhas observadas em testes de configuracao Gemini sem variavel no ambiente, testes n8n sem resposta mockada e importacoes longas pelo tunel de validacao. Frontend: 16 testes passaram e o build concluiu; Vite manteve aviso de bundle acima de 500 kB. Nenhuma chamada real a OpenAI/Gemini foi feita, pois as chaves reais precisam ser inseridas no painel.

### Pesquisa automática com fontes — 2026-10-14

O Brain pesquisa perguntas de conhecimento via Google Search Grounding do Gemini e associa os links retornados às respostas do Brain, Chat, voz, modo JARVIS e WhatsApp. O roteador diferencia perguntas gerais sobre “sistema” de consultas reais de disponibilidade. A configuração do administrador está ativa pelo ambiente com modelo `gemini-2.5-flash`; quando indisponível, o JARVIS recorre ao provedor normal sem alegar que pesquisou. O backend/frontend foram reconstruídos na VPS; a API e a interface retornam HTTP 200 e o health reporta app, banco e scheduler como `ok`. Uma pesquisa real não foi disparada no teste para não consumir quota/cobrança.

## Fase 3.0 - readiness de producao

Status: **APROVADO COM RESSALVAS**.

- Deploy remoto: preparado por `DEPLOY_REAL_PRODUCTION_PHASE.md`; execucao depende de acesso seguro.
- n8n producao: checklist pronto para Caddy, Basic Auth, `N8N_ENCRYPTION_KEY`, `WEBHOOK_URL` e workflows.
- WhatsApp/Evolution: QR e webhook prontos no painel; validacao real depende de API key/instancia.
- Financeiro real: revisao obrigatoria mantida para OFX/CSV.
- Home Assistant: preparado em `HOME_ASSISTANT_SETUP.md`; token real pendente.
- Monitoramento: health endpoints e checklist externo preparados.
- Backup offsite: plano criptografado preparado; destino externo pendente.
- E2E: plano atualizado; Playwright completo ainda pendente.
# TTS Speechma, ElevenLabs e Fish Audio
O TTS oferece seleção automática com consulta de cota e preferência salva entre provedores remotos configurados. O painel de Integrações possui ação manual para consultar saldo/limites e exibe qual provedor gerou o teste. O frontend não substitui uma falha remota por uma voz local sem avisar. A semelhança da voz depende de escolher vozes equivalentes nos provedores; a referência Fish Audio personalizada permanece como preferência inicial.

- Adicionada configuração pelo painel em `/settings/integrations`.
- Backend grava as chaves em `Setting` usando criptografia, retorna apenas estado/chave mascarada, consulta listas de vozes e gera áudio autenticado em `/api/voice/speech`.
- Respostas faladas usam a seleção ativa e retornam à voz do navegador em falhas.
- Validação local: typecheck e build do backend/frontend aprovados; teste de interface de integrações (14 casos) aprovado. Teste de API real depende das chaves do usuário.

## Atualizacao — instalacao e voz flutuante — 2026-10-14

- Criada rota publica `/install` com orientacoes responsivas de instalacao para PC, Android e iPhone. O PWA continua para Android/iOS; Windows x64 baixa o companion EXE.
- Adicionado avatar holografico flutuante nas telas autenticadas, com texto, voz, estados visuais e conversa via endpoint compartilhado `/voice/process`.
- Captura de microfone requer clique, tem indicador persistente, e e encerrada ao fechar o painel ou ocultar a aba. Nenhuma hotword escuta em segundo plano foi introduzida.
- Testes frontend: 19 aprovados; typecheck e build aprovados. O build ainda avisa que o bundle principal passa de 500 kB. Testes reais com microfone, dispositivo Android/iPhone e instalacao no Windows nao foram executados nesta maquina.
- O vinculo de rede privada Docker entre `jarvis-backend` e `homeassistant` foi validado com HTTP 200; a autenticacao real continua pendente da conta/token do usuario no Home Assistant.

## JARVIS Desktop Windows — 2026-10-14

Companion Electron x64 adicionado em `desktop/`, integrado ao assistente flutuante e a rota autenticada `/computer`. O atalho `Ctrl+Shift+J` abre a janela; as acoes locais sao interpretadas por uma gramatica fechada e nao chamam o backend quando reconhecidas. Pastas acessiveis sao limitadas as pastas pessoais conhecidas. Leitura de nomes e exibida em dialogo local, criacoes e aberturas relevantes pedem confirmacao, e exclusoes vao para a Lixeira. Microfone exige autorizacao pela bandeja e clique de voz. TypeScript, 3 testes locais e 21 testes frontend passaram. O instalador NSIS x64 foi publicado em `/downloads/JARVIS-Desktop-Setup-x64.exe`, SHA-256 `0248fb9d25173d54b882c1d410c6964e174de00597971925db2b1d13e27d4291`; o download via Cloudflare foi verificado integralmente. O app foi instalado por usuario em `E:\JARVISDesktop` e abriu a tela do JARVIS. Microfone e operacoes locais reais ainda precisam de validacao manual depois do login; o instalador nao tem assinatura digital.

Atualizacao do companion Windows — 2026-10-14: publicada correcao de orientacao para permissao de microfone pela bandeja. 21 testes frontend, typecheck e build passaram. Apenas o frontend foi recriado; APIs, banco e n8n seguiram ativos. Rotas publicas `/install`, `/computer`, checksum e EXE responderam HTTP 200; checksum do instalador confirmado no container. Login, microfone fisico e acoes de arquivos ainda exigem validacao manual.
## Auditoria multiplataforma — 2026-10-14

Ver [PROJECT_AUDIT_MULTIPLATFORM.md](PROJECT_AUDIT_MULTIPLATFORM.md). A tela mobile recebeu navegação Waze por endereço/favoritos e comandos explícitos de voz com botão de confirmação, com 31 testes frontend aprovados. O health online retornou app/banco OK, Home Assistant, n8n e WhatsApp sem configuração; OpenAI/Gemini indicam chaves configuradas, não uma chamada real validada. Android nativo e protocolo de pareamento permanecem pendentes; este PC não tem Java/Gradle/Android SDK. A suíte backend não iniciou por ausência de `DATABASE_URL` e `JWT_SECRET` no ambiente local; o build TS separado passou.
## Central de Downloads — 2026-10-14

Rota autenticada `/downloads` adicionada com instalador Windows, metadados observados, SHA-256, aviso Authenticode não assinado, QR para o PWA Android e ausência clara de APK/AAB. `npm audit --omit=dev` retorna zero vulnerabilidades após atualizações compatíveis; persistem sete alertas em dependências de desenvolvimento que exigiriam Tailwind v4 para correção total. Frontend: 33 testes e build aprovados. Sem API administrativa de publicação, módulo SMTP ou WhatsApp configurado. Guia em [DOWNLOADS_CENTER_GUIDE.md](DOWNLOADS_CENTER_GUIDE.md).

## Abertura de aplicativos Windows — 2026-10-14

O companion agora ignora duplicatas de atalhos do Menu Iniciar que apontam ao mesmo executável e reconhece pedidos naturais para abrir Steam e Rust. Rust é localizado pela biblioteca Steam registrada e só inicia após confirmação local. Neste PC, os atalhos Steam apontam a `D:\steam\steam.exe`; o manifesto e `RustClient.exe` do App ID 252490 foram encontrados nessa biblioteca. O navegador/PWA não consegue abrir aplicativos locais; é necessário usar a versão desktop atualizada. Desktop: typecheck/build e 4 testes passaram; frontend: typecheck, 33 testes e build passaram. Backend: typecheck e build passaram; a suite Vitest não iniciou por ausência de `DATABASE_URL` e `JWT_SECRET`. Instalador atualizado foi gerado localmente em `desktop/release/JARVIS Desktop Setup 1.0.0.exe`, SHA-256 `D00ECC669A012D2C1CD9F3B9B86EC74F912186AB86A93783D5E23AEB8D772A4D`; ainda não foi instalado nem publicado.


## Voz do companion e modo imersivo — 2026-10-14

O botao de conversa agora solicita ao processo Electron uma autorizacao curta do microfone antes de iniciar o reconhecimento. O handler continua validando origem, quadro principal e audio-only; a tela orienta a permissao global do Windows quando ela estiver bloqueada. O painel ganhou modo tela cheia com HUD e saida por Esc. Frontend: 35 testes e build aprovados. Companion: 4 testes, typecheck e build aprovados. A captura real do microfone depende da permissao do Windows e da instalacao local do companion atualizado; ainda requer validacao manual no dispositivo. Instalador gerado localmente: `desktop/release/JARVIS Desktop Setup 1.0.0.exe`, SHA-256 `8F4694DFEF9CEB007FE154A2CB781DB30A5CAD68D2E87EE6EE8C3B93E4B70A80`.

## Versao 2.0.0 — 2026-10-14

Os manifests de frontend, backend e desktop foram atualizados para `2.0.0`, e a marca visivel passou a JARVIS 2.0. Frontend: 35 testes e build passaram; companion: 4 testes e build passaram; backend build passou. O instalador 2.0 foi gerado localmente, mas nao publicado no site ou nas lojas.
# Distribuicao de JARVIS 2.0.0 — 2026-10-14

- Windows: `desktop/npm run validate` passou; o instalador x64 foi gerado localmente. O instalador não possui assinatura Authenticode de um publicador confiável.
- Android: o projeto TWA compila com minSdk 24 e targetSdk 36; o AAB e o APK locais estão assinados pela chave de upload JARVIS, guardada fora do Git.
- Integração Android com o domínio pendente: `/.well-known/assetlinks.json` público retorna HTML, então o Chrome não consegue confirmar o vínculo TWA. O bundle também precisa ser testado em dispositivo físico.
- Loja: nenhum artefato foi enviado. A Play Console e o Microsoft Partner Center exigem a conta e a identidade do publicador; o Microsoft Store também exige identidade de pacote ou um instalador EXE assinado por autoridade confiável.
- Publicação do site e do arquivo assetlinks pendente de canal de deploy autenticado. O site respondeu HTTP 200; a auditoria Bubblewrap não concluiu por limite HTTP 429 do PageSpeed Insights.

## CI multiplataforma — 2026-10-14

O workflow GitHub Actions foi ampliado para validar o companion Windows e compilar um APK Android de teste em cada commit/pull request de `main`, além do CI web/API existente. Os artefatos web, EXE e APK são retidos na execução por 30 dias. Isto gera builds reproduzíveis para o commit, mas ainda não envia código à VPS nem publica pacotes nas lojas: esta cópia não tem `.git`/remoto configurado, credenciais GitHub Actions de produção, chaves de publicação de loja ou identidades Partner Center/Play Console. A publicação web atual e a topologia da VPS precisam ser confirmadas antes de ligar deploy contínuo. Veja `CI_CD_GUIDE.md`.

## Auditoria IA local e alteração de roteador — 2026-10-14

O PC Windows tem Ryzen 5 5600G, 31,4 GiB RAM, NVIDIA RTX 2060 com 6 GiB VRAM e SSD G: com 275 GiB livres. C: só tem 1,4 GiB livre. Ollama não está instalado. A VPS Ubuntu 24.04 tem 4 vCPU, 7,8 GiB RAM, 3,4 GiB disponíveis no momento da medição, swap de 4 GiB com 1,8 GiB em uso e 37 GiB livres. Por isso, não se recomenda executar LLM residente na VPS. Tailscale/VPN não está presente em nenhum dos lados.

Foi adicionada a integração opcional Ollama ao backend e à Central de Integrações; modo automático tenta Ollama e faz fallback para OpenAI/Gemini. Configuração limita endpoint a loopback/IP privado literal e elimina redirects. Não houve instalação do runtime/modelo nem alteração na VPS. A tentativa autorizada de baixar o instalador foi bloqueada pelo ambiente de execução antes de criar arquivo; nenhuma rota alternativa de download foi usada. Logo, só a integração de código pode ser validada agora; resposta real de modelo e acesso remoto privado ainda dependem de instalação autorizada e VPN. Detalhes em `LOCAL_AI_AUDIT.md`.

## Verificação de IA local — 2026-10-14

Ollama tornou-se um provedor opcional selecionável em `/integrations`. O modo `auto` tenta endpoint privado primeiro, depois OpenAI e Gemini. Foram adicionados timeout, chamada não-streaming limitada a 4096 tokens, status/listagem/teste de modelos e logs sem conteúdo da conversa. Validação de URL impede host público, credenciais embutidas, paths extras e redirects. O teste unitário `ollamaUrl.test.ts` cobre 5 casos privados válidos e 8 endpoints inseguros.

Validação: backend typecheck/build passaram; 13 testes unitários de URL passaram. `npm run validate` backend não completou a suíte de integração porque o ambiente não tem `DATABASE_URL` e `JWT_SECRET`. Frontend `npm run validate` passou com 35 testes e build. Runtime Ollama não está instalado, portanto não há medição real de RAM, GPU, tempo de resposta, qualidade de português, fala ou fallback após desligar o PC. Instalação oficial foi bloqueada pelo ambiente antes do download. VPS sem alterações; nada foi publicado remotamente.



### Decisão de hospedagem — 2026-10-14

A nova solicitação prefere Llama na VPS. O inventário consultado em modo somente leitura mostra 3,4 GiB de RAM available, swap com 1,8 GiB usado, 4 vCPU e 51 containers ativos. O disco tem 37 GB livres, portanto permite baixar os pesos; a folga de memória é o fator limitante. Instalação fica adiada para preservar estabilidade. Recomenda-se elevar a RAM total para 16 GiB ou mais antes de reavaliar inferência local com Llama 1B limitado a 4096 tokens, uma geração simultânea e descarregamento em 30 s. O 3B deve ficar para avaliação após medição do 1B.

No checkout local, a URL Compose privada `http://ollama:11434` agora é aceita, e a chamada define `keep_alive: "30s"`. Backend typecheck/build passaram e 13 testes unitários de endpoint privado passaram; frontend mantém validação aprovada (35 testes/build). Não houve deploy, instalação nem reinício na VPS. O checkout permanece sem `.git`/remote.

## Revisão operacional Evolution/JARVIS — 2026-12-14

- Instância do JARVIS: `Geraldo Júnior`, estado conectado.
- Instância da Meta Locadora: `meta-locadora`, mantida separada.
- Testes funcionais do backend: conexão Evolution e webhook concluídos com sucesso para os administradores existentes.
- Health público da API, Home Assistant e n8n responderam com sucesso no ensaio seguro; nenhum envio WhatsApp real foi disparado nessa validação.
- O health público atual informa `scheduler=disabled` no container de validação; não foi ativado automaticamente para evitar disparos duplicados de rotinas.
- A duplicação visual de WhatsApp/Evolution foi ocultada na Central de Integrações e no Wizard; `/whatsapp` é a tela canônica.
- Uma chave antiga armazenada sem cifragem foi migrada para o formato criptografado; nenhum valor foi exposto no frontend ou nos logs.

## Diagnóstico agregado — 2026-12-14

A Central de Integrações recebeu o botão **Diagnóstico seguro**, que consulta API pública, monitoramento, n8n, WhatsApp/Evolution e Home Assistant em sequência e mostra o status individual. O fluxo não dispara mensagem WhatsApp real.

O acompanhamento operacional agora combina o status de integrações com `/health/full`, mostra a última leitura e atualiza a tela a cada 60 segundos. Pendências como scheduler desativado, backup offsite não configurado e alertas externos ausentes aparecem como ações manuais; nenhuma dessas ações é executada automaticamente.

As cinco últimas verificações seguras são exibidas como histórico local de contagens. O armazenamento não inclui respostas, URLs privadas ou credenciais.

Os resultados agora indicam o próximo passo recomendado e permitem repetir somente o teste não destrutivo do provedor selecionado. Não há bootstrap automático nesse fluxo.

O diagnóstico agregado foi consolidado no backend em `/api/integrations/audit/safe`; ele retorna status individual e duração, continua sem envio real de WhatsApp e não inicia o scheduler.

A Central agora mostra horário, código HTTP e duração de cada item verificado, permitindo homologação operacional sem abrir payloads.

Foi aplicado limite de três auditorias agregadas por minuto para evitar carga acidental nas integrações.

O agregador não mascara mais pendências: um único provedor `not_configured` ou com erro reduz o resultado geral para `degraded`.

O Brain foi exercitado em modo local com a memória de preferência existente; a resposta retornou fonte de memória e não apresentou mais `[object Object]` para feedback estruturado.

Foi adicionada uma guarda operacional para impedir que o JARVIS salve ou acione `meta-locadora`; a tentativa retorna `forbidden_instance` sem chamar a Evolution.

A interface `/whatsapp` agora sinaliza a instância reservada e desabilita suas ações operacionais, mantendo o botão de limpeza disponível para recuperação segura.

### Atualização de voz — Fish Audio
Foi adicionado fluxo opcional para criar um modelo privado Fish Audio a partir de MP3, selecionar a voz no TTS e usar a referência nas respostas faladas. O MP3 só é enviado após ação explícita do administrador e não é persistido pelo JARVIS. O teste real depende de chave Fish Audio válida e deve ser feito no painel.

### Desktop companion e inicialização do Windows — 2026-12-14

O instalador x64 foi reconstruído e instalado em `E:\jarvis-home-assistant\JARVIS-Desktop-installed`. A inicialização automática foi validada no Registro do usuário e o modo oculto foi testado sem janela visível. O botão flutuante transparente foi validado no canto inferior direito. O único `cmd.exe` persistente observado durante a auditoria pertence ao ambiente do Codex; nenhum processo CMD recorrente do JARVIS foi identificado. As tarefas externas `Activation-Renewal` (KMS, arquivo inexistente) e `Juninnzx-Claro-Status` (PowerShell a cada dois minutos, falhando com resultado 1) foram preservadas em auditoria e desativadas com privilégios administrativos. O companion foi testado pelo chat: abriu Google e Calculadora e retornou confirmação local.

## Varredura geral de interfaces e segurança visual — 2026-12-14

- A tela pública de login do JARVIS foi corrigida no checkout para iniciar vazia, exigir e-mail/senha válidos, usar `autocomplete` apropriado e anunciar erros com `role=alert`; o texto que expunha `admin@jarvis.local / 12345678` foi removido.
- Frontend JARVIS: `npm run validate` passou (typecheck, 36 testes e build); desktop: typecheck, build e 5 testes passaram; backend: build passou.
- O portfólio público foi reproduzido no navegador e apresentava conteúdo invisível após uma cópia traduzida e inválida do SweetAlert quebrar o JavaScript. No repositório `portfolio-audit-2026-10-15/repository`, o include dessa cópia foi removido e o inicializador AOS ganhou fallback que revela o conteúdo se o bundle opcional não carregar; `node --check public/assets/js/main.js` passou.
- O painel público `painel.juninnzxtec.com.br` respondeu 200 e foi revisado no desktop e em viewport móvel sem overflow horizontal.
- A API pública respondeu `app=ok` e `database=ok`, mas o health autenticado indica OpenAI, Gemini, n8n, WhatsApp e Home Assistant não configurados; isso é uma pendência operacional, não um erro de layout.
- A publicação dessas correções ainda não foi feita: o checkout do JARVIS não possui `.git`/canal de deploy e o login online continua servindo a versão antiga até o próximo deploy autorizado.

## Companion Windows nativo e permissões — 2026-12-14

- O frontend foi incluído no pacote Electron em `renderer-dist`; o app agora serve a interface em `127.0.0.1` local e não abre o site remoto como janela principal.
- O renderer local foi validado no `app.asar` e abriu `/login` com campos vazios e a nova mensagem de segurança.
- A API do renderer local usa `https://apijarvis.juninnzxtec.com.br/api`; nenhuma chave foi embutida no pacote.
- Instância única, AppUserModelId do Windows, bandeja e botão flutuante permanecem ativos.
- Microfone: autorização temporária somente após interação explícita; o app não solicita escuta contínua, câmera ou acesso amplo ao disco. Arquivos locais seguem a política de pastas conhecidas e confirmações.
- Instalador gerado: `desktop/release/JARVIS 2.0 Desktop Setup 2.0.0.exe` (x64), SHA-256 `7D311FE235EA9FF28A42C9BA431E60EF26882F3FAF0488EBFD4D4D2C94058341`. Uma cópia versionada foi colocada em `E:\jarvis-home-assistant\JARVIS-Desktop-installed` para instalação manual, preservando o app em execução.

### Correção do fluxo de dívidas — 2026-12-14

- Pedidos de dívida/cobrança pelo WhatsApp passam a receber uma resposta explícita antes do parser de entradas e saídas.
- Nenhum valor de dívida é convertido ou enviado como faturamento sem uma rota própria e confirmação.
- A sessão continua exigindo `ei jarvis` e rejeitando eventos `fromMe` para evitar loops.

### Relatorios encaminhados pelo WhatsApp — 2026-12-16

- A tela de Relatorios agora oferece envio explicito para o ultimo numero inbound do usuario.
- O webhook reconhece `ei jarvis resumo do dia`, pendencias, status e atividade, gera uma mensagem curta e envia pela mesma instancia permitida.
- O endpoint exige confirmacao, grava o inbound com o usuario administrador e registra somente telefone mascarado/status; nenhuma credencial ou payload bruto e encaminhado.
- As mensagens foram revisadas para usar linguagem natural, indicadores visuais, blocos de resumo e próximos passos por tipo de relatório.

### Correção de captura e resposta — 2026-12-14

- Perguntas normais no companion não ficam bloqueadas pela permissão de controle local; comandos explícitos do PC continuam protegidos por consentimento.
- Falhas `not-allowed`, `service-not-allowed` ou síncronas do reconhecimento de voz resetam a conversa para o estado de ativação.
- Frontend validado com typecheck, build e 37 testes; a imagem `juninnzx-jarvis-frontend:20261214-voice` foi publicada na VPS e o rollback anterior permanece preservado.
- A habilitação do microfone no Windows/navegador continua sendo uma ação do usuário; nenhuma política de privacidade do sistema foi alterada automaticamente.

## Sessao persistente do companion Windows — 2026-12-15

- O login do JARVIS Desktop agora restaura a sessão entre reinícios do aplicativo e do Windows usando `safeStorage` do Electron (DPAPI), sem expor o JWT ao sistema de arquivos em texto claro.
- O renderer acessa o armazenamento apenas pelos handlers IPC `jarvis:session-load`, `jarvis:session-save` e `jarvis:session-clear`, todos protegidos pela validação de origem já existente.
- Logout, token expirado ou token inválido limpam a sessão protegida. A restauração só ocorre enquanto o `/api/auth/me` confirmar o JWT.
- Desktop e frontend passaram em typecheck/build e testes; a suíte backend completa continua dependente de `DATABASE_URL` e `JWT_SECRET` locais.
- O instalador x64 foi gerado em `desktop/release/JARVIS 2.0 Desktop Setup 2.0.0.exe` (111.311.377 bytes; SHA-256 `0561953B5AABBB48CDE1171B125A103D135FA6328F25EB6A6DEDFD506A1BF196`).


## Integração ChatGPT financeira — candidata (2026-12-17)

MCP OAuth/PKCE com escopo financeiro, prévia/confirmacão transacional de planejamento e diagnóstico independente dos relatórios. Consulte [guia de integração](integrations/chatgpt/README.md). A publicação e a conexão de conta dependem da validação CI e da autorização do usuário. Não há dados financeiros pessoais versionados.

### Correção do formulário OAuth (2026-12-17)

A página de autorização usa `Referrer-Policy: same-origin`: navegadores podem enviar `Origin: null` em POSTs de formulário quando a política é `no-referrer`. O POST continua exigindo a origem HTTPS exata do JARVIS; não são aceitas origens nulas, ausentes ou externas. O teste de regressão cobre a política, o formulário e a rejeição de origens não autorizadas. Validação CI e publicação em produção ainda precisam ser confirmadas.
# Estado OAuth ChatGPT

Implementado fluxo de consentimento por sessão web, login de fallback e cancelamento com retorno seguro ao redirect do ChatGPT. Validação de produção não foi executada nem houve deploy.

## Revisão adicional do OAuth por sessão web

- Corrigido o typecheck do fluxo `/api/chatgpt/authorize`, separando as validações de consentimento com sessão e login sem sessão.
- Login e cadastro agora definem o cookie HttpOnly `jarvis_session`; logout o limpa explicitamente.
- O frontend envia cookies à API com `withCredentials`, necessário para `jarvis.juninnzxtec.com.br` e `apijarvis.juninnzxtec.com.br`.
- Testes cobrem a identificação da conta logada, a exibição do fallback de login, a rejeição de origens não confiáveis e a limpeza do cookie.
- Esta revisão permanece apenas na branch; produção não foi alterada.
