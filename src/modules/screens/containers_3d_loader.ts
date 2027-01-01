// MAIN-world content script: brings the Containers screen's 3D in (build-plan 47b). page_marks.ts hands over the screen's picture box
// while it is on the page and null when it is not, from the frame check it already runs, so nothing here watches the page. The first
// time the screen opens, js/containers_3d.js (src/containers_3d.ts: three.js and the containers) is imported from the extension; its
// address comes from data-kasp-containers-base, written by hangar_files_base.ts. It stands in the glass look of the Containers
// screen, so without that look (data-kasp-lobby-ui) nothing is loaded, and nothing with the switch "3D containers" off
// (kasp_containers3d), which is read each time the screen opens.
// The possible rewards come first (owner 2026-12-20): the 3D starts only once the game has drawn them, as its work would hold them up.
// Its canvas is put in the picture box. All four containers and their keys (build-plan 47c) load at the same time, and the first
// one shows only when everything is there (owner 2026-12-20); a key that fails leaves its container without one. Each container is named
// in data-kasp-cn3d on <html> only once it is drawn, and glass_containers.css shows the canvas while the picked kind is one of them.
// Until then a spinner stands there. The game's own pictures never show, only those of the kinds named in data-kasp-cn-pictures: a
// container that failed, or all four with the 3D off.
// On every visit each key has its magic entrance (containers_3d_magic.ts) the first time its container stands in front (owner 2026-12-20).
// When the player leaves the containers everything is freed, and the next visit loads it again. The possible rewards window and the
// opening of a container are not leaving (page_marks.ts): the 3D is kept, so it stands there at once when they close.
// The containers stand in a room (src/containers_3d_room.ts): it fills the screen, the camera flies to the picked kind, and a container falls only when the camera first comes to it. The empty
// room is drawn first of all, before the possible rewards, and the spinner stands in it, in the black sun, while the containers load
// (owner 2026-12-20). The room needs 0.15 to 0.4 s, so until it is drawn a plain picture of its first view stands there, from the screen's
// first moment and without a spinner (owner 2026-12-23: that time was black). data-kasp-cn-space on <html> is there before the screen opens,
// so the game's own backdrop never shows in this look. Its colour is the game colour's.
// The container in front can be turned and zoomed (src/container_view.ts): a drag anywhere on the scene turns it, a click on it comes
// closer, a click on another one goes to it, and the signs in the place of OPEN say so. Taking its key brings the usual view back first, and while the
// key is in use the view stays.
// When the picked kind changes (a tab, Q or E, the sides) the camera flies to it. The wheel over the scene goes to the next or
// previous kind, round both ends, by a click on the game's own tab; the game's own wheel there stops at the ends, so it does not get
// the turn. The key in front floats and turns all the time, so frames run as long as the picked container's 3D is on the screen.
// The mouse is taken from the game's clear layer over the scene: every press there is ours, as the game's own click goes to the next kind. Let go over its keyhole it goes in and the lid opens; anywhere else it flies back.
// The sign "Hold to open": the mouse wheel held down anywhere over the screen, or the left button on
// the sign, opens the lid to look inside, and held again shuts it. It has nothing to do with the key and the rewards, and the lid stays as
// it is until then. A short press does nothing.
// The key going into its hole opens the picked container for real, the way the game's own Open more does (build-plan 47c step 4 and 47d). The
// lid stays shut until the server's rewards and their pictures are there (owner 2026-12-26), and then src/container_show.ts shows them.
import { containerShow, loadRewards, openAmount } from '../../container_show';
import type { LoadedRewards } from '../../container_show';
import { containerSounds } from '../../container_sounds';
import { CONTAINER_KINDS, CONTAINERS_LOOK_KEY, containersLookOf, kindBeside, lidOpenS, LIGHT_CONTAINERS_KEY, nearFirst, OPENS_ON, tabKeyCount, viewFile } from '../../container_kinds';
import type { ContainerKind, KeyMoment } from '../../container_kinds';
import { holdToOpen, viewHand, viewSigns } from '../../container_view';
import type { ViewSigns, ViewState } from '../../container_view';
import type { Containers3d } from '../../containers_3d';
import type { RoomPick } from '../../containers_3d_room';
import { gamePopUp, isTypingTarget } from '../../dom';
import { GAME_CLASS, having } from '../../game_classes';
import { startBox } from '../core/box';
import { onScreen } from '../core/page_marks';
import { soundEngine } from '../core/sound';
import { addStatusLine } from '../core/status';

startBox('containers-3d', (feature) => {
    'use strict';

    const SWITCH_KEY = 'kasp_containers3d';
    // the game's own opening sounds, at the game's own loudness (src/container_sounds.ts)
    const sounds = containerSounds();
    const MARK = 'data-kasp-cn3d';
    const PICTURES_MARK = 'data-kasp-cn-pictures';
    const SPACE_MARK = 'data-kasp-cn-space';
    const KEY_MARK = 'data-kasp-cn-key';
    const SHOW_MARK = 'data-kasp-cn-show';
    const MOUSE_MARK = 'data-kasp-cn-mouse';
    const root = document.documentElement;
    let picked: ContainerKind = OPENS_ON;
    let pictureBox: Element | null = null;
    let scene: Containers3d | null = null;
    let starting = false;
    let left = false;
    const ready = new Set<ContainerKind>();
    const keysReady = new Set<ContainerKind>();
    const pictures = new Set<ContainerKind>(); // the kinds that show the game's own picture
    // the kind the camera flies to: the next notch of the wheel counts from it
    let heading: ContainerKind = OPENS_ON;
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

    const switchedOn = (): boolean => window.__kaspPage?.isOn(SWITCH_KEY) ?? true;

    // The room's first view as a plain picture, read before the screen opens, so it is there in the screen's first moment. It shows the
    // place of the first container (OPENS_ON), also on the rare visit that opens on another one.
    const firstView = document.createElement('img');
    firstView.className = 'kasp-cn-first';
    firstView.alt = '';
    firstView.decoding = 'sync'; // drawn with the screen's first picture, never a moment after it
    function readView(): void {
        const base = root.getAttribute('data-kasp-containers-base');
        if (base === null || !root.hasAttribute('data-kasp-lobby-ui') || !switchedOn()) return;
        const { hue, look } = roomPick();
        const address = base + viewFile(look, hue);
        if (firstView.src !== address) firstView.src = address;
    }
    // stands: in the picture box; the room's second picture takes it away (frame)
    function standView(stands: boolean): void {
        if (!stands) firstView.remove();
        else if (firstView.parentElement !== pictureBox) pictureBox?.append(firstView);
    }

    // The spinner in the picture box, while the picked container is neither drawn nor given up, once the room is drawn.
    const wait = document.createElement('div');
    wait.className = 'kasp-cn-wait';
    wait.append(document.createElement('i'), document.createElement('span'));
    function waiting(): void {
        root.setAttribute(PICTURES_MARK, [...pictures].join(' '));
        // without any 3D the game's pictures stand before the game's own backdrop
        const space = switchedOn() && pictures.size < CONTAINER_KINDS.length;
        root.toggleAttribute(SPACE_MARK, space);
        if (scene === null) standView(space && pictureBox !== null && firstView.src !== '');
        if (pictureBox === null || ready.has(picked) || pictures.has(picked) || (space && scene === null)) {
            wait.remove();
            return;
        }
        if (wait.parentElement === pictureBox) return;
        if (wait.lastElementChild !== null) wait.lastElementChild.textContent = window.__kaspPage?.language() === 'RU' ? 'Загрузка контейнеров' : 'Loading containers';
        pictureBox.append(wait);
    }

    // the canvas stands in for this kind: once the room is there, unless the container failed
    const onCanvas = (kind: ContainerKind): boolean => scene !== null && !pictures.has(kind);

    // shown: the kinds whose own game picture stands in from now on
    function drop(shown: readonly ContainerKind[]): void {
        root.removeAttribute(MARK);
        root.removeAttribute(KEY_MARK);
        markMouse(null);
        // the button may still be down: its going up never reaches a layer that is gone
        holding = false;
        hand.cancel();
        hold.cancel();
        signs?.remove();
        signs = null;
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
        landing.close();
        sounds.free();
        unfollow();
        // a remembered part would keep the whole screen alive through the next battle (battle lag, 2026-12-26)
        mouseOn = null;
        failNote = null;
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
        const host = pictureBox.closest(having(GAME_CLASS.containersContent));
        if (host !== null) signs?.stand(host);
        scene.fit();
        if (onCanvas(picked)) {
            scene.draw(performance.now() / 1000, 0, picked);
            run();
        }
        root.setAttribute(MARK, CONTAINER_KINDS.filter(onCanvas).join(' '));
        waiting();
        const at = scene.canvas.getBoundingClientRect();
        state =
            (ready.has(picked) ? `${picked} is drawn in front` : pictures.has(picked) ? `${picked} is the game's picture` : `${picked} is still loading`) +
            `, ${ready.size} of 4 in the room, ${keysReady.size} of 4 keys, ${Math.round(at.width)}x${Math.round(at.height)} at ${Math.round(at.left)}, ${Math.round(at.top)}`;
    }

    function stand(): void {
        scene?.arrive(heading);
        running = false;
        feature.clear(nextFrame);
    }

    const showing = (): boolean => pictureBox !== null && onCanvas(picked);
    // Until every container and key is loaded, the containers cannot be switched (owner 2026-12-20): not by the wheel, a click, a tab,
    // Q or E.
    const loadingAll = (): boolean => pictureBox !== null && (starting || (scene !== null && ready.size + pictures.size < CONTAINER_KINDS.length));

    function frame(time: number): void {
        // the screen is gone, or the picked kind is not loaded: nothing to draw
        if (scene === null || !showing()) {
            signs?.show(null);
            signs?.hold(null, false);
            hold.cancel();
            stand();
            return;
        }
        // asked for before the drawing: a drawing that keeps failing then switches this box off, and the game's pictures come back
        nextFrame = feature.frame(frame);
        if (!scene.due(time, picked, loadingAll() || rewardShow.on() || hold.busy())) return;
        standView(false); // the room was on the page with the last picture
        const dt = Math.min((time - lastFrame) / 1000, 0.05);
        lastFrame = time;
        scene.showReward(rewardShow.step(dt));
        scene.opening(rewardShow.on());
        scene.loaded(!loadingAll());
        readKeys(scene, time / 1000);
        scene.draw(time / 1000, dt, picked);
        if (rewardShow.on()) rewardShow.place(scene.underReward());
        signs?.show(viewState(scene));
        const held = hold.move(dt);
        signs?.hold(mayPeek() ? held : null, scene.peeked(picked));
    }

    function run(): void {
        if (running) return;
        running = true;
        nextFrame = feature.frame((time) => {
            lastFrame = time;
            nextFrame = feature.frame(frame);
        });
    }

    function go(to: ContainerKind): void {
        heading = to;
        if (scene === null || pictureBox === null || !onCanvas(to)) stand();
    }

    // The wheel over the scene: one kind a notch (100 px); a trackpad's small moves add up until they make one.
    const NOTCH = 100;
    const LINE = 33; // px in a line, for a mouse that counts in lines
    const REST_MS = 250;
    let wheelSum = 0;
    let wheelAt = 0;
    // One kind for each turn of the wheel (owner 2026-12-22: one swipe went 3 kinds on): after a move the wheel waits until it has rested
    // REST_MS, however long it keeps turning.
    let wheelMoved = false;
    let mouseOn: Element | null = null;
    function wheel(event: WheelEvent): void {
        // no 3D: the game's own wheel
        if (scene === null || !CONTAINER_KINDS.some(onCanvas)) return;
        event.preventDefault();
        event.stopPropagation();
        if (loadingAll()) return;
        // the container stays in front while its key is in use, and the wheel often slips a notch as it is pressed
        if (scene.keyBusy() || hold.busy()) return;
        if (event.timeStamp - wheelAt > REST_MS) {
            wheelSum = 0;
            wheelMoved = false;
        }
        wheelAt = event.timeStamp;
        if (wheelMoved) return;
        const by = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * LINE : event.deltaY;
        if (hand.wheel(by, event.timeStamp, scene.view)) {
            wheelSum = 0;
            return;
        }
        wheelSum += by;
        if (Math.abs(wheelSum) < NOTCH) return;
        const to = kindBeside(heading, Math.sign(wheelSum));
        wheelSum = 0;
        wheelMoved = true;
        goTo(to);
    }
    // to another kind, by a click on the game's own tab
    function goTo(to: ContainerKind): void {
        const tabs = document.querySelector(having(GAME_CLASS.containersNav))?.getElementsByClassName(GAME_CLASS.menuItem);
        const tab = tabs?.[CONTAINER_KINDS.indexOf(to)];
        if (!(tab instanceof HTMLElement)) return;
        go(to);
        tab.click();
    }

    // Turning and zooming. The signs say what can be done now; none while the key is in use.
    const hand = viewHand();
    let signs: ViewSigns | null = null;
    function viewState(made: Containers3d): ViewState | null {
        if (!made.standing(picked) || made.keyBusy() || rewardShow.on()) return null;
        if (made.view.zoomed()) return 'zoomed';
        return made.view.turned() ? 'turned' : 'usual';
    }
    const mayPeek = (): boolean => scene !== null && showing() && !hand.held() && !rewardShow.on() && scene.canPeek(picked);
    const hold = holdToOpen(mayPeek, () => scene?.peek(picked));
    function pressHold(event: Event): void {
        if (!(event instanceof MouseEvent) || signs === null || pictureBox === null) return;
        const onSign = event.button === 0 && signs.isHold(event.target);
        const inScreen = event.button === 1 && event.target instanceof Node && pictureBox.closest(having(GAME_CLASS.containersContent))?.contains(event.target) === true;
        if (!onSign && !inScreen) return;
        event.preventDefault(); // without the browser's own scroll circle
        hold.press();
    }
    // what the mouse would do here, for its shape (glass_containers.css)
    type MouseShape = 'turn' | 'turning' | 'closer' | 'back' | 'go';
    let mouseShape: MouseShape | null = null;
    function markMouse(shape: MouseShape | null): void {
        if (shape === mouseShape) return;
        mouseShape = shape;
        if (shape === null) root.removeAttribute(MOUSE_MARK);
        else root.setAttribute(MOUSE_MARK, shape);
    }
    function shapeAt(made: Containers3d, x: number, y: number): MouseShape | null {
        if (made.keyBusy() || rewardShow.on()) return null;
        const under = made.under(x, y);
        if (under === null) return made.standing(picked) ? 'turn' : null;
        if (under !== picked) return 'go';
        return made.view.zoomed() ? 'back' : 'closer';
    }
    function clicked(made: Containers3d, x: number, y: number): void {
        if (made.keyBusy() || rewardShow.on() || loadingAll()) return;
        const under = made.under(x, y);
        if (under === null) return;
        if (under !== picked) goTo(under);
        else if (made.view.zoomed()) made.view.back();
        else made.view.closer();
    }

    // The key in the hand. The layer keeps the mouse until the button goes up, also outside the scene and the window.
    let holding = false;
    let ownClick = false; // the click that ends a press on the key is ours, not the game's
    function press(event: PointerEvent): void {
        ownClick = false;
        if (scene === null || !showing() || event.button !== 0) return;
        const onKey = scene.overKey(event.clientX, event.clientY);
        event.preventDefault();
        event.stopPropagation();
        ownClick = true;
        if (event.currentTarget instanceof Element) event.currentTarget.setPointerCapture(event.pointerId);
        if (!onKey) {
            if (!scene.keyBusy() && !rewardShow.on()) hand.grab(event, scene.view, scene.standing(picked));
            return;
        }
        holding = true;
        markMouse(null);
        // its keyhole is in front
        if (scene.view.turned()) scene.view.back();
        root.setAttribute(KEY_MARK, 'held');
        scene.takeKey(event.clientX, event.clientY);
    }
    function moveMouse(event: PointerEvent): void {
        if (scene === null || !showing()) return;
        if (holding) {
            scene.moveKey(event.clientX, event.clientY);
            return;
        }
        if (hand.held()) {
            hand.drag(event, scene.view);
            if (hand.dragging()) markMouse('turning');
            return;
        }
        const onKey = scene.overKey(event.clientX, event.clientY);
        if (onKey) root.setAttribute(KEY_MARK, 'over');
        else root.removeAttribute(KEY_MARK);
        markMouse(onKey ? null : shapeAt(scene, event.clientX, event.clientY));
    }
    function letGo(event: PointerEvent): void {
        if (hand.held() && scene !== null) {
            const click = hand.letGo(event, scene.view) && event.type === 'pointerup';
            if (click) clicked(scene, event.clientX, event.clientY);
            markMouse(shapeAt(scene, event.clientX, event.clientY));
        }
        if (!holding) return;
        holding = false;
        root.removeAttribute(KEY_MARK);
        // a press the browser broke off (another window, a touch taken over) never puts the key in
        scene?.letGoKey(event.type === 'pointerup');
    }
    function click(event: MouseEvent): void {
        // while the rewards show or the containers load, a click on the scene does not go to the next kind either
        if (!ownClick && !rewardShow.on() && !loadingAll()) return;
        ownClick = false;
        event.preventDefault();
        event.stopPropagation();
    }

    // The key goes in: the real opening, asked for at once, so the server has the key's way in to answer. The game opens the picked container the way its own Open more does
    // (__kaspContainerOpen, injector.ts), the amount by its own sum of the keys; the server's rewards come into the game's store and are
    // shown here when they come. The lid stays shut until they and all their pictures are there (owner 2026-12-26: it opened at once, and a
    // slow server left it open with nothing in it but the breathing light), at most PICTURES_MS for the pictures; the shut container
    // knocks softly from inside each KNOCK_MS meanwhile. A failure, no answer, or no hook: a message, and the key comes back out of the lid
    // that never opened.
    const OPEN_MS = 2500;
    const ANSWER_MS = 15000;
    const ASK_MS = 150;
    const PICTURES_MS = 5000;
    const KNOCK_MS = 1000;
    const FAILED_MS = 3500;
    const FAILED = { EN: 'The containers could not be opened', RU: 'Не удалось открыть контейнеры' } as const;
    let opening: ContainerKind | null = null; // whose lid opened last
    const rewardShow = containerShow(feature, {
        reward: sounds.reward,
        // Skip: the lid keeps pace with its sounds and the show, or a reward would rise through a shut one
        speed(times) {
            sounds.speed(times);
            if (opening !== null) scene?.hurryLid(opening, times);
        },
    });
    let returning = 0;
    let knocking = 0;
    let turn = 0; // the opening's number: what one that is over still waits for is dropped
    let prepared: { readonly host: Element; readonly loaded: LoadedRewards } | null = null; // shown as soon as the lid opens
    let failNote: HTMLElement | null = null;
    // The opening, from the key going into its hole to the last Continue, Open more included, or until it fails: only the container, its
    // rewards and the show's buttons stand on the screen, as in the game's own opening (owner 2026-12-26). glass_containers.css hides the
    // rest by the mark: the game's top bar, the left block, the kinds bar.
    let openingOn = false;
    function markOpening(on: boolean): void {
        openingOn = on;
        if (on) root.setAttribute(SHOW_MARK, '');
        else root.removeAttribute(SHOW_MARK);
    }
    const keyHeard = feature.guard((kind: ContainerKind, moment: KeyMoment, inS: number) => {
        sounds.key(kind, moment, inS);
        if (moment === 'in' || moment === 'glide') {
            markOpening(true);
            return openReal(kind);
        }
        // an opening that failed on the key's way in does not knock
        if (moment === 'seat' && openingOn) knockOn(kind);
        return undefined;
    });
    function knockOn(kind: ContainerKind): void {
        knocking = feature.timeout(() => {
            scene?.knock(kind);
            knockOn(kind);
        }, KNOCK_MS);
    }
    function clearShow(): void {
        turn++;
        prepared = null;
        feature.clear(knocking);
        rewardShow.stop();
        scene?.showReward(null);
    }
    function endShow(): void {
        clearShow();
        markOpening(false);
    }
    // the keys of a kind, as its tab says (tabKeyCount, container_kinds.ts); null when it cannot be read
    const tabKeys = (tabs: HTMLCollectionOf<Element> | undefined, kind: ContainerKind): number | null => tabKeyCount(tabs?.[CONTAINER_KINDS.indexOf(kind)]);
    const keyTabs = (): HTMLCollectionOf<Element> | undefined => document.querySelector(having(GAME_CLASS.containersNav))?.getElementsByClassName(GAME_CLASS.menuItem);
    const keysOf = (kind: ContainerKind): number => tabKeys(keyTabs(), kind) ?? 0;
    // A kind without keys has no 3D key (owner 2026-12-22): read with the frames, a few times a second, so a key comes back as soon as
    // the game's count does (keys bought) and goes once an opening has used the last one. A tab that cannot be read keeps its key.
    const KEYS_READ_S = 0.25;
    let keysReadAt = -Infinity;
    function readKeys(made: Containers3d, time: number): void {
        if (time - keysReadAt < KEYS_READ_S) return;
        keysReadAt = time;
        const tabs = keyTabs();
        made.keyless(CONTAINER_KINDS.filter((kind) => tabKeys(tabs, kind) === 0));
    }
    function failed(host: Element | null, why: string): void {
        lastShow = why;
        feature.clear(knocking);
        markOpening(false);
        failNote?.remove();
        failNote = document.createElement('div');
        failNote.className = 'kasp-cns-failed';
        failNote.textContent = FAILED[window.__kaspPage?.language() ?? 'EN'];
        host?.append(failNote);
        const shown = failNote;
        feature.timeout(() => shown.remove(), FAILED_MS);
        returning = feature.timeout(() => scene?.returnKey(), OPEN_MS);
    }
    async function openReal(kind: ContainerKind): Promise<void> {
        const mine = ++turn;
        const host = pictureBox?.closest(having(GAME_CLASS.containersContent)) ?? null;
        const before = window.__kaspContainerOpened?.()?.failed ?? false;
        const keysBefore = keysOf(kind);
        const amount = window.__kaspContainerOpen?.(CONTAINER_KINDS.indexOf(kind)) ?? -1;
        if (amount <= 0) {
            failed(host, amount === 0 ? `${kind}: not opened, no keys or not the picked container` : `${kind}: not opened, the game's open cannot be reached`);
            return;
        }
        lastShow = `${kind}: ${amount} asked, waiting for the server`;
        const from = performance.now();
        let rewards: readonly KaspReward[] = [];
        for (;;) {
            const now = window.__kaspContainerOpened?.() ?? null;
            rewards = now?.rewards ?? [];
            if (rewards.length > 0) break;
            if ((now?.failed === true && !before) || performance.now() - from > ANSWER_MS) {
                // what the game's store holds now, for the status line
                const text = window.__kaspContainerState?.()?.text ?? '(the store cannot be read)';
                const field = (name: string): string => new RegExp(`${name}=(\\[[^\\]]{0,160}\\]?|\\{[^}]{0,160}\\}?|[^,)]*)`).exec(text)?.[1] ?? '?';
                const seen = `keys ${keysBefore} before, ${keysOf(kind)} now; store: rewards=${field('rewards')}, isOpening=${field('isOpening')}, openingFailed=${field('openingFailed')}, keys=${field('keys')}`;
                failed(host, `${kind}: ${amount} asked, ${now?.failed === true ? 'the server said it failed' : 'no answer'}; ${now === null ? 'reader: no store' : now.error === undefined ? 'reader ok' : `reader error: ${now.error}`}; ${seen}`);
                return;
            }
            await feature.sleep(ASK_MS);
            if (mine !== turn || !feature.on()) return;
        }
        const answered = performance.now();
        lastShow = `${kind}: ${amount} opened, ${rewards.length} rewards in ${Math.round(answered - from)} ms`;
        if (host === null) {
            markOpening(false);
            returning = feature.timeout(() => scene?.returnKey(), OPEN_MS);
            return;
        }
        const loaded = loadRewards(rewards);
        await Promise.race([loaded.ready, feature.sleep(PICTURES_MS)]);
        if (mine !== turn || !feature.on()) return;
        const late = loaded.pictures.filter((picture) => picture === undefined).length;
        lastShow += `, their pictures ${Math.round(performance.now() - answered)} ms later${late > 0 ? ` (${late} still missing)` : ''}`;
        prepared = { host, loaded };
        scene?.openLid(kind);
    }
    // the lid starts to open: the show starts with it
    const lidOpens = feature.guard((kind: ContainerKind) => {
        feature.clear(knocking);
        if (prepared === null) return;
        const { host, loaded } = prepared;
        prepared = null;
        opening = kind;
        rewardShow.start(host, loaded, {
            lidS: lidOpenS(kind),
            over: () => {
                endShow();
                scene?.returnKey();
            },
            // the key comes out, goes in again by itself and the lid opens: the next opening starts as the key goes in
            more: () =>
                openAmount(kind, keysOf(kind)) > 0
                    ? () => {
                          clearShow();
                          scene?.returnKey(true);
                      }
                    : null,
            skip: kind !== 'legendary',
        });
    });
    // During an opening the game's own keys of this screen rest (open, the next kind, the rewards window: one of them opens real
    // containers), and those of its hidden top bar: Escape and Z leave the screen, T opens the friends list. The game's own opening has no top
    // bar, so they do nothing there either (owner 2026-12-26).
    const SCREEN_KEYS = new Set(['KeyZ', 'KeyQ', 'KeyE', 'KeyF', 'KeyT', 'Escape', 'Enter', 'NumpadEnter', 'Space']);
    const SWITCH_KEYS = new Set(['KeyQ', 'KeyE']);
    // No switching while a key is in use (owner 2026-12-22): between the key going in and the show, the server has already opened the
    // containers, and another kind would throw their show away (the rewards are still given).
    const keyInUse = (): boolean => showing() && scene?.keyBusy() === true;
    const resting = (code: string): boolean => (openingOn && SCREEN_KEYS.has(code)) || (SWITCH_KEYS.has(code) && (loadingAll() || keyInUse()));
    // Keys that do nothing on this screen in our look, the 3D on or off, an opening too (owner 2027-01-01): G and B press the game's Read
    // more and Buy keys, which glass_containers.css takes away, and the arrows scroll the kinds bar sideways, which shows nothing. A text
    // box and a pop-up of the game over the screen keep them, and so does the possible rewards window, a screen of its own.
    const OFF_KEYS = new Set(['KeyG', 'KeyB', 'ArrowLeft', 'ArrowRight']);
    const off = (event: KeyboardEvent): boolean =>
        OFF_KEYS.has(event.code) && pictureBox !== null && root.hasAttribute('data-kasp-lobby-ui') && !isTypingTarget(event.target) && !gamePopUp();
    for (const type of ['keydown', 'keyup'] as const) {
        feature.listen(
            window,
            type,
            (event) => {
                if (!(event instanceof KeyboardEvent)) return;
                if (off(event)) {
                    event.stopImmediatePropagation();
                    // nor does an arrow scroll a part of the page, which the game's own arrows stopped; Alt and an arrow stay the browser's
                    if (!event.altKey && !event.ctrlKey && !event.metaKey) event.preventDefault();
                    return;
                }
                if (!resting(event.code)) return;
                event.stopImmediatePropagation();
                // the show's own keys, as the game's show has them
                if (type === 'keydown' && !event.repeat && rewardShow.key(event.code)) event.preventDefault();
            },
            { capture: true },
        );
    }

    // Only the 3D key opens (owner 2026-12-20). The game's OPEN is hidden, not gone, and Enter still presses it, so its click asks here
    // (injector.ts, patchContainerOwnOpen). It rests whenever glass_containers.css hides it, the loading too: a kind whose 3D failed keeps
    // its OPEN and its Enter.
    window.__kaspContainerOpenRests = feature.hook(
        () => root.hasAttribute('data-kasp-lobby-ui') && root.hasAttribute(SPACE_MARK) && !pictures.has(picked),
        () => false,
    );

    // the game's tabs of the four kinds rest while the containers load, and while a key is in use
    for (const type of ['pointerdown', 'mousedown', 'click'] as const) {
        feature.listen(
            window,
            type,
            (event) => {
                if (!(loadingAll() || keyInUse()) || !(event.target instanceof Element) || event.target.closest(having(GAME_CLASS.containersNav)) === null) return;
                event.preventDefault();
                event.stopImmediatePropagation();
            },
            { capture: true },
        );
    }

    // the camera drifts with the mouse, wherever it is on the page; not while the containers load (owner 2026-12-21: it lags then, in
    // every look), and after that it eases to the mouse at its next move
    function drift(event: Event): void {
        if (pictureBox !== null && event instanceof PointerEvent && !loadingAll()) scene?.mouse(event.clientX, event.clientY);
    }

    // The window's listeners that only follow the mouse and the window, from the screen opening to the player leaving the containers:
    // none of them runs in a battle (audit F-125). The key and tab ones above stay on: they keep a press from the game, which is sure
    // only for a listener that was there before the game's own.
    let following: readonly (() => void)[] = [];
    function follow(): void {
        if (following.length > 0) return;
        following = [
            feature.listen(window, 'mousedown', pressHold, { capture: true }),
            feature.listen(window, 'mouseup', () => hold.letGo(), { capture: true }),
            feature.listen(window, 'blur', () => hold.cancel()),
            feature.listen(window, 'pointermove', drift, { capture: true }),
            feature.listen(window, 'resize', place),
        ];
    }
    function unfollow(): void {
        for (const stop of following) stop();
        following = [];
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
            if (!hand.held()) markMouse(null);
        });
        for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) feature.onElement(layer, type, letGo, { capture: true });
        feature.onElement(layer, 'click', click, { capture: true });
    }

    // The landing's sound (owner 2026-12-20): the combo show's touchdown, at its loudness there and the Lobby sounds slider's (off at 0%); a
    // container that lands beside the one in front is quieter.
    const THUD_FILE = 'ufo-touchdown.ogg';
    const THUD_HIT_S = 0.03; // its hit is this far into the file
    const THUD_LEVEL = 0.8;
    const THUD_BESIDE = 0.35;
    const landing = soundEngine(feature);
    function thud(inFront: boolean): void {
        const volume = window.__kaspPage?.volume('kasp_lobby_volume') ?? 1;
        const voice = volume > 0 ? landing.voice(THUD_FILE) : null;
        if (voice === null) return;
        const { source, norm } = voice;
        const gain = source.context.createGain();
        gain.gain.value = THUD_LEVEL * norm * volume * (inFront ? 1 : THUD_BESIDE);
        source.connect(gain).connect(source.context.destination);
        source.start(0, THUD_HIT_S);
    }

    // The room in the game colour (the two variables the injector writes once at start), in the look picked in the settings, and whether the containers are the light ones.
    function roomPick(): RoomPick {
        const hue = Number.parseFloat(root.style.getPropertyValue('--kasp-theme-hue'));
        return {
            hue: root.style.getPropertyValue('--kasp-theme-strength').trim() === '1' && Number.isFinite(hue) ? hue : null,
            look: containersLookOf(window.__kaspPage?.choice(CONTAINERS_LOOK_KEY) ?? null),
            light: window.__kaspPage?.isOn(LIGHT_CONTAINERS_KEY) ?? false,
        };
    }

    async function open(): Promise<Containers3d> {
        const base = root.getAttribute('data-kasp-containers-base');
        if (base === null) throw new Error('the address of the containers folder is missing');
        const address = new URL('../js/containers_3d.js', base).href;
        const module = (await import(address)) as typeof import('../../containers_3d');
        const made = module.openContainers(base, lidOpens, feature.guard(thud), roomPick(), keyHeard);
        made.canvas.classList.add('kasp-cn3d');
        // the graphics card took our drawing context away: the game's pictures come back (freeing it ends in the same event)
        feature.onElement(made.canvas, 'webglcontextlost', () => {
            if (scene?.canvas !== made.canvas) return;
            drop(CONTAINER_KINDS);
            state = 'failed: the graphics card took the drawing context away';
            throw new Error(state);
        });
        try {
            await made.ready;
        } catch (e: unknown) {
            made.free();
            throw e;
        }
        signs = viewSigns(feature, new URL('../showroom/turn-360.svg', base).href, () => scene?.view.back());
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

    // One kind's container and then its key; true when the container is there. What fails is left out until the next visit.
    async function loadKind(made: Containers3d, kind: ContainerKind): Promise<boolean> {
        const from = performance.now();
        try {
            await made.load(kind);
        } catch (e: unknown) {
            if (scene === made) failures.push(`${kind}: ${said(e)}`);
            if (scene === made) note(e);
            return false;
        }
        if (scene !== made) return false;
        try {
            await made.loadKey(kind, () => entrances.push(kind));
            if (scene === made) keysReady.add(kind);
        } catch (e: unknown) {
            if (scene === made) failures.push(`${kind} key: ${said(e)}`);
            if (scene === made) note(e);
        }
        times.push(`${kind} ${((performance.now() - from) / 1000).toFixed(2)} s`);
        return true;
    }

    // The planets of the space look: the background stands without them, the containers wait for them (owner 2026-12-23).
    async function loadPlanets(made: Containers3d): Promise<void> {
        const from = performance.now();
        try {
            const failed = await made.planets();
            if (scene !== made) return;
            for (const kind of failed) failures.push(`${kind} planet: its program could not be built`);
            times.push(`planets ${((performance.now() - from) / 1000).toFixed(2)} s`);
        } catch (e: unknown) {
            if (scene === made) failures.push(`planets: ${said(e)}`);
        }
    }

    // All the containers and their keys load at once, and the first one falls only when everything is there (owner 2026-12-20), the planets
    // too: nothing loads during a fall, a key's entrance or the way to another container.
    async function fill(made: Containers3d, planets: Promise<void>): Promise<void> {
        const from = performance.now();
        const loaded = await Promise.all(nearFirst(picked).map(async (kind) => ({ kind, there: await loadKind(made, kind) })));
        await planets;
        // left, or switched off, while they loaded
        if (scene !== made) return;
        times.push(`all ${((performance.now() - from) / 1000).toFixed(2)} s`);
        for (const { kind, there } of loaded) (there ? ready : pictures).add(kind);
        place();
        made.drop(picked);
        // each container waits for the camera to come, and its key for it to stand
        made.showKeys();
    }

    async function show(box: Element | null): Promise<void> {
        pictureBox = box;
        stand();
        if (box !== null) left = false;
        if (box === null) {
            // the screen went in the middle of an opening: never left hidden, or without its Escape
            if (openingOn) {
                feature.clear(returning);
                endShow();
                scene?.resetKeys();
            }
            return;
        }
        if (!root.hasAttribute('data-kasp-lobby-ui') || !switchedOn()) {
            drop(CONTAINER_KINDS);
            state = 'off (the switch "3D containers" or "Lobby buttons")';
            return;
        }
        takeMouse(box);
        follow();
        readView();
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
        state = 'starting';
        const soundsBase = root.getAttribute('data-kasp-sounds-base');
        if (soundsBase !== null) {
            // a landing is heard on the moment, so its engine stays awake for the whole visit; without the file they land in silence
            landing.awake(true);
            landing.load(THUD_FILE).catch((e: unknown) => failures.push(`landing sound: ${said(e)}`));
            sounds.load(soundsBase).catch((e: unknown) => failures.push(`opening sounds: ${said(e)}`));
        }
        const from = performance.now();
        try {
            // the empty room costs little and stands there at once
            scene = await open();
            stand();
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
        const made = scene;
        place();
        times.push(`empty room ${((performance.now() - from) / 1000).toFixed(2)} s`);
        const planets = loadPlanets(made);
        await rewardsFirst();
        if (scene !== made) return;
        await fill(made, planets);
    }

    function pick(kind: ContainerKind): void {
        // another container: a key in use goes back, and its lid shuts
        if (kind !== picked) {
            feature.clear(returning);
            endShow();
            scene?.resetKeys();
        }
        picked = kind;
        if (ready.has(kind)) scene?.drop(kind); // not before everything is loaded
        go(kind);
        place();
    }

    onScreen('containers-box', feature.guard(show));
    onScreen('containers-kind', feature.guard(pick));
    onScreen('containers-left', feature.guard(leave));
    // at each press too: a look picked in the settings is read before the screen opens
    feature.listen(window, 'load', readView);
    feature.listen(window, 'pointerdown', readView, { capture: true, passive: true });
    feature.onOff(() => drop(CONTAINER_KINDS));
    // with the 3D off the game's pictures are there from the first moment, with it on the black before the room
    if (!switchedOn()) for (const kind of CONTAINER_KINDS) pictures.add(kind);
    waiting();
});
