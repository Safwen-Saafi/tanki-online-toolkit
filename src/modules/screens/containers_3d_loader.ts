// MAIN-world content script: brings the Containers screen's 3D in (build-plan 47b). page_marks.ts hands over the screen's picture box
// while it is on the page and null when it is not, from the frame check it already runs, so nothing here watches the page. The first
// time the screen opens, js/containers_3d.js (src/containers_3d.ts: three.js and the containers) is imported from the extension; its
// address comes from data-kasp-containers-base, written by hangar_files_base.ts. It stands in the glass look of the Containers
// screen, so without that look (data-kasp-lobby-ui) nothing is loaded, and nothing with the switch "3D containers" off
// (kasp_containers3d), which is read each time the screen opens.
// Its canvas is put in the picture box. The picked container loads first, the other three after it, one at a time. Each one is named
// in data-kasp-cn3d on <html> only once it is drawn, and glass_containers.css shows the canvas in place of the game's picture while
// the picked kind is one of them; a kind that is not (still loading, failed, switched off) keeps the game's own picture.
// When the player leaves the containers everything is freed, and the next visit loads it again. The possible rewards window and the
// opening of a container are not leaving (page_marks.ts): the 3D is kept, so it stands there at once when they close.
// When the picked kind changes (a tab, Q or E, the sides) the camera glides to it. The wheel over the scene goes to the next or
// previous kind, round both ends, by a click on the game's own tab; the game's own wheel there stops at the ends, so it does not get
// the turn. The frames run only during a glide.
import { CONTAINER_KINDS, glideStep, goalFor, kindAt, nextToLoad } from '../../container_kinds';
import type { ContainerKind, Glide } from '../../container_kinds';
import type { Containers3d } from '../../containers_3d';
import { GAME_CLASS, having } from '../../game_classes';
import { startBox } from '../core/box';
import { linkContainers } from '../core/page_marks';
import { addStatusLine } from '../core/status';

startBox('containers-3d', (feature) => {
    'use strict';

    const SWITCH_KEY = 'kasp_containers3d';
    const MARK = 'data-kasp-cn3d';
    const root = document.documentElement;
    let picked: ContainerKind = 'common';
    let pictureBox: Element | null = null;
    let scene: Containers3d | null = null;
    let starting = false;
    let left = false;
    const ready = new Set<ContainerKind>();
    // the camera's place in the row, and where it glides to (in kinds, see container_kinds.ts)
    let glide: Glide = { at: 0, speed: 0 };
    let goal = 0;
    let gliding = false;
    let nextFrame = 0;
    let lastFrame = 0;

    // for the status line
    let state = 'not loaded yet (the Containers screen was not opened)';
    let visits = 0;
    let times: string[] = [];
    let failures: string[] = [];
    addStatusLine(() => {
        const parts = [`3D containers: ${state}`, `loaded on ${visits} visits so far`];
        if (times.length > 0) parts.push(`last loaded: ${times.join(', ')}`);
        if (failures.length > 0) parts.push(`FAILED: ${failures.join('; ')}`);
        return parts.join('; ');
    });
    const said = (e: unknown): string => (e instanceof Error ? e.message : String(e));

    function drop(): void {
        root.removeAttribute(MARK);
        ready.clear();
        const old = scene;
        scene = null;
        old?.canvas.remove();
        old?.free();
    }

    function leave(): void {
        left = true;
        if (scene === null) return;
        drop();
        state = 'freed, the Containers screen was left';
    }

    // The canvas in the screen's box with the picked container in front, drawn, and only then the game's picture hidden.
    function place(): void {
        if (scene === null || pictureBox === null) return;
        if (scene.canvas.parentElement !== pictureBox) pictureBox.append(scene.canvas);
        scene.fit();
        scene.look(glide.at);
        if (ready.has(picked)) scene.draw();
        root.setAttribute(MARK, [...ready].join(' '));
        const at = scene.canvas.getBoundingClientRect();
        state =
            (ready.has(picked) ? `${picked} is drawn in front` : `${picked} is still the game's picture`) +
            `, ${ready.size} of 4 in the row, ${Math.round(at.width)}x${Math.round(at.height)} at ${Math.round(at.left)}, ${Math.round(at.top)}`;
    }

    function stand(): void {
        glide = { at: goal, speed: 0 };
        gliding = false;
        feature.clear(nextFrame);
    }

    function frame(time: number): void {
        // the screen is gone, or the game's picture stands in for the picked kind: nothing to glide to
        if (scene === null || pictureBox === null || !ready.has(picked)) {
            stand();
            return;
        }
        const step = glideStep(glide, goal, Math.min((time - lastFrame) / 1000, 0.05));
        lastFrame = time;
        glide = step;
        scene.look(glide.at);
        scene.draw();
        if (step.done) gliding = false;
        else nextFrame = feature.frame(frame);
    }

    function go(to: number): void {
        goal = to;
        if (scene === null || pictureBox === null || !ready.has(kindAt(goal))) {
            stand();
            return;
        }
        if (gliding || glide.at === goal) return;
        gliding = true;
        nextFrame = feature.frame((time) => {
            lastFrame = time;
            nextFrame = feature.frame(frame);
        });
    }

    // The wheel over the scene: one kind a notch (100 px); a trackpad's small moves add up until they make one.
    const NOTCH = 100;
    const LINE = 33; // px in a line, for a mouse that counts in lines
    const REST_MS = 250;
    let wheelSum = 0;
    let wheelAt = 0;
    let wheelOn: Element | null = null;
    function wheel(event: WheelEvent): void {
        // no 3D: the game's own wheel
        if (scene === null || ready.size === 0) return;
        event.preventDefault();
        event.stopPropagation();
        if (event.timeStamp - wheelAt > REST_MS) wheelSum = 0;
        wheelAt = event.timeStamp;
        wheelSum += event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * LINE : event.deltaY;
        if (Math.abs(wheelSum) < NOTCH) return;
        const to = goal + Math.sign(wheelSum);
        wheelSum = 0;
        const tabs = document.querySelector(having(GAME_CLASS.containersNav))?.getElementsByClassName(GAME_CLASS.menuItem);
        const tab = tabs?.[CONTAINER_KINDS.indexOf(kindAt(to))];
        if (!(tab instanceof HTMLElement)) return;
        go(to);
        tab.click();
    }
    // the clear layer that takes the wheel, once for each one the game draws
    function takeWheel(box: Element): void {
        const layer = box.closest(having(GAME_CLASS.containersContent))?.querySelector(having(GAME_CLASS.containersTouch)) ?? null;
        if (layer === null || layer === wheelOn) return;
        wheelOn = layer;
        feature.onElement(layer, 'wheel', wheel, { capture: true, passive: false });
    }

    async function open(): Promise<Containers3d> {
        const base = root.getAttribute('data-kasp-containers-base');
        if (base === null) throw new Error('the address of the containers folder is missing');
        const address = new URL('../js/containers_3d.js', base).href;
        const module = (await import(address)) as typeof import('../../containers_3d');
        const made = module.openContainers(base);
        made.canvas.classList.add('kasp-cn3d');
        // the graphics card took our drawing context away: the game's pictures come back (freeing it ends in the same event)
        feature.onElement(made.canvas, 'webglcontextlost', () => {
            if (scene?.canvas !== made.canvas) return;
            drop();
            state = 'failed: the graphics card took the drawing context away';
            throw new Error(state);
        });
        return made;
    }

    const note = feature.guard((e: unknown) => {
        throw e;
    });

    // the picked container first, then the others; one that fails is left out until the next visit
    async function fill(made: Containers3d): Promise<void> {
        const tried = new Set<ContainerKind>();
        for (let kind = nextToLoad(picked, tried); kind !== undefined; kind = nextToLoad(picked, tried)) {
            tried.add(kind);
            const from = performance.now();
            try {
                await made.load(kind);
            } catch (e: unknown) {
                if (scene !== made) return;
                failures.push(`${kind}: ${said(e)}`);
                note(e);
                continue;
            }
            // left, or switched off, while it loaded
            if (scene !== made) return;
            ready.add(kind);
            times.push(`${kind} ${((performance.now() - from) / 1000).toFixed(2)} s`);
            place();
        }
    }

    async function show(box: Element | null): Promise<void> {
        pictureBox = box;
        stand();
        if (box !== null) left = false;
        if (box === null) return;
        if (!root.hasAttribute('data-kasp-lobby-ui') || !(window.__kaspPage?.isOn(SWITCH_KEY) ?? true)) {
            drop();
            state = 'off (the switch "3D containers" or "Lobby buttons")';
            return;
        }
        takeWheel(box);
        if (starting) return;
        if (scene !== null) {
            place();
            return;
        }
        starting = true;
        visits++;
        times = [];
        failures = [];
        state = 'starting';
        try {
            scene = await open();
        } catch (e: unknown) {
            // tried again the next time the screen opens
            state = `failed to start: ${said(e)}`;
            throw e;
        } finally {
            starting = false;
        }
        if (left || !feature.on()) {
            leave();
            return;
        }
        place();
        await fill(scene);
    }

    function pick(kind: ContainerKind): void {
        picked = kind;
        go(goalFor(kind, goal));
        place();
    }

    linkContainers({ show: feature.guard(show), pick: feature.guard(pick), leave: feature.guard(leave) });
    feature.listen(window, 'resize', place);
    feature.onOff(drop);
});
