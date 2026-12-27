// MAIN-world content script for the levels of the Battle pass and Elite pass screens in our glass (build-plan 35b and 35c,
// glass_passes.css), with the page's one glide (core/glide.ts):
// - the mouse wheel over the levels glides them sideways, as in the designs the owner picked, instead of the game's own jump. A sideways
//   wheel (Shift, a touch pad) is left to the game and the browser;
// - on the Battle pass two buttons of ours, one beside each of the game's arrows, glide to the first level and to the last (owner
//   2026-12-27: no scrolling by hand from one end to the other). They stand in the game's own box of arrows, so they go with the screen,
//   and the stylesheet hides each with its arrow, at that end. page_marks.ts tells of each new strip of levels.
// The game's arrows, its keys, a drag and its jump to the player's level stay the game's own; a press on the levels or on an arrow stops
// the glide, so that move wins.
// Under the "Lobby buttons" switch (kasp_lobbyui) like the glass itself; a change needs a reload. One wheel listener on the window, before
// the game's own: away from the levels it costs one closest(). It runs in a feature box (core/box.ts): switched off, the listener, the
// glide and the buttons go and the levels have the game's own wheel again.
import { GAME_CLASS, dot } from '../../game_classes';
import { startBox } from '../core/box';
import { kaspGlide } from '../core/glide';
import { onScreen } from '../core/page_marks';

startBox('pass-levels', (box) => {
    'use strict';

    // the game's box round the strip of levels and its arrows
    const LEVELS = `${dot(GAME_CLASS.passRows)} ${dot(GAME_CLASS.scrollBox)}`;
    const JUMP = 'kasp-pass-jump';
    // how far one notch goes, times the browser's own step: about one level (the designs' own number)
    const NOTCH = 1.6;
    const NAMES = { EN: ['To the start', 'To the end'], RU: ['В начало', 'В конец'] } as const;

    if (!(window.__kaspPage?.isOn('kasp_lobbyui') ?? true)) return;
    const glide = kaspGlide.glider(false);
    box.onOff(() => {
        glide.stop();
        for (const button of document.querySelectorAll(dot(JUMP))) button.remove();
    });
    // looked for at each use: a remembered strip would keep its screen alive
    const stripOf = (inside: Element): Element | undefined => inside.closest(LEVELS)?.getElementsByClassName(GAME_CLASS.scrollStrip)[0];

    box.listen<WheelEvent>(window, 'wheel', (event) => {
        if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || !(event.target instanceof Element)) return;
        const strip = stripOf(event.target);
        if (strip === undefined) return;
        event.stopPropagation();
        glide.notch(strip, false, event, NOTCH);
    }, { capture: true, passive: true });
    kaspGlide.stopOnPress(LEVELS, glide);

    function addJumps(strip: Element | null): void {
        const arrows = strip?.parentElement?.getElementsByClassName(GAME_CLASS.scrollArrows)[0];
        if (arrows === undefined || arrows.querySelector(dot(JUMP)) !== null) return;
        const names = NAMES[window.__kaspPage?.language() ?? 'EN'];
        for (const way of [-1, 1]) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = JUMP;
            button.dataset.way = String(way);
            button.setAttribute('aria-label', names[way < 0 ? 0 : 1]);
            // no focus for it: the game's SPACE is Claim all, and it would press a focused button too
            box.onElement(button, 'mousedown', (event) => event.preventDefault());
            box.onElement(button, 'click', () => {
                const levels = stripOf(button);
                if (levels !== undefined) glide.by(levels, false, way * levels.scrollWidth);
            });
            arrows.append(button);
        }
    }
    onScreen('battle-pass-levels', box.guard(addJumps));
});
