#!/bin/sh
# Copies the extension's pop-out panel into the site's demo of it (demo/panel.html, shown as the
# Chrome popout at the bottom of the front page), so the demo is the real thing.
# Run it again after the panel changes in the extension:
#   sh dev/sync-panel.sh
# It takes what's committed there, never half-finished work. (WORKING=1 takes the working copy
# instead, for when Alex wants the newest look in the demo before it's committed.) The panel is drawn with the
# dashboard's styles (demo/dash/ext/styles.css, copied by dev/sync-dashboard.sh), so if the
# panel needs newer styles, run that one too.
set -e
cd "$(dirname "$0")/.."
SRC="${EXTENSION_DIR:-../Twitch extension/v2-hover}"
git -C "$SRC" rev-parse HEAD >/dev/null || { echo "Can't find the extension at $SRC (set EXTENSION_DIR)"; exit 1; }
take() { if [ -n "$WORKING" ]; then cat "$SRC/$1"; else git -C "$SRC" show "HEAD:$1"; fi; }
OUT=demo/dash/ext
mkdir -p "$OUT"
FILES="panel.js panel.css fronttab.js hub-panel.js backup.js lookup.js rewardlist.js"
for f in $FILES; do take "$f" > "$OUT/$f"; done
# Alex's own FindMyFriends never goes on the site. Stop if any trace is here.
for f in $FILES; do
  if grep -q -i -E "findmyfriend|tbc-budd|tbc-face|tbc-bbtn|tbc-bdrop|modseverywhere|tbc-knock|knock\.js" "$OUT/$f"; then
    echo "Something that never leaves Alex's copy is in $OUT/$f"; exit 1
  fi
done
perl -pi -e 's{\bAlex\b}{the owner}g' $(for f in $FILES; do echo "$OUT/$f"; done)
for f in panel.js fronttab.js hub-panel.js backup.js lookup.js rewardlist.js; do node --check "$OUT/$f"; done
{ git -C "$SRC" log -1 --format='%h %cs'; [ -z "$WORKING" ] || echo "plus the working copy, $(date +%F)"; } > "$OUT/VERSION-panel"
echo "Copied the pop-out panel ($(cat "$OUT/VERSION-panel")) into $OUT/"
