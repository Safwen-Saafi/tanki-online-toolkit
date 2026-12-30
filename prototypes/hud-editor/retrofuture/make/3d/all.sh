#!/bin/sh
# Every picture of the theme, five at a time: sh all.sh <python> <outlines> <art folder> <shipped set>   (FINE and PAINT as sculpt.py has them)
py=$1; lines=$2; art=$3; ship=$4; cd "$(dirname "$0")"
go() { "$py" compose.py "$lines" "$art" "$ship" "$@" 2>&1 | grep -v GeForce & }
go '(repair|armour|damage|speed|mine|gold)-.*'
go '(nuclear|grenade|turret|hull|emoji|flag|ball)-.*' 'drive.*' 'radar|game-radar|me|key.*|score.*|point.*'
go jaw clock ship-rank ship-xp rank-plate top-button news fund game-fund 'game-mark.*' 'tank-.*'
go 'chat-box.*' 'lock-.*' alert destroy-teeth
go 'set/(buttons|ground|emoji|effect|teeth|points|flag|horn)'
go 'set/(lock-.*|alert|rank|xp|top-button|news|chat-box.*)'
wait
