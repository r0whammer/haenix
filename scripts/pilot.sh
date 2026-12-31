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
check_claims() {
    local prior
    for prior in claim-*; do
        [[ -e $prior || -L $prior ]] || continue
        [[ -f pinned && ! -L pinned && -d $prior && ! -L $prior ]] || exit 1
        [[ -f $prior/done && ! -L $prior/done ]] && continue
        if flock -n -E 75 "$prior" true; then
            exit 1
        else
            [[ $? == 75 ]] || exit 1
        fi
    done
}
check_claims
claim=claim-$issue
[[ ! -e $claim && ! -L $claim ]] || exit 1
digest=$(sha256sum batch.json)
if [[ $# == 4 ]]; then
    decision=$("$gate" "$issue" "$(date +%s)" --rehearse)
else
    # Query inside the admission lock. Worker processes never receive the response.
    evidence=$(mktemp /tmp/haenix-admission.XXXXXXXX)
    trap 'rm -f "$evidence"' EXIT
    GH_PROMPT_DISABLED=1 timeout -k 1 15 gh api --hostname github.com graphql \
        -F number="$issue" -F query="@$query" --jq .data.repository > "$evidence"
    decision=$("$gate" "$issue" "$(date +%s)" "$evidence")
    rm -f "$evidence"
    trap - EXIT
fi
[[ $decision =~ ^([1-9][0-9]{0,3})\ ([1-9][0-9]{9})$ ]] || exit 1
seconds=${BASH_REMATCH[1]}
expires=${BASH_REMATCH[2]}
[[ $(sha256sum batch.json) == "$digest" ]] || exit 1
[[ ! -e STOP && ! -L STOP ]] || exit 1
check_claims
if [[ ! -e pinned ]]; then
    (set -C; echo "$digest" > pinned)
fi
[[ -f pinned && ! -L pinned && $(cat pinned) == "$digest" ]] || exit 1
mkdir -- "$claim"
exec 8<"$claim"
flock -xn 8
printf '%s\n' "$$" > "$claim/supervisor"
sync -f .
check_claims
[[ $(sha256sum batch.json) == "$digest" && $(cat pinned) == "$digest" ]] || exit 1
flock -u 9
[[ ! -e STOP && ! -L STOP ]] || exit 1

# Leave an entire second for clock granularity and supervisor teardown. The
# watchdog also observes absolute expiry if the machine sleeps during a run.
(( EPOCHSECONDS + seconds + 1 < expires )) || exit 1

# Bind only the fixed probe's interpreter and runtime libraries.
# No host checkout, inherited environment, sockets or network interfaces.
(
# Bubblewrap can pass arbitrary open files through exec. Replace standard
# streams at the subshell boundary and close everything else before timeout.
for descriptor in /proc/self/fd/*; do
    fd=${descriptor##*/}
    [[ $fd =~ ^[0-9]+$ ]] || exit 1
    if (( fd > 2 )); then exec {fd}<&-; fi
done
exec env -i PATH=/usr/bin:/bin /usr/bin/timeout -s KILL "$seconds" \
    /usr/bin/prlimit --as=134217728:134217728 --cpu=5:5 --fsize=4096:4096 --core=0:0 -- \
    /usr/bin/bwrap --unshare-all --die-with-parent --new-session \
    --clearenv --cap-drop ALL --chdir / --proc /proc --tmpfs /tmp \
    --ro-bind /bin/dash /bin/dash \
    --ro-bind /lib64/ld-linux-x86-64.so.2 /lib64/ld-linux-x86-64.so.2 \
    --ro-bind /lib/x86_64-linux-gnu/libc.so.6 /lib/x86_64-linux-gnu/libc.so.6 \
    -- /bin/dash -ec '
        test -z "${PILOT_SENTINEL+x}"
        test -z "${GH_TOKEN+x}${GITHUB_TOKEN+x}${SSH_AUTH_SOCK+x}${GIT_ASKPASS+x}"
        test -z "${HOME+x}${XDG_CONFIG_HOME+x}${KUBECONFIG+x}${AWS_SHARED_CREDENTIALS_FILE+x}"
        test "$PWD" = /
        for path in /home /root /run /nix /etc /usr /bin/git /bin/ssh /bin/gh /bin/nixos-rebuild \
                    /batch.json /tmp/* /tmp/.[!.]* /tmp/..?* /proc/self/fd/[3-9] /proc/self/fd/??*; do
            test ! -e "$path"
            test ! -L "$path"
        done
        while read -r name rest; do
            case "$name" in *: ) test "$name" = lo: ;; esac
        done < /proc/net/dev
        echo isolated
        read -r signal
        test "$signal" = finish
    '
) < <(exec 8<&- 9<&-; sleep 2; echo finish 2>/dev/null || true) > "$claim/result" 2>/dev/null &
worker=$!
trap 'kill -TERM "$worker" 2>/dev/null || true; wait "$worker" || true' EXIT
while kill -0 "$worker" 2>/dev/null; do
    [[ ! -e STOP && ! -L STOP && $EPOCHSECONDS -lt $expires ]] || exit 1
    sleep 0.1 8<&- 9<&-
done
trap - EXIT
wait "$worker"
[[ ! -e STOP && ! -L STOP && $EPOCHSECONDS -lt $expires && $(cat "$claim/result") == isolated ]] || exit 1
touch "$claim/done"
