set -eu
: "${route:?missing test route}" "${output:?missing candidate output}"
export HOME=/root
profile=/nix/var/nix/profiles/system
run() {
  if [[ $route == ssh ]]; then
    ssh -o BatchMode=yes root@192.168.1.2 "$1"
  else
    bash -c "$1"
  fi
}
generation() {
  run "readlink $profile" | sed -nE 's/^system-([0-9]+)-link$/\1/p'
}
case "$1" in
  clock) date +%s ;;
  identity)
    run 'set -e
      test "$(hostname)" = lab
      test "$(uname -m)" = x86_64
      test "$(findmnt -no FSTYPE /)" = ext4
      test "$(findmnt -no UUID /)" = 8e201a23-47d6-4a7b-a0b0-761c9bf4c496'
    generation ;;
  broken-copy)
    nix copy --offline --from file:///run/missing-cache /nix/store/00000000000000000000000000000000-missing >&2 ;;
  copy)
    if [[ $route == ssh ]]; then
      nix copy --quiet --offline --to ssh://root@192.168.1.2 "$output" >&2
    fi
    run "nix-store -qR $output >/dev/null"
    echo 1 ;;
  profile)
    run "nix-env -p $profile --set $output && test \"\$(readlink -f $profile)\" = $output"
    generation ;;
  interrupt) run 'kill -TERM $$' ;;
  switch)
    run "$output/bin/switch-to-configuration switch >/dev/null 2>&1; status=\$?; echo \$status >/run/haenix-switch-status; exit \$status"
    echo 1 ;;
  *) exit 2 ;;
esac
