# CI/CD do JARVIS

Status: CI e workflow de deploy preparados; a publicacao fica protegida por
segredos de ambiente e pelo health check pos-troca.

## O que o CI deve validar

- Backend install.
- Backend Prisma validate.
- Backend test.
- Backend build.
- Frontend install.
- Frontend test.
- Frontend build.
- Varredura basica de padroes sensiveis.

## Deploy

O workflow `.github/workflows/deploy-vps.yml` executa apenas em `push` para
`main` (ou disparo manual), usa chave SSH dedicada e known_hosts fixado, envia
`ops/deploy-vps.sh`, cria backup PostgreSQL, aplica migrations, faz build e
troca os containers somente depois de um health check local. O container
anterior permanece preservado para rollback.

Segredos necessarios no ambiente `production` do GitHub:

- `VPS_HOST`
- `VPS_USER`
- `VPS_DEPLOY_KEY`
- `VPS_KNOWN_HOSTS`

Nunca grave valores desses segredos no repositorio. O deploy automatico deve
ser ativado somente depois de cadastrar os quatro valores e executar um
`workflow_dispatch` de homologacao.
