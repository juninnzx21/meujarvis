#!/usr/bin/env bash
set -Eeuo pipefail

# Controlled JARVIS deployment for the Hostinger VPS.
# The live containers keep their secrets and persistent storage; this script
# only rebuilds the images from the requested branch and swaps the containers
# after a local health check passes.

# The live deployment checkout is the source of truth for this VPS.  Do not
# silently fall back to the old recovery clone: a wrong root must stop before
# any checkout, backup, migration or container operation.
CANONICAL_ROOT="/srv/jarvis-deploy-5f80d2b"
ROOT="${JARVIS_DEPLOY_ROOT:-$CANONICAL_ROOT}"
BRANCH="${JARVIS_DEPLOY_BRANCH:-main}"
EXPECTED_COMMIT="${JARVIS_DEPLOY_EXPECTED_COMMIT:-}"
PRODUCTION_BASE_COMMIT="${JARVIS_DEPLOY_BASE_COMMIT:-5824ccbf55dc27365e8599ab1d9cdb8cab589838}"
REPOSITORY="${JARVIS_REPOSITORY:-https://github.com/juninnzx21/meujarvis.git}"
BACKUP_DIR="/srv/juninnzx-recovery/validation/jarvis-staging/backups"
BACKEND="juninnzx-jarvis-staging-backend"
FRONTEND="juninnzx-jarvis-staging-frontend"
PG="juninnzx-jarvis-staging-pg"
NETWORK="juninnzx-jarvis-staging-internal"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
PREVIOUS_SUFFIX="previous-${STAMP}"

log() { printf '[jarvis-deploy] %s\n' "$*"; }
die() { log "ERROR: $*"; exit 1; }

# These checks intentionally happen before mkdir, git fetch/reset, backup,
# migration, image build or container changes.  The expected SHA is embedded
# in the release script by the workflow, so sudo does not need to preserve an
# environment variable.
[[ "$ROOT" == "$CANONICAL_ROOT" ]] || die "unexpected deployment root: expected=$CANONICAL_ROOT actual=$ROOT"
[[ "$BRANCH" == "main" ]] || die "deployment branch must be main"
[[ "$EXPECTED_COMMIT" =~ ^[0-9a-f]{40}$ ]] || die "expected commit is required and must be a 40-character SHA-1"
[[ "$PRODUCTION_BASE_COMMIT" =~ ^[0-9a-f]{40}$ ]] || die "production base commit must be a 40-character SHA-1"
[[ -d "$ROOT/.git" ]] || die "canonical deployment checkout is missing: $ROOT"

command -v docker >/dev/null || die "docker not found"
command -v git >/dev/null || die "git not found"
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

if [[ ! -d "$ROOT/.git" ]]; then
  die "canonical deployment checkout is missing: $ROOT"
else
  # Update the remote-tracking ref explicitly. A plain `git fetch origin main`
  # may leave only FETCH_HEAD in this checkout, while the release gate below
  # intentionally reads origin/main.
  git -C "$ROOT" fetch --prune origin "$BRANCH:refs/remotes/origin/$BRANCH"
fi
REMOTE_COMMIT="$(git -C "$ROOT" rev-parse "origin/$BRANCH")"
[[ "$REMOTE_COMMIT" == "$EXPECTED_COMMIT" ]] || die "unexpected remote source commit: expected=$EXPECTED_COMMIT actual=$REMOTE_COMMIT"
git -C "$ROOT" reset --hard "$EXPECTED_COMMIT"
COMMIT="$(git -C "$ROOT" rev-parse HEAD)"
[[ "$COMMIT" == "$EXPECTED_COMMIT" ]] || die "unexpected source commit: expected=$EXPECTED_COMMIT actual=$COMMIT"
git -C "$ROOT" cat-file -e "$PRODUCTION_BASE_COMMIT^{commit}" || die "production base commit is not present in the checkout: $PRODUCTION_BASE_COMMIT"
git -C "$ROOT" merge-base --is-ancestor "$PRODUCTION_BASE_COMMIT" "$COMMIT" || die "release does not contain production base commit: $PRODUCTION_BASE_COMMIT"
log "source commit $COMMIT"

[[ "$(docker inspect -f '{{.State.Running}}' "$BACKEND" 2>/dev/null || true)" == "true" ]] || die "live backend is not running"
[[ "$(docker inspect -f '{{.State.Running}}' "$FRONTEND" 2>/dev/null || true)" == "true" ]] || die "live frontend is not running"

DB_BACKUP="$BACKUP_DIR/pre-deploy-${STAMP}.sql.gz"
log "creating database backup"
set -o pipefail
docker exec "$PG" pg_dump -U postgres -d jarvis_staging --no-owner --no-privileges | gzip -c > "$DB_BACKUP"
gzip -t "$DB_BACKUP"
chmod 600 "$DB_BACKUP"
[[ "$(stat -c '%s' "$DB_BACKUP")" -gt 1000 ]] || die "database backup is unexpectedly small"
log "database backup verified"

log "building backend image"
docker build -t "juninnzx-jarvis-backend:$COMMIT" "$ROOT/backend" >/dev/null
log "building frontend image"
docker build -t "juninnzx-jarvis-frontend:$COMMIT" "$ROOT/frontend" >/dev/null

ENV_FILE="$(mktemp /run/jarvis-deploy-env.XXXXXX)"
cleanup() { rm -f "$ENV_FILE"; }
trap cleanup EXIT
chmod 600 "$ENV_FILE"
docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "$BACKEND" > "$ENV_FILE"
# Keep the live container's secrets and integration settings, while allowing
# the operator to explicitly turn on the safe scheduler for this deployment.
# The scheduler itself still blocks WhatsApp, shell, mass messaging and
# sensitive Home Assistant actions.
if [[ -n "${JARVIS_SCHEDULER_ENABLED:-}" ]]; then
  sed -i '/^SCHEDULER_ENABLED=/d' "$ENV_FILE"
  printf 'SCHEDULER_ENABLED=%s\n' "$JARVIS_SCHEDULER_ENABLED" >> "$ENV_FILE"
fi
if [[ -n "${JARVIS_APP_VERSION:-}" ]]; then
  sed -i '/^APP_VERSION=/d' "$ENV_FILE"
  printf 'APP_VERSION=%s\n' "$JARVIS_APP_VERSION" >> "$ENV_FILE"
fi
# Keep the webhook secret outside Git and outside the live container's
# inspectable command line. The operator provisions this root-owned file once;
# every release reuses it without exposing the value in CI logs or source.
WEBHOOK_SECRET_FILE="${JARVIS_WEBHOOK_SECRET_FILE:-/srv/juninnzx-recovery/validation/jarvis-staging/secrets/jarvis-webhook.env}"
if [[ -f "$WEBHOOK_SECRET_FILE" ]]; then
  [[ "$(stat -c '%a' "$WEBHOOK_SECRET_FILE")" == "600" ]] || die "webhook secret file must be mode 600"
  grep -Eq '^EVOLUTION_WEBHOOK_SECRET=.+$' "$WEBHOOK_SECRET_FILE" || die "webhook secret file is missing EVOLUTION_WEBHOOK_SECRET"
  sed -i '/^EVOLUTION_WEBHOOK_SECRET=/d' "$ENV_FILE"
  cat "$WEBHOOK_SECRET_FILE" >> "$ENV_FILE"
else
  die "webhook secret file is missing: $WEBHOOK_SECRET_FILE"
fi

clear_non_live_db_clients() {
  # The live backend is pinned to .3 on the staging network. Other clients
  # belong to one-shot migrations or retired containers; retry briefly because
  # Prisma's child engine can close its socket a moment after the command exits.
  for _ in 1 2 3 4; do
    docker exec "$PG" psql -U postgres -d jarvis_staging -v ON_ERROR_STOP=1 -c \
      "select pg_terminate_backend(pid) from pg_stat_activity where datname = 'jarvis_staging' and client_addr is not null and client_addr <> '172.28.44.3'::inet" \
      >/dev/null 2>&1 || true
    sleep 2
  done
}

log "applying database migrations"
docker run --rm --env-file "$ENV_FILE" --network "$NETWORK" "juninnzx-jarvis-backend:$COMMIT" npx prisma migrate deploy >/dev/null
clear_non_live_db_clients

NEXT_BACKEND="${BACKEND}-next"
NEXT_FRONTEND="${FRONTEND}-next"
docker rm -f "$NEXT_BACKEND" "$NEXT_FRONTEND" >/dev/null 2>&1 || true

docker create --name "$NEXT_BACKEND" --restart unless-stopped --env-file "$ENV_FILE" \
  --mount type=bind,src=/srv/juninnzx-recovery/validation/jarvis-source-20261015/n8n,dst=/n8n,readonly \
  --mount type=bind,src=/srv/juninnzx-recovery/validation/jarvis-staging/storage,dst=/app/storage \
  --network "$NETWORK" --network-alias "$BACKEND" "juninnzx-jarvis-backend:$COMMIT" >/dev/null
for net in jarvis-evolution-private jarvis-home-private juninnzx-evolution-validation-internal rc1-evolution-outbound; do
  docker network connect "$net" "$NEXT_BACKEND"
done
docker create --name "$NEXT_FRONTEND" --restart unless-stopped --network "$NETWORK" \
  --network-alias "$FRONTEND" "juninnzx-jarvis-frontend:$COMMIT" >/dev/null
docker start "$NEXT_BACKEND" "$NEXT_FRONTEND" >/dev/null

healthy=0
for _ in $(seq 1 30); do
  if docker exec "$NEXT_BACKEND" node --input-type=module -e \
    "const r=await fetch('http://127.0.0.1:3001/api/health/public'); if(!r.ok) process.exit(1); const j=await r.json(); if(j.app!=='ok'||j.database!=='ok') process.exit(2);" \
    >/dev/null 2>&1; then
    healthy=1
    break
  fi
  sleep 2
done
[[ "$healthy" == 1 ]] || die "new backend failed local health check"
docker exec "$NEXT_FRONTEND" node -e "fetch('http://127.0.0.1:5173/').then(r=>{if(!r.ok)process.exit(1)})"
log "new containers passed local health checks"
# Close the temporary backend before moving it off the dynamic network address.
# Otherwise its Prisma pool stays attached to PostgreSQL under that address and
# becomes an orphaned set of connections after the static .3 swap.
docker stop -t 20 "$NEXT_BACKEND" >/dev/null

rollback() {
  log "rolling back to previous containers"
  docker stop -t 20 "$BACKEND" "$FRONTEND" >/dev/null 2>&1 || true
  docker rm -f "$BACKEND" "$FRONTEND" >/dev/null 2>&1 || true
  docker rename "${BACKEND}-${PREVIOUS_SUFFIX}" "$BACKEND" >/dev/null 2>&1 || true
  docker rename "${FRONTEND}-${PREVIOUS_SUFFIX}" "$FRONTEND" >/dev/null 2>&1 || true
  docker network connect --ip 172.28.44.3 --alias "$BACKEND" "$NETWORK" "$BACKEND" >/dev/null 2>&1 || true
  docker network connect --ip 172.31.42.3 --alias "$BACKEND" jarvis-evolution-private "$BACKEND" >/dev/null 2>&1 || true
  docker network connect --ip 172.29.82.3 --alias "$BACKEND" jarvis-home-private "$BACKEND" >/dev/null 2>&1 || true
  docker network connect --ip 172.28.42.6 --alias "$BACKEND" juninnzx-evolution-validation-internal "$BACKEND" >/dev/null 2>&1 || true
  docker network connect --ip 172.16.13.3 --alias "$BACKEND" rc1-evolution-outbound "$BACKEND" >/dev/null 2>&1 || true
  docker network connect --ip 172.28.44.4 --alias "$FRONTEND" "$NETWORK" "$FRONTEND" >/dev/null 2>&1 || true
  docker start "$BACKEND" "$FRONTEND" >/dev/null 2>&1 || true
}

for c in "$BACKEND" "$FRONTEND"; do docker stop -t 20 "$c" >/dev/null; done
docker rename "$BACKEND" "${BACKEND}-${PREVIOUS_SUFFIX}"
docker rename "$FRONTEND" "${FRONTEND}-${PREVIOUS_SUFFIX}"

# Release old static endpoints, then attach the tested containers to the exact
# addresses used by the reverse proxy and integration bridges.
for net in jarvis-evolution-private jarvis-home-private juninnzx-evolution-validation-internal "$NETWORK" rc1-evolution-outbound; do
  docker network disconnect -f "$net" "${BACKEND}-${PREVIOUS_SUFFIX}" >/dev/null 2>&1 || true
done
docker network disconnect -f "$NETWORK" "${FRONTEND}-${PREVIOUS_SUFFIX}" >/dev/null 2>&1 || true
for net in jarvis-evolution-private jarvis-home-private juninnzx-evolution-validation-internal "$NETWORK" rc1-evolution-outbound; do
  docker network disconnect -f "$net" "$NEXT_BACKEND" >/dev/null 2>&1 || true
done
docker network disconnect -f "$NETWORK" "$NEXT_FRONTEND" >/dev/null 2>&1 || true
docker network connect --ip 172.28.44.3 --alias "$BACKEND" "$NETWORK" "$NEXT_BACKEND"
docker network connect --ip 172.31.42.3 --alias "$BACKEND" jarvis-evolution-private "$NEXT_BACKEND"
docker network connect --ip 172.29.82.3 --alias "$BACKEND" jarvis-home-private "$NEXT_BACKEND"
docker network connect --ip 172.28.42.6 --alias "$BACKEND" juninnzx-evolution-validation-internal "$NEXT_BACKEND"
docker network connect --ip 172.16.13.3 --alias "$BACKEND" rc1-evolution-outbound "$NEXT_BACKEND"
docker network connect --ip 172.28.44.4 --alias "$FRONTEND" "$NETWORK" "$NEXT_FRONTEND"
docker rename "$NEXT_BACKEND" "$BACKEND"
docker rename "$NEXT_FRONTEND" "$FRONTEND"
docker start "$BACKEND" >/dev/null

healthy=0
for _ in $(seq 1 30); do
  if docker exec "$BACKEND" node --input-type=module -e \
    "const r=await fetch('http://127.0.0.1:3001/api/health/public'); if(!r.ok) process.exit(1); const j=await r.json(); if(j.app!=='ok'||j.database!=='ok') process.exit(2);" \
    >/dev/null 2>&1; then
    healthy=1
    break
  fi
  sleep 2
done
if [[ "$healthy" != 1 ]]; then
  rollback
  die "post-swap backend health failed"
fi

# Run the cleanup once more after the new backend is healthy. This catches any
# delayed Prisma migration sockets that appeared while the containers swapped.
clear_non_live_db_clients

# The previous containers are stopped and detached before the swap. Remove
# those exact, rollback-only containers after the new pair passes its health
# check so repeated deploys cannot leave stale application processes (and
# database connections) behind. The database backup above remains available
# for recovery if a rollback is ever needed later.
docker rm -f "${BACKEND}-${PREVIOUS_SUFFIX}" "${FRONTEND}-${PREVIOUS_SUFFIX}" >/dev/null 2>&1 || true

log "deployment complete commit=$COMMIT backup=$DB_BACKUP"

