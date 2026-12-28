#!/bin/sh
# Copies the StreamSpace dashboard out of the extension into the site's dashboard demo
# (demo/dashboard.html, files in demo/dash/ext/), so the demo is the real thing.
# Run it again after the dashboard changes in the extension:
#   sh dev/sync-dashboard.sh
# It takes what's committed there, never half-finished work. (WORKING=1 takes the working copy
# instead, for when Alex wants the newest look in the demo before it's committed.)
set -e
cd "$(dirname "$0")/.."
SRC="${EXTENSION_DIR:-../Twitch extension/v2-hover}"
git -C "$SRC" rev-parse HEAD >/dev/null || { echo "Can't find the extension at $SRC (set EXTENSION_DIR)"; exit 1; }
take() { if [ -n "$WORKING" ]; then cat "$SRC/$1"; else git -C "$SRC" show "HEAD:$1"; fi; }
OUT=demo/dash/ext
mkdir -p "$OUT/icons" "$OUT/fonts"
for f in settings.js streaksaver.js chatnotes.js makeclip.js dashboard.js; do take "$f" > "$OUT/$f"; done
# (chatnotes.js draws StreamSpace's own messages in a past broadcast's chat; the pictures are the
# streamer's answers on them.)
for f in tom128.png answer-thanks.png answer-yes.gif answer-no.gif answer-maybe.gif react-agree.png react-laugh.png react-flirty.png react-notes.png react-bad.png; do take "icons/$f" > "$OUT/icons/$f"; done
# The rounded font and the names' font, with their licenses.
for f in fonts/quicksand.woff2 fonts/quicksand-OFL.txt fonts/plus-jakarta-sans.woff2 fonts/plus-jakarta-sans-OFL.txt; do take "$f" > "$OUT/$f"; done
# Alex's own FindMyFriends never goes on the site (the same cut as sync-extension.sh and
# build-tester.py), nor the switch only his copy has. Stop if any trace is left.
take "styles.css" \
  | awk '/FindMyFriends line in the left sidebar/{skip=1} /Search box at the top of the channel points rewards panel/{skip=0} !skip' > "$OUT/styles.css"
perl -pi -e 's{!!main && \(mine \|\| !!window\.tbcModsEverywhere\);.*}{!!main && mine; // mods only where you mod}' "$OUT/dashboard.js"
# A joke tag for one real person's stream stays out of the demo, and no real names in the comments.
perl -pi -e 's{const tomRules = \(\) => .*}{const tomRules = () => false;}' "$OUT/dashboard.js"
perl -pi -e 's{\bAlex\b}{the owner}g' "$OUT"/settings.js "$OUT"/streaksaver.js "$OUT"/chatnotes.js "$OUT"/makeclip.js "$OUT"/dashboard.js "$OUT"/styles.css
# (The note beside tomRules names people, so it stays out of the public copy.)
perl -0pi -e 's{  // An inside joke[^\n]*\n(  //[^\n]*\n)*}{}' "$OUT"/dashboard.js
# On twitch.tv these keep out of frames; the front page shows the demo in one.
perl -pi -e 's{window\.top !== window}{(window.top !== window && !window.tbcDashTest)}g; s{window\.top === window}{(window.top === window || !!window.tbcDashTest)}g' "$OUT/settings.js" "$OUT/streaksaver.js" "$OUT/chatnotes.js" "$OUT/dashboard.js"
if grep -q -i -E "findmyfriend|tbc-budd|tbc-face|tbc-bbtn|tbc-bdrop|modseverywhere|tbc-knock|knock\.js" "$OUT/settings.js" "$OUT/streaksaver.js" "$OUT/chatnotes.js" "$OUT/dashboard.js" "$OUT/styles.css"; then
  echo "Something that never leaves Alex's copy is still in $OUT"; exit 1
fi
for f in settings.js streaksaver.js chatnotes.js makeclip.js dashboard.js; do node --check "$OUT/$f"; done
{ git -C "$SRC" log -1 --format='%h %cs'; [ -z "$WORKING" ] || echo "plus the working copy, $(date +%F)"; } > "$OUT/VERSION"
echo "Copied the dashboard ($(cat "$OUT/VERSION")) into $OUT/"
