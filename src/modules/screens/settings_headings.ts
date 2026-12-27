// The headings of the extension's settings tab, under the tab itself in the game's list on the left (build-plan 35d, owner 2026-12-27:
// our list is about seven screens tall, "so that i dont waste time scrolling up and down"). settings_tab.ts puts them in with its panel
// and takes them out with it, and only in the glass look (styles/glass_settings.css): in the game's own look the yellow bar stands in
// the same list, after the tabs, so anything added before it pushes it to a wrong place. A press on a heading glides the panel to it,
// the heading on screen is lit while the panel scrolls, and a press on the open tab folds them. The list item is ours alone; on the
// game's tab only a mark is written (data-kasp-own-tab: "closed", "open" or "folded"), which the stylesheet draws the arrow from.
import { element } from '../../dom';
import type { KaspBox } from '../core/box';

export interface KaspHeading {
    readonly name: string;
    // the heading in the panel
    readonly node: HTMLElement;
}

export interface KaspHeadings {
    // our tab in the game's list, open or not
    readonly mark: (tab: Element) => void;
    // the headings under the open tab, for the panel just made
    readonly put: (tab: Element, panel: HTMLElement, headings: readonly KaspHeading[]) => void;
    readonly drop: () => void;
    // every trace of ours on the page
    readonly clear: () => void;
}

const TAB_MARK = 'data-kasp-own-tab';
const LIT = 'kasp-head-lit';
const FOLDED = 'kasp-heads-folded';
// how far under the panel's top edge a heading stops, in the panel's em
const GAP_EM = 1.25;
// scroll places are whole or part pixels by the screen's zoom, so a place less than a pixel away counts as reached
const NEAR = 1;

// The heading on screen, by its number: the last one whose top is at or above the view's top, the first one above them all, and the last
// one at the end of the list, where it can be too short to reach the top. -1 with no heading.
export function headingAt(tops: readonly number[], scrollTop: number, viewHeight: number, fullHeight: number): number {
    if (tops.length === 0) return -1;
    if (fullHeight > viewHeight && scrollTop + viewHeight > fullHeight - NEAR) return tops.length - 1;
    let at = 0;
    tops.forEach((top, index) => {
        if (top < scrollTop + NEAR) at = index;
    });
    return at;
}

// onPress: settings_tab.ts's, a click, Space or Enter on a part of ours.
export function makeHeadings(feature: KaspBox, onPress: (node: HTMLElement, action: () => void) => void): KaspHeadings {
    let shown: { readonly tab: Element; readonly list: HTMLElement; readonly stop: () => void } | null = null;

    function drop(): void {
        if (shown === null) return;
        shown.stop();
        shown.list.remove();
        shown.tab.setAttribute(TAB_MARK, 'closed');
        shown = null;
    }

    function put(tab: Element, panel: HTMLElement, headings: readonly KaspHeading[]): void {
        drop();
        const list = element('li', 'kasp-heads');
        const box = element('div', 'kasp-heads-rows');
        list.appendChild(box);

        const gap = (): number => parseFloat(getComputedStyle(panel).fontSize) * GAP_EM;
        let lit = -1;
        // the pressed heading stays lit until the player scrolls himself: one near the end is too short to reach the top
        let pressed: number | null = null;
        const light = (): void => {
            const under = gap();
            const now = pressed ?? headingAt(headings.map(({ node }) => node.offsetTop - under), panel.scrollTop, panel.clientHeight, panel.scrollHeight);
            if (now === lit) return;
            lit = now;
            rows.forEach((row, index) => {
                row.classList.toggle(LIT, index === lit);
                if (index === lit) row.setAttribute('aria-current', 'true');
                else row.removeAttribute('aria-current');
            });
        };
        const rows = headings.map(({ name, node }, index) => {
            const row = element('div', 'kasp-head', name);
            row.setAttribute('role', 'button');
            onPress(row, () => {
                pressed = index;
                light();
                panel.scrollTo({ top: node.offsetTop - gap(), behavior: 'smooth' });
            });
            return row;
        });
        box.append(...rows);

        feature.onElement(panel, 'scroll', light, { passive: true });
        for (const type of ['wheel', 'pointerdown', 'keydown'] as const) feature.onElement(panel, type, () => (pressed = null), { passive: true });
        // The game's own click on its open tab changes nothing. The click that opens the tab never folds it: it is past the tab when this
        // listener goes on.
        const stop = feature.listen(tab, 'click', () => {
            const folded = list.classList.toggle(FOLDED);
            tab.setAttribute(TAB_MARK, folded ? 'folded' : 'open');
        });

        tab.after(list);
        tab.setAttribute(TAB_MARK, 'open');
        shown = { tab, list, stop };
        light();
    }

    function mark(tab: Element): void {
        if (!tab.hasAttribute(TAB_MARK)) tab.setAttribute(TAB_MARK, 'closed');
    }

    function clear(): void {
        drop();
        for (const tab of Array.from(document.querySelectorAll(`[${TAB_MARK}]`))) tab.removeAttribute(TAB_MARK);
    }

    return { mark, put, drop, clear };
}
