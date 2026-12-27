// MAIN-world content script (owner 2026-11-26, the search lag): which of the game's screens and windows are on the page, written on
// <html> as marks the stylesheets read (lobby.css, lobby_ui.css) instead of a :has() on <html>. A :has() on <html> made Chrome
// search the whole page again for each of about 200 elements whenever anything changed anywhere (the search timer's number, once a
// second): about 40 ms each time, a stutter every second of the search (the owner's trace "sex", 2026-11-26).
// One check a frame (the owner's pick: something going away has no CSS signal): the game's live element lists, which the browser
// keeps up to date by itself and answers at once while the page is unchanged. PLAY, the search box, a battle and the Containers
// screen are looked at on every screen; the rest only with PLAY on the page (they are lobby windows), the group button only with
// PLAY or the search box. The garage's screens (showroom_*.css, owner 2026-11-26: the garage part of the same fix) only with the
// garage on the page.
// It is the one place that works out which screen is on (audit 2026-11-30, F-76): the extension's world follows the battle, garage
// and Containers marks through battle.ts (one watcher on <html>'s marks, no clock), and showroom.ts reads the garage's lit tab
// (data-kasp-garage-tab) here instead of reading the tab bar itself.
// Before any style is worked out in a frame it also marks the boxes round PLAY (data-kasp-play-box, F-80), so lobby_ui.css keeps
// them still with a plain attribute rule instead of asking every div of the page whether it holds PLAY.

import { CONTAINER_KINDS, colouredKey, tabKeyCount } from '../../container_kinds';
import type { ContainerKind } from '../../container_kinds';
import { GAME_CLASS, having } from '../../game_classes';

// The game empties the page's console functions when it runs; this file starts before it, so the real one is kept.
const error = console.error.bind(console);

// What a feature can follow of the game's screens (audit F-125), and what its action is told. An action runs at each change only, inside
// the one check a frame below, so in the very frame the marks on <html> change.
interface ScreenParts {
    // the garage's lit tab, as data-kasp-garage-tab says it; null without that mark
    'garage-tab': [tab: string | null];
    // the garage's box while its main screen shows, told again when the game draws it anew; null when it does not show
    'garage-main': [box: Element | null];
    // the lobby's bottom bar, told again when the game draws it anew; null without one
    'lobby-bar': [bar: Element | null];
    // the lobby went: a battle, the garage, any other screen
    'lobby-gone': [];
    // the lobby calls the player: the game greyed PLAY (a group's member, a search, debt), or a search for a battle started
    'called-away': [];
    // the Containers screen's picture box while that screen is on the page, null when it is not
    'containers-box': [box: Element | null];
    // the picked kind of container, each time it changes
    'containers-kind': [kind: ContainerKind];
    // the player left the containers. The game draws the Containers screen, the possible rewards window and the opening of a container
    // in turn in one box of its own (read in its code, build main.3c2ed6ee), so only that box going off the page is leaving.
    'containers-left': [];
    // the Battle pass's strip of levels, told again when the game draws it anew; null when that screen is not on the page
    'battle-pass-levels': [strip: Element | null];
    // the garage's floor: true when a battle hides it, false when the battle ends or the garage opens over it, in the very frame
    // styles/showroom.css hides or shows it by the same marks
    'floor-hidden': [hidden: boolean];
}
type Follower<P extends keyof ScreenParts> = (...now: ScreenParts[P]) => void;
const followers: { readonly [P in keyof ScreenParts]: Follower<P>[] } = {
    'garage-tab': [],
    'garage-main': [],
    'lobby-bar': [],
    'lobby-gone': [],
    'called-away': [],
    'containers-box': [],
    'containers-kind': [],
    'containers-left': [],
    'battle-pass-levels': [],
    'floor-hidden': [],
};
// The features start after this file, so they ask here. Two that follow the same part are told in the order they asked: the order of
// src/page.ts.
export function onScreen<P extends keyof ScreenParts>(part: P, action: Follower<P>): void {
    followers[part].push(action);
}
function tell<P extends keyof ScreenParts>(part: P, ...now: ScreenParts[P]): void {
    for (const action of followers[part]) action(...now);
}

(function () {
    'use strict';

    const root = document.documentElement;
    const live = (cls: string): HTMLCollectionOf<Element> => document.getElementsByClassName(cls);
    const play = live(GAME_CLASS.playBox);
    const playOff = live(GAME_CLASS.playDisabled);
    const menu = live(GAME_CLASS.mainMenu);
    const search = live(GAME_CLASS.searchBox);
    const battle = live(GAME_CLASS.battleCanvas);
    const containers = live(GAME_CLASS.containersScreen);
    const loader = live(GAME_CLASS.lobbyLoader);
    const news = live(GAME_CLASS.newsWindow);
    const chat = live(GAME_CLASS.chatWindow);
    const tabBars = live(GAME_CLASS.garageTabBar);
    const headers = live(GAME_CLASS.header);
    const garage = live(GAME_CLASS.garage);
    const garageMain = live(GAME_CLASS.garageMain);
    const paints = live(GAME_CLASS.paints);
    const grenades = live(GAME_CLASS.itemAmount);
    const protection = live(GAME_CLASS.protectionStats);
    const supplies = live(GAME_CLASS.suppliesStats);
    const drones = live(`${GAME_CLASS.itemDescription} ${GAME_CLASS.blurredLeftBlock}`);
    const itemColumns = live(GAME_CLASS.itemColumn);
    const ITEM = GAME_CLASS.menuItem;
    // a lit tab, in the garage's own bar as in an item's tab menu (garage_tab.ts tests the same)
    const LIT = '-activeMenu';
    // the garage's own bar is the one with a 7th tab (showroom_tabs.css says the same); its tabs by place: 0 Turrets, 1 Hulls,
    // 2 Grenades, 3 Drones, 4 Protection, 5 Supplies, 6 Paints
    const BAR_TABS = 7;
    // on the page: the first one only (a list's length counts the whole page after a change, its first entry stops at the first)
    const on = (list: HTMLCollectionOf<Element>): boolean => list[0] !== undefined;
    const FRIENDS = '[class*="FriendListComponentStyle-"], [class*="FriendRequestComponentStyle-"]';
    const GROUP = '[class*="UserGroupTitleButtonComponentStyle-"]';
    // a search for a part that is not there is tried again every RETRY frames, not on every one
    const RETRY = 10;

    // the friends screen over the lobby: a part of the friends list or the requests after the garage's tab bar (in it, or itself)
    function findFriends(): Element | null {
        for (const bar of Array.from(tabBars)) {
            for (let s = bar.nextElementSibling; s !== null; s = s.nextElementSibling) {
                if (s.matches(FRIENDS)) return s;
                const inner = s.querySelector(FRIENDS);
                if (inner !== null) return inner;
            }
        }
        return null;
    }
    // the group button in the top bar
    function findGroup(): Element | null {
        for (const h of Array.from(headers)) {
            const g = h.querySelector(GROUP);
            if (g !== null) return g;
        }
        return null;
    }

    // The garage's lit tab, written on <html> as data-kasp-garage-tab for showroom.ts: "main" on the garage's main screen, the lit
    // tab's place in the garage's own bar (its tabs are siblings; -1 with none lit), and no mark without that bar (a screen opened
    // from Turrets or Hulls, whose tab menu has 2 or 3 tabs) or outside the garage.
    function garageTab(box: Element | undefined): string | null {
        if (box === undefined) return null;
        if (on(garageMain)) return 'main';
        const parent = box.getElementsByClassName(ITEM)[0]?.parentElement;
        if (parent === null || parent === undefined) return null;
        let count = 0;
        let lit = -1;
        const kids = parent.children;
        for (let i = 0; i < kids.length; i++) {
            const child = kids[i];
            if (!child.classList.contains(ITEM)) continue;
            if (lit < 0 && child.classList.contains(LIT)) lit = count;
            count++;
        }
        return count >= BAR_TABS ? String(lit) : null;
    }

    // The main Containers screen (build-plan 35a, glass_containers.css): its tab menu holds one tab per kind, always Common, Rare,
    // Epic, Legendary, each with its key count in a pill; its 4 key pictures stand elsewhere, one per kind in the same order, all
    // showing one picture set: the active one while the picked kind has keys, the grey one while it has none (read in the game's
    // code, build main.01e07fd1). The owner's design shows each kind's key picture in its tab, so the picked kind is written on
    // <html> as data-kasp-container-kind (the name's colour), a tab whose count is 0 gets data-kasp-empty (dimmed), and each tab gets
    // its kind's key picture in --kasp-cn-key: always the active one, read off the page or found in the game's code (container_kinds.ts,
    // colouredKey). Only while that screen is on; a value is written only when it changes.
    const cnNav = live(GAME_CLASS.containersNav);
    const cnKeys = live(GAME_CLASS.containersKeyImage);
    const KINDS = CONTAINER_KINDS;
    const keyActive: (string | undefined)[] = [];
    const keyShown = new WeakMap<Element, string>();
    function containerKinds(): ContainerKind | null {
        const nav = cnNav[0];
        if (nav === undefined) return null;
        const tabs = nav.getElementsByClassName(ITEM);
        const counts: number[] = [];
        let lit = -1;
        for (let i = 0; i < tabs.length && i < KINDS.length; i++) {
            const tab = tabs[i];
            if (lit < 0 && tab.classList.contains(LIT)) lit = i;
            const n = tabKeyCount(tab);
            counts[i] = n ?? 0;
            const empty = n === 0;
            if (tab.hasAttribute('data-kasp-empty') !== empty) tab.toggleAttribute('data-kasp-empty', empty);
        }
        if (lit >= 0 && counts[lit] > 0) {
            for (let i = 0; i < KINDS.length; i++) keyActive[i] = cnKeys[i]?.getAttribute('src') ?? keyActive[i];
        }
        for (let i = 0; i < tabs.length && i < KINDS.length; i++) {
            const drawn = cnKeys[i]?.getAttribute('src');
            if (typeof drawn === 'string') keyActive[i] ??= colouredKey(drawn, window.__kaspInjector?.keyPictures ?? []) ?? undefined;
            const src = keyActive[i] ?? drawn;
            if (src === undefined || src === null || keyShown.get(tabs[i]) === src) continue;
            keyShown.set(tabs[i], src);
            (tabs[i] as HTMLElement).style.setProperty('--kasp-cn-key', `url("${src}")`);
        }
        return lit >= 0 ? KINDS[lit] : null;
    }

    // The possible rewards window's rarity filters (build-plan 35a step 4, glass_containers.css): the game draws each with one
    // generated class for "picked" and one for "not picked", the first one (All) with a class of its own (read in the game's code,
    // build main.01e07fd1: a 15% white fill on the picked one, no fixed name), so the picked one is the filter after All whose class
    // differs from the others', or All when none does. It gets data-kasp-lit (lit green like the kinds bar). Only while the window
    // is open; an attribute is written only when it changes.
    const rwMenu = live(GAME_CLASS.rewardsMenu);
    function rewardFilters(): void {
        const menu = rwMenu[0];
        if (menu === undefined) return;
        const tiles: Element[] = [];
        for (const child of menu.children) if (!child.classList.contains(GAME_CLASS.rewardsMenuHotkey)) tiles.push(child);
        if (tiles.length < 4) return;
        const seen = new Map<string, number>();
        for (let i = 1; i < tiles.length; i++) seen.set(tiles[i].className, (seen.get(tiles[i].className) ?? 0) + 1);
        let lit = 0;
        for (let i = 1; i < tiles.length; i++) if (seen.get(tiles[i].className) === 1) lit = i;
        for (let i = 0; i < tiles.length; i++) {
            if (tiles[i].hasAttribute('data-kasp-lit') !== (i === lit)) tiles[i].toggleAttribute('data-kasp-lit', i === lit);
        }
    }

    // The Battle pass and the Elite pass (build-plan 35b and 35c, glass_passes.css), which the game draws with one screen code: which of the
    // two is on the page (the title is the Elite pass's own), whether the pass is finished, and where the player is. His level's column (the
    // last level's block when he is on that one) gets his stars as text and how much of the level he has, which the stylesheet draws; the
    // game writes both in the block on the left only (read in its code, build main.ee3e6f05). The number there is the player's level, so
    // its column is one place before it. A finished pass shows more stars than its last level needs and no column is the player's.
    // Only while the screen is on; a value is written only when it changes, and the column is let go with the screen.
    const passScreens = live(GAME_CLASS.passScreen);
    const PASS_NOW = 'data-kasp-now';
    const PASS_PART = '--kasp-ps-part';
    let passCard: HTMLElement | null = null;
    function markPassCard(card: HTMLElement | null, stars: string, part: string): void {
        if (card !== passCard) {
            passCard?.removeAttribute(PASS_NOW);
            passCard?.style.removeProperty(PASS_PART);
            passCard = card;
        }
        if (card === null) return;
        if (card.getAttribute(PASS_NOW) !== stars) card.setAttribute(PASS_NOW, stars);
        if (card.style.getPropertyValue(PASS_PART) !== part) card.style.setProperty(PASS_PART, part);
    }
    let passStrip: Element | undefined;
    function tellPassStrip(strip: Element | undefined): void {
        if (strip === passStrip) return;
        passStrip = strip;
        tell('battle-pass-levels', strip ?? null);
    }
    function markPass(): void {
        const screen = passScreens[0];
        if (screen === undefined) {
            note('data-kasp-at-pass', null);
            mark('data-kasp-pass-done', false);
            markPassCard(null, '', '');
            tellPassStrip(undefined);
            return;
        }
        const first = (name: string): Element | undefined => screen.getElementsByClassName(name)[0];
        // the texts are numbers the game may group ("1 004")
        const whole = (text: string | null | undefined): number => Number((text ?? '').replace(/\D/g, ''));
        const stars = first(GAME_CLASS.passStars)?.children;
        const have = stars?.[0]?.textContent ?? '';
        const need = stars?.[1]?.textContent ?? '';
        const done = whole(need) > 0 && whole(have) >= whole(need);
        const elite = first(GAME_CLASS.passEliteTitle) !== undefined;
        note('data-kasp-at-pass', elite ? 'elite' : 'battle');
        mark('data-kasp-pass-done', done);
        tellPassStrip(elite ? undefined : first(GAME_CLASS.scrollStrip));
        const level = whole(first(GAME_CLASS.passLevelNumber)?.textContent);
        if (done || level < 1) {
            markPassCard(null, '', '');
            return;
        }
        const last = first(GAME_CLASS.passLastLevel) ?? first(GAME_CLASS.passEliteLastLayer)?.parentElement;
        const card = screen.getElementsByClassName(GAME_CLASS.passLevel)[level - 1] ?? last ?? null;
        markPassCard(card as HTMLElement | null, `${have.trim()} ${need.trim()}`, `${first(GAME_CLASS.passBar)?.getAttribute('value') ?? '0'}%`);
    }

    // The boxes round PLAY that do not hold the main menu (the ones that slide in with a transform, which would carry the fixed PLAY
    // with them): marked again only when PLAY or the menu is a new element, so a frame with neither changed costs two comparisons.
    const PLAY_BOX = 'data-kasp-play-box';
    let boxesFor: { play: Element | undefined; menu: Element | undefined } = { play: undefined, menu: undefined };
    let playBoxes: Element[] = [];
    function markPlayBoxes(): void {
        const p = play[0];
        const m = menu[0];
        if (p === boxesFor.play && m === boxesFor.menu) return;
        boxesFor = { play: p, menu: m };
        for (const box of playBoxes) box.removeAttribute(PLAY_BOX);
        playBoxes = [];
        if (p === undefined) return;
        for (let box = p.parentElement; box !== null && (m === undefined || !box.contains(m)); box = box.parentElement) {
            if (box.tagName !== 'DIV') continue;
            box.setAttribute(PLAY_BOX, '');
            playBoxes.push(box);
        }
    }

    // a part found by a search: kept while it is still on the page, searched again (every RETRY frames) when it is not
    type Kept = { el: Element | null; wait: number };
    const friends: Kept = { el: null, wait: 0 };
    const group: Kept = { el: null, wait: 0 };
    function keep(k: Kept, find: () => Element | null): boolean {
        if (k.el !== null && k.el.isConnected) return true;
        k.el = null;
        if (k.wait > 0) {
            k.wait--;
            return false;
        }
        k.el = find();
        if (k.el === null) k.wait = RETRY;
        return k.el !== null;
    }

    const now: Record<string, string | null> = {};
    // a mark's value: null takes it away
    function note(name: string, value: string | null): void {
        if (now[name] === value) return;
        now[name] = value;
        if (value === null) root.removeAttribute(name);
        else root.setAttribute(name, value);
        if (name === 'data-kasp-garage-tab') tell('garage-tab', value);
        if (name === 'data-kasp-at-play' && value === null) tell('lobby-gone');
        if ((name === 'data-kasp-play-off' || name === 'data-kasp-at-search') && value !== null) tell('called-away');
    }
    const mark = (name: string, on: boolean): void => note(name, on ? '' : null);

    // It runs in battles too (owner 2026-11-26): stopped there, the lobby came back from a battle without its marks (the game's plain
    // lobby for a moment); in a battle it costs a few live lists' answers a frame.
    const footers = document.getElementsByClassName(GAME_CLASS.footer);
    let footerSeen: Element | undefined;
    const cnPictures = live(GAME_CLASS.containersPictures);
    let cnPicturesSeen: Element | undefined;
    let cnHome: Element | null = null;
    let kindSeen: ContainerKind | null = null;
    let floorAway = false;
    let mainBoxSeen: Element | undefined;

    // The next frame is asked for first: an error in one check does not stop the marks. It is said once, not on every frame.
    let failed = false;
    function frame(): void {
        requestAnimationFrame(frame);
        try {
            check();
        } catch (e: unknown) {
            if (!failed) error('[KI-test][page-marks] a check failed:', e);
            failed = true;
        }
    }

    function check(): void {
        if (footers[0] !== footerSeen) {
            footerSeen = footers[0];
            tell('lobby-bar', footerSeen ?? null);
        }
        const atPlay = on(play);
        const atSearch = on(search);
        mark('data-kasp-at-play', atPlay);
        mark('data-kasp-at-search', atSearch);
        const atBattle = on(battle);
        mark('data-kasp-at-battle', atBattle);
        mark('data-kasp-at-containers', on(containers));
        const kind = containerKinds();
        note('data-kasp-container-kind', kind);
        if (kind !== null && kind !== kindSeen) {
            kindSeen = kind;
            tell('containers-kind', kind);
        }
        if (cnPictures[0] !== cnPicturesSeen) {
            cnPicturesSeen = cnPictures[0];
            if (cnPicturesSeen !== undefined) cnHome = cnPicturesSeen.closest(having(GAME_CLASS.containersContent))?.parentElement ?? cnPicturesSeen;
            tell('containers-box', cnPicturesSeen ?? null);
        }
        if (cnHome !== null && !cnHome.isConnected) {
            cnHome = null;
            tell('containers-left');
            // the possible rewards kept in memory are forgotten: the next visit asks the server again (owner 2026-12-20)
            window.__kaspRewardsForget?.();
        }
        rewardFilters();
        markPass();
        markPlayBoxes();
        mark('data-kasp-at-loader', atPlay && on(loader));
        mark('data-kasp-at-news', atPlay && on(news));
        mark('data-kasp-at-chat', atPlay && on(chat));
        // Off the screens they are looked for on, the parts found are let go: a remembered part keeps the whole lobby it was on alive
        // through the battle (battle lag, 2026-12-26).
        if (!atPlay) friends.el = null;
        if (!atPlay && !atSearch) group.el = null;
        mark('data-kasp-at-friends', atPlay && on(tabBars) && keep(friends, findFriends));
        mark('data-kasp-at-group', (atPlay || atSearch) && keep(group, findGroup));
        // PLAY greyed by the game: it greys it for a group member who is not the leader (only the leader starts a battle), in a
        // search and in debt; lobby_ui.css greys the mode tiles with it (owner 2026-12-10)
        mark('data-kasp-play-off', atPlay && on(playOff));
        const box = garage[0];
        const atGarage = box !== undefined;
        // showroom.css keeps the studio room shown in a battle while the garage is open over it (owner 2026-11-27)
        mark('data-kasp-at-garage', atGarage);
        if ((atBattle && !atGarage) !== floorAway) {
            floorAway = !floorAway;
            tell('floor-hidden', floorAway);
        }
        const atPaints = atGarage && on(paints);
        const atGrenades = atGarage && on(grenades);
        const atProtection = atGarage && on(protection);
        const atSupplies = atGarage && on(supplies);
        const atDrones = atGarage && on(drones);
        mark('data-kasp-at-paints', atPaints);
        mark('data-kasp-at-grenades', atGrenades);
        mark('data-kasp-at-protection', atProtection);
        mark('data-kasp-at-supplies', atSupplies);
        mark('data-kasp-at-drones', atDrones);
        const tab = garageTab(box);
        note('data-kasp-garage-tab', tab);
        // a new main screen box, or none (a box drawn anew while the tab stays "main" changes no mark)
        const mainBox = tab === 'main' ? box : undefined;
        if (mainBox !== mainBoxSeen) {
            mainBoxSeen = mainBox;
            tell('garage-main', mainBox ?? null);
        }
        mark('data-kasp-at-item', atItem(tab, atGarage, atPaints || atGrenades || atProtection || atSupplies || atDrones));
    }

    // Turrets or Hulls (showroom_items.css). The game lights the new tab in the click and draws the new screen a frame later, so the
    // lit tab alone took the mark away one painted frame early: the Turrets or Hulls screen showed in the game's own look for that
    // frame (its hidden name and description among it), a flash before the next screen came in (owner's trace, 2026-12-06). So
    // after another tab of the bar lights, or an item's own tab menu shows (Augments, Skins, Shot colour: its 2 or 3 tabs give no
    // tab; owner 2026-12-19, the same flash before those lists), the mark stays while the Turrets or Hulls screen's own column is
    // still the one on the page, and goes as soon as it is gone, another screen's mark is on (in case the game kept the column for
    // the next screen), or the main screen, the Combos screen or no garage shows.
    let itemColumn: Element | undefined;
    function atItem(tab: string | null, atGarage: boolean, otherScreen: boolean): boolean {
        if (tab === '0' || tab === '1') {
            itemColumn = itemColumns[0];
            return true;
        }
        const held =
            itemColumn !== undefined && itemColumns[0] === itemColumn && atGarage && tab !== 'main' && !otherScreen && !root.hasAttribute('data-kasp-combos');
        if (!held) itemColumn = undefined;
        return held;
    }
    requestAnimationFrame(frame);
})();
