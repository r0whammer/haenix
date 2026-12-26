#!/usr/bin/env bash
set -euo pipefail
umask 077
[[ $PWD == /tmp/haenix-backup.???????? && $HOME == "$PWD" && -x controller ]]
[[ -n $PARENT_NET && $(readlink /proc/self/ns/net) != "$PARENT_NET" ]]
tools=$1
export USER=$(id -un)
export PGUSER="$USER"
mkdir source snapshots
cleanup() {
  if [[ -n ${writer:-} ]]; then kill "$writer" 2>/dev/null || true; wait "$writer" || true; fi
  for dir in source isolated; do
    if [[ -f $dir/db/postmaster.pid ]]; then
      pg_ctl -D "$dir/db" -m immediate stop >/dev/null 2>&1 || true
    fi
  done
}
trap cleanup EXIT
cluster() {
  export PGHOST="$PWD/$1"
  initdb -D "$PGHOST/db" --auth-local=peer --auth-host=reject --locale=C -E UTF8 >/dev/null
  pg_ctl -D "$PGHOST/db" -l /dev/null -o "-k $PGHOST -h ''" start >/dev/null
}
sql() { psql -X -v ON_ERROR_STOP=1 -Atq -d "$1" -c "$2"; }
migrate() {
  writer=$!
  for attempt in {1..90}; do
    kill -0 "$writer"
    if curl -fs --max-time 2 "http://127.0.0.1:$1" >/dev/null; then
      kill "$writer"
      wait "$writer" || [[ $? == 143 ]]
      unset writer
      return
    fi
    sleep 1
  done
  return 1
}
cluster source
createdb forgejo
createdb vaultwarden
mkdir source/{forgejo,vaultwarden} snapshots/{forgejo,vaultwarden}
cat >source/app.ini <<EOF
[database]
DB_TYPE = postgres
HOST = $PGHOST
NAME = forgejo
USER = $USER
SSL_MODE = disable
[server]
HTTP_ADDR = 127.0.0.1
HTTP_PORT = 3000
DISABLE_SSH = true
[security]
INSTALL_LOCK = true
EOF
forgejo --work-path "$PGHOST/forgejo" --config "$PGHOST/app.ini" web >/dev/null 2>&1 &
migrate 3000/api/v1/version
DATA_FOLDER="$PGHOST/vaultwarden" WEB_VAULT_ENABLED=false ROCKET_ADDRESS=127.0.0.1 ROCKET_PORT=8222 \
  DATABASE_URL="postgresql:///vaultwarden?host=$PGHOST" vaultwarden >/dev/null 2>&1 &
migrate 8222/alive

# The two application processes have exited. Only the driver can write.
sql forgejo "insert into topic (name) values ('nightly-lab')"
sql vaultwarden "insert into invitations (email) values ('lab@example.invalid')"
shopt -s nullglob
scan() {
  names=()
  for file in snapshots/"$service"/*; do names+=("${file##*/}"); done
}
tick() {
  local day=$1 hour=$2 decision expired
  scan
  decision=$(./controller tick "$day" "$hour" "${names[@]}")
  [[ $decision == capture ]] || return 0
  mkdir stage
  pg_dump -Fc -f stage/database "$service"
  cp -a "source/$service" stage/state
  tar -cf pending -C stage database state
  mv -T pending "snapshots/$service/$day"
  rm -rf stage
  scan
  expired=$(./controller expire - - "${names[@]}")
  for old in $expired; do rm -- "snapshots/$service/$old"; done
}
for service in forgejo vaultwarden; do
  cp "$tools/$service.json" policy.json
  tick 21000 1
  [[ ! -e snapshots/$service/21000 ]]
  for day in 21000 21001 21002 21003; do
    echo "$day" >"source/$service/record"
    tick "$day" 2
    echo changed >"source/$service/record"
    tick "$day" 2
  done
  scan
  ./controller list - - "${names[@]}" >>listing
done
diff -u - listing <<EOF
forgejo 21002
forgejo 21003
vaultwarden 21001
vaultwarden 21002
vaultwarden 21003
EOF
cat listing
# Only the test reviewer issues confirmations. The restore adapter reads them later.
mkdir approvals
for service in forgejo vaultwarden; do
  cp "$tools/$service.json" policy.json
  hash=$(sha256sum "snapshots/$service/21002")
  digest=$(./controller review 21002 "${hash%% *}" "$PWD")
  printf 'RESTORE-%s\n' "$digest" >"approvals/$service"
done
sql forgejo "delete from topic where name='nightly-lab'"
sql vaultwarden "delete from invitations where email='lab@example.invalid'"
pg_ctl -D source/db stop >/dev/null

# Rehash before granting any write.
permit() {
  local hash
  hash=$(sha256sum "$archive") || return 1
  ./controller restore 21002 "${hash%% *}" "$PWD" "$1"
}
for service in forgejo vaultwarden; do
  cp "$tools/$service.json" policy.json
  archive="snapshots/$service/21002"
  read -r approval <"approvals/$service"
  if permit "" 2>/dev/null || permit "${approval#RESTORE-}" 2>/dev/null; then exit 1; fi
  cp "$archive" intact
  echo changed >>"$archive"
  if permit "$approval" 2>/dev/null; then exit 1; fi
  mv intact "$archive"
  [[ $(permit "$approval") == allowed ]]
  if [[ $service == forgejo ]]; then
    mkdir isolated
    cluster isolated
  fi
  [[ $PGHOST == "$PWD/isolated" ]]
  mkdir "isolated/$service"
  tar -xf "$archive" -C "isolated/$service"
  createdb "$service"
  pg_restore --exit-on-error --single-transaction -d "$service" "isolated/$service/database"
  [[ $(cat "isolated/$service/state/record") == 21002 ]]
  diff -qr --exclude=record "source/$service" "isolated/$service/state" >/dev/null
done
[[ $(sql forgejo "select name from topic where name='nightly-lab'") == nightly-lab ]]
[[ $(sql vaultwarden "select email from invitations where email='lab@example.invalid'") == lab@example.invalid ]]
echo "Isolated PostgreSQL records and both state files verified."
