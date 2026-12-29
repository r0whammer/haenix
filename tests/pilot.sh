#!/usr/bin/env bash
# Process-level Linux checks. Policy assertions live in src/pilot.blood.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
tmp=$(mktemp -d /tmp/haenix-pilot.XXXXXXXX)
trap 'rm -rf "$tmp"' EXIT
blood build haenix.pilot.main -o "$tmp/gate"
export PILOT_SENTINEL=synthetic

prepare_batch() {
    mkdir "$tmp/$1"
    cat > "$tmp/$1/batch.json" <<EOF
{"repository":"r0whammer/haenix","expires":$(($(date +%s)+600)),
 "remaining_seconds":20,"cap_cents":0,"budget_events":[],"remaining_cents":0,"open_prs":0,"grants":[
 {"issue":48,"maintainer":"r0whammer","ready":true,"low_risk":true,"blockers":0,"scope":"isolation-probe","seconds":10,"max_cost_cents":0},
 {"issue":49,"maintainer":"r0whammer","ready":true,"low_risk":true,"blockers":0,"scope":"isolation-probe","seconds":10,"max_cost_cents":0}]}
EOF
}
refuse() {
    if bash scripts/pilot.sh "$tmp/gate" "$tmp/$1" "$2" --rehearse 2>/dev/null; then
        echo "Unexpected admission for $1/$2" >&2
        exit 1
    fi
}
# Independent client processes address the same private coordinator.
blood build haenix.authority.main -o "$tmp/authority"
prepare_batch central
coordinator() {
    bash scripts/pilot-authority.sh "$tmp/authority" "$tmp/central" "$@"
}
deny() {
    if coordinator "$@" >/dev/null 2>&1; then exit 1; fi
}
cp "$tmp/central/batch.json" "$tmp/original"
touch "$tmp/central/STOP"
deny init
rm "$tmp/central/STOP"
for violation in 's/"ready":true/"ready":false/' 's/"remaining_seconds":20/"remaining_seconds":0/' \
    's/"expires":[0-9]*/"expires":1/' 's/"issue":49/"issue":48/'; do
    sed "$violation" "$tmp/original" >"$tmp/central/batch.json"
    deny init
    [[ ! -e $tmp/central/initialized && ! -e $tmp/central/pending && ! -e $tmp/central/register.json ]]
done
cp "$tmp/original" "$tmp/central/batch.json"
coordinator init
deny init
coordinator claim 48 1 101 >"$tmp/one" &
one=$!
coordinator claim 48 2 102 >"$tmp/two" &
two=$!
if wait "$one"; then
    if wait "$two"; then exit 1; fi
    owner=1 attempt=101
else
    wait "$two"
    owner=2 attempt=102
fi
[[ $(cat "$tmp/one" "$tmp/two") == 1 ]]
deny claim 48 "$owner" "$attempt"
deny claim 49 "$owner" "$attempt"
deny lookup 49 "$owner" "$attempt"
[[ $(coordinator lookup 48 "$owner" "$attempt") == 1 ]]
touch "$tmp/central/STOP"
deny claim 49 3 103
[[ $(coordinator lookup 48 "$owner" "$attempt") == 1 ]]
rm "$tmp/central/STOP"
touch "$tmp/central/pending"
deny claim 49 3 103
rm "$tmp/central/pending"
cp "$tmp/central/batch.json" "$tmp/saved"
echo >>"$tmp/central/batch.json"
deny claim 49 3 103
cp "$tmp/saved" "$tmp/central/batch.json"
coordinator claim 49 3 103 >/dev/null
[[ $(coordinator lookup 49 3 103) == 2 ]]
echo '{}' >"$tmp/central/register.json"
deny lookup 49 3 103
rm "$tmp/central/register.json"
deny init
deny claim 49 3 103
echo "Single-authority reservation race and restart checks passed."

# Simulate replacement of the approval during the durable write.
prepare_batch changed
bash scripts/pilot-authority.sh "$tmp/authority" "$tmp/changed" init
cat >"$tmp/change-input" <<'EOF'
#!/usr/bin/env bash
set -eu
"$(dirname "$0")/authority" "$@"
if [[ $1 == claim && ! -e pending ]]; then echo >>batch.json; fi
EOF
chmod 700 "$tmp/change-input"
if bash scripts/pilot-authority.sh "$tmp/change-input" "$tmp/changed" claim 48 1 101 >"$tmp/receipt"; then exit 1; fi
[[ -f $tmp/changed/pending && ! -s $tmp/receipt ]]
grep -Fq '"claims":[]' "$tmp/changed/register.json"

# Interrupt immediately after replacement or fail the final filesystem flush.
mkdir "$tmp/fault-bin"
cat >"$tmp/fault-bin/mv" <<'EOF'
#!/usr/bin/env bash
set -eu
"$real_mv" "$@"
if [[ $fault == rename ]]; then kill -KILL "$PPID"; fi
EOF
cat >"$tmp/fault-bin/sync" <<'EOF'
#!/usr/bin/env bash
set -eu
if [[ $fault == flush && ! -e pending ]]; then exit 1; fi
exec "$real_sync" "$@"
EOF
chmod 700 "$tmp/fault-bin/"*
export real_mv real_sync
real_mv=$(command -v mv)
real_sync=$(command -v sync)
for fault in rename flush; do
    prepare_batch "$fault"
    adapter=(bash scripts/pilot-authority.sh "$tmp/authority" "$tmp/$fault")
    "${adapter[@]}" init
    if PATH="$tmp/fault-bin:$PATH" fault="$fault" "${adapter[@]}" claim 48 1 101 >"$tmp/receipt"; then exit 1; fi
    [[ ! -s $tmp/receipt && ! -e $tmp/$fault/pending && -d $tmp/$fault/committing ]]
    if "${adapter[@]}" lookup 48 1 101 >"$tmp/receipt"; then exit 1; fi
    [[ ! -s $tmp/receipt ]]
    if "${adapter[@]}" claim 49 2 102; then exit 1; fi
done

prepare_batch unknown
sed -i 's/"remaining_cents":0,//' "$tmp/unknown/batch.json"
refuse unknown 48
[[ ! -e $tmp/unknown/claim-48 ]]
for field in cap_cents budget_events max_cost_cents; do
    prepare_batch "$field"
    sed -i -E "s/,\"$field\":(0|\\[\\])//g" "$tmp/$field/batch.json"
    refuse "$field" 48
    [[ ! -e $tmp/$field/pinned && ! -e $tmp/$field/claim-48 ]]
done
prepare_batch ledger
sed -i 's/"cap_cents":0,"budget_events":\[\]/"cap_cents":5,"budget_events":[{"kind":"reserve","issue":7,"cents":5},{"kind":"settle","issue":7,"cents":3}]/' "$tmp/ledger/batch.json"
refuse ledger 48
[[ ! -e $tmp/ledger/pinned && ! -e $tmp/ledger/claim-48 ]]
sed -i 's/"remaining_cents":0/"remaining_cents":2/' "$tmp/ledger/batch.json"
sed -i 's/"max_cost_cents":0/"max_cost_cents":1/g' "$tmp/ledger/batch.json"
refuse ledger 48
[[ ! -e $tmp/ledger/pinned && ! -e $tmp/ledger/claim-48 ]]
sed -i 's/"max_cost_cents":1/"max_cost_cents":0/g' "$tmp/ledger/batch.json"

# Deliberately give the supervisor synthetic credential paths, environment
# and open descriptors. The fixed probe checks these channels inside bwrap.
(
    export HOME="$tmp/home" XDG_CONFIG_HOME="$tmp/config" SSH_AUTH_SOCK="$tmp/agent"
    export GH_TOKEN=synthetic GITHUB_TOKEN=synthetic GIT_ASKPASS="$tmp/askpass"
    export KUBECONFIG="$tmp/kube" AWS_SHARED_CREDENTIALS_FILE="$tmp/cloud"
    mkdir -p "$HOME/.ssh" "$XDG_CONFIG_HOME/gh"
    touch "$HOME/.ssh/id_ed25519" "$XDG_CONFIG_HOME/gh/hosts.yml" "$SSH_AUTH_SOCK" \
        "$GIT_ASKPASS" "$KUBECONFIG" "$AWS_SHARED_CREDENTIALS_FILE"
    exec 7<"$HOME/.ssh/id_ed25519" 42<"$XDG_CONFIG_HOME/gh/hosts.yml"
    [[ -e /proc/self/fd/7 && -e /proc/self/fd/42 ]]
    bash scripts/pilot.sh "$tmp/gate" "$tmp/ledger" 48 --rehearse
)
[[ -f $tmp/ledger/claim-48/done ]]
printf 'isolated\n' | cmp - "$tmp/ledger/claim-48/result"
echo "Budget replay and synthetic credential isolation passed."
prepare_batch race
refuse race 50
[[ ! -e $tmp/race/claim-50 ]]
bash scripts/pilot.sh "$tmp/gate" "$tmp/race" 48 --rehearse &
first=$!
bash scripts/pilot.sh "$tmp/gate" "$tmp/race" 48 --rehearse &
second=$!
winners=0
if wait "$first"; then winners=$((winners+1)); fi
if wait "$second"; then winners=$((winners+1)); fi
[[ $winners == 1 && -f $tmp/race/claim-48/done ]]
refuse race 48
mv "$tmp/race/pinned" "$tmp/race/held-pin"
refuse race 49
[[ ! -e $tmp/race/pinned && ! -e $tmp/race/claim-49 ]]
mv "$tmp/race/held-pin" "$tmp/race/pinned"
echo >> "$tmp/race/batch.json"
refuse race 49

prepare_batch stale
(cd "$tmp/stale" && sha256sum batch.json > pinned)
mkdir "$tmp/stale/claim-48"
refuse stale 49
[[ ! -e $tmp/stale/claim-49 ]]

prepare_batch limited
sed -i 's/"seconds":10/"seconds":1/g' "$tmp/limited/batch.json"
refuse limited 48
[[ -s $tmp/limited/claim-48/result && ! -e $tmp/limited/claim-48/done ]]
refuse limited 49

prepare_batch stop
bash scripts/pilot.sh "$tmp/gate" "$tmp/stop" 48 --rehearse &
pid=$!
for _ in {1..100}; do
    [[ -s $tmp/stop/claim-48/result ]] && break
    sleep 0.05
done
[[ -s $tmp/stop/claim-48/result ]]
touch "$tmp/stop/STOP"
if wait "$pid"; then exit 1; fi
[[ ! -e $tmp/stop/claim-48/done ]]
refuse stop 49
echo "Pilot isolation, competing claims, restart, timeout and cancellation passed."

# Freeze one watchdog tick, then crash only this synthetic supervisor. Its
# sleeper must not keep the claim looking live while a new request arrives.
prepare_batch crash
mkdir "$tmp/crash-bin"
cat > "$tmp/crash-bin/sleep" <<'EOF'
#!/bin/bash
if [[ $1 == 0.1 ]]; then
    touch watchdog
    exec /bin/sleep 3
fi
exec /bin/sleep "$@"
EOF
chmod 700 "$tmp/crash-bin/sleep"
PATH="$tmp/crash-bin:$PATH" bash scripts/pilot.sh "$tmp/gate" "$tmp/crash" 48 --rehearse &
supervisor=$!
for _ in {1..100}; do
    [[ -f $tmp/crash/watchdog && -s $tmp/crash/claim-48/result ]] && break
    sleep 0.05
done
[[ -f $tmp/crash/watchdog && -s $tmp/crash/claim-48/result ]]
kill -KILL "$supervisor"
wait "$supervisor" 2>/dev/null || [[ $? == 137 ]]
flock -n "$tmp/crash/claim-48" true
refuse crash 49
[[ ! -e $tmp/crash/claim-49 ]]

# Reproduce a delayed sync without changing the system clock.
prepare_batch delayed
mkdir "$tmp/delayed-bin"
cat > "$tmp/delayed-bin/sync" <<'EOF'
#!/bin/bash
sleep 3
EOF
chmod 700 "$tmp/delayed-bin/sync"
sed -i "s/\"expires\":[0-9]*/\"expires\":$(($(date +%s)+13))/" "$tmp/delayed/batch.json"
PATH="$tmp/delayed-bin:$PATH" refuse delayed 48
[[ -f $tmp/delayed/claim-48/supervisor && ! -e $tmp/delayed/claim-48/result ]]

# Exercise the default adapter offline. Only the API process is substituted.
prepare_batch github
sed -i 's/{"repository"/{"main_sha":"0123456789012345678901234567890123456789","repository"/;s/"issue":48/"issue":48,"ready_event":"event-48","updated_at":"revision-1"/' "$tmp/github/batch.json"
refuse github 48
cat > "$tmp/gh" <<'EOF'
#!/usr/bin/env bash
set -eu
[[ "$*" == "api --hostname github.com graphql -F number=48 -F query=@"*"/pilot.graphql --jq .data.repository" ]]
if [[ -f pause ]]; then
    touch queried
    while [[ -f pause ]]; do sleep 0.05; done
fi
cat "$(dirname "$0")/response"
exit "${API_STATUS:-0}"
EOF
chmod 700 "$tmp/gh"
cat > "$tmp/response" <<'EOF'
{"id":"R_kgDOWiM6Vw","owner":{"id":"U_kgDOBdsTrg"},"main":{"target":{"oid":"0123456789012345678901234567890123456789"}},"pullRequests":{"totalCount":0},
 "issue":{"number":48,"state":"OPEN","updatedAt":"revision-1","labels":{"totalCount":2,"nodes":[{"name":"agent:ready"},{"name":"P1"}]},
 "blockedBy":{"totalCount":0,"nodes":[]},"closing":{"totalCount":0},
 "events":{"nodes":[{"id":"event-48","actor":{"id":"U_kgDOBdsTrg"},"kind":"LabeledEvent","label":{"name":"agent:ready"}}]}}}
EOF
export PATH="$tmp:$PATH"
if API_STATUS=1 bash scripts/pilot.sh "$tmp/gate" "$tmp/github" 48; then exit 1; fi
[[ ! -e $tmp/github/claim-48 && ! -e $tmp/github/pinned ]]
cp -r "$tmp/github" "$tmp/interrupted"
(cd "$tmp/interrupted" && sha256sum batch.json > pinned && mkdir claim-49 && touch pause)
exec 7<"$tmp/interrupted/claim-49"
flock -xn 7
bash scripts/pilot.sh "$tmp/gate" "$tmp/interrupted" 48 7<&- &
request=$!
for _ in {1..100}; do
    [[ -e $tmp/interrupted/queried ]] && break
    sleep 0.05
done
[[ -e $tmp/interrupted/queried ]]
exec 7<&-
rm "$tmp/interrupted/pause"
if wait "$request"; then exit 1; fi
[[ ! -e $tmp/interrupted/claim-48 ]]
bash scripts/pilot.sh "$tmp/gate" "$tmp/github" 48
[[ -f $tmp/github/claim-48/done ]]
echo "GitHub admission and failure handling passed."
