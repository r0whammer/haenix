#!/usr/bin/env bash
# Read-only on GitHub. Retire a local attempt on observed drift.
# Supply a read token on stdin, never in argv.
set -euo pipefail
set +x
umask 077
[[ $# == 4 && $1 =~ ^[1-9][0-9]{0,8}$ && $2 =~ ^[0-9a-f]{40}$ &&
    $3 =~ ^[0-9a-f]{40}$ && $4 == /* ]] || exit 2
policy=$(dirname "$(realpath -e "$0")")
tmp=$(mktemp -d /tmp/haenix-gate.XXXXXXXX)
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
IFS= read -r token
[[ $token =~ ^[a-zA-Z0-9_.-]+$ ]] || exit 1
api() {
    printf 'Authorization: Bearer %s\n' "$token" |
        curl -q -fsS --max-time 20 --max-filesize 4194304 -H @- "$@"
}
actions=https://api.github.com/repos/r0whammer/haenix/actions
jq -n --rawfile query "$policy/review-gate.graphql" --argjson number "$1" --arg wf "$3:.github/workflows" \
    '{query:$query,variables:{number:$number,workflow:$wf}}' >graphql.json
case_dir=$4
[[ $(realpath -e "$case_dir") == "$case_dir" && -d $case_dir && -O $case_dir &&
    $(stat -c %a "$case_dir") == 700 ]] || exit 1
observe() {
    api -H 'Content-Type: application/json' --data-binary @graphql.json https://api.github.com/graphql >response
    if [[ -f $case_dir/request ]]; then
        read -r branch base head _ <"$case_dir/request"
        if [[ $base != "$2" || $head != "$3" ]] ||
           ! jq -e --arg b "$base" --arg h "$head" --arg name "$branch" '
             .data.repository | .main.target.oid == $b and
             (.pullRequest | .baseRefName == "main" and .baseRefOid == $b and
              .headRefOid == $h and .headRefName == $name)' response >/dev/null; then
            mkdir -m 700 "$case_dir/STOP"
            exit 1
        fi
    fi
    jq -ceS --argjson number "$1" --arg base "$2" --arg head "$3" '
        select(has("errors") | not) | .data.repository |
        select(.id == "R_kgDOWiM6Vw" and .main.target.oid == $base and
            .collaborators.totalCount == (.collaborators.edges | length)) |
        .pullRequest as $p |
        select($p.number == $number and $p.state == "OPEN" and $p.baseRefName == "main" and
            $p.headRepository.id == .id and $p.baseRefOid == $base and $p.headRefOid == $head and
            ($p | has("autoMergeRequest")) and $p.autoMergeRequest == null) |
        select(all($p.reviewThreads, $p.latestOpinionatedReviews, $p.commits;
            .totalCount == (.nodes | length)) and $p.commits.totalCount > 0 and
            all($p.commits.nodes[].commit.authors; .totalCount > 0 and .totalCount == (.nodes | length)))' response
}
runs() {
    api "$actions/runs?event=pull_request&head_sha=$1&per_page=100" |
        jq -ceS 'select(.total_count == 1 and (.workflow_runs | length) == 1) |
            .workflow_runs[0] | select((.pull_requests | length) == 1 and
                .pull_requests[0].base.ref == "main" and .pull_requests[0].head.sha == .head_sha and
                .pull_requests[0].head.repo.id == 1512258135 and .pull_requests[0].base.repo.id == 1512258135) |
            {id, attempt:.run_attempt, workflow:.workflow_id, path, event, actor:.actor.node_id,
             number:.pull_requests[0].number, branch:.pull_requests[0].head.ref, base:.pull_requests[0].base.sha,
             head:.head_sha, result:(if .status == "completed" then .conclusion else "pending" end)}'
}
observe "$1" "$2" "$3" >./pr
runs "$3" >run
id=$(jq -er .id run)
attempt=$(jq -er .attempt run)
[[ $id =~ ^[1-9][0-9]+$ && $attempt =~ ^[1-9][0-9]*$ ]] || exit 1
api "$actions/runs/$id/attempts/$attempt/jobs?per_page=100" | jq -ce '
    select(.total_count == (.jobs | length)) |
    [.jobs[] | {name, run:.run_id, attempt:.run_attempt, head:.head_sha,
        result:(if .status == "completed" then .conclusion else "pending" end)}]' >./jobs

jq -ce --slurpfile run run --slurpfile jobs jobs '
    .pullRequest as $p | .collaborators.edges as $access |
    {repository:.id, number:$p.number, branch:$p.headRefName, base:$p.baseRefOid, head:$p.headRefOid,
     author:$p.author.id, contributors:[$p.commits.nodes[].commit |
        (.committer.user.id, .authors.nodes[].user.id)],
     workflows:.workflows.oid, mergeable:($p.mergeable == "MERGEABLE"), draft:$p.isDraft,
     unresolved:([$p.reviewThreads.nodes[] | select(.isResolved != true)] | length),
     opinions:[$p.latestOpinionatedReviews.nodes[] | .author.id as $actor |
        {actor:$actor, kind:.author.__typename, state, head:.commit.oid, body,
         edited:((has("lastEditedAt") | not) or .lastEditedAt != null),
         permission:([$access[] | select(.node.id == $actor) | .permission][0] // "")}],
     run:($run[0] + {jobs:$jobs[0]})}' pr >snapshot

# Missing evidence gets a diagnostic even on a draft. It can never authorize.
receipt_args=(handoff "$4" "$2" "$3")
receipts() {
    bash "$policy/review-receipts.sh" "${receipt_args[@]}" 2>/dev/null
}
if ! receipts >verified; then
    jq -n '{author:"",branch:"",base:"",head:"",risk:"",human:"",nonce:"",
        correctness:{id:"",fingerprint:""}, security:{id:"",fingerprint:""},
        evaluator:{id:"",fingerprint:""}}' >verified
fi
runs "$3" >last-run
cmp -s run last-run
observe "$1" "$2" "$3" >last-pr
cmp -s pr last-pr
if "$policy/review-gate" >verdict; then
    receipts >last-verified
    cmp -s verified last-verified
    grep -qx pass verdict
    echo pass
else
    cat verdict
    exit 1
fi
