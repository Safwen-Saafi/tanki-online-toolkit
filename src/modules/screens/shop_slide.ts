// MAIN-world content script for the Shop on one page (build-plan 35f, glass_shop.css; owner, 2026-12-28): what moves there.
// - A section opens or changes: the first page glides left until that section's card stands beside its cards (the first sections already
//   stand there), and the cards come in from the right one after the other. The game's code says when (window.__kaspShop, src/shop_screen.ts),
//   so it is the same after a click, the keyboard's previous and next section, and the + in the top bar. Nothing watches the page.
// - No click on a card while it comes in: a Showcase click buys at once, and the mouse may still be there from a double click.
// - The mouse wheel glides the page and the cards by the page's one glide (core/glide.ts), taken before the game's own handler. A sideways
//   wheel (Shift, a touch pad) is left to the game and the browser.
// Closing needs nothing here: the stylesheet takes the room on the page's right away slowly, and the browser holds the page to its end.
// Under the "Lobby buttons" switch (kasp_lobbyui) like the glass itself; a change needs a reload. It runs in a feature box (core/box.ts):
// switched off, the page and the cards stand still where they are and the strip has the game's own wheel again.
import { GAME_CLASS, dot } from '../../game_classes';
import { startBox } from '../core/box';
import { kaspGlide } from '../core/glide';

startBox('shop-slide', (box) => {
    'use strict';

    const PAGE = dot(GAME_CLASS.shopPage);
    const SECTION = dot(GAME_CLASS.shopSection);
    const GRIDS = `:is(${dot(GAME_CLASS.shopGrid)}, ${dot(GAME_CLASS.shopCoinGrid)}, ${dot(GAME_CLASS.shopKitGrid)})`;
    // beside the page only: a section the game shows on a page of its own (the hook not in) keeps the browser's wheel
    const PANEL = `${dot(GAME_CLASS.shopPageBox)} ~ ${SECTION} > :is(${GRIDS}, ${dot(GAME_CLASS.shopOffers)}, ${dot(GAME_CLASS.shopBigCard)})`;
    const LISTS = `${dot(GAME_CLASS.shopPageBox)} ~ ${SECTION} > :is(${dot(GAME_CLASS.shopOffers)}, ${GRIDS} > ${dot(GAME_CLASS.shopGridCards)})`;
    const CARD = '.cardImg';
    const OPEN_CARD = '.kasp-open-section';
    const SHELF_CARD = '.shop-item-component';
    const BUY_ALL = '.kasp-buyall';
    // glass_shop.css reads both
    const CUT_MARK = 'data-kasp-cut';
    const COMING_MARK = 'data-kasp-coming';
    // how far one notch goes on the page, times the browser's own step: the pass screens' and the Missions' number
    const NOTCH = 1.6;
    // The cards' way in (prototypes/shop/ideas.html, idea 1): the first after WAIT_MS, each next one EACH_MS later (the ones under the
    // screen's end with the last seen), from 13.75em further right. After STAND_MS a card has less than a hundredth of its way left and
    // may be clicked.
    const WAIT_MS = 60;
    const EACH_MS = 45;
    const MOVE_MS = 520;
    const SHOW_MS = 230;
    const STAND_MS = 320;
    const LAST = 6;
    const EASE = 'cubic-bezier(0.2, 0.85, 0.25, 1)';
    // the page's glide is looked at this often until it rests, after a wheel only
    const REST_MS = 100;

    if (!(window.__kaspPage?.isOn('kasp_lobbyui') ?? true)) return;
    const shop = window.__kaspShop;
    if (shop === undefined) return;

    // two glides: the wheel on the cards must not stop the page on its way
    const pageGlide = kaspGlide.glider(false);
    const cardGlide = kaspGlide.glider(false);
    // the section each page last glided to: the game draws the page again for other reasons too
    const glidedTo = new WeakMap<Element, string>();
    let restTimer = 0;
    let comingTimer = 0;

    // where the page ends for the eye while a section is open, from the strip's left edge (the stylesheet's number)
    const endOf = (page: Element): number => page.clientWidth - (parseFloat(getComputedStyle(page).scrollPaddingRight) || 0);

    // a card stands across the page's end when it is scrolled to `at`: the page then fades out there
    function markCut(page: Element, at: number): void {
        const end = endOf(page) + at;
        const start = page.getBoundingClientRect().left - page.scrollLeft;
        const cut = [...page.querySelectorAll(CARD)].some((card) => {
            const { left, right } = card.getBoundingClientRect();
            return left - start < end - 2 && right - start > end + 2;
        });
        page.toggleAttribute(CUT_MARK, cut);
    }

    function glideTo(page: Element, card: Element): void {
        pageGlide.stop();
        box.clear(restTimer);
        const right = card.getBoundingClientRect().right - page.getBoundingClientRect().left + page.scrollLeft;
        const goal = Math.max(0, Math.min(page.scrollWidth - page.clientWidth, right - endOf(page)));
        markCut(page, goal);
        pageGlide.by(page, false, goal - page.scrollLeft);
    }

    function comeIn(panel: Element): void {
        cardGlide.stop();
        for (const list of document.querySelectorAll(LISTS)) list.scrollTop = 0;
        const shelf = panel.querySelectorAll(SHELF_CARD);
        const cards = shelf.length > 0 ? [...shelf, ...panel.querySelectorAll(BUY_ALL)] : [...panel.children];
        cards.forEach((card, index) => {
            // (no end given: each ends at its own look, a sold card is half clear)
            const delay = WAIT_MS + Math.min(index, LAST) * EACH_MS;
            card.animate([{ transform: 'translateX(13.75em)' }, {}], { duration: MOVE_MS, delay, easing: EASE, fill: 'backwards' });
            card.animate([{ opacity: 0 }, {}], { duration: SHOW_MS, delay, fill: 'backwards' });
        });
        box.clear(comingTimer);
        panel.setAttribute(COMING_MARK, '');
        comingTimer = box.timeout(() => panel.removeAttribute(COMING_MARK), WAIT_MS + Math.min(Math.max(cards.length - 1, 0), LAST) * EACH_MS + STAND_MS);
    }

    // after the game has put its drawing on the page
    const settle = box.guard((): void => {
        const page = document.querySelector(PAGE);
        if (page === null) return;
        const card = shop.open ? page.querySelector(OPEN_CARD) : null;
        if (card === null) {
            pageGlide.stop();
            glidedTo.delete(page);
            return;
        }
        if (glidedTo.get(page) === shop.section) return;
        glidedTo.set(page, shop.section);
        glideTo(page, card);
        const panel = document.querySelector(PANEL);
        if (panel !== null) comeIn(panel);
    });

    // The game calls it in the middle of its drawing, which is on the page when that work is done and before the screen is painted: a
    // microtask is between the two. Several calls in one drawing ask for one.
    let asked = false;
    shop.changed = () => {
        if (asked) return;
        asked = true;
        queueMicrotask(() => {
            asked = false;
            settle();
        });
    };

    // after the wheel: where the page came to rest decides whether it fades out at its end
    function rest(): void {
        if (pageGlide.moving()) {
            restTimer = box.timeout(rest, REST_MS);
            return;
        }
        const page = document.querySelector(PAGE);
        if (page !== null) markCut(page, page.scrollLeft);
    }

    box.listen<WheelEvent>(window, 'wheel', (event) => {
        if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || !(event.target instanceof Element)) return;
        const page = event.target.closest(PAGE);
        if (page === null) return;
        event.stopPropagation();
        pageGlide.notch(page, false, event, NOTCH);
        if (!shop.open) return;
        page.setAttribute(CUT_MARK, '');
        box.clear(restTimer);
        restTimer = box.timeout(rest, REST_MS);
    }, { capture: true, passive: true });
    kaspGlide.stopOnPress(PAGE, pageGlide);
    kaspGlide.hookLists(LISTS, cardGlide);

    box.onOff(() => {
        shop.changed = null;
        pageGlide.stop();
        cardGlide.stop();
        document.querySelector(`[${COMING_MARK}]`)?.removeAttribute(COMING_MARK);
    });
});
