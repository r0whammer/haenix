#!/bin/bash
# Only executable in the inspection test worker's PATH. No network or agent.
set -eu
while [[ $# -gt 1 && $1 != -l ]]; do shift; done
case ${2:-} in
  slow) /bin/sleep 2.7 ;;
  reader)
    if [[ -e ssh-sampled ]]; then
      echo 'Connection refused HAENIX_TEST_MARKER' >&2
      exit 255
    fi
    : > ssh-sampled ;;
  rejected) echo 'Permission denied HAENIX_TEST_MARKER' >&2; exit 255 ;;
  unknown) echo 'Host key verification failed. HAENIX_TEST_MARKER' >&2; exit 255 ;;
  *) exit 1 ;;
esac
/bin/cat <<'SAMPLE'
HX1 nixos 25.11 6.12.3 x86_64 UEFI
host 4 86400 8388608 524288
root ext4 104857600 41943040
cpu 100 0 30 200 4 0 0 0
cpu 120 0 35 275 4 0 0 0
pid 42 1000 S 8192 10 2 14 3 worker
end
SAMPLE
