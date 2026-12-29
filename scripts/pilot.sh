#!/usr/bin/env bash
# Ubuntu host adapter for the fixed isolation probe. No worker command input.
set -euo pipefail
umask 077
[[ $# == 3 || ( $# == 4 && $4 == --rehearse ) ]] || exit 2
[[ $1 == /* && -x $1 && $2 == /* && $3 =~ ^[1-9][0-9]*$ ]] || exit 2
gate=$1
issue=$3
query=$(realpath -e "$(dirname "$0")/pilot.graphql")
cd -P -- "$2"
[[ $PWD == "$2" && -O . && $(stat -c %a .) == 700 ]] || exit 1
[[ -f batch.json && ! -L batch.json && -O batch.json && $(stat -c %a batch.json) == 600 ]] || exit 1
exec 9<.
flock -x 9
[[ ! -e STOP && ! -L STOP ]] || exit 1

# An unlocked, incomplete reservation is evidence of an interrupted supervisor.
# Keep the reservation even after failure. Never infer permission to retry.
for prior in claim-*; do
    [[ -e $prior || -L $prior ]] || continue
    [[ -d $prior && ! -L $prior ]] || exit 1
    [[ -f $prior/done && ! -L $prior/done ]] && continue
    if flock -n -E 75 "$prior" true; then
        exit 1
    else
        [[ $? == 75 ]] || exit 1
    fi
done
claim=claim-$issue
[[ ! -e $claim && ! -L $claim ]] || exit 1
digest=$(sha256sum batch.json)
if [[ $# == 4 ]]; then
    seconds=$("$gate" "$issue" "$(date +%s)" --rehearse)
else
    # Query inside the admission lock. Worker processes never receive the response.
    evidence=$(mktemp /tmp/haenix-admission.XXXXXXXX)
    trap 'rm -f "$evidence"' EXIT
    GH_PROMPT_DISABLED=1 timeout -k 1 15 gh api --hostname github.com graphql \
        -F number="$issue" -F query="@$query" --jq .data.repository > "$evidence"
    seconds=$("$gate" "$issue" "$(date +%s)" "$evidence")
    rm -f "$evidence"
    trap - EXIT
fi
[[ $seconds =~ ^[1-9][0-9]*$ && $(sha256sum batch.json) == "$digest" ]] || exit 1
[[ ! -e STOP && ! -L STOP ]] || exit 1
if [[ ! -e pinned ]]; then
    (set -C; echo "$digest" > pinned)
fi
[[ $(cat pinned) == "$digest" ]] || exit 1
mkdir -- "$claim"
exec 8<"$claim"
flock -xn 8
printf '%s\n' "$$" > "$claim/supervisor"
sync -f .
flock -u 9
[[ ! -e STOP && ! -L STOP ]] || exit 1

# Bind only the fixed probe's interpreter and runtime libraries.
# No host checkout, inherited environment, sockets or network interfaces.
timeout -k 1 "$seconds" /usr/bin/bwrap --unshare-all --die-with-parent --new-session \
    --clearenv --cap-drop ALL --proc /proc --tmpfs /tmp \
    --ro-bind /bin/dash /bin/dash \
    --ro-bind /lib64/ld-linux-x86-64.so.2 /lib64/ld-linux-x86-64.so.2 \
    --ro-bind /lib/x86_64-linux-gnu/libc.so.6 /lib/x86_64-linux-gnu/libc.so.6 \
    -- /bin/dash -ec '
        test -z "${PILOT_SENTINEL+x}"
        for path in /home /root /run /nix /etc /usr /bin/git /bin/ssh; do
            test ! -e "$path"
        done
        while read -r name rest; do
            case "$name" in *: ) test "$name" = lo: ;; esac
        done < /proc/net/dev
        echo isolated
        read -r signal
        test "$signal" = finish
    ' 8<&- 9<&- < <(sleep 2; echo finish) > "$claim/result" &
worker=$!
trap 'kill -TERM "$worker" 2>/dev/null || true; wait "$worker" || true' EXIT
while kill -0 "$worker" 2>/dev/null; do
    [[ ! -e STOP && ! -L STOP ]] || exit 1
    sleep 0.1
done
trap - EXIT
wait "$worker"
[[ ! -e STOP && ! -L STOP && $(cat "$claim/result") == isolated ]] || exit 1
touch "$claim/done"
