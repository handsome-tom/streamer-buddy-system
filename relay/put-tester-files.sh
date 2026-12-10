#!/bin/bash
# Puts a tester release (its .zip and setup .pdf) into the relay's storage, where the website's
# key box hands them out. Replaces whatever was there. Usage:
#   ./put-tester-files.sh "/path/to/StreamSpace 2.8.4 release"
# Add --local to fill the local test relay's storage instead (wrangler dev --persist-to ...).
set -euo pipefail
cd "$(dirname "$0")"
dir="${1:?Give the release folder}"; shift || true
kv=(--binding TESTER_FILES)  # wrangler 3 talks to the real storage unless told --local
if [ "${1:-}" = "--local" ]; then kv+=(--local --persist-to "${2:?Give the --persist-to folder}"); fi
list="["
for f in "$dir"/*.zip "$dir"/*.pdf; do
  [ -f "$f" ] || continue
  name="$(basename "$f")"; size=$(stat -f%z "$f")
  case "$name" in *.zip) type=application/zip ;; *) type=application/pdf ;; esac
  npx wrangler@3 kv key put "${kv[@]}" "file:$name" --path "$f" >/dev/null
  echo "Uploaded $name"
  list+="{\"name\":\"$name\",\"size\":$size,\"type\":\"$type\"},"
done
[ "$list" != "[" ] || { echo "No .zip or .pdf in $dir"; exit 1; }
list="${list%,}]"
# Point the key at the new files first, then drop old releases' files.
npx wrangler@3 kv key put "${kv[@]}" list "$list" >/dev/null
# Drop old releases' files so only this one is kept.
for k in $(npx wrangler@3 kv key list "${kv[@]}" --prefix file: | python3 -c 'import json,sys;print("\n".join(x["name"] for x in json.load(sys.stdin)))'); do
  case "$list" in *"\"${k#file:}\""*) ;; *) npx wrangler@3 kv key delete "${kv[@]}" "$k" >/dev/null; echo "Removed old ${k#file:}" ;; esac
done
echo "Done. The key now hands out: $list"
