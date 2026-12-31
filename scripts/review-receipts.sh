#!/usr/bin/env bash
# Installed beside review-gate.sh. The service owns both the policy and
# per-attempt directory. No untrusted checkout, Git config or signing keys.
set -euo pipefail
umask 077
[[ $# == 4 && ($1 == pre-push || $1 == handoff) && $2 == /* ]] || exit 2
policy=$(dirname "$(realpath -e "$0")")
cd -P -- "$2"
[[ $PWD == "$2" && -O . && $(stat -c %a .) == 700 ]] || exit 1
exec 9<.
flock -xn 9
[[ ! -e STOP && ! -L STOP ]] || exit 1
if [[ $1 == pre-push ]]; then
    # Consume even refused attempts. Returning to an old tip cannot revive one.
    (set -C; printf 'attempted\n' > attempted)
fi
roster=$policy/roster.json
for file in request "$roster"; do
    [[ -f $file && ! -L $file && -O $file && $(stat -c %a "$file") == 600 ]] || exit 1
done
read -r branch base head previous author risk nonce extra < request
[[ -z $extra && $branch =~ ^[a-zA-Z0-9][a-zA-Z0-9._/-]*$ && $branch != main &&
    $base =~ ^[0-9a-f]{40}$ && $head =~ ^[0-9a-f]{40}$ && $base != "$head" &&
    $previous =~ ^[0-9a-f]{40}$ && $previous != "$head" && $author =~ ^U_[A-Za-z0-9_-]+$ &&
    $base == "$3" && $head == "$4" && ($risk == routine || $risk == critical) &&
    $nonce =~ ^[0-9a-f]{64}$ ]] || exit 1
git check-ref-format "refs/heads/$branch"
tmp=$(mktemp -d /tmp/haenix-receipts.XXXXXXXX)
trap 'rm -rf "$tmp"' EXIT
human=$(jq -er '.human | strings' "$roster")
[[ $human == '' || $human =~ ^U_[A-Za-z0-9_-]+$ ]] || exit 1
declare -A ids keys
ids[$author]=1
if [[ -n $human ]]; then
    [[ $human != "$author" ]] || exit 1
    ids[$human]=1
fi
roles=(correctness security)
if [[ $1 == handoff ]]; then roles+=(evaluator); fi
for role in "${roles[@]}"; do
    [[ -f $role.sig && ! -L $role.sig ]] || exit 1
    id=$(jq -er --arg role "$role" '.[$role].id | strings' "$roster")
    key=$(jq -er --arg role "$role" '.[$role].key | strings' "$roster")
    [[ $id =~ ^U_[A-Za-z0-9_-]+$ && $key =~ ^ssh-ed25519\ [A-Za-z0-9+/]+={0,2}$ ]] || exit 1
    printf '%s\n' "$key" >"$tmp/pub"
    fingerprint=$(ssh-keygen -lf "$tmp/pub" -E sha256 | cut -d' ' -f2)
    [[ $fingerprint =~ ^SHA256:[A-Za-z0-9+/]+$ ]] || exit 1
    [[ ! ${ids[$id]+set} && ! ${keys[$fingerprint]+set} ]] || exit 1
    ids[$id]=1
    keys[$fingerprint]=1
    printf '%s %s\n' "$id" "$key" >"$tmp/allowed"
    printf 'haenix-v1 r0whammer/haenix main %s %s %s %s %s %s %s %s %s PASS findings=0\n' \
        "$branch" "$base" "$head" "$previous" "$author" "$risk" "$nonce" "$role" "$id" |
        ssh-keygen -Y verify -q -f "$tmp/allowed" -I "$id" -n haenix-review-v1 -s "$role.sig"
    jq -n --arg id "$id" --arg fingerprint "$fingerprint" '{id:$id,fingerprint:$fingerprint}' >"$tmp/$role"
done
seal=$(sha256sum request "$roster" correctness.sig security.sig)
if [[ $1 == pre-push ]]; then
    # Single use. A failed publication must go back through both reviews.
    refs=$(GIT_TERMINAL_PROMPT=0 timeout 20 git ls-remote --heads https://github.com/r0whammer/haenix.git \
        refs/heads/main "refs/heads/$branch")
    actual=$(awk -v name="refs/heads/$branch" '$2 == name {print $1}' <<<"$refs")
    [[ $(awk '$2 == "refs/heads/main" {print $1}' <<<"$refs") == "$base" &&
        ${actual:-0000000000000000000000000000000000000000} == "$previous" ]] || exit 1
    (set -C; printf '%s\n' "$seal" > admitted)
    exit 0
fi
[[ -f admitted && ! -L admitted && -O admitted && $(cat admitted) == "$seal" ]] || exit 1
jq -n --arg author "$author" --arg branch "$branch" --arg base "$base" --arg head "$head" \
    --arg risk "$risk" --arg human "$human" --arg nonce "$nonce" --slurpfile c "$tmp/correctness" \
    --slurpfile s "$tmp/security" --slurpfile e "$tmp/evaluator" \
    '{author:$author,branch:$branch,base:$base,head:$head,risk:$risk,human:$human,nonce:$nonce,
      correctness:$c[0],security:$s[0],evaluator:$e[0]}'
