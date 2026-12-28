#!/bin/sh
# Copies StreamSpace's chat scripts into the Testing Playground's pretend Twitch chat
# (demo/twitch/ext/), so it shows exactly what the extension does to Twitch's chat.
# Run it again after changing any of these in the extension, then bump version.txt.
#   sh dev/sync-extension.sh
set -e
cd "$(dirname "$0")/.."
SRC="${EXTENSION_DIR:-../Twitch extension/v2-hover}" # both live in Claude Projects/Twitch since 2026-11-19
[ -f "$SRC/manifest.json" ] || { echo "Can't find the extension at $SRC (set EXTENSION_DIR)"; exit 1; }
for f in backup.js settings.js lookup.js people.js myname.js phrases.js hub.js flag.js chatnotes.js chatmods.js placeline.js styles.css; do
  cp "$SRC/$f" demo/twitch/ext/
done
# (modtalk.js isn't copied: since 2026-12-24 its buttons sit beside the pin under the stream, and
# the pretend Twitch page has that row in another frame. The copy here is the last one with them
# in chat's header. Its styles are kept in chat.css.)
# Alex's own FindMyFriends never goes on the site: cut its styling out of the copied styles.css
# (same start and end markers as build-tester.py), and stop if any trace is left.
awk '/FindMyFriends line in the left sidebar/{skip=1} /Search box at the top of the channel points rewards panel/{skip=0} !skip' \
  demo/twitch/ext/styles.css > demo/twitch/ext/styles.css.tmp && mv demo/twitch/ext/styles.css.tmp demo/twitch/ext/styles.css
if grep -qi -E "findmyfriend|tbc-budd|tbc-face|tbc-bbtn|tbc-bdrop" demo/twitch/ext/styles.css; then
  echo "FindMyFriends styling still in demo/twitch/ext/styles.css: check the markers"; exit 1
fi
# The chat box tabs' pixel font (phrases.js loads it from the extension's fonts/).
mkdir -p demo/twitch/ext/fonts
cp "$SRC/fonts/silkscreen.woff2" "$SRC/fonts/silkscreen-OFL.txt" demo/twitch/ext/fonts/
# On twitch.tv these scripts skip frames (Twitch's own embeds); the playground's pretend chat
# is a frame of its own, so there (where shim.js has set window.TWITCH_ME) they run as the page.
for f in demo/twitch/ext/*.js; do
  sed -i.bak -e 's/window\.top !== window/(window.top !== window \&\& !window.TWITCH_ME)/g' \
             -e 's/window\.top === window/(window.top === window || !!window.TWITCH_ME)/g' "$f"
  rm -f "$f.bak"
done
# The pictures people answer and react with.
mkdir -p demo/twitch/ext/icons
for f in answer-thanks.png answer-yes.gif answer-no.gif answer-maybe.gif react-agree.png react-laugh.png react-flirty.png react-notes.png react-bad.png; do
  cp "$SRC/icons/$f" demo/twitch/ext/icons/
done
# In the dashboard's demo (demo/dashboard.html) a chat has the dashboard's own ways, as the
# extension gives it there: shim.js says which one this is.
perl -pi -e 's{^const tbcDashChat = (.*);$}{const tbcDashChat = !!window.TWITCH_DASH || ($1);}' demo/twitch/ext/settings.js
grep -q TWITCH_DASH demo/twitch/ext/settings.js || { echo "tbcDashChat has changed in settings.js: look at it"; exit 1; }
# No real names in the comments.
perl -pi -e 's{\bAlex\b}{the owner}g' demo/twitch/ext/*.js demo/twitch/ext/styles.css
VER=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$SRC/manifest.json" | head -1)
echo "$VER" > demo/twitch/ext/VERSION
echo "Copied StreamSpace $VER's chat scripts into demo/twitch/ext/"
