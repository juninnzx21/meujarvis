## Atualizacao 2026-10-14 - Continuidade de conversa

Resultado: **PUBLICADO NA VPS E VALIDADO COM RESSALVAS**.

- Corrigido o encaminhamento de historico do Brain para chamadas regulares aos provedores e para pesquisa grounded.
- Chat de voz e assistente mobile reutilizam IDs de conversa nas chamadas subsequentes; WhatsApp persiste contexto por usuario/remetente.
- O modo de conversa por voz reativa o reconhecimento apos a resposta se o usuario autorizou essa opcao. Sem voz TTS disponivel, o modo consentido ainda pode continuar ouvindo.
- Frontend `npm run validate`: passou (typecheck, 16 testes e build); permanece aviso Vite de bundle >500 kB.
- Backend: Prisma generate, typecheck, typecheck:seed, build e testes direcionados do Brain (5) passaram. `npm run validate` parou nos testes de integracao porque este checkout nao tem `DATABASE_URL` nem `JWT_SECRET`; a suite completa ainda requer essas variaveis e banco de teste.
- Chamadas reais de IA, microfone fisico, TTS externo e WhatsApp nao foram disparadas nesta validacao; nao ha afirmacao de teste funcional desses provedores.
# FINAL_VALIDATION_REPORT

## Escopo por usuario para comandos Home Assistant - publicacao 2026-12-13

Resultado: **PUBLICADO E VALIDADO COM RESSALVAS OPERACIONAIS**.

- Backend `juninnzx-jarvis-backend:20261213` e frontend `juninnzx-jarvis-frontend:20261213-public2` estao ativos na VPS.
- `https://jarvis.juninnzxtec.com.br/` respondeu HTTP 200 com o bundle atualizado, incluindo a tela de dispositivos autorizados; a API publica respondeu health com aplicacao e banco OK.
- A conta autenticada so pode listar, autorizar e comandar entidades vinculadas ao proprio `userId`; descoberta nunca concede acesso automaticamente.
- O canario validou conta sem configuracao (`not_configured`), rejeicao de entidade fora do escopo (`device_not_authorized`) e recusa de chamada sem token (`401`). Nenhum comando real foi disparado.
- A suite backend completa nao foi executada neste Windows por falta de Docker/variaveis locais; typecheck, build, Prisma e validacoes remotas do canario passaram. O frontend foi compilado com sucesso; permanece o aviso de bundle acima de 500 kB.
- Versoes anteriores permanecem paradas e preservadas para rollback.

## Vinculo assistido Home Assistant - verificacao da publicacao 2026-10-14

Resultado: **INTERFACE PUBLICADA E VALIDADA; VINCULO REAL PENDENTE DAS CREDENCIAIS/URL DO USUARIO**.

- `npm run validate` do frontend passou: typecheck, 17 testes e build. O build mostra somente o aviso de bundle principal acima de 500 kB.
- Verificacao externa: `https://jarvis.juninnzxtec.com.br/smart-home/setup` HTTP 200 e bundle `/assets/index-CLLzw8qs.js` HTTP 200 (544250 bytes).
- A validacao funcional do formulario e do fluxo de salvamento/teste/discovery usou mocks. Nenhum teste de autenticacao real no Home Assistant foi possivel porque URL e token nao foram fornecidos.
- O deploy reconstruiu somente o frontend, sem reiniciar backend, bancos ou n8n. Backup remoto pre-deploy verificado em `/opt/backups/jarvis-home-assistant-link-predeploy-20261014-114623.tar.gz`, SHA-256 `96e3a33b8f7d9041f6f5e3094d505fdcf7de83059143a3496432561a7df4c1a4`.
- Nenhum segredo foi escrito no relatorio; nenhuma acao de dispositivo foi enviada.

## Atualizacao 2026-10-14 - Vinculo assistido Home Assistant

Resultado: **PUBLICADO; UI VALIDADA COM MOCK**.

- Frontend `npm run validate`: passou; 17 testes, incluindo fluxo assistido com salvamento, teste de conexão e resumo de entidades simulados.
- Build: passou; Vite mostra aviso sobre bundle principal >500 kB.
- A tela foi publicada na VPS. O teste usou respostas mockadas; conexão real ainda requer URL e Long-Lived Access Token do Home Assistant do usuário.
- O fluxo não dispara ações de dispositivo; confirmação de operações sensíveis permanece no backend.

## Atualizacao 2026-05-18 - Reset seguro da Evolution

Resultado: **APROVADO** para a correcao do erro de delete no fluxo operacional.

- Implementado reset seguro da instancia Evolution pelo painel `/whatsapp`.
- O backend tenta logout/delete sem expor segredo e registra falhas com redacao.
- O frontend exige confirmacao textual `RESETAR EVOLUTION` antes da acao.
- Testes backend/frontend atualizados e aprovados: backend 41 testes, frontend 16 testes.
- Frontend `npm run validate` passou; backend `npm run validate` precisou parar processos Node por EPERM do Prisma no Windows e foi reexecutado.

Ressalva real: se a Evolution API retornar 404/405 ou bloquear remocao da instancia, o painel mostra `manual_action_required`; nesse caso a limpeza final precisa ser feita no manager/API com permissao adequada.

## Atualizacao 2026-05-18 - CMD online de logs

Resultado: **APROVADO** para melhoria de observabilidade.

- Painel `/logs` atualizado como CMD online do JARVIS.
- Backend adicionou `GET /api/logs/summary`.
- Webhook WhatsApp passou a registrar eventos redigidos para diagnosticar chegada, ignorados, processamento, previa de extrato e auto reply desativado.
- Backend: testes passaram com 41 testes.
- Frontend: testes passaram com 16 testes.
- Segredos e payload bruto nao sao exibidos no painel.

Ressalva real: WhatsApp/Evolution ainda precisa configuracao real em producao para responder mensagens. Se uma mensagem nao gerar `whatsapp.webhook_received`, a Evolution nao chamou o webhook oficial.

## Checagem publica de URLs 2026-05-17

Resultado: **APROVADO**.

Escopo restrito: apenas status HTTP basico das URLs publicas, sem login, webhook, payload, rotas privadas, pentest, fuzzing, teste ofensivo ou credenciais.

| URL | HTTP | Tipo | Observacao |
| --- | ---: | --- | --- |
| `https://jarvis.juninnzxtec.com.br` | 200 | HTML | Frontend publico respondeu. |
| `https://apijarvis.juninnzxtec.com.br/api/health` | 200 | JSON | API oficial respondeu. |
| `https://apijarvis.juninnzxtec.com.br/api/health/public` | 200 | JSON | Health publico respondeu. |
| `https://apijarvis.juninnzxtec.com.br/api/health/full` | 200 | JSON | Health full respondeu. |
| `https://n8njarvis.juninnzxtec.com.br` | 200 | HTML | n8n online; resposta HTML contem estrutura do app n8n. |

Ressalva operacional: esta checagem confirma disponibilidade publica basica, mas nao valida autenticacao, workflows, webhooks, Evolution, Home Assistant ou fluxos internos.

Data/hora: 2026-05-16 16:29:54 -03:00

Diretorio: `E:\jarvis-home-assistant`

Repositorio: `https://github.com/juninnzx21/meujarvis.git`

Branch: `main`

Commit atual validado: `b09a7d6 test: run full jarvis system validation`

Resultado final: **APROVADO COM RESSALVAS**

## Validação completa 2026-05-16 19:11

Resultado desta rodada: **APROVADO COM RESSALVAS**.

- Commit validado: `8188a4c feat: enrich personal profile memory base`.
- Tag recente: `v1.1.1-personal-memory-base`.
- Backend: audit 0 vulnerabilidades, Prisma OK, migrations OK, seed pessoal idempotente, 37 testes passando, validate e build passando.
- Frontend: audit 0 vulnerabilidades, 12 testes passando, validate e build passando.
- Produção: `https://jarvis.juninnzxtec.com.br` OK, API oficial `https://apijarvis.juninnzxtec.com.br/api` OK, health público OK, health full OK, `https://n8njarvis.juninnzxtec.com.br` OK.
- Segurança: `.env`, backups, imports, documents, n8n/data, node_modules e dist ignorados. Nenhum segredo real versionado identificado.
- WhatsApp/Evolution: testes automatizados do webhook passaram, incluindo wake phrase, fromMe/grupo e anexos. Uso real ainda depende de credenciais/configuração operacional.
- Financeiro: testes de contas, categorias, assistente, OFX/CSV, revisão obrigatória e importação aprovada passaram; o planejamento separado de obrigações/snapshots foi incluído sem lançar estimativas como transações confirmadas.
- Documentos/RAG: endpoints e frontend existem; busca textual/local preparada; IA externa/pgvector não ativados por padrão.
- PWA/mobile: manifest, service worker seguro, atalhos e `/mobile-assistant` validados por código/build.

Ressalvas reais: backend/frontend dev locais não estavam ativos, `jarvis/api` não é rota pública da API, health full ainda não reflete Settings de integrações, Home Assistant/Evolution/n8n real exigem credenciais e teste operacional, E2E Playwright completo segue planejado.

API publica oficial: `https://apijarvis.juninnzxtec.com.br/api`.

Webhook WhatsApp/Evolution oficial: `https://apijarvis.juninnzxtec.com.br/api/whatsapp/webhook`.

Atualizacao desta rodada: diagnosticos OpenAI/Gemini refinados, scheduler com erro redigido, API `apijarvis` oficializada e guia de producao WhatsApp criado.

Fase Mobile/PWA: manifest, service worker seguro, icones, prompt de instalacao, atalhos e tela `/mobile-assistant` adicionados e validados localmente.

Rodada WhatsApp/Evolution: configuracao real preparada, guia de producao ampliado e payload do webhook redigido antes de persistir.

Auditoria final: Docker Desktop foi iniciado, PostgreSQL local subiu em `127.0.0.1:5432`, a primeira tentativa de backend falhou por banco indisponivel, a validacao foi reexecutada apos subir o banco e passou.

Proximo passo operacional: backend/frontend foram revalidados, scripts operacionais foram reexecutados, producao foi validada via `apijarvis`, `DEPLOY_NEXT_STEPS.md` foi criado e Evolution/WhatsApp permanece pronto para configuracao real no painel.

Fase 10: adicionada fundacao JARVIS 100000/10 com n8n proprio em Docker, workflows importaveis, EventBus/IntegrationEvent, memoria semantica local segura, modulo de documentos/RAG preparado, CI inicial e documentacao operacional.

Base pessoal: `npm run seed:personal` foi atualizado para importar 47 memorias canonicas sobre Junior Rodrigues / Juninnzx, reconhecer aliases de titulos antigos, remover duplicatas equivalentes, bloquear padroes sensiveis e registrar apenas resumo redigido em `SystemLog`.

WhatsApp QR in-app: a tela `/whatsapp` agora permite configurar Evolution API, criar/selecionar instancia, gerar QR Code ou pairing code, fazer polling de conexao e configurar webhook automaticamente quando a Evolution suportar. API key permanece criptografada/mascarada e o webhook continua exigindo `ei jarvis`.

## Resumo

A auditoria confirmou que o projeto local esta consistente: dependencias instalam, auditoria npm nao encontrou vulnerabilidades, Prisma valida, migrations estao em sincronia, testes backend/frontend passam e builds passam.

A producao responde no frontend e na API dedicada `apijarvis`. O dominio principal ainda nao roteia `/api/*` para backend; por isso a API publica operacional deve ser considerada `https://apijarvis.juninnzxtec.com.br/api`.

## Comandos que passaram

Backend:

- `npm install`
- `npm audit --omit=dev`
- `npx prisma generate`
- `npx prisma validate`
- `npx prisma migrate status`
- `npm run test`
- `npm run validate`
- `npm run build`

Frontend:

- `npm install`
- `npm audit --omit=dev`
- `npm run test`
- `npm run validate`
- `npm run build`

Raiz/scripts:

- `docker compose ps`
- `Test-NetConnection localhost -Port 5432`
- `.\status-jarvis.ps1`
- `.\validate-jarvis.ps1`
- `.\backup-jarvis.ps1`

Producao:

- GET `https://jarvis.juninnzxtec.com.br`
- GET `https://apijarvis.juninnzxtec.com.br/api/health`
- GET `https://apijarvis.juninnzxtec.com.br/api/health/full`

PWA/local:

- GET `http://127.0.0.1:5174/manifest.webmanifest`
- GET `http://127.0.0.1:5174/sw.js`
- Browser local em `http://127.0.0.1:5174/`

Seguranca:

- `.env`, `backend/.env`, backups, node_modules, dist e imports estao ignorados.
- Varredura nao identificou segredo real versionado.

## Comandos com ressalvas

- Primeira tentativa de `npm run test`/`npm run validate` no backend: falhou porque Docker/PostgreSQL estavam parados. Corrigido com abertura do Docker Desktop e `docker compose up -d postgres`; reexecutado com sucesso.
- `.\status-jarvis.ps1`: executou, mas backend/frontend locais nao estavam ativos nas portas 3001/5173.
- `Test-NetConnection localhost -Port 3001`: falhou porque backend local nao estava iniciado.
- `Test-NetConnection localhost -Port 5173`: falhou porque frontend local nao estava iniciado.
- GET `https://jarvis.juninnzxtec.com.br/api/health`: HTTP 200, mas retornou HTML do frontend.
- GET `https://jarvis.juninnzxtec.com.br/api/health/full`: HTTP 200, mas retornou HTML do frontend.

## Evidencias principais

- Backend: 34 testes aprovados.
- Frontend: 10 testes aprovados.
- Backend validate: typecheck, seed typecheck, testes e build aprovados.
- Frontend validate: typecheck, testes e build aprovados.
- PWA: manifest com nome, atalhos e icone maskable validado.
- Service worker: guardas para nao cachear `/api`, `Authorization` e `cookie` validadas.
- Browser: tela local carregou com JARVIS/Login.
- WhatsApp/Evolution: endpoints revisados, API key criptografada em `Setting`, frontend mostra apenas mascara/flags e webhook exige `ei jarvis`.
- Anexos: OFX/CSV tratados como documento/anexo e fluxo de importacao exige revisao antes de gravar transacoes.
- Producao: health dedicado retornou app/database OK, scheduler running e WhatsApp `not_configured` sem quebrar.
- PostgreSQL: healthy em `127.0.0.1:5432`.
- API dedicada health: app OK, database OK.
- Scheduler producao: enabled/running.
- n8n/WhatsApp/Home Assistant: `not_configured`, sem quebrar.
- OpenAI/Gemini: configurados e com status atual `configured` em producao.

## Modulos validados por testes

- Auth/login.
- Auth me.
- Health/full health.
- Chat e conversas.
- Memorias.
- Tarefas.
- Automacoes e bloqueio de acao perigosa.
- Fallbacks n8n/WhatsApp/Home Assistant.
- Configuracoes de n8n/WhatsApp/financeiro.
- Home Assistant seguro/mock.
- Comandos.
- Rotinas.
- Relatorios.
- Notificacoes.
- Tarefas vencidas/lembretes.
- Financeiro.
- Assistente financeiro.
- Importacao OFX/CSV.
- WhatsApp webhook com exigencia de `ei jarvis`.
- WhatsApp OFX/CSV sem legenda nao e tratado como audio.
- Diagnosticos OpenAI/Gemini para quota, chave invalida e modelo inexistente.

## Pendencias reais

1. Corrigir ou oficializar roteamento de API no dominio principal.
2. Monitorar OpenAI e Gemini para queda de quota/chave/modelo.
3. Configurar Evolution API real em producao.
4. Configurar n8n real em producao.
5. Configurar Home Assistant real em producao.
6. Rotacionar todos os segredos compartilhados anteriormente.
7. Validar deploy do commit atual na VPS/Fabweb.
8. Criar testes E2E com navegador real.
9. Implementar monitoramento externo e backup offsite.
10. Revisar/automatizar start do Docker Desktop no ambiente local.

## Proximo passo recomendado

1. Rotacionar chaves e senhas compartilhadas.
2. Definir oficialmente a API publica como `https://apijarvis.juninnzxtec.com.br/api` ou corrigir Caddy para `/api/*` no dominio principal.
3. Configurar Evolution API e testar: `ei jarvis status do sistema`.
4. Testar OFX/CSV com legenda `ei jarvis importar esse extrato do Inter`.
5. Rodar novo deploy com o commit final desta rodada e revalidar health, login e WhatsApp.

## Conclusao

**APROVADO COM RESSALVAS**

O sistema esta em bom estado tecnico para evolucao e uso pessoal controlado. Para uso diario real sem supervisao, ainda depende de credenciais/configuracao das integracoes e confirmacao de deploy do commit atual. Para producao comercial, precisa hardening operacional, monitoramento, E2E, backup offsite, politicas de privacidade e governanca de usuarios.

## Fase 10 - JARVIS 100000/10

Status final: **APROVADO COM RESSALVAS**.

## Validacao desta alteracao — 2026-10-14

Pendente: typecheck, testes backend/frontend e build em ambiente de validacao isolado antes de publicar a central de chaves OpenAI/Gemini. Nao reutilizar o banco de producao para executar a suite de testes.

Implementado:

- n8n proprio em Docker com banco separado, porta local, scripts operacionais e guia de producao.
- 10 workflows n8n JSON sem credenciais reais.
- EventBus interno com persistencia de eventos, logs redigidos e disparo opcional para n8n.
- Estrutura de memoria semantica local e busca semantica/textual.
- Modulo Documentos/RAG com upload seguro, chunks e busca.
- Melhorias nas telas de n8n, documentos e assistente mobile.
- CI basico, guias de hardening, monitoramento, offsite backup e documentacao final.

Comandos aprovados:

- Backend: `npm audit --omit=dev`, `prisma generate`, `prisma validate`, `prisma migrate status`, `npm run test`, `npm run validate`, `npm run build`.
- Frontend: `npm audit --omit=dev`, `npm run test`, `npm run validate`, `npm run build`.
- Scripts: `status-jarvis`, `validate-jarvis`, `backup-jarvis`, `start-n8n`, `status-n8n`, `backup-n8n`.
- Producao: frontend 200, API oficial health 200 JSON, health full 200 JSON.

Pendencias reais:

1. Configurar `N8N_ENCRYPTION_KEY`, Basic Auth forte, DNS/Caddy e HTTPS do n8n em producao.
2. Importar workflows no n8n e configurar credenciais dentro do painel n8n.
3. Configurar Evolution API, n8n e Home Assistant reais.
4. Ativar monitoramento externo.
5. Implementar Playwright E2E completo.
6. Avaliar pgvector real e embeddings externos com consentimento.
7. Rotacionar segredos que ja foram compartilhados anteriormente.

Conclusao: a Fase 10 elevou o JARVIS para uma plataforma pessoal de automacao e conhecimento com n8n local funcional, mas a parte comercial/producao plena ainda depende de acoes manuais seguras.

## Central de Configuracoes e Integracoes

Status: **APROVADO COM RESSALVAS**.

Criado:

- `INTEGRATIONS_CONTROL_CENTER.md`.
- `IntegrationConfigService`.
- `/api/integrations/status`, `/config`, `/test/:provider`, `/bootstrap/:provider`, `/logs`, `/setup-wizard` e `/events`.
- `/integrations`, `/settings/integrations`, `/integrations/setup-wizard` e `/integrations/events`.
- Endpoints n8n para workflows locais.
- Endpoint WhatsApp para tentar configurar webhook.

Validado por testes:

- Configuracao segura nao retorna segredo.
- Segredo salvo em `Setting` nao fica plaintext.
- Wizard responde etapas.
- Workflows n8n locais sao listados.
- Configure webhook retorna status seguro.
- Frontend renderiza central, settings e wizard.


## Assistente Universal - validacao

Adicionado assistente universal para configurar e validar API publica, IA, n8n, WhatsApp/Evolution, Home Assistant, financeiro, documentos/RAG, monitoramento, backup, mobile/PWA e seguranca. O resumo final fica em `/integrations/setup-summary`.

Complemento aplicado: o painel agora mostra informativos de orientacao para cada pendencia operacional real, explicando o que cada etapa faz, como configurar e como validar sem expor credenciais.

### Acompanhamento operacional — 2026-12-14

Validado no frontend: a Central consulta integrações e health completo, exibe última leitura/backend/scheduler, atualiza automaticamente a cada 60 segundos e separa pendências manuais de ações automáticas. O comportamento mantém a regra de não iniciar scheduler nem enviar WhatsApp durante diagnóstico.

Também foi validado o histórico local limitado às cinco últimas verificações, com timestamp e status agregados somente; nenhum segredo ou payload é persistido.

Os cartões também exibem orientação contextual e o botão de repetição segura individual. A repetição usa apenas o teste de conectividade do backend e não dispara automações externas.

Backend typecheck e build passaram após a criação de `/integrations/audit/safe`; frontend typecheck, 35 testes e build também passaram. A rota foi desenhada para continuar os demais testes quando um provedor falhar.

O cartão de diagnóstico foi validado para exibir `checkedAt`, `httpStatus` e `durationMs` apenas.

O backend também foi validado com rate limit específico de três execuções por minuto para a auditoria agregada.

Corrigido o cálculo do resultado geral para marcar `degraded` quando qualquer provedor estiver pendente ou com erro.

Incluído teste de integração para confirmar que salvar `meta-locadora` pelo JARVIS retorna `forbidden_instance` e não persiste a instância reservada.

Frontend validado com 35 testes e build após a inclusão do bloqueio visual de ações da instância reservada.

O componente de status ganhou teste dedicado para exibir `bloqueado` quando recebe `forbidden_instance`.

O Dashboard passou a destacar pendências operacionais com navegação contextual; frontend validado novamente com 36 testes e build.

Também foi validada a atualização periódica/manual do Dashboard, com indicação do horário da última leitura.

A tela de Status foi atualizada e o frontend foi validado novamente com 36 testes e build.

Corrigida a origem dos cartões do Dashboard: os estados agora vêm da configuração autenticada das integrações, e não apenas das variáveis globais do processo.

Backend typecheck/build passaram após a correção dos excerpts estruturados do Brain; o teste local de memória foi executado sem chave externa.


## Voz premium original 2026-05-17

Implementado o modo `JARVIS BR Premium`, uma voz original do projeto, sem clonagem de ator/personagem e sem uso de amostras protegidas. A experiencia usa SpeechSynthesis local, configuracoes em `/settings/voice`, modo conversa em `/voice`, central `/jarvis-mode` e integracao com `/mobile-assistant`.

Ressalva: a qualidade final depende das vozes disponiveis no navegador/sistema. Para resultado mais grave/elegante, usar rate `0.90` a `0.95`, pitch `0.75` a `0.88`, volume `1` e selecionar voz masculina/neutra pt-BR ou en-GB quando disponivel.

## Fase 14 - JARVIS Super Intelligence Core

O JARVIS agora possui um Brain interno em `/api/brain/*` e painel em `/brain`, com agentes especialistas, roteador de intencoes, ferramentas internas seguras, contexto por memorias/documentos/financeiro/status, feedback/aprendizado e verificador de resposta. O Brain nao treina modelo do zero; ele orquestra OpenAI/Gemini/fallback local com limites de seguranca.

Rotas principais: `/brain`, `/brain/agents`, `/brain/tools`, `/brain/memory`, `/brain/feedback`. Chat e voz usam o Brain mantendo compatibilidade. WhatsApp continua exigindo `ei jarvis` e OFX/CSV continuam exigindo revisao.

## Fase Suprema - consolidacao 2026-05-17

Status final: **APROVADO COM RESSALVAS**.

Validacao executada:

- Docker/PostgreSQL: `jarvis-postgres` healthy em `127.0.0.1:5432`.
- n8n local: `jarvis-n8n` ativo em `127.0.0.1:15678`, HTTP 200.
- Backend: audit sem vulnerabilidades, Prisma OK, seed pessoal OK, **41 testes passaram**, validate OK, build OK.
- Frontend: audit sem vulnerabilidades, **15 testes passaram**, validate OK, build OK.
- Scripts: `status-jarvis.ps1`, `validate-jarvis.ps1`, `backup-jarvis.ps1`, `status-n8n.ps1` executados; backup local criado em pasta ignorada pelo Git.
- Smoke visual local: `/tasks`, `/n8n`, `/whatsapp`, `/documents`, `/finance/import`, `/smart-home`, `/integrations/setup-wizard`, `/brain` e `/voice` carregaram sem crash.

Ressalvas reais:

1. Evolution API/WhatsApp real depende de credenciais e pareamento QR real.
2. Home Assistant real depende de URL/token.
3. n8n producao depende de `.env`, Basic Auth, Caddy/DNS e importacao real de workflows.
4. E2E Playwright completo segue planejado.
5. pgvector/embeddings externos seguem preparados, mas nao ativados por padrao.
6. Deploy remoto deve ser feito somente por canal seguro, sem imprimir credenciais.

## Fase 3.0 - producao real, integracoes reais, E2E e uso diario

Status: **APROVADO COM RESSALVAS**.

Validado/preparado:

- Backend: audit, Prisma, seed pessoal, testes, validate e build.
- Frontend: audit, testes, validate e build.
- PostgreSQL local: healthy.
- n8n local: ativo em `127.0.0.1:15678`.
- Backup local: executado em pasta ignorada pelo Git.
- Deploy real: documentado em `DEPLOY_REAL_PRODUCTION_PHASE.md`.
- n8n producao: checklist de Caddy, Basic Auth, `N8N_ENCRYPTION_KEY`, `WEBHOOK_URL` e workflows.
- WhatsApp/Evolution: fluxo QR/webhook preparado, depende de credencial real para pareamento.
- Financeiro: OFX/CSV continuam exigindo revisao.
- Home Assistant: documentado em `HOME_ASSISTANT_SETUP.md`, depende de token real.
- Monitoramento e backup offsite: preparados, dependem de servicos externos.
- E2E Playwright: plano atualizado; script ainda nao ativo.

Ressalvas: credenciais reais, deploy remoto, Caddy/DNS, Home Assistant, backup offsite e monitoramento externo exigem acao manual segura.


## Selecao dinamica de provedor e modelo — 2026-10-14

- Backend: Prisma Client gerado; typecheck, typecheck de seeds e build passaram. Tres testes direcionados passaram, cobrindo fallback Gemini, preferencia persistida e listagem autenticada de modelos OpenAI/Gemini.
- Suite completa: 36/42 passaram. As seis falhas observadas foram dois testes que dependem de configuracao Gemini ausente no ambiente inicial, dois testes n8n com resposta HTTP mockada ausente e dois testes longos de importacao que excederam 30 segundos via tunel SSH. Ao repetir os testes diretamente ligados a IA com credencial ficticia e chamadas mockadas, os tres passaram.
- Frontend: typecheck, 16 testes e build passaram. Vite emitiu aviso de bundle JavaScript acima de 500 kB.
- Nenhuma migration foi criada. Nenhuma chave real de provedor foi usada; o teste real das contas depende das credenciais inseridas pelo administrador em `/settings/integrations`.
- OpenAI e Gemini listam modelos sob demanda; a lista depende das permissoes da chave. O identificador do modelo continua editavel para provedores ou modelos personalizados.

## Vinculo do Controle Financeiro externo — 2026-10-14

- Implementado login direto na API do sistema Controle Financeiro, com suporte a desafio 2FA e teste autenticado de `/api/v1/me`.
- A senha e o TOTP nao sao armazenados; o token e criptografado pelo mecanismo `Setting` ja existente. Logs registram apenas resultado e classe de status HTTP.
- Frontend agora preenche a URL publica conhecida, permite conectar, confirmar 2FA, testar a conexao e desvincular.
- A API publica respondeu HTTP 200 no site e confirmou metodo POST no endpoint de login (GET retorna 405 esperado); nenhum login real foi tentado por falta de credencial fornecida nesta etapa.
- Teste integrado direcionado de login, desafio 2FA, ocultacao do token e teste de conexao: 1 passou (respostas externas simuladas).
- Backend: typecheck e build passaram. Frontend: typecheck, 16 testes e build passaram.
- A validacao completa do backend executou 42 testes, com 33 aprovados e 9 falhas pre-existentes/de ambiente: Home Assistant com valores de criptografia antigos no banco de teste; testes Gemini sem chave/retorno de modelos compatível; mocks n8n incompletos; e duas importacoes demoradas expirando pelo tunel remoto. O teste do fluxo financeiro novo passou dentro da suite completa e isoladamente.
- Nenhuma autenticacao real foi tentada por falta de credencial fornecida nesta etapa. A API publica respondeu HTTP 200; GET no endpoint de login responde 405, conforme esperado para rota POST.
# Validação da configuração TTS (Speechma/ElevenLabs)
Atualização: adicionado modo automático com consulta das cotas Speechma, ElevenLabs e Fish Audio e tentativa pela ordem salva. Falhas de rejeição explícita permitem fallback; erro de transporte/servidor interrompe a tentativa automática para evitar cobrança duplicada quando não se sabe se o primeiro provedor aceitou a síntese. O navegador deixou de trocar silenciosamente para sua voz padrão após erro remoto. A validação dos provedores reais depende das chaves e vozes existentes na conta, não testadas nesta execução.

- Backend: `npm run typecheck` e `npm run build` aprovados.
- Frontend: `npm run typecheck`, `npm run build` e `src/pages/phase5-pages.test.tsx` aprovados (14 testes).
- O teste de integração backend não executou: não há `DATABASE_URL` nem `JWT_SECRET` no ambiente local. Nenhuma chamada real aos provedores foi possível sem chaves configuradas.
- O build do frontend mantém o aviso de bundle JavaScript acima de 500 kB.

## Pesquisa automática na web do JARVIS

- Google Search Grounding do Gemini adicionado ao fluxo do Brain para perguntas de conhecimento, com URLs/fontes visíveis nos clientes web e WhatsApp.
- O teste de classificação valida que “sistema solar” permanece pergunta geral e status de disponibilidade segue como consulta operacional.
- Backend: `npm run typecheck`, `npm run build` e teste direcionado do roteador (2 testes) passaram. `npm run validate` gerou Prisma e passou typecheck/typecheck de seeds, mas a suíte parou no teste de integração porque o ambiente local não define `DATABASE_URL` e `JWT_SECRET`.
- Frontend: `npm run validate` passou (typecheck, 16 testes e build); permanece o aviso existente de bundle acima de 500 kB.
- Produção: backup dos arquivos alterados em `/opt/backups/jarvis-websearch-predeploy-20261014-112634.tar.gz` e `/opt/backups/jarvis-websearch-guard-predeploy-20261014-113023.tar.gz`; containers backend/frontend reconstruídos e em execução. API pública e frontend responderam HTTP 200, e health reportou app, banco e scheduler como `ok`.
- A configuração do administrador tem Gemini ativo pelo ambiente com modelo `gemini-2.5-flash`; não foi feita uma consulta real à API para evitar consumir quota/cobrança durante o teste. Portanto, a resposta Grounding precisa de um teste funcional no painel com uma pergunta após o deploy.
- Busca real depende de chave Gemini e modelo com grounding habilitado; o uso pode consumir quota ou cobrança da conta Gemini.

Rollback verificado por caminho: extrair o arquivo de backup acima em /opt/jarvis-home-assistant e executar docker compose up -d --build --no-deps backend frontend; os dados dos bancos nao foram alterados por esta mudanca.

## Validacao — instalacao PWA e avatar flutuante — 2026-10-14

- Frontend `npm run validate`: typecheck, 19 testes e build aprovados. Vite reportou aviso de bundle principal acima de 500 kB.
- Rota local `/install` abriu e apresentou instrucoes PC/Android e as limitacoes de PWA sem APK/EXE nativo.
- Dois testes do assistente flutuante validam que o microfone so inicia apos acao explicita e que fala chama a mesma rota IA `/voice/process` e sintetiza a resposta.
- Microfone fisico, instalacao em Android/Windows reais e wake word em segundo plano nao foram validados; nao ha hotword permanente implementada.
- Acesso de rede privada do JARVIS backend ao Home Assistant da VPS respondeu HTTP 200; health permanece `homeAssistantConfigured=false` ate criar conta e configurar token.

## Companion nativo Windows — 2026-10-14

- Adicionado o projeto `desktop/` com Electron, origem HTTPS restrita ao dominio do JARVIS, sandbox, context isolation, IPC de superficie pequena e confirmacoes nativas.
- Politica de comandos locais: 3 testes Node aprovados; reconhece apps/pastas permitidos, bloqueia terminal/path arbitrario e valida nomes de arquivos. TypeScript estrito passou.
- `/computer` documenta o estado do companion e comandos locais; o assistente flutuante entrega comandos reconhecidos ao bridge nativo e mantem perguntas gerais no `/voice/process`.
- Exclusao move para a Lixeira e pede confirmacao. Escrita nao sobrescreve. Atalhos de apps/jogos e abertura de documentos pedem confirmacao; microfone e autorizado pela bandeja do Windows antes de clicar em conversar.
- Build NSIS x64 aprovado; instalador por usuario instalado em `E:\JARVISDesktop`. O processo abriu a janela intitulada `JARVIS Home AI` e permaneceu ativo. A instalacao nao requer privilegios administrativos.
- Instalador e checksum publicados em `/install` e `/downloads/JARVIS-Desktop-Setup-x64.exe`; Cloudflare retornou HTTP 200, tamanho 111.131.660 bytes, e o download integral produziu SHA-256 `0248fb9d25173d54b882c1d410c6964e174de00597971925db2b1d13e27d4291`, igual ao artefato local e ao arquivo `.sha256.txt`.
- Frontend: TypeScript, 21 testes e build passaram. Desktop: TypeScript e 3 testes da politica de comandos passaram. Rotas locais `/install` e `/computer` retornaram HTTP 200; APIs/bancos nao foram reiniciados.
- Ainda nao validei uma sessao real com login, microfone, launch de um app ou alteracao de arquivo. O instalador nao tem assinatura digital e o Windows pode exibir SmartScreen; o usuario precisa autenticar no companion e autorizar o microfone pela bandeja antes de iniciar a captura.

## Atualizacao publicada — instrucao de microfone do companion — 2026-10-14

- Interface traduz erros de permissao do microfone em orientacao para autorizar pelo icone da bandeja e explica o atalho `Ctrl+Shift+J`; `/computer` tambem reconhece a mensagem sem depender de acentos.
- Validacao local: 21 testes frontend passaram, `tsc -b --noEmit` e `vite build` passaram. Vite continua avisando que o bundle principal excede 500 kB.
- Deploy: imagem anterior marcada `jarvis-home-assistant-frontend:pre-mic-guidance-20261014`; somente o container frontend foi reconstruido/recriado. Backend, bancos, n8n e demais containers permaneceram ativos.
- Smoke tests: frontend local `/` e `/install` HTTP 200; URLs publicas `/install`, `/computer` e checksum HTTP 200; EXE via Cloudflare HTTP 200, 111.131.660 bytes, SHA-256 conferido no arquivo servido dentro do container: `0248fb9d25173d54b882c1d410c6964e174de00597971925db2b1d13e27d4291`.
- Nao foi feito login nem teste fisico de microfone, abertura de aplicativos ou edicao/exclusao local. O instalador segue sem assinatura digital; Windows pode exibir SmartScreen.
## Auditoria multiplataforma e navegação Waze — 2026-10-14

- Frontend validado: TypeScript, 31 testes e build aprovados. Companion: typecheck/build e 3 testes aprovados.
- Backend: Prisma Client, typechecks e build TS passaram; testes bloqueados pelo ambiente local sem `DATABASE_URL` e `JWT_SECRET`, sem importar segredos de produção.
- Smoke tests online: health público app/banco OK; flags HA/n8n/WhatsApp não configuradas. Não se inferiu conectividade real de IA das flags de chave.
- Android SDK, Java e Gradle ausentes; não foi alegado APK produzido. Sem `.git`, não foi possível criar commit ou validar sincronização GitHub.
- A integração Waze publicada abre destino pesquisado ou favoritos Casa/Trabalho; frases de navegação explícitas mostram confirmação antes da abertura. O deep link oficial não foi exercitado em telefone físico nesta sessão.
- Para o estado detalhado e plano de aceite, consulte [PROJECT_AUDIT_MULTIPLATFORM.md](PROJECT_AUDIT_MULTIPLATFORM.md).
## Central de Downloads — 2026-10-14

- Artefatos locais rechecados: somente Windows x64 EXE está publicado; 111.131.660 bytes, SHA-256 confirmado e Authenticode `NotSigned`. Nenhum APK/AAB/MSI foi encontrado fora de `node_modules`.
- Nova rota autenticada `/downloads`: download/cópia de link Windows, checksum, requisitos da release, aviso de assinatura, QR code apontando para `/install`, acesso às instruções PWA e status explícito de APK/AAB indisponível. Os dois botões reais foram testados; não existe link para pacote Android inexistente.
- Frontend TypeScript, 33 testes e build aprovados. `npm audit fix` atualizou 44 pacotes compatíveis sem alteração major; `npm audit --omit=dev` encontrou zero vulnerabilidades. A auditoria completa ainda lista sete vulnerabilidades em ferramentas de desenvolvimento, cuja correção automática exigiria migração major para Tailwind 4; não foi forçada.
- Envio externo não executado: não há módulo SMTP no backend e health da instalação mostra WhatsApp não configurado. Não foram enviados e-mail ou mensagens.
- Gestão dinâmica de versões, beta/estável, assinatura, atualizador e APK/AAB permanecem pendentes. Ver [DOWNLOADS_CENTER_GUIDE.md](DOWNLOADS_CENTER_GUIDE.md).

## Auditoria de autorização do Brain — 2026-10-14

- Ações `memory.create` e `task.create` agora retornam propostas com `needsConfirmation=true`; testes de regressão conferem que a interpretação não grava esses dados.
- `/api/brain/execute-draft` valida o corpo via Zod e continua sem efeitos reais até existir autorização vinculada, expiração e uso único.
- Login próprio segue senha + JWT. 2FA, recuperação por e-mail, revogação de sessão e dispositivos confiáveis não foram implementados nem testados nesta etapa.
- Backend: Prisma generate, typecheck, build e 5 testes unitários direcionados passaram. A suite de integração não iniciou por ausência local de `DATABASE_URL` e `JWT_SECRET`; os novos testes de não persistência e validação HTTP precisam ser rodados com banco de teste configurado.
- Frontend: typecheck, 33 testes e build passaram; Vite manteve o aviso do bundle acima de 500 kB.
- Nenhum deploy na VPS ou commit/push foi executado: este checkout não possui metadados Git e não foi confirmado um caminho seguro para publicar.

## Abertura de Steam e Rust — 2026-10-14

- Causa identificada: dois atalhos Steam (pessoal e global) apontavam ao `D:\steam\steam.exe`, mas eram tratados como duas instalações ambíguas. Rust não possui atalho Start Menu, apesar de seu manifesto e executável estarem instalados em `D:\steam\steamapps`.
- Correção: deduplicação por destino/argumentos do `.lnk`; Rust usa verificação de instalação pela configuração da biblioteca Steam e inicia somente o App ID fixo 252490, após confirmação do usuário. Nenhum comando arbitrário ou caminho de executável vindo da IA é executado.
- Desktop: typecheck, build e 4 testes passaram; frontend: typecheck, 33 testes e build passaram. Backend: Prisma generate, typecheck e build passaram; Vitest não iniciou porque este ambiente não possui `DATABASE_URL` nem `JWT_SECRET`.
- Instalador NSIS x64 gerado localmente em `desktop/release/JARVIS Desktop Setup 1.0.0.exe` (111.132.539 bytes; SHA-256 `D00ECC669A012D2C1CD9F3B9B86EC74F912186AB86A93783D5E23AEB8D772A4D`). Ainda não instalado nos companions em execução nem publicado na VPS.
- Limitação: a abertura local depende do companion Windows atualizado e aberto; o site/PWA não pode iniciar programas por restrições do navegador. Não foi aberto Steam/Rust durante a validação; confirme a execução no companion atualizado.



## Voz do companion e modo imersivo — 2026-10-14

- O clique explicito em **Ativar conversa por voz** agora libera a permissao temporaria pelo IPC Electron antes de iniciar a captura; nenhum microfone inicia automaticamente.
- O painel tem controle de tela cheia, HUD responsivo e saida via Esc. A tela cheia fica dentro da janela JARVIS e nao sobrepoe outro jogo.
- Frontend: `npm run validate` passou, com typecheck, 35 testes e build. Continua o aviso do Vite sobre bundle acima de 500 kB.
- Companion: `npm run validate` passou, com typecheck, build e 4 testes.
- Backend: `npm run build` passou. A validacao completa parou na suite de integracao porque `DATABASE_URL` e `JWT_SECRET` nao estao definidos localmente; o backend nao foi alterado.
- Instalador gerado localmente: `desktop/release/JARVIS Desktop Setup 1.0.0.exe`, 111.132.451 bytes, SHA-256 `8F4694DFEF9CEB007FE154A2CB781DB30A5CAD68D2E87EE6EE8C3B93E4B70A80`.
- Validacao do microfone fisico requer instalar/abrir o companion atualizado e permitir acesso nas configuracoes do Windows. Nenhum acesso real ao microfone foi simulado.
- Publicacao ainda pendente: este checkout nao tem diretorio `.git`, e o SSH para a VPS nao autenticou por chave. O build frontend esta em `frontend/dist`; nao foi enviado ao site.

## Release JARVIS 2.0.0 — 2026-10-14

- Versao semantica atualizada nos pacotes frontend, backend e companion desktop; manifesto PWA e titulos visiveis agora apresentam JARVIS 2.0.
- Frontend 2.0.0: typecheck, 35 testes e build passaram; bundle acima de 500 kB continua como aviso do Vite.
- Desktop 2.0.0: typecheck, build e 4 testes passaram.
- Backend 2.0.0: build passou; validacao completa continua bloqueada pelos testes de integracao que exigem `DATABASE_URL` e `JWT_SECRET`.
- Instalador local: `desktop/release/JARVIS 2.0 Desktop Setup 2.0.0.exe`, 111.132.607 bytes, SHA-256 `A476928DB41B169A8E7C1613135DFF78054DF3024EDF5077CF82ABCAC741F45B`.
- O site e a Central de Downloads online ainda nao foram publicados com 2.0.0; o PWA e o EXE ficam com a versao nova apos essa publicacao.
# Release local para lojas — 2026-10-14

- Desktop: `npm run validate` passou (TypeScript, build e 4 testes). O instalador NSIS x64 2.0.0 foi gerado. Ele não está Authenticode-assinado; não publique o instalador avulso como EXE no Store antes de assinar com certificado confiável ou migrar para MSIX com identidade Partner Center.
- Android: Gradle gerou `android/release/JARVIS-2.0.0-Play-Store.aab` e `android/release/JARVIS-2.0.0-Android-test.apk`; ambos usam a chave local de upload. `apksigner` confirmou assinatura APK; `jarsigner` confirmou assinatura do AAB; `apkanalyzer` confirmou `br.com.juninnzxtec.jarvis.twa`, `2.0.0`, minSdk 24 e targetSdk 36.
- Frontend: `npm run validate` passou, com 35 testes e build. O arquivo local `assetlinks.json` foi incluído no build; o endpoint público ainda retorna `text/html`, então o domínio não está associado à TWA.
- Backend: `npm run validate` parou nos testes de integração porque `DATABASE_URL` e `JWT_SECRET` não estão definidos neste ambiente; não foram criadas credenciais de teste.
- Teste em telefone: não executado, pois `adb devices` não encontrou aparelho conectado. O fluxo de login/microfone e a experiência TWA precisam de validação em dispositivo real.
- PWA online: o domínio respondeu HTTP 200. Bubblewrap/PageSpeed devolveu HTTP 429, portanto não houve relatório de qualidade PWA completo.
- Lojas: nenhuma submissão foi feita. Permanecem necessários login e identidade no Partner Center/Play Console, metadados, política de privacidade, formulário de dados, screenshots, teste em dispositivo e o fingerprint final do certificado App Signing do Google Play.

## Preparação de CI multiplataforma — 2026-10-14

`.github/workflows/ci.yml` agora inclui jobs Windows e Android: roda validações do companion e cria instalador Windows; compila APK Android debug para validação. A execução também arquiva frontend, EXE e APK por 30 dias associados ao SHA do commit. Isso é build/CI, não deploy ou publicação. O workflow foi revisado localmente, mas não pode ser executado pelo GitHub enquanto esta cópia estiver sem metadados/remoto Git. Deploy automático ainda depende de confirmar a VPS ativa, caminho Compose e configurar credenciais protegidas; envio automático às lojas depende das contas, identidades e assinatura. O teste Android continua sem aparelho físico conectado.

## IA local Ollama — 2026-10-14

Implementado: configuração privada por usuário/admin, validação de endpoint local/rede privada sem redirects, listagem/teste de modelos e roteamento Ollama → OpenAI → Gemini no modo automático, mantendo o mesmo Brain usado por chat e voz. O runtime ainda não foi instalado no PC e a VPS não deve hospedar o modelo diante da pressão de memória observada. A instalação local foi bloqueada pela revisão automática antes de qualquer download; não foram feitas mudanças no host nem no servidor. Testes automatizados do backend precisam de `DATABASE_URL` e `JWT_SECRET`; compile/typecheck e validação frontend serão registrados abaixo após execução. Para declarar integração operacional, ainda é necessário instalar em G:, baixar `llama3.2:3b`, testar respostas e estabelecer uma VPN privada PC↔VPS. Confira `LOCAL_AI_AUDIT.md`.

### Verificação da integração Ollama — 2026-10-14

Backend: `npm run typecheck` e `npm run build` passaram; os 13 testes unitários de validação do endpoint privado passaram. A suíte total `npm run validate` alcançou Prisma generate, typecheck e typecheck:seed, mas falhou ao carregar a suíte de integração por falta de `DATABASE_URL` e `JWT_SECRET`. Frontend: typecheck, 35 testes e build passaram (aviso preexistente do Vite sobre bundle >500 kB). Não foi possível realizar teste real contra Ollama, pois o runtime não está instalado. A chamada à ferramenta para baixar o instalador oficial foi rejeitada por política antes de executar qualquer download ou gravação; essa restrição não foi contornada. O painel e o roteamento ainda não foram publicados na VPS/GitHub: este checkout não tem diretório `.git`/remoto configurado.



## Reavaliação para inferência central na VPS — 2026-10-14

A verificação read-only encontrou 3,4 GiB RAM available, 1,8 GiB de swap usado, 4 vCPU e 51 containers ativos. O espaço livre em disco (37 GB) basta para pesos de um modelo pequeno, mas não é motivo suficiente para instalar LLM no host: a margem de RAM não é segura para afirmar que os sistemas atuais ficarão estáveis. Por isso, Llama não foi instalado; GPT/Gemini continuam sendo os provedores em produção até ampliar memória e revalidar.

A integração local aceita agora o hostname de serviço interno Docker `ollama` e descarrega o modelo após 30 s ocioso. Backend typecheck/build e 13 testes de validação de endpoint passaram; os testes de integração continuam sem execução por falta das variáveis locais de banco/segredo. A VPS não foi alterada nem reiniciada. Nenhuma publicação foi feita, pois esta cópia não tem `.git` nem remoto.

### Voz personalizada Fish Audio
Implementado no checkout: upload autenticado de MP3 (máximo 8 MB), validação básica de cabeçalho, modelo privado criado via API Fish Audio, ID da voz salvo no setting e síntese com essa referência. Nenhum áudio foi enviado externamente durante esta implementação. A validação de produção exige salvar uma chave válida no painel, selecionar `Voz do jarvis.mp3` e gerar um teste.
## Atualizacao 2026-12-13 - Escopo por usuario nos dispositivos Home Assistant

Status: **VALIDADO E PUBLICADO; registro historico da implementacao**.

- Incluido `HomeAssistantDevice` com relacao exclusiva ao usuario, descoberta somente leitura e autorizacao explicita.
- O JARVIS (Brain/chat/voz/comandos) encaminha `userId` para status, entidades e execucao; chamadas sem dispositivo autorizado sao bloqueadas.
- A tela Casa Inteligente passou a exibir dispositivos autorizados e permitir adicionar/remover entidades da propria conta.
- Typecheck/build do backend, build do frontend, migration e canario remoto foram concluidos; a suite backend completa continua limitada neste Windows pela ausencia de Docker/variaveis locais.
- Apos migration/deploy, duas contas foram tratadas sem cruzamento: conta sem configuracao fica `not_configured` e entidade fora do escopo retorna `device_not_authorized`.

## Revisão Evolution e deduplicação visual — 2026-12-14

Foi validada a integração do JARVIS com a Evolution em rede privada. A instância `Geraldo Júnior` respondeu conectada e aceitou o webhook oficial; `meta-locadora` permaneceu fora do escopo do JARVIS. A Central de Integrações e o Wizard deixaram de renderizar o cartão duplicado de Evolution, preservando a compatibilidade das rotas de backend e a tela `/whatsapp`. A suíte frontend passou com 35 testes e build; a suíte backend local não completou os testes de integração porque este Windows não possui PostgreSQL disponível, enquanto os testes funcionais foram executados no backend ativo.

O frontend também passou a oferecer um diagnóstico agregado sem envio real de WhatsApp. A validação de interface manteve 35 testes aprovados e o build de produção foi gerado.

## Desktop companion e inicialização automática — 2026-12-14

- `npm run validate` do desktop: typecheck, build e 5 testes aprovados.
- O instalador x64 foi reconstruído e o executável instalado foi validado com 245.589.504 bytes e cabeçalho PE `MZ`.
- `app.setLoginItemSettings` criou a entrada `electron.app.JARVIS 2.0 Desktop` com `--jarvis-start-hidden`; o modo oculto foi verificado antes de reabrir a janela normal.
- Nenhum CMD recorrente do JARVIS apareceu durante a amostragem; o processo CMD persistente pertence ao ambiente do Codex.
- A tarefa externa `Activation-Renewal` foi exportada para a pasta de auditoria e desativada; não foi apagada.
- A tarefa `Juninnzx-Claro-Status`, que executava um PowerShell oculto a cada dois minutos e falhava com resultado 1, também foi exportada para a pasta de auditoria e desativada; não foi apagada.
- O companion instalado executou `JARVIS, abra o Google` e `abrir calculadora`, abriu os destinos e retornou `DesktopCompanionAgent` no chat.
- A janela transparente `jarvis-desktop-companion` foi localizada no canto inferior direito com o botão `Abrir JARVIS`; ela usa somente o IPC de abertura da janela principal.

## Varredura geral de interfaces e segurança visual — 2026-12-14

- Login JARVIS: removido o preenchimento/exibição de credenciais demo, adicionados `type=email`, `required`, `autocomplete` e anúncio acessível de erros.
- Portfólio: removido o include do SweetAlert traduzido que gerava `SyntaxError: Unexpected identifier 'Promessa'`; AOS agora tem fallback para tornar elementos visíveis quando o bundle opcional falhar.
- Validação: frontend 36 testes + typecheck/build aprovados; desktop 5 testes + typecheck/build aprovados; backend build aprovado; JavaScript do portfólio passou em `node --check`.
- Smoke visual: painel validado em desktop e 390×844; login JARVIS validado em 390×844; todos os endpoints auditados responderam HTTPS/200.
- Limitações: o backend não completou a suíte de integração sem `DATABASE_URL` e `JWT_SECRET`; o deploy remoto não foi executado, então a versão pública ainda não contém a correção de login.

## Companion Windows nativo e permissões — 2026-12-14

- `desktop/npm run validate`: typecheck, build e 5 testes aprovados.
- `desktop/npm run dist:win`: instalador NSIS x64 gerado com `renderer-dist` dentro do `app.asar`.
- Smoke test real: a janela abriu em `http://127.0.0.1:<porta>/login`, com a interface React empacotada localmente, sem carregar o site público como renderer.
- A API foi separada da apresentação: o renderer local usa somente `https://apijarvis.juninnzxtec.com.br/api`.
- Permissões: microfone permanece opt-in e temporário; não há câmera, escuta em segundo plano, shell arbitrário ou permissão irrestrita de arquivos.
- O instalador atualizado foi aplicado em `E:\jarvis-home-assistant\JARVIS-Desktop-installed`; o artefato em `desktop/release` tem SHA-256 `75BB3D8C5EE6060105295C72B87D9B520D9125991DDD3A81A86381D472764B87`.

## Correção de dívidas por WhatsApp — 2026-12-14

- Adicionada guarda de domínio para identificar dívida, cobrança e contas a pagar sem confundir com entrada/saída.
- Adicionado teste unitário para a guarda de dívida.
- O retorno explica os campos necessários e não grava valores no Controle Financeiro atual, que não possui endpoint separado de dívidas.

## Captura de voz e fallback de resposta — 2026-12-14

- Frontend: `npm run validate` aprovado (typecheck, build e 37 testes).
- Perguntas de texto continuam chegando ao Brain quando o controle local está pendente; comandos locais ainda exigem consentimento.
- Erros de microfone encerram o modo de conversa e restauram “Ativar conversa por voz”.
- Deploy público validado: `https://jarvis.juninnzxtec.com.br/` respondeu HTTP 200 e serviu o asset `index-CH-hSmRZ.js` da imagem `20261214-voice`.
- O reconhecimento pode continuar bloqueado pelo Windows ou pelo navegador até que o usuário habilite o microfone para o JARVIS; isso não é alterado pelo deploy.
- Companion: `npm run validate` e `npm run dist:win` aprovados; instalador x64 gerado com SHA-256 `7D311FE235EA9FF28A42C9BA431E60EF26882F3FAF0488EBFD4D4D2C94058341`.

## Sessao persistente do JARVIS Desktop — 2026-12-15

- Implementado armazenamento seguro do JWT com `safeStorage`/DPAPI e handlers IPC de carregar, salvar e limpar sessão.
- O fluxo React restaura a sessão no início, valida `/auth/me` antes de abrir o painel e apaga tokens expirados; o logout remove a sessão protegida.
- Desktop: `npm run validate` aprovado (typecheck, build e 5 testes).
- Frontend: `npm run validate` aprovado (typecheck, 37 testes e build; permanece apenas o aviso conhecido de bundle acima de 500 kB).
- Backend: `prisma generate`, typecheck e typecheck de seeds passaram; os testes de integração não iniciaram por ausência local de `DATABASE_URL` e `JWT_SECRET`.
- A publicação do instalador/VPS ainda requer gerar o novo artefato desktop e executar o canal de deploy autorizado; a mudança não altera credenciais existentes.
- Instalador x64 gerado e validado como PE (`MZ`): 111.311.377 bytes, SHA-256 `0561953B5AABBB48CDE1171B125A103D135FA6328F25EB6A6DEDFD506A1BF196`; o `app.asar` contém os três handlers de sessão.

## Relatorios com entrega WhatsApp — 2026-12-16

- Formatação revisada: pendências, sistema, atividade e resumo diário agora têm títulos, indicadores, alertas e próximos passos legíveis no celular.

- Adicionado `POST /api/reports/:kind/whatsapp` com confirmação obrigatória e destino derivado do último inbound do usuário.
- O webhook oficial reconhece pedidos de resumo/pendências/status/atividade com `ei jarvis` e encaminha um texto resumido para o mesmo número.
- A interface de Relatorios ganhou o botão WhatsApp por cartão; números são mascarados e o conteúdo enviado não inclui credenciais, payloads ou listas completas de tarefas.
- Typecheck do backend e frontend aprovados nesta rodada. A suíte de integração ainda depende de `DATABASE_URL` e `JWT_SECRET` no ambiente local.


## Integração ChatGPT financeira — candidata (2026-12-17)

MCP OAuth/PKCE com escopo financeiro, prévia/confirmacão transacional de planejamento e diagnóstico independente dos relatórios. Consulte [guia de integração](integrations/chatgpt/README.md). A publicação e a conexão de conta dependem da validação CI e da autorização do usuário. Não há dados financeiros pessoais versionados.

### Correção do formulário OAuth (2026-12-17)

A página de autorização usa `Referrer-Policy: same-origin`: navegadores podem enviar `Origin: null` em POSTs de formulário quando a política é `no-referrer`. O POST continua exigindo a origem HTTPS exata do JARVIS; não são aceitas origens nulas, ausentes ou externas. O teste de regressão cobre a política, o formulário e a rejeição de origens não autorizadas. Validação CI e publicação em produção ainda precisam ser confirmadas.
# Validação desta alteração

Typecheck/validate pendentes porque as dependências locais (`node_modules`) não estão instaladas neste worktree. Nenhuma configuração de produção foi alterada.

## Revisão da autorização ChatGPT por sessão web

- Corrigidos os erros de TypeScript introduzidos no fluxo de autorização da branch.
- A sessão web agora é transportada por cookie HttpOnly entre frontend e API; logout remove o cookie.
- A tela OAuth exibe a conta JARVIS identificada e o botão de autorização quando a sessão é válida; sem sessão, exige login e consentimento.
- Foram adicionados testes de identidade da sessão, fallback de login e logout. Nenhum deploy, credencial ou configuração de produção foi alterado nesta rodada.
