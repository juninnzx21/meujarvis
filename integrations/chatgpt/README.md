# ChatGPT e planejamento financeiro
Esta integração usa MCP HTTP stateless, OAuth 2.0 authorization code com PKCE S256 e cliente CIMD do ChatGPT. Não usa o JWT administrativo como senha compartilhada. Só permite ferramentas financeiras; não executa PIX, pagamento, prompt de sistema, comando ou automação.
 
## Ativação (ambiente publicado)
1. Aplique as migrações Prisma e confirme o CI do backend e frontend antes do deploy.
2. Verifique HTTPS e os endpoints públicos `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource/api/chatgpt/mcp` no domínio oficial da API. A infraestrutura de proxy deve encaminhá-los sem remover cabeçalhos OAuth nem o redirecionamento. Se não estiverem acessíveis, ajuste o proxy com acesso autorizado à VPS.
3. Na administração do ChatGPT, crie um app MCP privado com URL `https://apijarvis.juninnzxtec.com.br/api/chatgpt/mcp`, autenticação OAuth (ou modo misto), CIMD. O callback permitido é exatamente `https://chatgpt.com/connector_platform_oauth_redirect`, e o client_id é `https://chatgpt.com/oauth/client.json`. Não habilite sem autenticação.
4. Conecte a conta pelo formulário HTTPS do próprio JARVIS. Autorize apenas o usuário desejado. Confirme as ferramentas e instale o app na conta autorizada. Não publique no workspace inteiro sem autorização.
5. Teste `finance_current`, `finance_ledger_summary` e `finance_preview_import` antes de autorizar `finance_import_planning`. Em Financeiro, o status da conexão permite revogar todos os tokens daquele usuário.
 
O acesso é exclusivo do usuário autenticado e possui escopos finance.read e finance.write. Códigos são descartáveis (2 min), tokens de acesso duram 1 hora e refresh tokens rotacionam (30 dias). Não existem dados pessoais ou credenciais nos exemplos.
 
## Importação e relatórios
- Financeiro > Sincronização do ChatGPT: selecione JSON com `snapshot` e `obligations` (veja contrato OpenAPI). Prévia obrigatória na interface. Chaves estáveis, conflitos de duplicidade e registros pagos são protegidos. O endpoint de confirmação refaz as verificações e grava em transação.
- As rotas REST autenticadas `/finance/planning/preview-chat` e `/finance/planning/confirm-chat` são o caminho recomendado para novos clientes. A rota antiga permanece por compatibilidade.
- Movimentações bancárias reais ficam no livro-caixa. Importe OFX/CSV no módulo de extratos, revise cada lançamento e confirme; não gere movimentos a partir de saldo ou de previsão.
- Relatórios e planejamento carregam de forma independente; falhas são exibidas em vez de zeros enganadores. A ausência de movimentações confirmadas direciona para a revisão/importação.
- O MCP oferece `finance_prepare_payment_reminder` e `finance_confirm_payment` para preparar lembretes e registrar pagamentos. Eles não enviam WhatsApp automaticamente; o disparo externo permanece protegido por confirmação no painel.
 
## Estado
Implementação candidata a revisão. Validar CI completo e teste OAuth real no domínio de produção antes de liberar acesso; confirmação de conta e instalação do app requerem o usuário/administrador. A conexão GitHub não dá acesso às contas financeiras.

### Correção do formulário OAuth (2026-12-17)

A página de autorização usa `Referrer-Policy: same-origin`: navegadores podem enviar `Origin: null` em POSTs de formulário quando a política é `no-referrer`. O POST continua exigindo a origem HTTPS exata do JARVIS; não são aceitas origens nulas, ausentes ou externas. O teste de regressão cobre a política, o formulário e a rejeição de origens não autorizadas. Validação CI e publicação em produção ainda precisam ser confirmadas.
# Sessão no navegador

O login web também emite um cookie `HttpOnly` de sessão, usado somente para a tela OAuth no mesmo domínio. O fluxo exibe a conta, exige consentimento explícito e oferece cancelamento; a sessão do desktop não é compartilhada.

Como o frontend e a API oficial usam subdomínios diferentes, o cliente web envia credenciais (`withCredentials`) e a API precisa manter `CORS_ORIGIN` com o domínio do frontend. O logout remove o cookie; uma sessão ausente, expirada ou inválida volta a solicitar email e senha.
