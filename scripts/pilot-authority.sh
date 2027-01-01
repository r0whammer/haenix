#!/usr/bin/env bash
# Single trusted host, synthetic reservations only. Never launches a worker.
set -euo pipefail
umask 077
[[ $# == 3 || $# == 6 ]] || exit 2
gate=$1
root=$2
op=$3
[[ $gate == /* && -x $gate && $root == /* ]] || exit 2
if [[ $op == init ]]; then
    [[ $# == 3 ]] || exit 2
else
    [[ $# == 6 && ( $op == claim || $op == lookup ) ]] || exit 2
    for id in "$4" "$5" "$6"; do [[ $id =~ ^[1-9][0-9]{0,19}$ ]] || exit 2; done
fi
cd -P -- "$root"
[[ $PWD == "$root" && -O . && $(stat -c %a .) == 700 ]] || exit 1
exec 9<.
flock -x -w 10 9
private_file() {
    [[ -f $1 && ! -L $1 && -O $1 && $(stat -c %a "$1") == 600 ]]
}
private_file batch.json
# This marker survives the rename that consumes pending. Until the new
# register is durable, even a lookup could acknowledge an uncertain claim.
[[ ! -e committing && ! -L committing ]] || exit 1
if [[ $op == init ]]; then
    [[ ! -e register.json && ! -L register.json ]] || exit 1
    [[ ! -e initialized && ! -L initialized ]] || exit 1
else
    [[ -d initialized && ! -L initialized ]] || exit 1
    private_file register.json
fi
if [[ $op == lookup ]]; then
    "$gate" lookup "$4" "$5" "$6" "$EPOCHSECONDS"
    exit 0
fi
[[ ! -e STOP && ! -L STOP && ! -e pending && ! -L pending ]] || exit 1
# A failed precondition creates no file. A crash after writing pending
# requires operator reconciliation. Never remove it on a signal.
next=$("$gate" "$op" "${4:-}" "${5:-}" "${6:-}" "$EPOCHSECONDS")
[[ -n $next ]] || exit 1
if [[ $op == init ]]; then
    # Mark only a validated batch. Never silently recreate lost state.
    mkdir initialized
    sync -f .
fi
(set -C; printf '%s\n' "$next" >pending)
mkdir committing
sync -f .
# Re-evaluate after the potentially slow flush. On expiry or changed
# inputs retain pending for reconciliation and do not issue a receipt.
private_file batch.json
if [[ $op == claim ]]; then private_file register.json; fi
confirmed=$("$gate" "$op" "${4:-}" "${5:-}" "${6:-}" "$EPOCHSECONDS")
[[ $confirmed == "$next" ]] || exit 1
[[ ! -e STOP && ! -L STOP ]] || exit 1
mv -T pending register.json
sync -f .
rmdir committing
if [[ $op == claim ]]; then
    "$gate" lookup "$4" "$5" "$6" "$EPOCHSECONDS"
fi
