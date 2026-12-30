#!/usr/bin/env bash
if [[ $# == 0 ]]; then exec bash "$(dirname "$0")/native-linux.sh"; fi
exec bash "$(dirname "$0")/gui.sh" desktop "$@"
