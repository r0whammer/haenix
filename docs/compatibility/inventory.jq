# Read the locked catalog as a stream. Discard documentation and defaults.
# Each key retains the system and literal path segments, including placeholders.
def key: [.system, .path] | tojson;
def records:
  inputs | select(.i != true and .r != true)
  | {system: (if .h then "home" else "nixos" end), path: .p, kind: .t.k};
($paths[0] | map({system: .[0], path: .[1], status: .[2], note: .[3]})) as $ledger
| ($ledger | INDEX(key)) as $index
| if ($index | length) != ($ledger | length) then error("duplicate system and path")
  elif any($ledger[]; (.note | type) != "string" or .note == "" or
    (.status | IN("choice","module","fixed","preset","ui","editable") | not))
  then error("invalid path status or missing evidence")
  else . end
| [records] | group_by(key)
| map(.[0] as $first | {system: $first.system, path: $first.path, kinds: (map(.kind) | unique)}
      | . + ($index[key] // {status: "unassessed"}))
| (INDEX(key)) as $available
| [$ledger[] | select($available[key] == null)] as $missing
| if ($missing | length) > 0 then error("unmatched paths: " + ($missing | tojson))
  elif length == 0 then error("empty catalog")
  else .[] end
