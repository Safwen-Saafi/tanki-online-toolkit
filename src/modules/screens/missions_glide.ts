// MAIN-world content script for the Missions screen in our glass (build-plan 35e, glass_missions.css): the mouse wheel glides its lists, by
// the page's one glide (core/glide.ts), as in the garage and on the pass screens, instead of the game's own jump (owner, 2026-12-28):
// - the strips that scroll sideways (the first page, the missions as cards, the contracts): taken on the window before the game's own
//   handler, which never sees the wheel. A sideways wheel (Shift, a touch pad) is left to the game and the browser;
// - the missions as rows, which the browser scrolls: glide.ts hooks that list as the mouse comes over it.
// The game's drag and its arrow keys stay its own; a press on a list stops the glide, so that move wins. The battle modes page has the same
// strip of big cards and is left alone.
// Under the "Lobby buttons" switch (kasp_lobbyui) like the glass itself; a change needs a reload. Away from these lists a wheel costs one
// closest(). It runs in a feature box (core/box.ts): switched off, the listener and the glide go and the strips have the game's own wheel
// again.
import { GAME_CLASS, dot } from '../../game_classes';
import { startBox } from '../core/box';
import { kaspGlide } from '../core/glide';

startBox('missions-glide', (box) => {
    'use strict';

    const CONTENT = dot(GAME_CLASS.missionsContent);
    const STRIPS = `${dot(GAME_CLASS.screenBox)} > ${dot(GAME_CLASS.bigCards)}, ${CONTENT} ${dot(GAME_CLASS.bigCards)}, ${CONTENT} ${dot(GAME_CLASS.missionCards)}`;
    const ROWS = `${CONTENT} ${dot(GAME_CLASS.missionRows)}`;
    // how far one notch of a sideways strip goes, times the browser's own step: the pass screens' number
    const NOTCH = 1.6;

    if (!(window.__kaspPage?.isOn('kasp_lobbyui') ?? true)) return;
    const glide = kaspGlide.glider(false);
    box.onOff(() => glide.stop());

    box.listen<WheelEvent>(window, 'wheel', (event) => {
        if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || !(event.target instanceof Element)) return;
        const strip = event.target.closest(STRIPS);
        if (strip === null) return;
        event.stopPropagation();
        glide.notch(strip, false, event, NOTCH);
    }, { capture: true, passive: true });
    kaspGlide.stopOnPress(STRIPS, glide);
    kaspGlide.hookLists(ROWS, glide);
});
