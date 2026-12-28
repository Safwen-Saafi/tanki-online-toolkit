// MAIN-world content script: the faces on the lobby's PLAY (build-plan 51, play_faces.css; the owner's pick, "Wheel on PLAY", 2026-12-28).
// The game's PLAY opened a screen of 4 tiles over the lobby; it is not opened any more. The mouse wheel over PLAY, or its dots, turns it
// from Quick battle to Pro battles to Festive mode, and a click starts the face that shows.
// - The first face is the game's own PLAY: the stylesheet moves it up, and ours follow it, by the mark data-kasp-play-faces on <html>,
//   which says the place of the face that shows. A button of ours over it all takes the click and the wheel.
// - What there is to show, and the two starts, come from the game through window.__kaspPlay (src/play_wheel.ts); Quick battle starts as
//   its tile did (lobby_ui.ts). The game is asked when the lobby comes on the screen (the layer's own 1 ms animation starts then), when
//   the mouse comes over PLAY, at a notch and at a click: no clock, nothing watched.
// - The last choice is kept until the page reloads, also through a battle. Once it is gone (the event is over, a group) PLAY is Quick
//   battle again; a click on a face that has just gone starts nothing.
// - While the game has PLAY greyed or searches, the stylesheet takes our layer away and the game's own PLAY, or its search card, stands
//   there alone.
// Without the hook in the game's code (a game update it does not know) nothing here shows: PLAY opens the 4 tiles as in the game, and the
// Quick battle tile stays in the row. Under the "Lobby buttons" switch (kasp_lobbyui); a change needs a reload. It runs in a feature box
// (core/box.ts): switched off, the same.
import { startBox } from '../core/box';
import { kaspModes } from './lobby_ui';

startBox('play-faces', (box) => {
    'use strict';

    type Face = 'quick' | 'pro' | 'festive';
    const MARK = 'data-kasp-play-faces';
    const SEEN = 'kasp-play-seen';
    // one notch, one face: what the same turn of the wheel still sends is left out
    const NOTCH_MS = 260;
    const MINUTE = 60_000;
    const WORDS = {
        EN: { quick: 'Quick battle', pro: 'Pro battles', festive: 'Festive mode', rank: 'Opens at rank', day: 'd', hour: 'h', minute: 'min' },
        RU: { quick: 'Быстрый бой', pro: 'PRO-битвы', festive: 'Праздничный режим', rank: 'Доступно со звания', day: 'д', hour: 'ч', minute: 'мин' },
    } as const;
    const CRYSTAL = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.5 1h9L16 5.5 8 15 0 5.5z"/></svg>';
    const XP =
        '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" fill="currentColor"/><path d="M4.4 4.6l3 6.8M7.4 4.6l-3 6.8M9.6 11.6V4.8h1.5a1.9 1.9 0 0 1 0 3.8H9.6" fill="none" stroke="#10220a" stroke-width="1.4"/></svg>';

    const play = window.__kaspPlay;
    const modes = kaspModes();
    if (play === undefined || modes === undefined) return;

    const make = (tag: string, name: string, ...inside: (Node | string)[]): HTMLElement => {
        const made = document.createElement(tag);
        made.className = name;
        made.append(...inside);
        return made;
    };
    // one of our two faces: its picture, its name and the line under it
    const makeFace = (face: Face) => {
        const picture = make('i', 'kasp-play-picture');
        const title = make('strong', '');
        const line = make('div', 'kasp-play-line');
        const card = make('div', 'kasp-play-face', picture, make('div', 'kasp-play-text', title, line));
        card.dataset.face = face;
        return { card, picture, title, line };
    };
    const pro = makeFace('pro');
    const festive = makeFace('festive');
    const strip = make('div', 'kasp-play-strip', pro.card, festive.card);
    const press = make('button', 'kasp-play-press');
    const dots = make('div', 'kasp-play-dots');
    const layer = make('div', 'kasp-play', make('div', 'kasp-play-clip', strip), press, dots);
    press.setAttribute('type', 'button');
    const dotOf = {} as Record<Face, HTMLElement>;
    for (const face of ['quick', 'pro', 'festive'] as const) {
        const dot = make('button', 'kasp-play-dot');
        dot.setAttribute('type', 'button');
        dots.append(dot);
        dotOf[face] = dot;
    }

    let chosen: Face = 'quick';
    let offered: readonly Face[] = ['quick'];
    let now: KaspPlayState | null = null;
    let drawn = '';
    let notchAt = -Infinity;

    // too low a rank: the face is there, grey, and says the rank it needs
    const tooLow = (state: KaspPlayState): boolean => state.pro !== null && state.rank < state.pro.rank;

    // Asks the game what there is; a choice that is gone is given up.
    function ask(): void {
        now = play?.state() ?? null;
        const faces: Face[] = ['quick'];
        if (now !== null && now.pro !== null && !now.inGroup) faces.push('pro');
        if (now !== null && now.festive !== null) faces.push('festive');
        offered = faces;
        if (!faces.includes(chosen)) chosen = 'quick';
        const on = (mode: string): boolean => now !== null && !now.inGroup && now.modesOff !== null && !now.modesOff.includes(mode);
        modes?.extra(on('DM_ONLY') ? (now?.deathmatchIcon ?? null) : null, on('JGR_ONLY'));
    }

    const amount = (name: string, icon: string, value: number): HTMLElement => {
        const made = make('span', name);
        made.innerHTML = icon;
        // 105 000, as the game writes it
        made.append(String(value).replace(/\B(?=(\d{3})+$)/g, '\u00a0'));
        return made;
    };
    function timeLeft(end: number, words: (typeof WORDS)[KaspLanguageCode]): string {
        const minutes = Math.floor((end - Date.now()) / MINUTE);
        if (minutes < 1) return '';
        const days = Math.floor(minutes / 1440);
        const hours = Math.floor((minutes % 1440) / 60);
        if (days > 0) return `${days} ${words.day}${hours > 0 ? ` ${hours} ${words.hour}` : ''}`;
        return hours > 0 ? `${hours} ${words.hour} ${minutes % 60} ${words.minute}` : `${minutes} ${words.minute}`;
    }
    const paint = (picture: HTMLElement, address: string | null): void => {
        picture.style.backgroundImage = address === null ? '' : `url(${JSON.stringify(address)})`;
    };

    // Puts it on the page; nothing is written when nothing has changed.
    function draw(): void {
        const words = WORDS[window.__kaspPage?.language() ?? 'EN'];
        const left = now?.festive?.end == null ? '' : timeLeft(now.festive.end, words);
        const key = JSON.stringify([chosen, offered, now, left, words.quick]);
        if (key === drawn) return;
        drawn = key;
        document.documentElement.setAttribute(MARK, String(offered.indexOf(chosen)));
        layer.dataset.face = chosen;
        const names: Record<Face, string> = { quick: words.quick, pro: words.pro, festive: now?.festive?.name || words.festive };
        const locked = now !== null && tooLow(now);
        layer.toggleAttribute('data-locked', chosen === 'pro' && locked);
        press.setAttribute('aria-label', names[chosen]);
        dots.hidden = offered.length < 2;
        for (const face of ['quick', 'pro', 'festive'] as const) {
            const dot = dotOf[face];
            dot.hidden = !offered.includes(face);
            dot.setAttribute('aria-label', names[face]);
            dot.setAttribute('aria-pressed', String(face === chosen));
        }

        pro.card.hidden = !offered.includes('pro');
        if (now !== null && now.pro !== null) {
            const { crystals, xp, picture, rank, rankPicture } = now.pro;
            paint(pro.picture, picture);
            pro.title.textContent = names.pro;
            pro.card.toggleAttribute('data-locked', locked);
            pro.line.replaceChildren();
            if (locked) {
                pro.line.append(words.rank, ' ');
                if (rankPicture === null) pro.line.append(String(rank));
                else {
                    const badge = document.createElement('img');
                    badge.src = rankPicture;
                    badge.alt = String(rank);
                    pro.line.append(badge);
                }
            } else if (crystals !== null && xp !== null) {
                pro.line.append(amount('kasp-play-crystals', CRYSTAL, crystals), amount('kasp-play-xp', XP, xp));
            }
            // both used up: grey numbers, as on the game's tile; the click still works there
            pro.line.toggleAttribute('data-used', crystals === 0 && xp === 0);
        }
        festive.card.hidden = !offered.includes('festive');
        if (now !== null && now.festive !== null) {
            paint(festive.picture, now.festive.picture);
            festive.title.textContent = names.festive;
            festive.line.textContent = left;
        }
    }
    function refresh(): void {
        if (play?.ready !== true) return;
        ask();
        draw();
    }
    function turnTo(face: Face): void {
        chosen = face;
        refresh();
    }

    box.onElement(press, 'click', () => {
        const shown = chosen;
        refresh();
        // it has just gone: PLAY shows Quick battle now, and the player has not asked for that
        if (chosen !== shown) return;
        if (shown === 'quick') modes.quick();
        else if (now === null || (shown === 'pro' && tooLow(now))) return;
        // (false: the game would not after all; it is asked again, and the face goes if it is gone)
        else if (!(shown === 'pro' ? play.openPro() : modes.festive(festive.title.textContent ?? ''))) refresh();
    });
    for (const face of ['quick', 'pro', 'festive'] as const) box.onElement(dotOf[face], 'click', () => turnTo(face));
    box.onElement(layer, 'wheel', (event) => {
        if (event.ctrlKey) return;
        event.preventDefault();
        event.stopPropagation();
        if (event.deltaY === 0 || Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.timeStamp - notchAt < NOTCH_MS) return;
        ask();
        const next = offered[offered.indexOf(chosen) + Math.sign(event.deltaY)];
        if (next !== undefined) {
            notchAt = event.timeStamp;
            chosen = next;
        }
        draw();
    }, { passive: false });
    box.onElement(layer, 'pointerenter', refresh);
    box.onElement(layer, 'animationstart', (event) => {
        if (event.animationName === SEEN) refresh();
    });

    box.onOff(() => {
        play.changed = null;
        document.documentElement.removeAttribute(MARK);
        layer.remove();
        modes.extra(null, false);
    });
    // The hook is in this game build: said as the game's code starts, long before the lobby, so PLAY never shows without its faces first.
    const start = (): void => {
        if (play.ready) document.documentElement.setAttribute(MARK, '0');
    };
    play.changed = box.guard(start);
    start();
    const add = (): void => document.body.append(layer);
    if (document.body !== null) add();
    else box.listen(document, 'DOMContentLoaded', add, { once: true });
});
