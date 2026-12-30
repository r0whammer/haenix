#!/usr/bin/env bash
set -euo pipefail
[[ -n ${FLEET_PARENT_NET:-} && $(readlink /proc/self/ns/net) != "$FLEET_PARENT_NET" ]]
[[ -x ./controller && -f plan.json && ! -e code && ! -e safe ]]
umask 077
tools=$1
PATH="$(cat "$tools/path"):$PATH"
export PATH
unset HTTP_PROXY HTTPS_PROXY ALL_PROXY http_proxy https_proxy all_proxy
export HOME="$PWD" XDG_DATA_HOME="$PWD/data" XDG_CONFIG_HOME="$PWD/config"
USER=$(id -un)
export USER
export PGUSER="$USER"
pids=()
cleanup() {
  if [[ -n ${worker:-} ]]; then kill "$worker" 2>/dev/null || true; fi
  for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null || true; done
  for host in code safe; do
    if [[ -f $host/db/postmaster.pid ]]; then
      pg_ctl -D "$host/db" -m immediate stop >/dev/null 2>&1 || true
    fi
  done
  wait || true
}
trap cleanup EXIT

start_host() {
  local host=$1 domain port
  mkdir "$host"
  export PGHOST="$PWD/$host"
  initdb -D "$host/db" --auth-local=peer --auth-host=reject --locale=C -E UTF8 >/dev/null
  pg_ctl -D "$host/db" -l "$PGHOST/postgres.log" -o "-k $PGHOST -h ''" start >/dev/null
  case "$host" in
    code)
      domain=git.code.test
      port=8443
      createdb forgejo
      cat >code/app.ini <<EOF
[database]
DB_TYPE = postgres
HOST = $PGHOST
NAME = forgejo
USER = $USER
SSL_MODE = disable
[server]
HTTP_ADDR = 127.0.0.1
HTTP_PORT = 3000
ROOT_URL = https://git.code.test:8443/
DISABLE_SSH = true
[security]
INSTALL_LOCK = true
[service]
DISABLE_REGISTRATION = true
EOF
      forgejo --work-path "$PGHOST" --config "$PGHOST/app.ini" web >code/app.log 2>&1 &
      ;;
    safe)
      domain=vault.safe.test
      port=9443
      createdb vaultwarden
      mkdir safe/data
      DATA_FOLDER="$PGHOST/data" WEB_VAULT_ENABLED=false SIGNUPS_ALLOWED=false \
        DOMAIN=https://vault.safe.test:9443 ROCKET_ADDRESS=127.0.0.1 ROCKET_PORT=8222 \
        DATABASE_URL="postgresql:///vaultwarden?host=$PGHOST" \
        vaultwarden >safe/app.log 2>&1 &
      ;;
    *) return 1 ;;
  esac
  pids+=("$!")
  cat >"$host/Caddyfile" <<EOF
{
  admin off
  skip_install_trust
  auto_https disable_redirects
}
https://$domain:$port {
  $(cat "$tools/$host")
}
EOF
  XDG_DATA_HOME="$PGHOST" caddy run --config "$host/Caddyfile" >"$host/proxy.log" 2>&1 &
  pids+=("$!")
  echo lab-v1 >"$host/revision"
}

probe() {
  local host=$1 domain=$2 port=$3 path=$4 database=$5
  local ca="$host/caddy/pki/authorities/local/root.crt"
  [[ -f $ca ]] &&
    curl --silent --fail --max-time 3 --cacert "$ca" --resolve "$domain:$port:127.0.0.1" \
      "https://$domain:$port/$path" >/dev/null &&
    [[ $(psql -X -h "$PWD/$host" -d "$database" -Atc \
      "select count(*) from pg_tables where schemaname='public'") -gt 0 ]]
}

observe() {
  local revision='' healthy=false
  if [[ -d $1 ]]; then
    revision=$(cat "$1/revision") || return 1
    [[ $revision == lab-v1 ]] || return 1
    if probe "$@"; then healthy=true; fi
  fi
  printf '{"name":"%s","revision":"%s","healthy":%s}' "$1" "$revision" "$healthy"
}

sample() {
  {
    printf '['
    observe code git.code.test 8443 api/v1/version forgejo || return 1
    printf ','
    observe safe vault.safe.test 9443 alive vaultwarden || return 1
    printf ']'
  } >observed.json
}

await_health() {
  for _ in {1..90}; do
    if probe "$@"; then return; fi
    sleep 1
  done
  echo "$1 health timeout" >&2
  return 1
}

sample
coproc ROLLOUT { exec ./controller rollout; }
worker=$ROLLOUT_PID
read -r -t 10 command <&"${ROLLOUT[0]}"
[[ $command == "start code" ]]
start_host code
await_health code git.code.test 8443 api/v1/version forgejo
original=${pids[0]}
# Interrupt before acknowledging the start. Discard all observations.
kill -KILL "$worker"
status=0
wait "$worker" 2>/dev/null || status=$?
[[ $status == 137 ]]
unset worker
rm observed.json
sample
coproc RESUME { exec ./controller rollout; }
worker=$RESUME_PID
exec {responses}<&"${RESUME[0]}"
read -r -t 10 command <&"$responses"
[[ $command == "start safe" ]]
start_host safe
await_health safe vault.safe.test 9443 alive vaultwarden
sample
printf '\n' >&"${RESUME[1]}"
read -r -t 10 command <&"$responses"
exec {responses}<&-
[[ $command == complete ]]
wait "$worker"
unset worker
kill -0 "$original"
echo "Fleet rollout resumed. Both PostgreSQL-backed HTTPS routes passed."
