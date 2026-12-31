#!/bin/sh
# The whole Kitty set for the extension: sh make/set.sh <extension/hud_editor/kitty>. The 18 files of set/, the rest from art/small, the letters.
here=$(dirname "$0")/..; out=$1; look=$2; # (look: nothing, or -paint)
 mkdir -p "$out"; cp "$here"/set$look/*.png "$out"/
for n in clock jaw key key-wide score-bar score-box score-teeth; do cp "$here/art$look/small/$n.png" "$out/$n.png"; done
for n in radar fund mark mark-above mark-below mark-dead; do cp "$here/art$look/small/game-$n.png" "$out/$n.png"; done
cp "$here/art$look/small/drive-charge.png" "$out/drive.png"; cp "$here/art$look/small/drive-ready.png" "$out/drive-full.png"
node "$here/make/letters-sheet.mjs" "$out/runes.png"
