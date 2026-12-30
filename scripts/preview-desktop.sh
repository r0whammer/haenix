#!/usr/bin/env bash
# A trusted, committed checkout only. The guest owns isolation from the host.
set -euo pipefail
umask 077
[[ $# == 0 ]] || { echo "Usage: bash scripts/preview-desktop.sh" >&2; exit 2; }
launcher=$(realpath -e -- "$0")
cd "$(dirname "$launcher")/.."
start=$SECONDS
# Local replacement refs must not substitute different sources for the printed commit.
export GIT_NO_REPLACE_OBJECTS=1
revision=$(git rev-parse --verify 'HEAD^{commit}')
if ! git cat-file blob "$revision:scripts/preview-desktop.sh" | cmp -s - "$launcher"; then
    echo "Desktop launcher differs from the committed revision. Use a clean launcher." >&2
    exit 1
fi
base=$(realpath -e -- "${TMPDIR:-/tmp}")
shopt -s nullglob dotglob
for prior in "$base"/haenix-desktop.*; do
    [[ -d $prior && -O $prior && ! -L $prior ]] || continue
    # An empty directory may be between mktemp and flock. Partial cleanup
    # can leave any subset of the files, including data without an owner file.
    remaining=("$prior"/*)
    (( ${#remaining[@]} )) || continue
    # Only the supervisor holds the directory lock. Never adopt or delete another session.
    status=0
    flock -n -E 75 "$prior" true || status=$?
    if [[ $status != 75 && -d $prior ]]; then
        echo "Unclean desktop exit. Discard the review guest before retrying." >&2
        exit 1
    fi
done
state=$(mktemp -d "$base/haenix-desktop.XXXXXXXX")
pid=
cleanup() {
    trap '' HUP INT TERM
    if [[ -n $pid ]]; then
        # The build, server and window share a new process group. Also cover
        # cancellation before setsid has established the group.
        kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
        for _ in {1..30}; do
            kill -0 -- "-$pid" 2>/dev/null || break
            sleep 0.1
        done
        kill -KILL -- "-$pid" 2>/dev/null || true
        wait "$pid" 2>/dev/null || true
    fi
    rm -rf -- "$state" || { echo "Desktop cleanup failed. Discard the review guest." >&2; exit 1; }
}
trap cleanup EXIT
trap 'exit 130' HUP INT TERM
exec 9<"$state"
flock -xn 9
echo "$$" >"$state/owner"
mkdir "$state"/{source,atlas}
git archive "$revision" flake.nix flake.lock package.blood nix src scripts web \
    tests/fixtures/combined.json tests/desktop-preview.js | tar -xf - -C "$state/source"
cd "$state/source"
cp scripts/sample.blood src/
cp tests/fixtures/combined.json .
echo "Disposable Atlas desktop at $revision. Guided plans only."
export XDG_STATE_HOME="$state" HAENIX_DISPOSABLE_PREVIEW=1 GSETTINGS_BACKEND=memory
# Keep native diagnostics private. Only relay fixed startup messages.
setsid nix develop --no-update-lock-file -c bash -eu -s 9<&- > >(
    while IFS= read -r line; do
        if [[ $line == "Guided preview server started." ]]; then
            echo "Atlas server started. Opening GTK."
        elif [[ $line == "Haenix connected. Close the window to stop the server." ]]; then
            echo "GTK 4 / WebKitGTK 6.0 ready after $((SECONDS-start))s. Close the window to discard."
        fi
    done
) 2>/dev/null <<'LAUNCH' &
blood build haenix.sample.main -o "$XDG_STATE_HOME/seed"
"$XDG_STATE_HOME/seed" "$XDG_STATE_HOME/atlas"
exec bash scripts/desktop.sh "$XDG_STATE_HOME/atlas" --guided-preview
LAUNCH
pid=$!
if ! wait "$pid"; then
    echo "Atlas desktop launch failed. Check the locked tools and graphical session." >&2
    exit 1
fi
