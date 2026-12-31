#!/usr/bin/env bash
# Process boundary tests. Only private, ephemeral test keys and stubbed HTTP.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp scripts/review-{gate.sh,gate.graphql,receipts.sh} "$tmp/"
blood build haenix.review_gate.main -o "$tmp/review-gate"
cd "$tmp"
export FIXTURE=$tmp
export PATH="$tmp:$PATH"
base=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
head=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
previous=0000000000000000000000000000000000000000
attempt=0
fresh() {
    attempt=$((attempt + 1))
    dir="$tmp/case-$attempt"
    mkdir "$dir"
    printf 'task %s %s %s U_author critical %064x\n' "$base" "$head" "$previous" "$attempt" >"$dir/request"
    pre=(bash review-receipts.sh pre-push "$dir" "$base" "$head")
    sign correctness correctness PASS
    sign security security PASS
}
echo '{"human":"U_human"}' >roster.json
for role in correctness security evaluator stranger; do
    ssh-keygen -q -t ed25519 -N '' -C test -f "$role"
    key=$(cut -d' ' -f1,2 "$role.pub")
    jq --arg role "$role" --arg key "$key" '.[$role] = {id:("U_" + $role),key:$key}' roster.json >next
    mv next roster.json
done
sign() {
    printf 'haenix-v1 r0whammer/haenix main %s %s U_%s %s findings=0\n' \
        "$(cat "$dir/request")" "$1" "$1" "$3" |
        ssh-keygen -Y sign -q -n haenix-review-v1 -f "$2" >"$dir/$1.sig"
}
deny() {
    if "$@" >rejected 2>&1; then echo 'Unexpected approval' >&2; exit 1; fi
}
real_git=$(command -v git)
export real_git
cat >git <<'EOF'
#!/usr/bin/env bash
if [[ $1 == check-ref-format ]]; then exec "$real_git" "$@"; fi
[[ $1 == ls-remote ]] || exit 1
cat "$FIXTURE/refs"
EOF
cat >curl <<'EOF'
#!/usr/bin/env bash
cat >/dev/null
case ${!#} in
    */graphql)
        if [[ -e $FIXTURE/first ]]; then
            mv "$FIXTURE/first" "$FIXTURE/second"
            cat "$FIXTURE/pr"
        elif [[ -e $FIXTURE/second ]]; then
            mv "$FIXTURE/second" "$FIXTURE/observed"
            cat "$FIXTURE/changed"
        else
            cat "$FIXTURE/pr"
        fi;;
    */attempts/2/jobs*) cat "$FIXTURE/jobs";;
    */actions/runs\?*) cat "$FIXTURE/runs";;
    *) exit 1;;
esac
EOF
chmod +x git curl
printf '%s\trefs/heads/main\n' "$base" >refs
fresh
mv "$dir/correctness.sig" held
deny "${pre[@]}"
fresh
mv "$dir/security.sig" held
deny "${pre[@]}"
fresh
sign security stranger PASS
deny "${pre[@]}"
fresh
sign security security FIX
deny "${pre[@]}"
fresh
cp roster.json original
jq '.security.key = .correctness.key' original >roster.json
sign security correctness PASS
deny "${pre[@]}"
cp original roster.json
other=cccccccccccccccccccccccccccccccccccccccc
# Move the stubbed main too. Every field except one stale signature must
# be valid. Neither reviewer can carry an approval across either change.
for role in correctness security; do
    fresh
    sed -i "s/$base/$other/" "$dir/request"
    printf '%s\trefs/heads/main\n' "$other" >refs
    sign "$role" "$role" PASS
    deny bash review-receipts.sh pre-push "$dir" "$other" "$head"
    fresh
    sed -i "s/$head/$other/" "$dir/request"
    printf '%s\trefs/heads/main\n' "$base" >refs
    sign "$role" "$role" PASS
    deny bash review-receipts.sh pre-push "$dir" "$base" "$other"
done
fresh
printf '%s\trefs/heads/main\n' "$head" >refs
deny "${pre[@]}"
printf '%s\trefs/heads/main\n' "$base" >refs
deny "${pre[@]}"
fresh
printf '%s\trefs/heads/task\n' "$other" >>refs
deny "${pre[@]}"
printf '%s\trefs/heads/main\n' "$base" >refs
deny "${pre[@]}"
fresh
"${pre[@]}"
deny "${pre[@]}"

jq -n --arg b "$base" --arg h "$head" '
    {data:{repository:{id:"R_kgDOWiM6Vw",main:{target:{oid:$b}},
      workflows:{oid:"99d7aca734c4a11dfefc707ca8cac2f22d294b95"},
      collaborators:{totalCount:1,edges:[{permission:"WRITE",node:{id:"U_human"}}]},
      pullRequest:{number:8,state:"OPEN",isDraft:false,mergeable:"MERGEABLE",
        baseRefName:"main",headRefName:"task",baseRefOid:$b,headRefOid:$h,
        headRepository:{id:"R_kgDOWiM6Vw"},author:{id:"U_author"},autoMergeRequest:null,
        reviewThreads:{totalCount:0,nodes:[]},latestOpinionatedReviews:{totalCount:1,nodes:[
          {author:{__typename:"User",id:"U_human"},state:"APPROVED",lastEditedAt:null,commit:{oid:$h},
           body:("Haenix security APPROVE r0whammer/haenix#8 " + $b + " " + $h)}]},
        commits:{totalCount:1,nodes:[{commit:{authors:{totalCount:1,nodes:[{user:{id:"U_author"}}]},
          committer:{user:{id:"U_author"}}}}]}}}}}' >./pr
jq -n --arg b "$base" --arg h "$head" '
    {total_count:1,workflow_runs:[{id:123,run_attempt:2,workflow_id:472333283,
      path:".github/workflows/quality.yml",event:"pull_request",actor:{node_id:"U_author"},
      head_sha:$h,status:"completed",conclusion:"success",pull_requests:[{number:8,
        base:{sha:$b,ref:"main",repo:{id:1512258135}},head:{sha:$h,ref:"task",repo:{id:1512258135}}}]}]}' >runs
jq -n --arg h "$head" '{total_count:4,jobs:[("quality","core","parity","browser") |
    {name:("Haenix / " + .),run_id:123,run_attempt:2,head_sha:$h,status:"completed",conclusion:"success"}]}' >./jobs
check() { bash review-gate.sh 8 "$base" "$head" "$dir" <<<synthetic; }
approve_current() {
    jq --arg nonce "$(awk '{print $7}' "$dir/request")" '
        .data.repository.pullRequest.latestOpinionatedReviews.nodes[0].body |=
        (split(" ")[:6] + [$nonce] | join(" "))' pr >next
    mv next ./pr
}
approve_current
deny check
sign evaluator correctness PASS
deny check
sign evaluator evaluator PASS
check
refuse_change() {
    cp "$1" original
    jq "$2" original >"$1"
    deny check
    cp original "$1"
}
refuse_change pr '.data.repository.pullRequest.latestOpinionatedReviews.nodes[0].author.id="U_author"'
refuse_change pr '.data.repository.collaborators.edges[0].permission="READ"'
refuse_change pr '.data.repository.pullRequest.reviewThreads.totalCount=101'
refuse_change pr '.data.repository.pullRequest.autoMergeRequest={enabledAt:"now"}'
refuse_change pr '.errors=[{}]'
refuse_change runs '.total_count=2'
refuse_change jobs '.jobs[3].conclusion="failure"'
refuse_change jobs '.jobs[3].conclusion="skipped"'
refuse_change jobs '.jobs[3].run_attempt=1'
refuse_change jobs 'del(.jobs[3])'
refuse_change roster.json '.human="U_stranger"'
check
for ref in baseRefOid headRefOid; do
    refuse_change pr ".data.repository.pullRequest.$ref=\"$other\""
    test -d "$dir/STOP"
    deny check
    fresh
    "${pre[@]}"
    sign evaluator evaluator PASS
    deny check
    approve_current
    check
done
# An update between the two reads must retire a previously accepted case.
jq '.data.repository.pullRequest.headRefOid="moved"' pr >changed
touch first
deny check
test -f observed
test -d "$dir/STOP"
deny check
fresh
"${pre[@]}"
sign evaluator evaluator PASS
approve_current
check
touch "$dir/STOP"
deny check
echo 'Review gate process checks passed.'
