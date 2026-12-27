// MAIN-world content script: the smooth mouse wheel, for every scrolling list the extension glides (audit 2026-11-30, F-78: it was
// written three times, in showroom_glide.ts, which ran in the extension's world, and twice in lobby_ui.ts). A wheel notch moves a
// list a whole step at once, with no motion in between, which reads as a stutter (the page itself keeps its frame rate), so the
// wheel is taken and the list glides there itself: each notch adds its step to a goal and every frame the list covers part of the
// way (EASE at 60 fps, eased the same at any frame rate). Nothing runs while a list is still. It exports kaspGlide for
// the scripts of this world that load after it:
// - glider(yields): one glide, one list at a time. notch(box, down, event) adds a wheel notch (the larger of its two moves, in
//   pixels; times: that many times as far), by(box, down, pixels) an arrow's step, stop() ends it. down: the box scrolls up and down (scrollTop), else sideways
//   (scrollLeft). yields: any other move of the list meanwhile (the game's own jump, the scroll bar) ends the glide, so that move
//   wins.
// - hookLists(selector, glider): lists the browser scrolls by itself, up and down. The browser's own step is stopped, which needs a
//   wheel listener that is not passive, so it goes on each list box only, the first time the mouse comes over it, never on the
//   window. One pointerover listener for every kind of list.
// - stopOnPress(selector, glider): a press on such a list (a drag, an arrow, a card, the scroll bar) stops its glide, so that move
//   wins. One pointerdown listener for every kind of list.
// Both listeners are put in only when a script first asks, and are passive, so they never hold up the browser.
// It runs in a feature box (core/box.ts, build-plan 34f4), made at load and kept, since it starts nothing itself: its frames and
// listeners go through the box. Switched off, every glide stops, the two window listeners go, and each hooked list's wheel listener
// falls silent, so the lists and the card row have the game's and the browser's own wheel again.
import { startBox } from './box';

// Published by src/modules/core/glide.ts (MAIN world, audit 2026-11-30, F-78): the page's one smooth mouse wheel. A glider glides
// one list at a time: notch(box, down, event) a wheel notch, by(box, down, pixels) an arrow's step (down: scrollTop, else
// scrollLeft), stop(), moving(). glider(yields): yields, any other move of the list ends the glide. hookLists(selector, glider):
// up-and-down lists the browser scrolls, hooked as the mouse comes over them; stopOnPress(selector, glider): a press on such a box
// stops its glide.
interface KaspGlider {
    readonly notch: (box: Element, down: boolean, event: WheelEvent, times?: number) => void;
    readonly by: (box: Element, down: boolean, pixels: number) => void;
    readonly stop: () => void;
    readonly moving: () => boolean;
}

interface KaspGlide {
    readonly glider: (yields: boolean) => KaspGlider;
    readonly hookLists: (selector: string, glider: KaspGlider) => void;
    readonly stopOnPress: (selector: string, glider: KaspGlider) => void;
}

export const kaspGlide: KaspGlide = (function () {
    'use strict';

    const feature = startBox('glide', () => {});

    // part of the way to the goal covered each frame at 60 fps
    const EASE = 0.2;
    // pixels in a wheel "line" (a wheel that counts in lines)
    const LINE = 40;
    const FRAME_MS = 16.7;
    // the longest time one step counts, so a stalled frame never jumps the list
    const MAX_STEP_MS = 50;

    function glider(yields: boolean): KaspGlider {
        let box: Element | null = null;
        let down = false;
        let goal = 0;
        let position = 0;
        // where the last step put the list, to see another move of it
        let set = 0;
        let frame = 0;
        let lastTime = 0;
        const scrolled = (el: Element): number => (down ? el.scrollTop : el.scrollLeft);

        function stop(): void {
            if (frame) feature.clear(frame);
            rest();
        }

        // Still again: the list is let go, since a remembered list keeps the whole screen it was on alive after the game has taken it
        // away, through the next battle too (battle lag, 2026-12-26). by() takes it anew at the next notch.
        function rest(): void {
            box = null;
            frame = 0;
            lastTime = 0;
        }

        function step(time: number): void {
            frame = 0;
            if (box === null || !box.isConnected || (yields && Math.abs(scrolled(box) - set) > 1)) {
                rest();
                return;
            }
            const elapsed = lastTime ? Math.min(time - lastTime, MAX_STEP_MS) : FRAME_MS;
            lastTime = time;
            position += (goal - position) * (1 - Math.pow(1 - EASE, elapsed / FRAME_MS));
            if (Math.abs(goal - position) < 0.5) position = goal;
            if (down) box.scrollTop = position;
            else box.scrollLeft = position;
            set = scrolled(box);
            if (position !== goal) frame = feature.frame(step);
            else rest();
        }

        function by(target: Element, vertical: boolean, pixels: number): void {
            // start from where the list really is (after a drag, an arrow, the scroll bar or the game's jump)
            if (target !== box || vertical !== down || !frame) {
                box = target;
                down = vertical;
                position = goal = set = scrolled(target);
            }
            const end = vertical ? target.scrollHeight - target.clientHeight : target.scrollWidth - target.clientWidth;
            goal = Math.max(0, Math.min(end, goal + pixels));
            if (!frame) frame = feature.frame(step);
        }

        function notch(target: Element, vertical: boolean, event: WheelEvent, times = 1): void {
            const unit = event.deltaMode === 1 ? LINE : event.deltaMode === 2 ? (vertical ? target.clientHeight : target.clientWidth) : 1;
            by(target, vertical, (Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY) * unit * times);
        }

        return { notch, by, stop, moving: () => frame !== 0 };
    }

    // ---- the lists hooked as the mouse comes over them, and the presses that stop a glide ----
    const lists: Array<{ readonly selector: string; readonly glide: KaspGlider }> = [];
    const pressed: Array<{ readonly selector: string; readonly glide: KaspGlider }> = [];
    const hooked = new WeakSet<Element>();

    function onOver(event: PointerEvent): void {
        if (!(event.target instanceof Element)) return;
        for (const { selector, glide } of lists) {
            const list = event.target.closest(selector);
            if (list === null || hooked.has(list)) continue;
            hooked.add(list);
            feature.onElement<WheelEvent>(list, 'wheel', (wheel) => {
                if (wheel.ctrlKey || list.scrollHeight <= list.clientHeight + 1) return;
                wheel.preventDefault();
                glide.notch(list, true, wheel);
            }, { passive: false });
        }
    }

    function onPress(event: PointerEvent): void {
        if (!(event.target instanceof Element)) return;
        for (const { selector, glide } of pressed) {
            if (glide.moving() && event.target.closest(selector) !== null) glide.stop();
        }
    }

    function hookLists(selector: string, glide: KaspGlider): void {
        if (lists.length === 0) feature.listen<PointerEvent>(window, 'pointerover', onOver, { capture: true, passive: true });
        lists.push({ selector, glide });
        stopOnPress(selector, glide);
    }

    function stopOnPress(selector: string, glide: KaspGlider): void {
        if (pressed.length === 0) feature.listen<PointerEvent>(window, 'pointerdown', onPress, { capture: true, passive: true });
        pressed.push({ selector, glide });
    }

    return { glider, hookLists, stopOnPress };
})();
