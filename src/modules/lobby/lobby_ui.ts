// MAIN-world content script (build-plan 26d1): the lobby's battle mode tiles, and the mark on <html> (data-kasp-lobby-ui) that lets
// lobby_ui.css move the game's own lobby parts to the right side in glass; both only with the "Lobby buttons" switch on (kasp_lobbyui,
// read once at start). Nothing here watches the page on a clock: the tiles are put on the page once, and the stylesheet (lobby_ui.css)
// alone shows them only while the game's lobby PLAY is on the page (greyed while the game searches and while PLAY is greyed, as for a
// group member who is not the leader: a click, the wheel and the arrows then do nothing), and
// gives each its icon (bundled in extension/lobby/) and its name in the game's language. The Quick battle tile leaves the row while
// PLAY starts that one itself (play_faces.ts, build-plan 51); without that, all 8 are there. The code runs on the player's clicks, wheel and
// keys, at the stylesheet's 1 ms marker animations, and, only while the chat or the friends list is open, on that list's own changes
// (one MutationObserver each, on that list alone; a closed list gets no changes, and its observer is replaced when the list is drawn
// again).
// A click starts the mode the way the game's own Modes screen does, without any screen: the injector adds window.__kaspModeStart to
// the game's code, which gives the game's store the game's own "search for this mode" action, the same one its Modes card sends (the
// game then sends its usual request; we send nothing ourselves). Only if that is not in this game build, or cannot start it, the click
// takes the game's own way instead, pressing its buttons with the in-between screens drawn invisible: the game's PLAY, then the Modes
// card of its PLAY screen (Quick battle straight from the PLAY screen), then the mode's own card, ending on the game's matchmaking wait.
// Each card is found by the game's own data on it (the mode's name in the game's code, such as SGE_ONLY), else by its written title in
// English or Russian. The waiting lasts only from the click to the matchmaking wait (at most a few seconds per screen), then stops.
// It runs in a feature box (core/box.ts, build-plan 34f5), made at load and kept: its frames, timers, observers and listeners go
// through the box. Switched off, the lobby's own look comes back: the lobby-ui mark comes off (the game's chat, news and friends are
// drawn where the game draws them), our tiles, arrows and dock tabs go, the Combos window closes, and a tile's trip ends unseen
// screens and its marks at once.
import { GAME_CLASS, dot } from '../../game_classes';
import { startBox } from '../core/box';
import { kaspGlide } from '../core/glide';
import { kaspComboService } from '../garage/combos';
import { isObject } from '../garage/game_objects';
import type { KaspComboCodeAdd, KaspComboCodeState } from '../garage/combos';
import type { KaspLobbyCombos } from './lobby_combos';

// The lobby dock, for the Combos window's bar button (lobby_combos.ts): switch to a member, or close one with the closing animation.
export interface KaspDock {
    readonly swapTo: (key: string) => void;
    readonly close: (key: string) => void;
}

// The lobby's Combos window (lobby_combos.ts), handed over once it is made: it uses this file's dock, which would make a loop, so it cannot import it.
let lobbyCombos: KaspLobbyCombos | undefined;
export function linkLobbyCombos(combos: KaspLobbyCombos): void {
    lobbyCombos = combos;
}

// The mode tiles' way into a battle, for the faces on PLAY (play_faces.ts, build-plan 51). quick: Quick battle, as its own tile starts it.
// festive: the event, by the name the player saw; false when the game did not take it. extra: the two modes the game has on only now
// and then, deathmatch (its icon, the game's own file; null: off) and solo juggernaut, each a tile at the row's end while it is on.
export interface KaspModes {
    readonly quick: () => void;
    readonly festive: (name: string) => boolean;
    readonly extra: (deathmatchIcon: string | null, soloJuggernaut: boolean) => void;
}
let modes: KaspModes | undefined;
export const kaspModes = (): KaspModes | undefined => modes;

// The game's chat box: the chat window's last text field (it has no class of its own).
export function chatBox(chatWindow: Element): HTMLInputElement | null {
    const all = chatWindow.querySelectorAll<HTMLInputElement>('input:not([type="hidden"], [type="checkbox"], [type="radio"])');
    return all[all.length - 1] ?? null;
}

// The game's box is a React field: its own value setter, then an input event, or React puts its old text back.
export function typeInto(box: HTMLInputElement, text: string): void {
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box) as object, 'value')?.set;
    if (setter === undefined) box.value = text;
    else setter.call(box, text);
    box.dispatchEvent(new Event('input', { bubbles: true }));
}

export const kaspDock: KaspDock | undefined = (function () {
    'use strict';

    const feature = startBox('lobby-ui', () => {});

    // The game's classes (its bundle main.01433a16.js and the PLAY screen as other tools have found it, 2026-11-22).
    const PLAY_BOX = GAME_CLASS.playBox;
    const PLAY_OFF = GAME_CLASS.playDisabled;
    const CARD_SELECTOR = '[class*="commonStyleBlock"], .blockCard';
    const WAIT_SELECTOR = '[class*="MatchmakingWaitComponentStyle-"]';
    const STEP_MS = 5000;
    // React's own keys on the game's elements (the newer name first).
    const FIBER_KEYS = ['__reactFiber$', '__reactInternalInstance$'];

    type Key = 'qb' | 'tdm' | 'cp' | 'ctf' | 'sge' | 'jg' | 'rgb' | 'asl' | 'dm' | 'sjg';
    interface Target {
        // the game's own names for it (its code's mode lists), then its written titles (English, Russian)
        readonly data: readonly string[];
        readonly titles: readonly string[];
    }
    const MODES: Readonly<Record<Key, Target>> = {
        qb: { data: ['QUICK_BATTLE'], titles: ['QUICK BATTLE', 'БЫСТРЫЙ БОЙ'] },
        tdm: { data: ['TDM_ONLY', 'TDM'], titles: ['TEAM DEATHMATCH', 'КОМАНДНЫЙ БОЙ'] },
        cp: { data: ['CP_ONLY', 'CP'], titles: ['CONTROL POINTS', 'КОНТРОЛЬ ТОЧЕК'] },
        ctf: { data: ['CTF_ONLY', 'CTF'], titles: ['CAPTURE THE FLAG', 'ЗАХВАТ ФЛАГА'] },
        sge: { data: ['SGE_ONLY', 'SGE'], titles: ['SIEGE', 'ОСАДА'] },
        jg: { data: ['TJR_ONLY', 'TJR'], titles: ['TEAM JUGGERNAUT', 'КОМАНДНЫЙ ДЖАГГЕРНАУТ'] },
        rgb: { data: ['RUGBY_ONLY', 'RUGBY'], titles: ['RUGBY', 'РЕГБИ'] },
        asl: { data: ['AS_ONLY', 'AS'], titles: ['ASSAULT', 'ШТУРМ'] },
        // only while the game has them on (KaspModes.extra)
        dm: { data: ['DM_ONLY', 'DM'], titles: ['DEATHMATCH', 'БОЙ НАСМЕРТЬ'] },
        sjg: { data: ['JGR_ONLY', 'JGR'], titles: ['SOLO JUGGERNAUT', 'ОДИНОЧНЫЙ ДЖАГГЕРНАУТ'] },
    };
    const KEYS = Object.keys(MODES) as Key[];
    // The PLAY screen's Modes card.
    const MODES_CARD: Target = { data: ['MODES', 'ALL_MODES'], titles: ['MODES', 'РЕЖИМЫ'] };

    type Bag = Record<string, unknown>;

    // The game's own enum names in the props of the components that draw one card: from the card's element up to the next element
    // (the card's own components only, not the list above it that knows every mode). An enum value is an object with a name in capitals
    // and a number (its place in the list).
    function dataNames(card: Element): Set<string> {
        const names = new Set<string>();
        const own: Bag = card as unknown as Bag;
        const fiberKey = Object.keys(own).find((k) => FIBER_KEYS.some((prefix) => k.startsWith(prefix)));
        if (fiberKey === undefined) return names;
        const host = own[fiberKey];
        let fiber: unknown = isObject(host) ? host.return : null;
        let seen = 0;
        const look = (v: unknown, depth: number): void => {
            if (!isObject(v) || seen > 300) return;
            seen++;
            const fields = Object.keys(v);
            if (fields.length <= 6) {
                const word = fields.map((k) => v[k]).find((x): x is string => typeof x === 'string' && /^[A-Z][A-Z0-9_]{1,30}$/.test(x));
                if (word !== undefined && fields.some((k) => typeof v[k] === 'number')) names.add(word);
            }
            if (depth < 3) for (const k of fields) if (k !== 'children' && k !== 'ref') look(v[k], depth + 1);
        };
        for (let step = 0; step < 8 && isObject(fiber); step++) {
            if (fiber.stateNode instanceof Element) break;
            look(fiber.memoizedProps, 0);
            fiber = fiber.return;
        }
        return names;
    }

    interface Found {
        readonly card: HTMLElement;
        // how it was found (kept for a future check)
        readonly by: 'data' | 'title';
    }
    function find(target: Target): Found | null {
        const cards = [...document.querySelectorAll<HTMLElement>(CARD_SELECTOR)];
        const byData = cards.filter((c) => {
            const names = dataNames(c);
            return target.data.some((n) => names.has(n));
        });
        if (byData.length === 1) return { card: byData[0], by: 'data' };
        const byTitle = cards.filter((c) => {
            const title = (c.querySelector('h2')?.textContent ?? '').trim().toUpperCase();
            return target.titles.includes(title);
        });
        return byTitle.length === 1 ? { card: byTitle[0], by: 'title' } : null;
    }

    // A press like a hand's: the click, then the mouse down and up (some of the game's buttons answer those).
    function press(el: HTMLElement): void {
        el.click();
        el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
        el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
    }

    // Waits, frame by frame, up to STEP_MS for get() to give something; only while a tile's way into its mode runs. The box's frames
    // stop when it goes off, so each wait is also ended then (with nothing), never left hanging.
    const waits = new Set<() => void>();
    function waitFor<T>(get: () => T | null): Promise<T | null> {
        const end = performance.now() + STEP_MS;
        return new Promise((done) => {
            const finish = (got: T | null): void => {
                waits.delete(stop);
                done(got);
            };
            const stop = (): void => finish(null);
            waits.add(stop);
            const tick = (): void => {
                if (!feature.on()) {
                    finish(null);
                    return;
                }
                const got = get();
                if (got !== null) finish(got);
                else if (performance.now() > end) finish(null);
                else feature.frame(tick);
            };
            tick();
        });
    }

    // While a tile takes the game's way into its mode: the mark that draws the game's PLAY and Modes screens invisible (lobby_ui.css),
    // and an invisible sheet that keeps the player's own clicks off them. A note says where it stopped, if it did.
    const TRIP_MARK = 'data-kasp-mode-trip';
    // held from the trip's start until the game has faded its 3D picture back in after it (about half a second; lobby_ui.css)
    const CALM_MARK = 'data-kasp-mode-calm';
    const CALM_AFTER_MS = 900;
    // which of the two now-and-then modes are on (KaspModes.extra; lobby_ui.css shows their tiles)
    const EXTRA_MARK = 'data-kasp-extra-modes';
    let calmTimer = 0;
    const block = document.createElement('div');
    block.className = 'kasp-mode-block';
    const note = document.createElement('div');
    note.className = 'kasp-mode-note';

    // Where a tile's way into its mode stopped, in the game's language (written on <html> by language.ts; English until it is there).
    const NOTES = {
        search: { EN: 'the game did not start the search', RU: 'игра не начала поиск' },
        quick: { EN: 'did not reach the Quick battle card', RU: 'не удалось открыть карточку быстрого боя' },
        modes: { EN: 'did not reach the Modes card', RU: 'не удалось открыть карточку режимов' },
        mode: { EN: 'did not reach the mode on the Modes screen', RU: 'не удалось найти режим на экране режимов' },
        wait: { EN: 'did not reach the matchmaking wait', RU: 'не удалось начать поиск боя' },
        error: { EN: 'stopped on an error', RU: 'остановлено из-за ошибки' },
    } as const;
    const isRussian = (): boolean => window.__kaspPage?.language() === 'RU';
    const noteText = (title: string, why: keyof typeof NOTES): string => `${title}: ${NOTES[why][isRussian() ? 'RU' : 'EN']}`;
    const modeNote = (key: Key, why: keyof typeof NOTES): string => noteText(MODES[key].titles[isRussian() ? 1 : 0], why);

    function showNote(text: string): void {
        if (!feature.on()) return;
        note.textContent = text;
        document.body.append(note);
        feature.timeout(() => note.remove(), 3000);
    }

    // A tile's way that stopped half way leaves no half-open screen (independent review 2026-11-26): while the game's screens are still
    // drawn unseen, its own back arrow is pressed until the lobby's PLAY is back, at most three screens deep; a search that started
    // after all is left as it is.
    const BACK = GAME_CLASS.backButton;
    async function backToLobby(): Promise<void> {
        for (let i = 0; i < 3 && document.getElementsByClassName(PLAY_BOX).length === 0; i++) {
            if (document.querySelector(WAIT_SELECTOR) !== null) return;
            const back = document.getElementsByClassName(BACK)[0];
            if (!(back instanceof HTMLElement)) return;
            press(back);
            await waitFor(() => document.getElementsByClassName(PLAY_BOX)[0] ?? null);
        }
    }

    let busy = false;
    // The lobby's PLAY while it may start something: not while a start is on its way, nor while the game has PLAY greyed.
    function openPlay(): HTMLElement | null {
        const playBox = document.getElementsByClassName(PLAY_BOX)[0];
        return busy || !(playBox instanceof HTMLElement) || document.getElementsByClassName(PLAY_OFF).length > 0 ? null : playBox;
    }
    // The game has taken a direct start: its searching banner shows it, else a note says so.
    async function searchComes(title: string): Promise<void> {
        busy = true;
        const searching = await waitFor(() => document.querySelector(WAIT_SELECTOR));
        busy = false;
        if (searching === null) showNote(noteText(title, 'search'));
    }
    async function go(key: Key): Promise<void> {
        const playBox = openPlay();
        if (playBox === null) return;
        lastTile = { key, at: performance.now() };
        // First the direct start (owner, 2026-11-23: nothing may flash): the game's own "search for this mode" action, the one its Modes
        // screen sends, given to the game's store through the injector's hook (window.__kaspModeStart). No screen opens: only the
        // game's searching banner appears. If the hook is not in this game build, or cannot start it, the game's screens below are taken.
        const start = window.__kaspModeStart;
        if (start !== undefined) {
            let started = false;
            try {
                started = start(MODES[key].data);
            } catch {
                started = false;
            }
            if (started) {
                await searchComes(MODES[key].titles[isRussian() ? 1 : 0]);
                return;
            }
        }
        busy = true;
        feature.clear(calmTimer);
        document.documentElement.setAttribute(CALM_MARK, '');
        document.documentElement.setAttribute(TRIP_MARK, '');
        document.body.append(block);
        let failed: keyof typeof NOTES | null = null;
        try {
            press(playBox);
            if (key === 'qb') {
                const quick = await waitFor(() => find(MODES.qb));
                if (quick === null) failed = 'quick';
                else press(quick.card);
            } else {
                const modes = await waitFor(() => find(MODES_CARD));
                if (modes === null) failed = 'modes';
                else {
                    press(modes.card);
                    const mode = await waitFor(() => find(MODES[key]));
                    if (mode === null) failed = 'mode';
                    else press(mode.card);
                }
            }
            if (failed === null && (await waitFor(() => document.querySelector(WAIT_SELECTOR))) === null) failed = 'wait';
        } catch {
            failed = 'error';
        }
        // Stopped half way (a mode the game does not offer right now, say): back to the lobby first, still unseen, so no half-open
        // screen is left; then where it stopped, in plain words.
        if (failed !== null) {
            try {
                await backToLobby();
            } catch {
                // the game's screen stays as it is
            }
        }
        document.documentElement.removeAttribute(TRIP_MARK);
        block.remove();
        busy = false;
        calmTimer = feature.timeout(() => document.documentElement.removeAttribute(CALM_MARK), CALM_AFTER_MS);
        if (failed !== null) showNote(modeNote(key, failed));
    }

    // The battle pass percentage in the Challenges box's title (owner 2026-11-23): the stars so far (the left number of the game's
    // "201/205") out of the 300 that complete every battle pass, in whole percent rounded down (100 only at 300), 100 from 300 on,
    // written on <html> as --kasp-lu-pass for lobby_ui.css. Woken only when the game draws its stars: lobby_ui.css gives them a 1 ms
    // animation, and its start is the one event this listens for.
    const STARS = /(\d+)\s*\/\s*\d+/;
    // How full the game's XP line is (0 to 1): its filled part (its ::after) against the line itself, by width or by a sideways scale.
    function rankProgress(numbers: Element): number {
        const line = numbers.closest(dot(GAME_CLASS.progress))?.children[1];
        if (!(line instanceof HTMLElement)) return 1;
        const whole = line.getBoundingClientRect().width;
        const fill = getComputedStyle(line, '::after');
        const scale = /^matrix\(([-\d.e]+),/.exec(fill.transform);
        if (scale !== null) return Math.max(0, Math.min(1, Number(scale[1])));
        const part = parseFloat(fill.width);
        if (whole > 0 && Number.isFinite(part)) return Math.max(0, Math.min(1, part / whole));
        return 1;
    }

    // The chat's tanker faces (owner 2026-11-23, idea A of lobby-ideas/ui-chat.html): the game has no pictures of its players, so each
    // gets a small tanker head drawn from their name: helmet, skin, background, eyes, mouth, emblem and an extra (a headset, goggles or
    // cheeks) each picked by a hash of the name, so the same name always gives the same face. Made once per name, kept as an address.
    const HELMETS: readonly (readonly [string, string])[] = [['#6f8f2f', '#4f6a1f'], ['#c8a85a', '#9c8040'], ['#7c8894', '#5a646e'],
        ['#b8423a', '#8a2e28'], ['#3d6aa8', '#2b4c7c'], ['#d9a92a', '#a87e14'], ['#4c8a6e', '#326150'], ['#8a5ab0', '#653f85']];
    const SKINS = ['#f6c9a0', '#eab58c', '#d79a6e', '#b97a52', '#f2d3b8'];
    const BACKS = ['#17324a', '#1d3b2c', '#3a2a1a', '#2c1f3d', '#123a3e', '#3a1c22'];
    const EYES = [
        '<circle cx="25" cy="38" r="3" fill="#1b1b1b"/><circle cx="39" cy="38" r="3" fill="#1b1b1b"/><circle cx="26" cy="37" r="1" fill="#fff"/><circle cx="40" cy="37" r="1" fill="#fff"/>',
        '<path d="M21 38q4-5 8 0M35 38q4-5 8 0" stroke="#1b1b1b" stroke-width="2.6" fill="none" stroke-linecap="round"/>',
        '<path d="M21 35l7 3M43 35l-7 3" stroke="#1b1b1b" stroke-width="2.6" stroke-linecap="round"/><circle cx="25" cy="39.5" r="2.4" fill="#1b1b1b"/><circle cx="39" cy="39.5" r="2.4" fill="#1b1b1b"/>',
        '<rect x="18" y="34" width="12" height="7" rx="3" fill="#111"/><rect x="34" y="34" width="12" height="7" rx="3" fill="#111"/><path d="M30 36h4" stroke="#111" stroke-width="2"/><path d="M20 36h5" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/>',
        '<path d="M22 38h6M36 38h6" stroke="#1b1b1b" stroke-width="2.6" stroke-linecap="round"/>',
    ];
    const MOUTHS = [
        '<path d="M26 47q6 5 12 0" stroke="#5a2414" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
        '<path d="M25 46q7 9 14 0z" fill="#5a2414"/><path d="M27 47h10" stroke="#fff" stroke-width="2"/>',
        '<path d="M27 48h10" stroke="#5a2414" stroke-width="2.4" stroke-linecap="round"/>',
        '<ellipse cx="32" cy="48" rx="3" ry="3.6" fill="#5a2414"/>',
    ];
    const EXTRAS = [
        '',
        '<path d="M13 37q-1-4 2-6" stroke="#222" stroke-width="3" fill="none"/><rect x="9" y="34" width="6" height="10" rx="3" fill="#2a2a2a"/><path d="M12 44q2 7 12 6" stroke="#2a2a2a" stroke-width="2" fill="none"/><circle cx="24" cy="50" r="2" fill="#2a2a2a"/>',
        '<rect x="19" y="21" width="26" height="7" rx="3.5" fill="#2a2a2a"/><circle cx="26" cy="24.5" r="4" fill="#7fd6ff" stroke="#2a2a2a" stroke-width="1.6"/><circle cx="38" cy="24.5" r="4" fill="#7fd6ff" stroke="#2a2a2a" stroke-width="1.6"/>',
        '<circle cx="20" cy="44" r="3" fill="#ff7b7b" opacity=".45"/><circle cx="44" cy="44" r="3" fill="#ff7b7b" opacity=".45"/>',
    ];
    const EMBLEMS = [
        '<path d="M32 13l1.8 3.7 4 .5-3 2.8.8 4-3.6-2-3.6 2 .8-4-3-2.8 4-.5z" fill="#ffd84a"/>',
        '<circle cx="32" cy="18" r="3.4" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.8"/>',
        '<path d="M28 16h8M28 20h8" stroke="#fff" stroke-opacity=".6" stroke-width="1.8"/>',
    ];
    const faces = new Map<string, string>();

    function nameHash(name: string): number {
        let h = 2166136261;
        for (const c of name) {
            h ^= c.codePointAt(0) ?? 0;
            h = Math.imul(h, 16777619);
        }
        return h >>> 0;
    }

    // the face's background colour, which the private chat's chip of that player takes too (owner 2026-12-17)
    function faceBackOf(name: string): string {
        return BACKS[(nameHash(name) >>> 6) % BACKS.length];
    }

    function faceOf(name: string): string {
        const known = faces.get(name);
        if (known !== undefined) return known;
        const h = nameHash(name);
        const [helmet, rim] = HELMETS[h % HELMETS.length];
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
            + `<rect width="64" height="64" fill="${faceBackOf(name)}"/>`
            + `<ellipse cx="32" cy="41" rx="17" ry="16" fill="${SKINS[(h >>> 3) % SKINS.length]}"/>`
            + `<path d="M12 33q0-23 20-23t20 23z" fill="${helmet}"/><path d="M10 31h44a3 3 0 0 1 0 6H10a3 3 0 0 1 0-6z" fill="${rim}"/>`
            + EMBLEMS[(h >>> 18) % EMBLEMS.length] + EYES[(h >>> 9) % EYES.length] + MOUTHS[(h >>> 12) % MOUTHS.length]
            + EXTRAS[(h >>> 15) % EXTRAS.length] + '</svg>';
        const url = `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
        faces.set(name, url);
        return url;
    }

    // The chat's rows, marked for lobby_ui.css: who sent each, from the game's own label (its words are the clan tag, the name and a
    // separator after it; the clan tag is left out of the face, so a new clan keeps the face), whether it is the player's own (the game
    // makes every other name clickable, so the player's own has no hand pointer), whether it is to someone (a second label), and the
    // runs of one sender (rows next to each other in the list; a date line or a notice between them ends a run).
    // When (owner 2026-11-23: the bubbles flashed, and a channel switch stuttered): a row's own tiny animation woke the marking one
    // frame after the browser had drawn the row unmarked (on the left, no face, its name, the wrong gaps), and each row's cursor was
    // read right after the row before it was marked, so the browser worked out the chat's styles again once per row. Now the game's
    // list is watched while the chat is open (only its rows being added or taken off; the list's own tiny animation, once per opened
    // chat, starts the watch and the next one ends the old): the marks go on in the same moment the game adds the rows, before anything
    // is drawn, every new row read first and all marked after, so the styles are worked out once.
    const CHAT_ROW = GAME_CLASS.chatRow;
    const CHAT_LABEL = GAME_CLASS.chatName;
    // one watcher, pointed at the open chat's list each time it is drawn. The list (as the private bar and the friends list below) is
    // remembered weakly: a plain reference kept the whole lobby it was on alive after the game had taken it away, through the next
    // battle too (battle lag, 2026-12-26).
    let chatList: WeakRef<HTMLElement> | null = null;
    const chatWatch = feature.observer(() => {
        const list = chatList?.deref();
        if (list === undefined) return;
        if (list.isConnected) markChat(list);
        else {
            chatWatch.disconnect();
            chatList = null;
        }
    });

    // whether a name is the player's own, read once per name: reading it (the label's cursor) makes the browser work out the chat's
    // styles there and then, and a GENERAL | PRIVATE switch brings a whole list of new rows at once
    const mine = new Map<string, boolean>();

    function markChat(list: HTMLElement): void {
        // read: each new row's sender and whether it is the player's own
        const fresh: { row: HTMLElement; name: string; me: boolean; to: boolean }[] = [];
        for (const child of list.children) {
            if (!(child instanceof HTMLElement) || !child.classList.contains(CHAT_ROW) || child.dataset.kaspChatWho !== undefined) continue;
            const labels = child.getElementsByClassName(CHAT_LABEL);
            const first = labels[0];
            if (!(first instanceof HTMLElement)) continue;
            const name = (first.textContent ?? '').trim().replace(/[\s:\u2013\u2014]+$/u, '').replace(/^\[[^\]]*\]\s*/u, '');
            if (name === '') continue;
            let me = mine.get(name);
            if (me === undefined) {
                me = getComputedStyle(first).cursor !== 'pointer';
                mine.set(name, me);
            }
            fresh.push({ row: child, name, me, to: labels.length > 1 });
        }
        // write: the marks, then the runs over the whole list
        const codes: { readonly button: HTMLButtonElement; readonly line: string }[] = [];
        for (const { row, name, me, to } of fresh) {
            row.dataset.kaspChatWho = me ? '\u0000me' : name;
            row.toggleAttribute('data-kasp-chat-me', me);
            row.toggleAttribute('data-kasp-chat-to', to);
            if (!me) row.style.setProperty('--kasp-face', faceOf(name));
            const code = me ? null : addComboButton(row);
            if (code !== null) codes.push(code);
        }
        if (codes.length > 0) markSaved(codes);
        let prev: HTMLElement | null = null;
        for (const child of list.children) {
            const row = child instanceof HTMLElement && child.classList.contains(CHAT_ROW) ? child : null;
            const who = row?.dataset.kaspChatWho;
            const same = row !== null && prev !== null && who !== undefined && who === prev.dataset.kaspChatWho;
            row?.toggleAttribute('data-kasp-chat-cont', same);
            prev?.toggleAttribute('data-kasp-chat-more', same);
            prev = row;
        }
        prev?.toggleAttribute('data-kasp-chat-more', false);
        if (switching) finishSwitch();
    }

    // A combo's chat code (31d2, the owner's pick A of blueprint/reference/combo-ideas/code-buttons.html): a message from someone else
    // holding one gets a green "+ Add combo" under its text, put in when the row is marked above (no watcher of its own). Its click
    // adds the combo through the combo service (the garage asked for first when it is not loaded) and the button then says what
    // happened. Only with the combo manager on (its service); the code is looked for in the message's own text (the names and the time
    // left out, as the time stands right after the text).
    const CHAT_LABELS = GAME_CLASS.chatNameBox;
    const CHAT_TIME = GAME_CLASS.chatTime;
    const COMBO_WORDS: Readonly<Record<'EN' | 'RU', Readonly<Record<string, string>>>> = {
        EN: {
            add: 'Add combo',
            loading: 'Loading combos...',
            added: 'Added',
            addedLeft: 'Added · left out: {n}',
            'not-code': 'Not a combo code',
            broken: 'Broken code',
            newer: 'Update the extension',
            known: 'Already saved',
            nothing: 'Nothing of it is in your game',
            'not-loaded': 'Combos did not load, try again',
            storage: 'The browser refused to save',
            account: "Your account can't be read",
        },
        RU: {
            add: 'Добавить комбо',
            loading: 'Загружаю комбо...',
            added: 'Добавлено',
            addedLeft: 'Добавлено · пропущено: {n}',
            'not-code': 'Это не код комбо',
            broken: 'Код повреждён',
            newer: 'Обнови расширение',
            known: 'Уже сохранено',
            nothing: 'Ничего из этого нет в твоей игре',
            'not-loaded': 'Комбо не загрузились, попробуй ещё раз',
            storage: 'Браузер не дал сохранить',
            account: 'Не получилось узнать твой аккаунт',
        },
    };
    const comboSay = (key: string): string => COMBO_WORDS[(window.__kaspPage?.language() ?? 'EN') === 'RU' ? 'RU' : 'EN'][key] ?? key;

    function messageText(row: HTMLElement): string {
        const parts: string[] = [];
        const walk = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
        for (let node = walk.nextNode(); node !== null; node = walk.nextNode()) {
            const owner = node.parentElement;
            if (owner?.closest(`.${CHAT_LABELS}, .${CHAT_TIME}`) == null) parts.push(node.textContent ?? '');
        }
        return parts.join(' ');
    }

    function addComboButton(row: HTMLElement): { readonly button: HTMLButtonElement; readonly line: string } | null {
        const service = kaspComboService;
        if (service === undefined || row.getElementsByClassName('kasp-chat-add').length > 0) return null;
        const line = service.findCode(messageText(row));
        if (line === null) return null;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'kasp-chat-add';
        b.textContent = comboSay('add');
        // the press stays ours: the game's row and name menu never see it
        for (const type of ['pointerdown', 'mousedown', 'mouseup', 'click'] as const) feature.onElement(b, type, (event) => event.stopPropagation());
        feature.onElement(b, 'click', () => startAddFromChat(b, line));
        // hidden until markSaved has asked whether it is saved already, so it never shows "Add combo" for a moment first
        b.classList.add('kasp-chat-checking');
        row.append(b);
        return { button: b, line };
    }

    // The buttons of the rows just marked: a combo already saved, a broken code or a newer one says so at once (owner 2026-12-02: after
    // the chat was opened again it said Add combo for a combo he had added, and for a code the chat had broken), one ask of the combo
    // service for all of them
    function markSaved(codes: readonly { readonly button: HTMLButtonElement; readonly line: string }[]): void {
        const service = kaspComboService;
        const show = (states: readonly KaspComboCodeState[]): void => {
            codes.forEach(({ button }, i) => {
                button.classList.remove('kasp-chat-checking');
                const state = states[i] ?? 'new';
                if (state === 'new') return;
                // the answers Add would give, before any click: already saved (grey), a broken or newer code (yellow)
                button.classList.add(state === 'saved' ? 'kasp-chat-known' : 'kasp-chat-bad');
                button.textContent = comboSay(state === 'saved' ? 'known' : state);
                button.disabled = true;
            });
        };
        if (service === undefined) show([]);
        else service.codeStates(codes.map((c) => c.line)).then(show, () => show([]));
    }

    async function addFromChat(b: HTMLButtonElement, line: string): Promise<void> {
        const service = kaspComboService;
        if (service === undefined || b.disabled) return;
        b.disabled = true;
        b.classList.remove('kasp-chat-added', 'kasp-chat-bad', 'kasp-chat-known');
        if (!service.ready()) b.textContent = comboSay('loading');
        const r: KaspComboCodeAdd = (await service.loadGarage()) ? await service.addCode(line) : { ok: false, reason: 'not-loaded' };
        b.classList.toggle('kasp-chat-added', r.ok);
        b.classList.toggle('kasp-chat-bad', !r.ok && r.reason !== 'known');
        b.classList.toggle('kasp-chat-known', !r.ok && r.reason === 'known');
        b.textContent = r.ok ? (r.left > 0 ? comboSay('addedLeft').replace('{n}', String(r.left)) : comboSay('added')) : comboSay(r.reason);
        // a garage that did not load, or a list that could not be written, can be tried again; every other answer stays
        b.disabled = r.ok || !['not-loaded', 'storage', 'account'].includes(r.reason);
    }

    function watchChat(list: HTMLElement): void {
        chatWatch.disconnect();
        chatList = new WeakRef(list);
        chatWatch.observe(list, { childList: true });
        markChat(list);
        // the window itself: the game holds the list in a box of its own (its messages part), which has no message box in it
        const chatWindow = list.closest(dot(GAME_CLASS.chatWindow));
        if (chatWindow instanceof HTMLElement) addPrivateBar(chatWindow);
    }

    // The chat's GENERAL | PRIVATE bar under its title bar (build-plan 45b and 45c, the owner's pick A1 of
    // blueprint/reference/lobby-chat/private-tab.html): PRIVATE with the count of unread private messages; in PRIVATE one chip per
    // player, newest talk first, each with its own count, the picked one showing only that talk. The talks, the view and the redraw
    // are the injector's (window.__kaspPrivateChat, private_chat.ts): the game's chat draws the picked talk with its own rows. Put in
    // the chat window each time it is drawn, and drawn again on each 'kasp:private-chat' (a new private message, a count, the view);
    // hidden in the clan chat. Without the injector's part (its hooks not in this game build) there is no bar and the chat is the game's.
    type PmWord = 'general' | 'private' | 'none' | 'hint' | 'to';
    const PM_WORDS: Readonly<Record<'EN' | 'RU', Readonly<Record<PmWord, string>>>> = {
        EN: { general: 'GENERAL', private: 'PRIVATE', none: 'No private messages yet', hint: 'Private messages you send and get show up here.', to: 'To {name}…' },
        RU: { general: 'ОБЩИЙ', private: 'ЛИЧНЫЕ', none: 'Личных сообщений пока нет', hint: 'Здесь появятся личные сообщения, которые ты отправишь или получишь.', to: 'Сообщение для {name}…' },
    };
    const pmSay = (key: PmWord): string => PM_WORDS[window.__kaspPage?.language() === 'RU' ? 'RU' : 'EN'][key];
    const ENVELOPE = '<svg viewBox="0 0 18 14" aria-hidden="true"><rect x="1" y="1" width="16" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M2 2l7 6 7-6" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
    let privateBar: WeakRef<HTMLElement> | null = null;
    // PRIVATE with no talk yet (owner 2026-12-17: a lone line in the chips row was ugly): no chips row, and in the middle of the empty
    // list a round envelope badge, a title and a hint, in the private tint
    let privateEmpty: WeakRef<HTMLElement> | null = null;
    // Step 6: the chat box sends to the picked player, and stays clean (owner 2026-12-17: no "name: " in it). The game reads a
    // message's address from the start of its text ("name: text" private, "name; text" addressed); the injector's patchChatAddress
    // makes a text with none go privately to the picked talk, and keeps the game from writing that player's "name: " back into the box
    // after a send. Here: the box's grey hint says who gets it ("To name…", the game's own hint again in GENERAL), and a click on the
    // bar puts the caret in the box. A "name: " for the picked player already in the box (from before) is taken off once.
    let addressed: string | null = null;
    let focusBox = false;

    function addressBox(chatWindow: Element, view: string | null): void {
        const box = chatBox(chatWindow);
        if (box === null) return;
        const to = view === null || view === '' ? null : view;
        if (to !== addressed) {
            addressed = to;
            // the game's own hint, kept on the box while ours shows
            if (box.dataset.kaspHint === undefined) box.dataset.kaspHint = box.placeholder;
            box.placeholder = to === null ? box.dataset.kaspHint : pmSay('to').replace('{name}', to);
            if (to !== null && box.value.startsWith(`${to}: `)) typeInto(box, box.value.slice(to.length + 2));
        }
        if (focusBox) box.focus();
    }

    function countBadge(count: number): HTMLElement {
        const badge = document.createElement('span');
        badge.className = 'kasp-pm-count';
        badge.textContent = count > 99 ? '99+' : String(count);
        return badge;
    }

    function addPrivateBar(chatWindow: HTMLElement): void {
        const api = window.__kaspPrivateChat;
        if (api === undefined || chatWindow.querySelector(':scope > .kasp-pm') !== null) return;
        const bar = document.createElement('div');
        bar.className = 'kasp-pm';
        const tabs = document.createElement('div');
        tabs.className = 'kasp-pm-tabs';
        const general = document.createElement('button');
        general.type = 'button';
        general.dataset.pm = 'general';
        const priv = document.createElement('button');
        priv.type = 'button';
        priv.dataset.pm = 'private';
        tabs.append(general, priv);
        const chips = document.createElement('div');
        chips.className = 'kasp-pm-chips';
        bar.append(tabs, chips);
        feature.onElement(bar, 'click', (event) => {
            const button = event.target instanceof Element ? event.target.closest('button') : null;
            if (button === null) return;
            const view = api.view();
            let next: string | null | undefined;
            if (button.dataset.pm === 'general' && view !== null) next = null;
            else if (button.dataset.pm === 'private' && view === null) next = api.talks()[0]?.partner ?? '';
            else if (button.dataset.partner !== undefined && button.dataset.partner !== view) next = button.dataset.partner;
            if (next === undefined) return;
            // the redraw that follows writes the address and puts the caret in the box
            focusBox = true;
            startSwitch();
            api.show(next);
        });
        // the chips glide sideways under the mouse wheel (the page's one glide, the mode tiles' too), as there is no up and down in
        // one row; without the glide they jump
        const glide = kaspGlide.glider(false);
        feature.onElement(chips, 'wheel', (event: WheelEvent) => {
            if (chips.scrollWidth <= chips.clientWidth || event.ctrlKey) return;
            event.preventDefault();
            if (glide !== null) glide.notch(chips, false, event);
            else chips.scrollLeft += Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
        }, { passive: false });
        feature.onElement(chips, 'scroll', () => chipEdges(chips), { passive: true });
        const empty = document.createElement('div');
        empty.className = 'kasp-pm-empty';
        empty.hidden = true;
        const badge = document.createElement('span');
        badge.className = 'kasp-pm-empty-icon';
        badge.innerHTML = ENVELOPE;
        const title = document.createElement('b');
        const hint = document.createElement('span');
        empty.append(badge, title, hint);
        chatWindow.append(bar, empty);
        privateBar = new WeakRef(bar);
        privateEmpty = new WeakRef(empty);
        // a new chat window has a new box: the picked talk's address is written in it again, and the picked chip is put in sight
        addressed = null;
        drawnView = undefined;
        drawPrivateBar();
    }

    // A GENERAL | PRIVATE or chip switch shows in one frame: the bar (and the chips row, which moves the list's top) changes only once
    // the game has drawn the new list's rows (markChat, before the frame is painted), and the list is put at its foot then. The game
    // does that a frame later, and only if the list was at its foot, so the new list showed first at the old place and then jumped.
    // When no row changes (two empty views), the bar changes two frames after the click.
    let switching = false;

    function startSwitch(): void {
        switching = true;
        feature.frame(() => feature.frame(finishSwitch));
    }

    function finishSwitch(): void {
        if (!switching) return;
        switching = false;
        drawPrivateBar();
        const list = chatList?.deref();
        if (list?.isConnected === true) list.scrollTop = list.scrollHeight;
    }

    function onPrivateChange(): void {
        markDockCount();
        if (!switching) drawPrivateBar();
    }

    // The unread private messages on the bottom bar's chat icon (owner 2026-12-17), in place of the game's yellow dot: the game draws
    // its bar's buttons once, with the "new private message" flag as it was then, so the dot missed a message that came while the
    // lobby was on screen, and lit up for public messages addressed to the player too. The count is on <html> (lobby_ui.css draws it
    // on the icon while the chat is closed, and hides the game's dot): a mark while there is one, and its text.
    function markDockCount(): void {
        const html = document.documentElement;
        const unread = window.__kaspPrivateChat?.talks().reduce((sum, talk) => sum + talk.unread, 0) ?? 0;
        html.toggleAttribute('data-kasp-pm-unread', unread > 0);
        if (unread > 0) html.style.setProperty('--kasp-pm-unread', `"${unread > 99 ? '99+' : unread}"`);
        else html.style.removeProperty('--kasp-pm-unread');
    }

    // the view the bar last drew, to know when its picked chip is new
    let drawnView: string | null | undefined;

    // A long chips row (owner 2026-12-17: 20 talks) melts away on a side where more chips are hidden, the mode tiles' way: lobby_ui.css
    // fades that side, marked here at each step of its scroll.
    function chipEdges(chips: HTMLElement): void {
        const end = chips.scrollWidth - chips.clientWidth;
        chips.toggleAttribute('data-cut-left', chips.scrollLeft > 1);
        chips.toggleAttribute('data-cut-right', chips.scrollLeft < end - 1);
    }

    function drawPrivateBar(): void {
        const api = window.__kaspPrivateChat;
        const bar = privateBar?.deref();
        if (api === undefined || bar === undefined) return;
        if (!bar.isConnected) {
            privateBar = null;
            return;
        }
        const view = api.view();
        const talks = api.talks();
        bar.hidden = api.clan();
        bar.toggleAttribute('data-private', view !== null);
        const [general, priv] = bar.querySelectorAll<HTMLButtonElement>('.kasp-pm-tabs > button');
        const chips = bar.querySelector<HTMLElement>('.kasp-pm-chips');
        if (general === undefined || priv === undefined || chips === null) return;
        general.textContent = pmSay('general');
        general.classList.toggle('kasp-pm-on', view === null);
        priv.innerHTML = ENVELOPE;
        priv.append(pmSay('private'));
        priv.classList.toggle('kasp-pm-on', view !== null);
        const unread = talks.reduce((sum, talk) => sum + talk.unread, 0);
        if (view === null && unread > 0) priv.append(countBadge(unread));
        const scrolled = chips.scrollLeft;
        chips.replaceChildren();
        const none = view !== null && talks.length === 0;
        bar.toggleAttribute('data-empty', none);
        const empty = privateEmpty?.deref();
        if (empty !== undefined) {
            empty.hidden = !none || bar.hidden;
            const [title, hint] = empty.querySelectorAll<HTMLElement>(':scope > b, :scope > span:last-child');
            if (title !== undefined) title.textContent = pmSay('none');
            if (hint !== undefined) hint.textContent = pmSay('hint');
        }
        if (view !== null) {
            for (const talk of talks) {
                const chip = document.createElement('button');
                chip.type = 'button';
                chip.className = 'kasp-pm-chip';
                chip.dataset.partner = talk.partner;
                chip.classList.toggle('kasp-pm-on', talk.partner === view);
                chip.style.setProperty('--kasp-pm-back', faceBackOf(talk.partner));
                const face = document.createElement('span');
                face.className = 'kasp-pm-face';
                face.style.backgroundImage = faceOf(talk.partner);
                const name = document.createElement('span');
                name.textContent = talk.partner;
                chip.append(face, name);
                if (talk.unread > 0 && talk.partner !== view) chip.append(countBadge(talk.unread));
                chips.append(chip);
            }
        }
        chips.scrollLeft = scrolled;
        // a new view puts its picked chip in sight (it may have been scrolled away, or be far down a long row)
        const picked = view !== drawnView ? chips.querySelector<HTMLElement>('.kasp-pm-on') : null;
        drawnView = view;
        if (picked !== null) {
            const row = chips.getBoundingClientRect();
            const chip = picked.getBoundingClientRect();
            const room = parseFloat(getComputedStyle(chips).fontSize) * 2;
            if (chip.left < row.left + room) chips.scrollLeft -= row.left + room - chip.left;
            else if (chip.right > row.right - room) chips.scrollLeft += chip.right - (row.right - room);
        }
        chipEdges(chips);
        // the clan chat sends to the clan: its box gets the game's own hint back
        if (bar.parentElement !== null) addressBox(bar.parentElement, bar.hidden ? null : view);
        focusBox = false;
    }

    // The friends' rows in the dock (owner 2026-11-25): the game writes an online friend's state as one line, "ONLINE" or
    // "ONLINE (IN GROUP)" in the game's language, in the same class either way, and the stylesheet shows only the group part. So each
    // row's line gets the word in its brackets as data-kasp-group (or none). The rows are marked when the list is drawn (the list's
    // 1 ms animation, lobby_ui.css) and again whenever the game changes the list or a row's words (a friend joins a group), only
    // while the list is on the page; our own attribute is not watched, so marking never wakes the watcher.
    // one watcher, pointed at the friends list each time it is drawn
    let friendsList: WeakRef<HTMLElement> | null = null;
    const friendsWatch = feature.observer(() => {
        const list = friendsList?.deref();
        if (list === undefined) return;
        if (list.isConnected) markFriends(list);
        else {
            friendsWatch.disconnect();
            friendsList = null;
        }
    });

    function markFriends(list: HTMLElement): void {
        for (const line of Array.from(list.getElementsByClassName(GAME_CLASS.friendOnline))) {
            const group = /\(([^)]*)\)/.exec(line.textContent ?? '')?.[1]?.trim();
            if (group) {
                if (line.getAttribute('data-kasp-group') !== group) line.setAttribute('data-kasp-group', group);
            } else if (line.hasAttribute('data-kasp-group')) {
                line.removeAttribute('data-kasp-group');
            }
        }
    }

    function watchFriends(list: HTMLElement): void {
        friendsWatch.disconnect();
        friendsList = new WeakRef(list);
        friendsWatch.observe(list, { childList: true, subtree: true, characterData: true });
        markFriends(list);
    }

    // The news list and the chat's messages glide under the mouse wheel like the garage's Augments, Skins and Shot colour lists (owner
    // 2026-11-23), by the page's one glide (core/glide.ts, kaspGlide, audit 2026-11-30, F-78): a notch adds its step to a
    // goal and every frame the list covers part of the way, the same feel at any frame rate. Each list box is hooked the first time
    // the mouse comes over it; nothing runs while a list is still. A press on a list (the scroll bar, a drag) stops the glide; so does
    // any other move of the list meanwhile (the game's jump to a new message at the chat's foot), so that move wins.
    // Not the friends list (owner 2026-11-25: its scrolling felt heavy): the glide moves a list on the page's main thread, the one the
    // lobby's 3D hangar keeps busy every frame, so its steps came late; the browser's own scrolling, smooth by itself and run apart
    // from that thread, is left to it.
    const DOCK_LISTS = `${dot(GAME_CLASS.newsList)}, ${dot(GAME_CLASS.chatList)}`;

    // The battle search capsule (26d step 8, owner 2026-11-24): centred between the back arrow and the rubies and crystals column of the
    // top bar. Everything in that span is a fixed size of the stylesheet except the column's width, which grows with the numbers, so it
    // is measured here, in em, into --kasp-tb-money-w on <html>. When: only at a tiny animation's start, of the column itself (each time
    // a screen's bar is drawn) and of the search box (its card or capsule appearing, leaving the lobby included), so nothing runs between.
    // The lobby's column is the same as the other bars' (the same pieces and sizes, probe 9: 160.1 px both), so measured in the lobby it
    // already gives the next screen's place, shown on the loading screen in between.
    const MONEY =
        `${dot(GAME_CLASS.headerRight)} > div:has(> ${dot(GAME_CLASS.headerIcons)}):not(${dot(GAME_CLASS.coins)}), ` +
        `${dot(GAME_CLASS.scorePanel)} > div:has(${dot(GAME_CLASS.headerIcons)})`;
    const MONEY_MOMENTS = new Set(['kasp-lu-money-seen', 'kasp-search-card-in', 'kasp-search-pill-in']);

    function measureMoney(): void {
        const column = document.querySelector(MONEY);
        if (column === null) return;
        const width = column.getBoundingClientRect().width;
        const em = parseFloat(getComputedStyle(document.documentElement).fontSize);
        if (width > 0 && em > 0) document.documentElement.style.setProperty('--kasp-tb-money-w', `${(width / em).toFixed(3)}em`);
    }

    // The searched mode, named on <html> for the card's big faded icon (data-kasp-search-mode, lobby_ui.css), each time the search
    // card or capsule appears. Festive mode by the game's own search data (play_wheel.ts), since the game writes no name for it on the
    // card. The others by the game's own data on the search box, else by its written name (the longest of our titles in it,
    // so SOLO JUGGERNAUT is the juggernaut), else the tile clicked last, if it was clicked just before. None found: no icon.
    const SEARCH_MODE = 'data-kasp-search-mode';
    const SEARCH_NAME = '--kasp-search-name';
    const TILE_MS = 15000;
    let lastTile: { readonly key: Key; readonly at: number } | null = null;
    function markMode(box: Element): void {
        const names = dataNames(box);
        let key: Key | 'festive' | undefined = window.__kaspPlay?.searching() === 'HOLIDAY' ? 'festive' : KEYS.find((k) => MODES[k].data.some((n) => names.has(n)));
        if (key === undefined) {
            const label = (box.getElementsByClassName(GAME_CLASS.searchModeLabel)[0]?.textContent ?? '').toUpperCase();
            let best = 0;
            for (const k of KEYS) {
                for (const title of MODES[k].titles) {
                    if (title.length > best && label.includes(title)) {
                        key = k;
                        best = title.length;
                    }
                }
            }
        }
        if (key === undefined && lastTile !== null && performance.now() - lastTile.at < TILE_MS) key = lastTile.key;
        const root = document.documentElement;
        if (key === undefined) root.removeAttribute(SEARCH_MODE);
        else root.setAttribute(SEARCH_MODE, key);
        // the event's own name, for the line the game leaves empty (lobby_ui.css writes it)
        const event = key === 'festive' ? (window.__kaspPlay?.state()?.festive?.name ?? '').replace(/\s+/g, ' ').trim() : '';
        if (event === '') root.style.removeProperty(SEARCH_NAME);
        else root.style.setProperty(SEARCH_NAME, JSON.stringify(event));
    }

    function onStars(event: AnimationEvent): void {
        if (MONEY_MOMENTS.has(event.animationName)) {
            measureMoney();
            if (event.animationName !== 'kasp-lu-money-seen' && event.target instanceof Element) markMode(event.target);
            return;
        }
        if (event.animationName === 'kasp-chat-list-seen' && event.target instanceof HTMLElement) {
            watchChat(event.target);
            return;
        }
        if (event.animationName === 'kasp-friends-list-seen' && event.target instanceof HTMLElement) {
            watchFriends(event.target);
            return;
        }
        // The friends' name fields (the search and the add form's name): Chrome's spell check off, as each one is drawn and before
        // anything is typed in it (owner 2026-12-14: a red wavy line under the names).
        if (event.animationName === 'kasp-friend-field-seen' && event.target instanceof HTMLInputElement) {
            event.target.spellcheck = false;
            return;
        }
        // The friends bar's add icon: its address, kept for the add form's grey button when a name is not found (lobby_ui.css). The
        // address changes with each game build, so it is read from the game's own button.
        if (event.animationName === 'kasp-friend-add-icon-seen' && event.target instanceof HTMLImageElement) {
            const src = event.target.currentSrc || event.target.src;
            if (src !== '') document.documentElement.style.setProperty('--kasp-friend-add-icon', `url(${JSON.stringify(src)})`);
            return;
        }
        // The top bar's rank ring (26d2): the progress from the current rank's start to the next rank (owner 2026-11-23). The game's own
        // green line under the name shows exactly that (its filled part), so it is measured, each time the game draws the XP numbers:
        // --kasp-lu-xp (0 to 1) on <html>. The line stays in the page, unseen (lobby_ui.css). Without a line (the top rank): full.
        if (event.animationName === 'kasp-lu-xp-seen' && event.target instanceof Element) {
            document.documentElement.style.setProperty('--kasp-lu-xp', String(rankProgress(event.target)));
            return;
        }
        if (event.animationName !== 'kasp-lu-stars-seen' || !(event.target instanceof Element)) return;
        // The same moment the game draws its lobby again (back from a battle, say): the mode row was hidden with it, which takes it back
        // to its first tile, and its arrows follow.
        rowEdges?.();
        const hit = STARS.exec(event.target.textContent ?? '');
        if (hit === null) return;
        document.documentElement.style.setProperty('--kasp-lu-pass', String(Math.min(100, Math.floor((Number(hit[1]) * 100) / 300))));
    }

    // The modes (owner 2026-11-23, his idea 2, the one kept) in one row under PLAY, four seen at a time, gliding sideways under the
    // mouse wheel with the page's one glide (core/glide.ts, the garage's too: each notch adds its step to a goal and every frame the row
    // covers part of the way, the same feel at any frame rate). Two arrows at the row's ends glide it one tile. The row is our own box:
    // its wheel listener is on it alone, and nothing runs while it is still. Without the glide (its file did not run) the row jumps.
    function rowGlide(row: HTMLElement): { by(delta: number): void; edges(): void } {
        const glide = kaspGlide.glider(false);
        const end = (): number => Math.max(0, row.scrollWidth - row.clientWidth);
        // the marks that hide an arrow with nothing more on its side, and those of a side where a tile is cut by the row's edge, which
        // fades that side (lobby_ui.css); measured on the row's own tiles, at each step of its scroll
        const edges = (): void => {
            row.toggleAttribute('data-at-start', row.scrollLeft <= 1);
            row.toggleAttribute('data-at-end', row.scrollLeft >= end() - 1);
            const box = row.getBoundingClientRect();
            let left = false;
            let right = false;
            for (const tile of row.children) {
                const r = tile.getBoundingClientRect();
                if (r.left < box.left - 1 && r.right > box.left + 1) left = true;
                if (r.left < box.right - 1 && r.right > box.right + 1) right = true;
            }
            row.toggleAttribute('data-cut-left', left);
            row.toggleAttribute('data-cut-right', right);
        };
        const by = (delta: number): void => {
            if (glide !== null) glide.by(row, false, delta);
            else row.scrollLeft = Math.max(0, Math.min(end(), row.scrollLeft + delta));
        };
        feature.onElement(row, 'wheel', (event) => {
            // while the game searches or PLAY is greyed (a group member who is not the leader) the row is greyed and stays where it
            // is (owner 2026-12-07, 2026-12-10): the wheel moves nothing, and does not reach the game (page_marks.ts writes both marks)
            const html = document.documentElement;
            if (html.hasAttribute('data-kasp-at-search') || html.hasAttribute('data-kasp-play-off')) {
                event.preventDefault();
                event.stopPropagation();
                return;
            }
            if (event.ctrlKey || glide === null) return;
            event.preventDefault();
            event.stopPropagation();
            glide.notch(row, false, event);
        }, { passive: false });
        feature.onElement(row, 'scroll', edges, { passive: true });
        return { by, edges };
    }

    // The tiles: put on the page once; lobby_ui.css shows them only with the lobby's PLAY.
    function addTiles(): void {
        const box = document.createElement('div');
        box.className = 'kasp-modes';
        for (const key of KEYS) {
            const tile = document.createElement('button');
            tile.type = 'button';
            tile.className = 'kasp-mode';
            tile.dataset.mode = key;
            tile.append(document.createElement('i'), document.createElement('span'));
            feature.onElement(tile, 'click', () => startGo(key));
            box.append(tile);
        }
        document.body.append(box);
        feature.listen<AnimationEvent>(document, 'animationstart', onStars);
        box.setAttribute('data-at-start', '');
        const glide = rowGlide(box);
        for (const way of [-1, 1]) {
            const arrow = document.createElement('button');
            arrow.type = 'button';
            arrow.className = 'kasp-modes-arrow';
            arrow.dataset.way = String(way);
            feature.onElement(arrow, 'click', () => {
                // one tile and the gap after it (a tile that is not shown now has no width)
                const tile = [...box.children].find((one) => one.clientWidth > 0);
                const gap = parseFloat(getComputedStyle(box).columnGap) || 0;
                if (tile !== undefined) glide.by(way * (tile.getBoundingClientRect().width + gap));
            });
            document.body.append(arrow);
        }
        // for onStars: when the game draws its lobby again (back from a battle, say) the row is back at its first tile
        rowEdges = glide.edges;
    }
    let rowEdges: (() => void) | null = null;

    // The news and the chat share one dock over the bottom left bar (26d3, owner 2026-11-23; lobby_ui.css places and dresses the game's
    // own two windows). The game has nothing that goes from one to the other: its sheet round the open one takes every press off it, so
    // the other's footer button needs a second press. Two tabs of ours sit on the dock's top (the stylesheet shows them only while one
    // is open and lights the open one). A press on the other tab presses the game's own footer button of the other, then closes the
    // open one the way a press off it does (its own close sheet); both are the game's plain click handlers, read from its code. The new
    // one comes first, so the dock is never empty; the swap mark makes it stand in place at once with only its insides fading in.
    // Friends is the third (owner 2026-11-25): not a window but one of the game's screens, drawn over the lobby since src/injector.ts
    // patchFriendsOverLobby (the lobby and its 3D hangar stay). Its box is the game's -container holding the garage's tab bar and the
    // friends list or the requests; it has no close sheet, so it is closed through its own back button (its top bar is hidden by
    // the stylesheet, a press on the hidden button still runs the game's handler), and a press off it is caught below.
    // Combos is the fourth (build-plan 31c, lobby_combos.ts): our own window, opened and closed through lobbyCombos (its
    // closer, a button not on the page, closes it at once), with its own button on the bottom bar; only its back arrow closes it (a
    // press off it and Esc do not), a press on one of the game's bar buttons switches to that one (ours closes once it is drawn).
    const FRIENDS_BOX = `.-container:has(> ${dot(GAME_CLASS.garageTabBar)}):has([class*="FriendListComponentStyle-"], [class*="FriendRequestComponentStyle-"])`;
    const DOCK = {
        news: { window: GAME_CLASS.newsWindow, close: GAME_CLASS.newsClose, button: GAME_CLASS.newsButton },
        chat: { window: GAME_CLASS.chatWindow, close: GAME_CLASS.chatClose, button: GAME_CLASS.chatButton },
        friends: { window: '', close: '', button: GAME_CLASS.friendButton },
    } as const;
    type DockKey = keyof typeof DOCK | 'combos';
    const DOCK_KEYS: readonly DockKey[] = [...(Object.keys(DOCK) as (keyof typeof DOCK)[]), 'combos'];
    const combosWindow = (): KaspLobbyCombos | undefined => lobbyCombos;
    const SWAP_MARK = 'data-kasp-dock-swap';
    const SWAP_MS = 600;
    let swapTimer = 0;
    // our own presses on the game's close sheets, let through by the closing below
    let passing = false;

    // The garage's tab bar is on the page only with the friends screen or the garage open: without it the page-wide :has() search is
    // skipped (audit 2026-11-26: it ran on every click, every mouse shot in a battle included).
    const tabBars = document.getElementsByClassName(GAME_CLASS.garageTabBar);
    // ... and only over the lobby (its PLAY on the page): the clan page has the same tab bar and the friends screens' classes, and a
    // press there was taken for a press off the friends dock (owner 2026-11-26, the dock tabs showed on the clan page)
    const playBoxes = document.getElementsByClassName(PLAY_BOX);
    const friendsBox = (): Element | null => (tabBars.length === 0 || playBoxes.length === 0 ? null : document.querySelector(FRIENDS_BOX));
    const isOpen = (key: DockKey): boolean =>
        key === 'combos' ? (combosWindow()?.isOpen() ?? false) : key === 'friends' ? friendsBox() !== null : document.getElementsByClassName(DOCK[key].window).length > 0;
    // what closes it: the close sheet, for friends its back button, for combos its closer
    function closerOf(key: DockKey): HTMLElement | null {
        if (key === 'combos') return combosWindow()?.closer ?? null;
        const el = key === 'friends' ? friendsBox()?.querySelector(dot(GAME_CLASS.backButton)) : document.getElementsByClassName(DOCK[key].close)[0];
        return el instanceof HTMLElement ? el : null;
    }

    function passClick(el: HTMLElement): void {
        passing = true;
        try {
            el.click();
        } finally {
            passing = false;
        }
    }

    function swapTo(key: DockKey): void {
        if (closing !== null || isOpen(key)) return;
        const open = DOCK_KEYS.find((k) => k !== key && isOpen(k));
        const close = open === undefined ? null : closerOf(open);
        // combos opens through its own window (nothing open: just open it); the others through the game's bar button
        const combos = combosWindow();
        if (key === 'combos') {
            if (combos === undefined) return;
            if (close !== null) markSwap();
            combos.open();
            if (close !== null) passClick(close);
            return;
        }
        const button = document.getElementsByClassName(DOCK[key].button)[0];
        if (close === null || !(button instanceof HTMLElement)) return;
        markSwap();
        passClick(button);
        if (open === 'combos') closeCombosOnceOpen(key);
        else passClick(close);
    }

    // Leaving Combos for news, chat or friends: ours stays until the game has drawn the new one (a frame or a few later), then goes in
    // that same frame, so the dock is never empty in between (owner 2026-12-01: closed at once, the dock and its tabs were gone for 3
    // frames and the lobby flashed through). At most a second, as the closing waits.
    function closeCombosOnceOpen(key: DockKey): void {
        const combos = combosWindow();
        if (combos === undefined) return;
        const end = performance.now() + GONE_WAIT_MS;
        const step = (): void => {
            if (!combos.isOpen()) return;
            if (isOpen(key) || performance.now() > end) combos.close();
            else feature.frame(step);
        };
        feature.frame(step);
    }

    function markSwap(): void {
        feature.clear(swapTimer);
        document.documentElement.setAttribute(SWAP_MARK, '');
        swapTimer = feature.timeout(() => document.documentElement.removeAttribute(SWAP_MARK), SWAP_MS);
    }

    // The closing animation (owner 2026-11-23: it only had one for opening). The game takes a window off the page the moment it closes,
    // so the two ways the player closes one are held back for the animation's length, then let through: a press on its close sheet (a
    // press anywhere off the dock) and Esc (the game's back key, which calls the same close). Both listeners only look whether the
    // event is one of those two while a dock window is open, and return at once otherwise. The mark stays until the game has taken the
    // window off (checked each frame, at most a second): taken off sooner, the window would play its opening again for a moment.
    const CLOSING_MARK = 'data-kasp-dock-closing';
    // the prototype's closing length (lobby_ui.css)
    const CLOSE_MS = 500;
    const GONE_WAIT_MS = 1000;
    let closing: DockKey | null = null;

    function closeAnimated(key: DockKey, sheet: HTMLElement): void {
        closing = key;
        feature.clear(swapTimer);
        document.documentElement.removeAttribute(SWAP_MARK);
        document.documentElement.setAttribute(CLOSING_MARK, '');
        feature.timeout(() => {
            passClick(sheet);
            const end = performance.now() + GONE_WAIT_MS;
            const done = (): void => {
                if (isOpen(key) && performance.now() < end) {
                    feature.frame(done);
                    return;
                }
                document.documentElement.removeAttribute(CLOSING_MARK);
                closing = null;
            };
            feature.frame(done);
        }, CLOSE_MS);
    }

    // The bottom bar's button under a press: its dock window, null for another of its buttons (the clan), undefined off the bar. Read
    // from every layer at that point, since the news' and chat's close sheets lie over the bar and take its presses.
    function barKeyAt(x: number, y: number): DockKey | null | undefined {
        for (const el of document.elementsFromPoint(x, y)) {
            if (el.closest('.kasp-lc-button') !== null) return 'combos';
            if (el.closest(dot(GAME_CLASS.footer)) === null) continue;
            return DOCK_KEYS.find((k) => k !== 'combos' && el.closest(`.${DOCK[k].button}`) !== null) ?? null;
        }
        return undefined;
    }

    // A press on another dock window's bar button while one is open switches to it, as its tab on the dock's top does (owner
    // 2026-12-02: it closed the open one); the open one's own button still closes it.
    function switchedByBar(event: MouseEvent, open: DockKey): boolean {
        const key = barKeyAt(event.clientX, event.clientY);
        if (key === undefined || key === null || key === open) return false;
        event.stopImmediatePropagation();
        event.preventDefault();
        swapTo(key);
        return true;
    }

    // the battle screen editor (hud_editor.ts) fills the window over the dock and has its own ways out
    const atHudEditor = (): boolean => document.documentElement.hasAttribute('data-kasp-hud-editor');

    function onDockClick(event: MouseEvent): void {
        if (passing || !(event.target instanceof Element)) return;
        const target = event.target;
        // its button on the bar opens it over whatever window is open
        if (atHudEditor() || target.closest('.kasp-hud-item') !== null) return;
        const key = DOCK_KEYS.find((k) => k !== 'friends' && k !== 'combos' && target.classList.contains(DOCK[k].close));
        if (key !== undefined) {
            if (switchedByBar(event, key)) return;
            event.stopImmediatePropagation();
            event.preventDefault();
            if (closing === null && target instanceof HTMLElement) closeAnimated(key, target);
            return;
        }
        // the bar lies over the news' and chat's sheets while one is open (lobby_ui.css, for its hover), so a press on it comes here
        // and not to the sheet: the same as before, another dock button switches, anything else on the bar closes the open one
        if (target.closest(`${dot(GAME_CLASS.footer)}, .kasp-lc-button`) !== null) {
            const open = (['chat', 'news'] as const).find(isOpen);
            if (open !== undefined) {
                if (switchedByBar(event, open)) return;
                event.stopImmediatePropagation();
                event.preventDefault();
                const sheet = closerOf(open);
                if (closing === null && sheet !== null) closeAnimated(open, sheet);
                return;
            }
        }
        // combos: a press on one of the game's bar buttons switches to that one (the game opens it, ours closes once it is drawn); a
        // press anywhere else goes on to the game and leaves it open: only its back arrow on the right goes back to the lobby (owner
        // 2026-12-01: a stray click closed it, the camera gliding away mid equip show)
        const combos = combosWindow();
        if (combos !== undefined && combos.isOpen()) {
            if (target.closest('#kasp-lobby-combos, .kasp-dock-tabs, .kasp-lc-button, #modal-root') !== null) return;
            if (target.closest(dot(GAME_CLASS.footer)) !== null) {
                // news, chat or friends: ours goes once the game has drawn it; anything else on the bar (the clan): at once
                const key = DOCK_KEYS.find((k) => k !== 'combos' && target.closest(`.${DOCK[k].button}`) !== null);
                markSwap();
                if (key !== undefined) closeCombosOnceOpen(key);
                else combos.close();
            }
            return;
        }
        // friends has no close sheet: a press off it (not in its box, not on our tabs, not in a pop-up of the game) closes it the same
        // way and goes no further, as the news' and chat's sheets take every press off them
        const box = friendsBox();
        if (box === null || box.contains(target) || target.closest('.kasp-dock-tabs, #modal-root') !== null) return;
        if (switchedByBar(event, 'friends')) return;
        event.stopImmediatePropagation();
        event.preventDefault();
        const back = closerOf('friends');
        if (closing === null && back !== null) closeAnimated('friends', back);
    }

    function onDockKey(event: KeyboardEvent): void {
        if (event.key !== 'Escape' || passing || atHudEditor()) return;
        // the chat lies over the news (the game's layers), so it is the one Esc closes first
        const key = (['chat', 'news', 'friends', 'combos'] as const).find(isOpen);
        if (key === undefined) return;
        // Combos is left only by its back arrow: Esc does nothing there (and does not reach the game); an Esc typed in one of its own
        // fields (the paste line) goes on to that field, which closes the line and keeps the key from the game
        if (key === 'combos') {
            if (event.target instanceof Element && event.target.closest('#kasp-lobby-combos') !== null) return;
            event.stopImmediatePropagation();
            event.preventDefault();
            return;
        }
        const sheet = closerOf(key);
        if (sheet === null) return;
        event.stopImmediatePropagation();
        event.preventDefault();
        if (closing === null) closeAnimated(key, sheet);
    }

    function addDockTabs(): void {
        const tabs = document.createElement('div');
        tabs.className = 'kasp-dock-tabs';
        for (const name of DOCK_KEYS) {
            const tab = document.createElement('button');
            tab.type = 'button';
            tab.className = 'kasp-dock-tab';
            tab.dataset.tab = name;
            feature.onElement(tab, 'click', () => swapTo(name));
            tabs.append(tab);
        }
        document.body.append(tabs);
    }

    // the async actions as the clicks start them, through the box (a rejection counts as an error)
    const startGo = feature.guard(go);
    const startSearchComes = feature.guard(searchComes);
    const startAddFromChat = feature.guard(addFromChat);

    if (!(window.__kaspPage?.isOn('kasp_lobbyui') ?? true)) return;
    document.documentElement.setAttribute('data-kasp-lobby-ui', '');
    modes = {
        quick: () => startGo('qb'),
        festive: (name) => {
            if (openPlay() === null) return false;
            // the search card's icon must not be the tile clicked just before
            lastTile = null;
            if (window.__kaspPlay?.startFestive() !== true) return false;
            startSearchComes(name);
            return true;
        },
        extra: (deathmatchIcon, soloJuggernaut) => {
            const root = document.documentElement;
            const on = [deathmatchIcon !== null ? 'dm' : '', soloJuggernaut ? 'sjg' : ''].filter((key) => key !== '').join(' ');
            if ((root.getAttribute(EXTRA_MARK) ?? '') === on) return;
            if (deathmatchIcon !== null) root.style.setProperty('--kasp-deathmatch-icon', `url(${JSON.stringify(deathmatchIcon)})`);
            if (on === '') root.removeAttribute(EXTRA_MARK);
            else root.setAttribute(EXTRA_MARK, on);
            rowEdges?.();
        },
    };
    // Switched off: the game's own lobby look again, and nothing of ours left half done (the box has taken its listeners, frames,
    // timers and watchers away).
    feature.onOff(() => {
        for (const stop of [...waits]) stop();
        for (const mark of ['data-kasp-lobby-ui', TRIP_MARK, CALM_MARK, SWAP_MARK, CLOSING_MARK, EXTRA_MARK, 'data-kasp-pm-unread']) document.documentElement.removeAttribute(mark);
        document.documentElement.style.removeProperty('--kasp-pm-unread');
        for (const ours of document.querySelectorAll('.kasp-modes, .kasp-modes-arrow, .kasp-dock-tabs, .kasp-pm, .kasp-pm-empty')) ours.remove();
        block.remove();
        note.remove();
        closing = null;
        if (lobbyCombos?.isOpen() === true) lobbyCombos.close();
    });
    // in the capture phase on the page's top, so they come before the game's own (its click handling sits lower, on its root; its keys
    // are added after this script)
    feature.listen<MouseEvent>(document, 'click', onDockClick, true);
    feature.listen<KeyboardEvent>(window, 'keydown', onDockKey, true);
    // the private chat's bar, drawn again on each change of the talks (the injector fires it, only while it has a bar to feed)
    feature.listen(window, 'kasp:private-chat', onPrivateChange);
    // for the Combos window's bar button (lobby_combos.ts): switch to it, or close it with the dock's closing animation
    const dock: KaspDock = {
        swapTo: (key) => {
            if (DOCK_KEYS.includes(key as DockKey)) {
                if (!DOCK_KEYS.some((k) => k !== key && isOpen(k)) && key === 'combos') combosWindow()?.open();
                else swapTo(key as DockKey);
            }
        },
        close: (key) => {
            const sheet = DOCK_KEYS.includes(key as DockKey) ? closerOf(key as DockKey) : null;
            if (sheet !== null && closing === null) closeAnimated(key as DockKey, sheet);
        },
    };
    // the news and chat lists' glide: hooked on each list the first time the mouse comes over it; a press on a list stops its glide
    kaspGlide.hookLists(DOCK_LISTS, kaspGlide.glider(true));
    const addOurs = (): void => {
        addTiles();
        addDockTabs();
    };
    if (document.body !== null) addOurs();
    else feature.listen(document, 'DOMContentLoaded', addOurs, { once: true });
    return dock;
})();
