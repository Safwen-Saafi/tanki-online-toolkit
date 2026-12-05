// MAIN-world content script for the showroom garage (build-plan 25): a smooth wheel on the garage's scrolling rows, by the page's
// one glide (core/glide.ts, kaspGlide: each notch adds its step to a goal and every frame the row covers part of the way;
// audit 2026-11-30, F-78, this file moved from the extension's world so the garage, the lobby's dock lists and its mode row glide
// with the same code). One glide at a time for both kinds of rows; a press on a row (a drag, an arrow, a card, the scroll bar) stops
// it, so that move wins.
// Two kinds of rows, proven live by the owner on 2026-11-16:
// - the card row along the bottom (the game scrolls it sideways with its own wheel handler): our wheel listener is on the window,
//   before the game's, which never sees the wheel; it is passive, so it never holds up the browser
//   (blueprint/reference/garage-cards-glide-probe.js);
// - the Augments, Skins and Shot colour lists (styles/showroom_lists.css turns them into up-and-down scrollers the browser
//   scrolls by itself): the browser's own step is stopped on each list box, hooked the first time the mouse comes over it
//   (blueprint/reference/garage-lists-glide-probe.js).
// The arrows, the drag and the game's jump to the equipped item stay the game's own. Under the Showroom garage switch
// (kasp_showroom); the switch applies after a reload. It runs in a feature box (core/box.ts): switched off, its card-row wheel
// listener goes and its glide stops, so the card row has the game's own wheel again; the lists glide.ts hooked keep gliding.
import { startBox } from '../core/box';
import { kaspGlide } from '../core/glide';

startBox('showroom-glide', (box) => {
    'use strict';

    const SWITCH_KEY = 'kasp_showroom';
    // the card row (ListItems, on every item screen): scrolled sideways by the game
    const CARD_ROW = '.GarageCommonStyle-garageContainer .ListItemsComponentStyle-itemsListContainer';
    // the Augments, Skins and Shot colour lists: up-and-down scrollers, scrolled by the browser
    const ITEM_LIST = '.GarageCommonStyle-garageContainer .GarageCommonStyle-subMenu > .SkinsAndAlterationsStyle-SkinsVerticalComponent';

    if (!(window.__kaspPage?.isOn(SWITCH_KEY) ?? true)) return;
    const glide = kaspGlide.glider(false);
    box.onOff(() => glide.stop());

    // the card row's own scroll box: the first box from the wheel's target up to the row that can move sideways
    function cardRowScroller(target: EventTarget | null): Element | null {
        if (!(target instanceof Element)) return null;
        const row = target.closest(CARD_ROW);
        if (!row) return null;
        for (let node: Element | null = target; node; node = node.parentElement) {
            if (node.scrollWidth > node.clientWidth + 1) {
                const overflow = getComputedStyle(node).overflowX;
                if (overflow === 'auto' || overflow === 'scroll' || overflow === 'hidden') return node;
            }
            if (node === row) break;
        }
        return null;
    }

    // the card row: taken on the window before the game's own handler, which would jump the row; in battle too (owner 2026-11-24:
    // the garage opened in a battle glides like the lobby's; a wheel away from the card row only costs one closest() and goes on)
    box.listen<WheelEvent>(window, 'wheel', (event) => {
        if (event.ctrlKey) return;
        const row = cardRowScroller(event.target);
        if (!row) return;
        event.stopPropagation();
        glide.notch(row, false, event);
    }, { capture: true, passive: true });

    kaspGlide.hookLists(ITEM_LIST, glide);
    kaspGlide.stopOnPress(CARD_ROW, glide);
});
