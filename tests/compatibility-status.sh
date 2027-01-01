#!/usr/bin/env bash
# Format the matrix only after the matching Blood verifier has passed.
# Keep browser logs and user-editable prose out of hosted reports.
compatibility_status() {
  [[ $1 == unit || $1 == e2e ]] || exit 2
  awk -F ' *[|] *' -v lane="$1" '
    $2 ~ /^[A-Z][0-9][0-9] / {
      id = substr($2, 1, 3)
      if ($3 == "—") { skipped++; print "SKIP", lane, id, "(not implemented)" }
      else { passed++; print "PASS", lane, id }
    }
    END { print "Compatibility", lane, passed + 0, "passed,", skipped + 0, "skipped" }
  ' docs/compatibility/matrix.md
}
