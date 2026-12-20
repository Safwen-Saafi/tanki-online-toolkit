// MAIN-world content script: brings the Containers screen's 3D in (build-plan 47b). page_marks.ts hands over the screen's picture box
// while it is on the page and null when it is not, from the frame check it already runs, so nothing here watches the page. The first
// time the screen opens, js/containers_3d.js (src/containers_3d.ts: three.js and the containers) is imported from the extension; its
// address comes from data-kasp-containers-base, written by hangar_files_base.ts. It stands in the glass look of the Containers
// screen, so without that look (data-kasp-lobby-ui) nothing is loaded, and nothing with the switch "3D containers" off
// (kasp_containers3d), which is read each time the screen opens.
// The possible rewards come first (owner 2026-12-20): the 3D starts only once the game has drawn them, as its work would hold them up.
// Its canvas is put in the picture box. The picked container loads first, then its two neighbours, then the picked one's
// key (build-plan 47c) and the rest, one file at a time (nextFile); a key that fails leaves its container without one. Each one is named
// in data-kasp-cn3d on <html> only once it is drawn, and glass_containers.css shows the canvas while the picked kind is one of them.
// Until then a spinner stands there. The game's own pictures never show, only those of the kinds named in data-kasp-cn-pictures: a
// container that failed, or all four with the 3D off.
// On every visit each key has its magic entrance (containers_3d_magic.ts) the first time its container stands in front (owner 2026-12-20).
// When the player leaves the containers everything is freed, and the next visit loads it again. The possible rewards window and the
// opening of a container are not leaving (page_marks.ts): the 3D is kept, so it stands there at once when they close.
// When the picked kind changes (a tab, Q or E, the sides) the camera glides to it. The wheel over the scene goes to the next or
// previous kind, round both ends, by a click on the game's own tab; the game's own wheel there stops at the ends, so it does not get
// the turn. The key in front floats and turns all the time, so frames run as long as the picked container's 3D is on the screen.
// The key is taken with the mouse from the game's clear layer over the scene: only a press on the key itself is kept from the game, whose
// own click there goes to the next kind. Let go over its keyhole it goes in and the lid opens; anywhere else it flies back.
// While the opening is a pretend one (build-plan 47d, for the owner's checks), the key in its hole starts src/container_show.ts with
// made-up rewards out of the container's own possible ones: nothing is sent to the game's server and no key is used.
import { containerShow, pretendRewards } from '../../container_show';
import { CONTAINER_FALL_S, CONTAINER_KINDS, glideStep, goalFor, KEY_MAGIC_S, kindAt, nextFile } from '../../container_kinds';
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
    const PICTURES_MARK = 'data-kasp-cn-pictures';
    const KEY_MARK = 'data-kasp-cn-key';
    const SHOW_MARK = 'data-kasp-cn-show';
    const root = document.documentElement;
    let picked: ContainerKind = 'common';
    let pictureBox: Element | null = null;
    let scene: Containers3d | null = null;
    let starting = false;
    let left = false;
    const ready = new Set<ContainerKind>();
    const keysReady = new Set<ContainerKind>();
    const pictures = new Set<ContainerKind>(); // the kinds that show the game's own picture
    // the camera's place in the row, and where it glides to (in kinds, see container_kinds.ts)
    let glide: Glide = { at: 0, speed: 0 };
    let goal = 0;
    let running = false;
    let nextFrame = 0;
    let lastFrame = 0;

    // for the status line
    let state = 'not loaded yet (the Containers screen was not opened)';
    let visits = 0;
    let times: string[] = [];
    let failures: string[] = [];
    let entrances: string[] = [];
    let rewardsAfter = '';
    let lastShow = '';
    addStatusLine(() => {
        const parts = [`3D containers: ${state}`, `loaded on ${visits} visits so far`];
        if (rewardsAfter !== '') parts.push(`the rewards row: ${rewardsAfter}`);
        if (times.length > 0) parts.push(`last loaded: ${times.join(', ')}`);
        if (entrances.length > 0) parts.push(`key entrances played: ${entrances.join(', ')}`);
        if (lastShow !== '') parts.push(`last opening: ${lastShow}`);
        if (failures.length > 0) parts.push(`FAILED: ${failures.join('; ')}`);
        return parts.join('; ');
    });
    const said = (e: unknown): string => (e instanceof Error ? e.message : String(e));

    // The spinner in the picture box, while the picked container is neither drawn nor given up.
    const wait = document.createElement('div');
    wait.className = 'kasp-cn-wait';
    wait.append(document.createElement('i'), document.createElement('span'));
    function waiting(): void {
        root.setAttribute(PICTURES_MARK, [...pictures].join(' '));
        if (pictureBox === null || ready.has(picked) || pictures.has(picked)) {
            wait.remove();
            return;
        }
        if (wait.parentElement === pictureBox) return;
        if (wait.lastElementChild !== null) wait.lastElementChild.textContent = window.__kaspPage?.language() === 'RU' ? 'Загрузка контейнеров' : 'Loading containers';
        pictureBox.append(wait);
    }

    // shown: the kinds whose own game picture stands in from now on
    function drop(shown: readonly ContainerKind[]): void {
        root.removeAttribute(MARK);
        root.removeAttribute(KEY_MARK);
        feature.clear(returning);
        endShow();
        ready.clear();
        keysReady.clear();
        pictures.clear();
        for (const kind of shown) pictures.add(kind);
        const old = scene;
        scene = null;
        old?.canvas.remove();
        old?.free();
        waiting();
    }

    function leave(): void {
        left = true;
        // closed, so a landing cut short does not go on at the next visit
        audio?.close().catch(() => {});
        audio = null;
        if (scene === null) return;
        drop([]);
        state = 'freed, the Containers screen was left';
    }

    // The canvas in the screen's box with the picked container in front, drawn, and only then shown in place of the spinner.
    function place(): void {
        if (scene === null || pictureBox === null) {
            waiting();
            return;
        }
        if (scene.canvas.parentElement !== pictureBox) pictureBox.append(scene.canvas);
        scene.fit();
        scene.look(glide.at);
        if (ready.has(picked)) {
            scene.draw(performance.now() / 1000, 0, picked);
            run();
        }
        root.setAttribute(MARK, [...ready].join(' '));
        waiting();
        const at = scene.canvas.getBoundingClientRect();
        state =
            (ready.has(picked) ? `${picked} is drawn in front` : pictures.has(picked) ? `${picked} is the game's picture` : `${picked} is still loading`) +
            `, ${ready.size} of 4 in the row, ${keysReady.size} of 4 keys, ${Math.round(at.width)}x${Math.round(at.height)} at ${Math.round(at.left)}, ${Math.round(at.top)}`;
    }

    function stand(): void {
        glide = { at: goal, speed: 0 };
        running = false;
        feature.clear(nextFrame);
    }

    const showing = (): boolean => pictureBox !== null && ready.has(picked);

    function frame(time: number): void {
        // the screen is gone, or the picked kind is not loaded: nothing to draw
        if (scene === null || !showing()) {
            stand();
            return;
        }
        // asked for before the drawing: a drawing that keeps failing then switches this box off, and the game's pictures come back
        nextFrame = feature.frame(frame);
        const dt = Math.min((time - lastFrame) / 1000, 0.05);
        lastFrame = time;
        if (glide.at !== goal || glide.speed !== 0) {
            glide = glideStep(glide, goal, dt);
            scene.look(glide.at);
        }
        scene.showReward(rewardShow.step(dt));
        scene.draw(time / 1000, dt, picked);
    }

    function run(): void {
        if (running) return;
        running = true;
        nextFrame = feature.frame((time) => {
            lastFrame = time;
            nextFrame = feature.frame(frame);
        });
    }

    function go(to: number): void {
        goal = to;
        if (scene === null || pictureBox === null || !ready.has(kindAt(goal))) stand();
    }

    // The wheel over the scene: one kind a notch (100 px); a trackpad's small moves add up until they make one.
    const NOTCH = 100;
    const LINE = 33; // px in a line, for a mouse that counts in lines
    const REST_MS = 250;
    let wheelSum = 0;
    let wheelAt = 0;
    let mouseOn: Element | null = null;
    function wheel(event: WheelEvent): void {
        // no 3D: the game's own wheel
        if (scene === null || ready.size === 0) return;
        event.preventDefault();
        event.stopPropagation();
        // the container stays in front while its key is in use
        if (scene.keyBusy()) return;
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
    // The key in the hand. The layer keeps the mouse until the button goes up, also outside the scene and the window.
    let holding = false;
    let ownClick = false; // the click that ends a press on the key is ours, not the game's
    function press(event: PointerEvent): void {
        ownClick = false;
        if (scene === null || !showing() || event.button !== 0 || !scene.overKey(event.clientX, event.clientY)) return;
        event.preventDefault();
        event.stopPropagation();
        holding = true;
        ownClick = true;
        if (event.currentTarget instanceof Element) event.currentTarget.setPointerCapture(event.pointerId);
        root.setAttribute(KEY_MARK, 'held');
        scene.takeKey(event.clientX, event.clientY);
    }
    function moveMouse(event: PointerEvent): void {
        if (scene === null || !showing()) return;
        if (holding) scene.moveKey(event.clientX, event.clientY);
        else if (scene.overKey(event.clientX, event.clientY)) root.setAttribute(KEY_MARK, 'over');
        else root.removeAttribute(KEY_MARK);
    }
    function letGo(event: PointerEvent): void {
        if (!holding) return;
        holding = false;
        root.removeAttribute(KEY_MARK);
        // a press the browser broke off (another window, a touch taken over) never puts the key in
        scene?.letGoKey(event.type === 'pointerup');
    }
    function click(event: MouseEvent): void {
        // while the rewards show, a click on the scene does not go to the next kind either
        if (!ownClick && !rewardShow.on()) return;
        ownClick = false;
        event.preventDefault();
        event.stopPropagation();
    }

    // The key is in and the lid opens: the pretend opening. Without the list of possible rewards the key just comes back.
    const OPEN_MS = 2500;
    const rewardShow = containerShow(feature);
    let returning = 0;
    function endShow(): void {
        rewardShow.stop();
        scene?.showReward(null);
        root.removeAttribute(SHOW_MARK);
    }
    const seated = feature.guard(() => {
        const rewards = pretendRewards(window.__kaspPossibleRewards?.() ?? [], Math.random);
        const host = pictureBox?.closest(having(GAME_CLASS.containersContent)) ?? null;
        lastShow = `${rewards.length} made-up rewards`;
        if (rewards.length === 0 || host === null) {
            returning = feature.timeout(() => scene?.returnKey(), OPEN_MS);
            return;
        }
        root.setAttribute(SHOW_MARK, '');
        rewardShow.start(host, rewards, () => {
            endShow();
            scene?.returnKey();
        });
    });
    // While the rewards show, the game's own keys of this screen (open, the next kind, the rewards window) rest: one of them opens real
    // containers.
    const SCREEN_KEYS = new Set(['KeyZ', 'KeyX', 'KeyQ', 'KeyE', 'KeyF', 'Enter', 'Space', 'ArrowLeft', 'ArrowRight']);
    for (const type of ['keydown', 'keyup'] as const) {
        feature.listen(
            window,
            type,
            (event) => {
                if (rewardShow.on() && event instanceof KeyboardEvent && SCREEN_KEYS.has(event.code)) event.stopImmediatePropagation();
            },
            { capture: true },
        );
    }

    // the clear layer that takes the mouse, once for each one the game draws
    function takeMouse(box: Element): void {
        const layer = box.closest(having(GAME_CLASS.containersContent))?.querySelector(having(GAME_CLASS.containersTouch)) ?? null;
        if (layer === null || layer === mouseOn) return;
        mouseOn = layer;
        feature.onElement(layer, 'wheel', wheel, { capture: true, passive: false });
        feature.onElement(layer, 'pointerdown', press, { capture: true });
        feature.onElement(layer, 'pointermove', moveMouse, { capture: true });
        feature.onElement(layer, 'pointerleave', () => {
            if (!holding) root.removeAttribute(KEY_MARK);
        });
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) feature.onElement(layer, type, letGo, { capture: true });
        feature.onElement(layer, 'click', click, { capture: true });
    }

    // The landing's sound (owner 2026-12-20): the combo show's touchdown, at its loudness there and the Lobby sounds slider's (off at 0%); a
    // container that lands beside the one in front is quieter.
    const THUD_FILE = 'ufo-touchdown.ogg';
    const THUD_HIT_S = 0.03; // its hit is this far into the file
    const THUD_LEVEL = 0.72;
    const THUD_BESIDE = 0.35;
    let audio: AudioContext | null = null;
    let thudSound: { readonly buffer: AudioBuffer; readonly norm: number } | null = null;
    async function loadThud(): Promise<void> {
        const base = root.getAttribute('data-kasp-sounds-base');
        if (base === null) return;
        audio ??= new AudioContext();
        if (audio.state === 'suspended') audio.resume().catch(() => {});
        if (thudSound !== null) return;
        const buffer = await audio.decodeAudioData(await (await fetch(base + THUD_FILE)).arrayBuffer());
        const peak = buffer.getChannelData(0).reduce((most, value) => Math.max(most, Math.abs(value)), 0);
        thudSound = { buffer, norm: 1 / (peak || 1) };
    }
    function thud(inFront: boolean): void {
        const volume = window.__kaspPage?.volume('kasp_lobby_volume') ?? 1;
        if (audio === null || thudSound === null || volume <= 0) return;
        const source = audio.createBufferSource();
        source.buffer = thudSound.buffer;
        const gain = audio.createGain();
        gain.gain.value = THUD_LEVEL * thudSound.norm * volume * (inFront ? 1 : THUD_BESIDE);
        source.connect(gain).connect(audio.destination);
        source.start(0, THUD_HIT_S);
    }

    async function open(): Promise<Containers3d> {
        const base = root.getAttribute('data-kasp-containers-base');
        if (base === null) throw new Error('the address of the containers folder is missing');
        const address = new URL('../js/containers_3d.js', base).href;
        const module = (await import(address)) as typeof import('../../containers_3d');
        const made = module.openContainers(base, seated, feature.guard(thud));
        made.canvas.classList.add('kasp-cn3d');
        // the graphics card took our drawing context away: the game's pictures come back (freeing it ends in the same event)
        feature.onElement(made.canvas, 'webglcontextlost', () => {
            if (scene?.canvas !== made.canvas) return;
            drop(CONTAINER_KINDS);
            state = 'failed: the graphics card took the drawing context away';
            throw new Error(state);
        });
        return made;
    }

    const note = feature.guard((e: unknown) => {
        throw e;
    });

    // Waits until the game has drawn the possible rewards and their pictures are there, at most REWARDS_MS: the 3D does not depend on them.
    const REWARDS_MS = 2000;
    const LOOK_MS = 16;
    async function rewardsFirst(): Promise<void> {
        const from = performance.now();
        const tiles = (): Element[] => [...document.querySelectorAll(`${having(GAME_CLASS.containersRewards)} ${having(GAME_CLASS.rewardTile)}`)];
        while (tiles().length === 0) {
            if (left || !feature.on()) return;
            if (performance.now() - from > REWARDS_MS) {
                rewardsAfter = `not there after ${REWARDS_MS / 1000} s, the 3D did not wait longer`;
                return;
            }
            await feature.sleep(LOOK_MS);
        }
        const answered = performance.now();
        const loaded = tiles().flatMap((tile) => [tile, ...tile.children]).map(async (part) => {
            const address = /url\("(.+?)"\)/.exec(getComputedStyle(part).backgroundImage)?.[1];
            if (address === undefined) return;
            const picture = new Image();
            picture.src = address;
            await picture.decode().catch(() => {}); // a picture that fails holds nothing up
        });
        await Promise.race([Promise.all(loaded), feature.sleep(REWARDS_MS - (answered - from))]);
        const seconds = (to: number): string => `${((to - from) / 1000).toFixed(2)} s`;
        rewardsAfter = `drawn after ${seconds(answered)}, with its pictures after ${seconds(performance.now())}`;
        // one drawing of the page with them, before the 3D's work begins
        await feature.sleep(LOOK_MS * 2);
    }

    // The neighbours wait for each other and then fall one right after the other (owner 2026-12-20).
    const BESIDE_MS = 160;
    const waitingToFall = new Set<ContainerKind>();
    async function dropNeighbours(made: Containers3d): Promise<void> {
        for (const kind of waitingToFall) {
            made.drop(kind);
            await feature.sleep(BESIDE_MS);
        }
        waitingToFall.clear();
        await feature.sleep(CONTAINER_FALL_S * 1000);
    }

    // file after file in the order of nextFile; one that fails is left out until the next visit
    async function fill(made: Containers3d): Promise<void> {
        const containers = new Set<ContainerKind>();
        const keys = new Set<ContainerKind>();
        waitingToFall.clear();
        for (let file = nextFile(picked, containers, keys); file !== undefined; file = nextFile(picked, containers, keys)) {
            const { kind } = file;
            if (file.key && waitingToFall.size > 0) {
                await dropNeighbours(made);
                if (scene !== made) return;
                continue; // another container may have been picked meanwhile
            }
            if (file.key) {
                keys.add(kind);
                try {
                    await made.loadKey(kind, () => entrances.push(kind));
                } catch (e: unknown) {
                    if (scene !== made) return;
                    failures.push(`${kind} key: ${said(e)}`);
                    note(e);
                    continue;
                }
                if (scene !== made) return;
                keysReady.add(kind);
                place();
                // nothing else loads during its entrance, so that does not stutter; what waits is out of sight
                const until = performance.now() + KEY_MAGIC_S * 1000;
                while (kind === picked && feature.on() && performance.now() < until) await feature.sleep(100);
                if (scene !== made) return;
                continue;
            }
            containers.add(kind);
            const from = performance.now();
            try {
                await made.load(kind);
            } catch (e: unknown) {
                if (scene !== made) return;
                failures.push(`${kind}: ${said(e)}`);
                pictures.add(kind);
                keys.add(kind); // no key without its container
                waiting();
                note(e);
                continue;
            }
            // left, or switched off, while it loaded
            if (scene !== made) return;
            ready.add(kind);
            times.push(`${kind} ${((performance.now() - from) / 1000).toFixed(2)} s`);
            place();
            if (kind !== picked) {
                waitingToFall.add(kind);
                continue;
            }
            // it falls from the sky (containers_3d_fall.ts): the next file's loading would make that stutter
            made.drop(kind);
            await feature.sleep(CONTAINER_FALL_S * 1000);
            if (scene !== made) return;
        }
        if (waitingToFall.size > 0) await dropNeighbours(made);
    }

    async function show(box: Element | null): Promise<void> {
        pictureBox = box;
        stand();
        if (box !== null) left = false;
        if (box === null) return;
        if (!root.hasAttribute('data-kasp-lobby-ui') || !(window.__kaspPage?.isOn(SWITCH_KEY) ?? true)) {
            drop(CONTAINER_KINDS);
            state = 'off (the switch "3D containers" or "Lobby buttons")';
            return;
        }
        takeMouse(box);
        if (starting) {
            waiting();
            return;
        }
        if (scene !== null) {
            place();
            return;
        }
        starting = true;
        visits++;
        times = [];
        failures = [];
        entrances = [];
        rewardsAfter = '';
        pictures.clear();
        waiting();
        state = 'starting, waiting for the possible rewards';
        // without it the containers land in silence
        loadThud().catch((e: unknown) => failures.push(`landing sound: ${said(e)}`));
        try {
            await rewardsFirst();
            if (left || !feature.on()) {
                state = 'not started, the Containers screen was left';
                return;
            }
            state = 'starting';
            scene = await open();
        } catch (e: unknown) {
            // tried again the next time the screen opens
            drop(CONTAINER_KINDS);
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
        // another container: a key in use goes back, and its lid shuts
        if (kind !== picked) {
            feature.clear(returning);
            endShow();
            scene?.resetKeys();
        }
        picked = kind;
        scene?.drop(kind); // it does not wait for the others any more
        go(goalFor(kind, goal));
        place();
    }

    linkContainers({ show: feature.guard(show), pick: feature.guard(pick), leave: feature.guard(leave) });
    feature.listen(window, 'resize', place);
    feature.onOff(() => drop(CONTAINER_KINDS));
    // with the 3D off the game's pictures are there from the first moment
    if (!(window.__kaspPage?.isOn(SWITCH_KEY) ?? true)) {
        for (const kind of CONTAINER_KINDS) pictures.add(kind);
        waiting();
    }
});
