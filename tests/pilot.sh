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
 "remaining_seconds":20,"open_prs":0,"grants":[
 {"issue":48,"maintainer":"r0whammer","ready":true,"low_risk":true,"blockers":0,"scope":"isolation-probe","seconds":10},
 {"issue":49,"maintainer":"r0whammer","ready":true,"low_risk":true,"blockers":0,"scope":"isolation-probe","seconds":10}]}
EOF
}
refuse() {
    if bash scripts/pilot.sh "$tmp/gate" "$tmp/$1" "$2" --rehearse 2>/dev/null; then
        echo "Unexpected admission for $1/$2" >&2
        exit 1
    fi
}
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
echo >> "$tmp/race/batch.json"
refuse race 49

prepare_batch stale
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

# Exercise the default adapter offline. Only the API process is substituted.
prepare_batch github
sed -i 's/{"repository"/{"main_sha":"0123456789012345678901234567890123456789","repository"/;s/"issue":48/"issue":48,"ready_event":"event-48","updated_at":"revision-1"/' "$tmp/github/batch.json"
refuse github 48
cat > "$tmp/gh" <<'EOF'
#!/usr/bin/env bash
set -eu
[[ "$*" == "api --hostname github.com graphql -F number=48 -F query=@"*"/pilot.graphql --jq .data.repository" ]]
cat "$(dirname "$0")/response"
exit "${API_STATUS:-0}"
EOF
chmod 700 "$tmp/gh"
cat > "$tmp/response" <<'EOF'
{"id":"R_kgDOWiM6Vw","owner":{"id":"U_kgDOBdsTrg"},"main":{"target":{"oid":"0123456789012345678901234567890123456789"}},"pullRequests":{"totalCount":0},
 "issue":{"number":48,"state":"OPEN","updatedAt":"revision-1","labels":{"totalCount":1,"nodes":[{"name":"agent:ready"}]},
 "blockedBy":{"totalCount":0,"nodes":[]},"closing":{"totalCount":0},
 "events":{"nodes":[{"id":"event-48","actor":{"id":"U_kgDOBdsTrg"},"kind":"LabeledEvent","label":{"name":"agent:ready"}}]}}}
EOF
export PATH="$tmp:$PATH"
if API_STATUS=1 bash scripts/pilot.sh "$tmp/gate" "$tmp/github" 48; then exit 1; fi
[[ ! -e $tmp/github/claim-48 && ! -e $tmp/github/pinned ]]
bash scripts/pilot.sh "$tmp/gate" "$tmp/github" 48
[[ -f $tmp/github/claim-48/done ]]
echo "GitHub admission and failure handling passed."
