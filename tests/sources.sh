#!/usr/bin/env bash
set -euo pipefail
cli=$1
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
mkdir -p "$dir/project/sub"
root="$dir/project"
cat >"$root/flake.nix" <<'EOF'
# import ./comment.nix
{ outputs = args: {
    modules = [ ./sub/module.nix ./sub/module.nix ./link.nix ./missing.nix ../outside.nix ];
    dynamic = import args.path;
    search = import <nixpkgs>;
    untouched = throw "never evaluated";
    example = "import ./string.nix";
}; }
EOF
echo '{ imports = [ ./child.nix ]; }' >"$root/sub/module.nix"
echo 'import ./module.nix' >"$root/sub/child.nix"
echo 'throw "outside"' >"$dir/outside.nix"
ln -s ../outside.nix "$root/link.nix"
for file in "$root/flake.nix" "$root"/sub/*.nix; do
    nix-instantiate --parse "$file" >/dev/null
done
"$cli" sources "$root" >"$dir/report"
"$cli" sources "$root/flake.nix" | cmp - "$dir/report"
jq -e '.evidence == "possible" and (.limited | not) and
    ([.files[] | select(.status == "parsed") | .path] == ["flake.nix","sub/module.nix","sub/child.nix"]) and
    ([.files[] | select(.status == "unavailable") | .path] == ["link.nix","missing.nix"]) and
    ([.edges[].kind] | sort == ["dynamic","local","local","local","local","local","local","outside-or-unsupported","search"])' "$dir/report" >/dev/null
for entry in "$root/link.nix" "$root/../outside.nix" "$root/missing.nix"; do
    if "$cli" sources "$entry" >"$dir/result" 2>/dev/null; then exit 1; fi
    test ! -s "$dir/result"
done
echo '{ broken = ; }' >"$root/bad.nix"
if nix-instantiate --parse "$root/bad.nix" 2>/dev/null; then exit 1; fi
"$cli" sources "$root/bad.nix" | jq -e '.files[0].status == "unparsed"' >/dev/null
{
    echo '{ imports = ['
    for i in {1..35}; do echo "./file$i.nix"; done
    echo ']; }'
} >"$root/large.nix"
"$cli" sources "$root/large.nix" | jq -e '.limited and (.files | length == 32)' >/dev/null
mkdir "$root/service"
echo 'import ./service' >"$root/configuration.nix"
echo '{ imports = [ ../common.nix ../../outside.nix ../oversize.nix ../indirect.nix ]; }' >"$root/service/default.nix"
echo '{}' >"$root/common.nix"
truncate -s 65537 "$root/oversize.nix"
ln -s ../outside.nix "$root/indirect.nix"
"$cli" sources "$root/configuration.nix" | jq -e '
    [.files[] | select(.status == "parsed") | .path] == ["configuration.nix","service/default.nix","common.nix"] and
    [.files[] | select(.status == "unavailable") | .path] == ["oversize.nix","indirect.nix"] and
    (.edges[2].kind == "outside-or-unsupported")' >/dev/null
