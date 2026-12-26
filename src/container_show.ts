// The rewards of the opened containers, one after the other out of the 3D box (build-plan 47d): when each one comes, its number and the
// button over the scene, and the cards at the end. No reward has its name written (owner 2026-12-20). The 3D of it is src/containers_3d_show.ts; containers_3d_loader.ts runs both.
// The order and the waits are the game's own show's (main.3c2ed6ee.js): the lowest rarity first; the glow in the reward's colour comes
// first and the reward only after the rarity's wait; Skip plays it 4 times faster, and Continue then goes to the summary, where Open more
// starts the whole opening again while keys are left. Space is the one button and Enter Open more, the game's own keys.
// Nothing here talks to the game or its server: it shows the list it is given (the server's rewards, containers_3d_loader.ts).
import { CARD_EFFECT_KEY, cardEffectOf, cardEffects, isValuable } from './card_effects';
import type { CardEffects, ValuableCard } from './card_effects';
import { JOIN_CARDS_KEY } from './container_kinds';
import type { ContainerSounds } from './container_sounds';
import type { ContainerKind } from './container_kinds';
import type { KaspBox } from './modules/core/box';

export const RANKS = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY', 'EXOTIC'] as const;
export type Rank = (typeof RANKS)[number];
const isRank = (word: string): word is Rank => (RANKS as readonly string[]).includes(word);

// the game's wait before the reward of each rarity (s)
const WAIT_S: Readonly<Record<Rank, number>> = { COMMON: 0, UNCOMMON: 0, RARE: 0.5, EPIC: 2, LEGENDARY: 3, EXOTIC: 4 };
const GLOW_S = 0.3;
const RISE_S = 0.55;
const HOLD_S = 1;
const LAST_HOLD_S = 1.6;
const AWAY_S = 0.3;
const SKIP = 4;

// What the 3D draws now. charge: the glow before the reward, 0 to 1. rise: the reward out of the box, 0 to 1. away: it leaves, 0 to 1.
export interface ShowStep {
    // the reward cut to what is drawn of it and fitted into the square, so every reward stands in the same box (owner 2026-12-20)
    readonly picture: HTMLCanvasElement | null;
    readonly rank: Rank;
    readonly charge: number;
    readonly rise: number;
    readonly away: number;
}

// the most containers the game opens at once, Common and Epic (containers-3d-research.md)
const MOST_AT_ONCE = 15;

// How many containers one opening takes, as the game's own sum (Tsn in main.3c2ed6ee.js): Common and Epic the keys but at most 15, Rare
// all the keys, Legendary always 1; none without keys.
export function openAmount(kind: ContainerKind, keys: number): number {
    if (keys <= 0) return 0;
    if (kind === 'rare') return keys;
    if (kind === 'legendary') return 1;
    return Math.min(keys, MOST_AT_ONCE);
}

// The rows of the cards at the end, as the game's own (ReceivedRewardsComponentStyle in main.3c2ed6ee.js): the first one is the longest,
// each next one a card shorter.
export function cardRows<T>(cards: readonly T[]): T[][] {
    const rows: T[][] = [];
    let long = cards.length < 5 ? cards.length : cards.length < 21 ? 1 + Math.floor(cards.length / 2) : 11;
    for (let at = 0; at < cards.length; long = Math.max(long - 1, 1)) {
        rows.push(cards.slice(at, at + long));
        at += long;
    }
    return rows;
}

// the game's colours of the number on a card, by what the reward is; white for anything else
const NUMBER_COLOURS: Readonly<Record<string, string>> = {
    crystals: '#00d4ff',
    rubies: '#ff6666',
    coins: '#ffcc00',
    double_armor: '#eadc99',
    nitro: '#ffee00',
    double_power: '#ffbfd5',
    mine: '#00c11e',
    first_aid: '#86e3bd',
};

// The cards at the end with the same rewards joined on one card with their total (owner 2026-12-22): crystals, rubies, coins and
// supplies by their type whatever the pack, anything else by its name; never two rarities on one card (the game gives packs of one
// thing at different rarities). A joined card stands where the first of its rewards stood and has that one's picture.
export function joinRewards<T extends { readonly reward: KaspReward; readonly rank: Rank }>(cards: readonly T[]): T[] {
    const joined = new Map<string, T>();
    for (const card of cards) {
        const { reward, rank } = card;
        const counted = Object.prototype.hasOwnProperty.call(NUMBER_COLOURS, reward.type);
        const key = `${rank} ${reward.type} ${counted ? '' : reward.name}`;
        const first = joined.get(key);
        joined.set(key, first === undefined ? card : { ...first, reward: { ...first.reward, count: first.reward.count + reward.count } });
    }
    return [...joined.values()];
}

// The show's clock: which reward is on, and where it stands. lidS: the lid opens first, for this long. ready: its picture is there (the glow
// waits for it).
export function showClock(ranks: readonly Rank[], lidS: number): {
    readonly step: (dt: number, ready: (index: number) => boolean) => { readonly index: number; readonly charge: number; readonly rise: number; readonly away: number } | 'lid' | 'summary';
} {
    let index = 0;
    let time = -lidS;
    const part = (from: number, long: number): number => Math.max(0, Math.min(1, (time - from) / long));
    return {
        step(dt, ready) {
            const rank = ranks[index];
            if (rank === undefined) return 'summary';
            const glow = GLOW_S + WAIT_S[rank];
            time += dt;
            if (time > glow && !ready(index)) time = glow;
            const gone = glow + RISE_S + (index === ranks.length - 1 ? LAST_HOLD_S : HOLD_S);
            if (time >= gone + AWAY_S) {
                index++;
                time = 0;
                return this.step(0, ready);
            }
            return time < 0 ? 'lid' : { index, charge: part(0, glow), rise: part(glow, RISE_S), away: part(gone, AWAY_S) };
        },
    };
}

const TEXTS = {
    EN: { skip: 'Skip', next: 'Continue', more: 'Open more', space: 'Space', enter: 'Enter' },
    RU: { skip: 'Пропустить', next: 'Продолжить', more: 'Открыть ещё', space: 'Пробел', enter: 'Enter' },
} as const;

const PICTURE_PX = 512;
// the cards at the end: this long after each other, and all of them within this time
const CARD_MS = 60;
const CARDS_MS = 500;
// then, after a breath, the Legendary and Exotic ones, each with a hit of its own
const BREATH_MS = 250;
const BEST_MS = 420;
const BESTS_MS = 1700;

// When each card at the end comes (ms). ranks: in the order they came, the best last.
export function cardDelays(ranks: readonly Rank[]): number[] {
    const best = ranks.filter(isValuable).length;
    const plain = ranks.length - best;
    const apart = Math.min(CARD_MS, CARDS_MS / Math.max(plain, 1));
    const bestApart = Math.min(BEST_MS, BESTS_MS / Math.max(best, 1));
    const bestFrom = plain === 0 ? 0 : plain * apart + BREATH_MS;
    return ranks.map((_, i) => Math.round(i < plain ? i * apart : bestFrom + (i - plain) * bestApart));
}

type Picture = HTMLCanvasElement;

// One opening's rewards in the show's order, the lowest rarity first, each with its picture (undefined: still loading, null: none).
// ready: every picture is there or has failed; the lid waits for it (containers_3d_loader.ts).
export interface LoadedRewards {
    readonly rewards: readonly { readonly reward: KaspReward; readonly rank: Rank }[];
    readonly pictures: readonly (Picture | null | undefined)[];
    readonly ready: Promise<unknown>;
}
export function loadRewards(given: readonly KaspReward[]): LoadedRewards {
    const rewards = given
        .flatMap((reward) => (isRank(reward.rank) ? [{ reward, rank: reward.rank }] : []))
        .sort((a, b) => RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank));
    const pictures: (Picture | null | undefined)[] = rewards.map(() => undefined);
    // the same picture once, however many rewards have it
    const loading = new Map<string, Promise<Picture | null>>();
    const ready = Promise.all(
        rewards.map(async ({ reward }, i) => {
            const one = loading.get(reward.picture) ?? loadPicture(reward.picture);
            loading.set(reward.picture, one);
            pictures[i] = await one;
        }),
    );
    return { rewards, pictures, ready };
}

const SEEN_ALPHA = 16; // a pixel less covered than this (of 255) is the picture's empty border
// What is drawn of a picture: the smallest box round its pixels that are not see-through (alpha of width x height pixels, 4 values
// each); null when nothing is.
export function drawnBox(pixels: ArrayLike<number>, width: number, height: number): { x: number; y: number; width: number; height: number } | null {
    let [left, top, right, bottom] = [width, height, -1, -1];
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if ((pixels[(y * width + x) * 4 + 3] ?? 0) < SEEN_ALPHA) continue;
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
        }
    }
    return right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

// The reward's picture on a square canvas of one size, its empty border cut away and what is drawn fitted in the middle, so every
// reward looks the same size, whatever border its file has; null when it cannot be loaded (the reward then comes with its number only).
function loadPicture(address: string): Promise<Picture | null> {
    return new Promise((done) => {
        const image = new Image();
        // the game's picture server lets other pages use its pictures, and the 3D needs that asked for (so are its pixels readable)
        image.crossOrigin = 'anonymous';
        image.onerror = () => done(null);
        image.onload = () => {
            // a drawing without a size of its own fills the square
            const [w, h] = [image.naturalWidth || PICTURE_PX, image.naturalHeight || PICTURE_PX];
            const scale = PICTURE_PX / Math.max(w, h);
            const whole = document.createElement('canvas');
            whole.width = Math.max(1, Math.round(w * scale));
            whole.height = Math.max(1, Math.round(h * scale));
            const g = whole.getContext('2d', { willReadFrequently: true });
            g?.drawImage(image, 0, 0, whole.width, whole.height);
            let drawn: ReturnType<typeof drawnBox> = null;
            try {
                drawn = g === null ? null : drawnBox(g.getImageData(0, 0, whole.width, whole.height).data, whole.width, whole.height);
            } catch {
                drawn = null; // unreadable pixels: the whole picture
            }
            const cut = drawn ?? { x: 0, y: 0, width: whole.width, height: whole.height };
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = PICTURE_PX;
            const fit = PICTURE_PX / Math.max(cut.width, cut.height);
            const [cw, ch] = [cut.width * fit, cut.height * fit];
            canvas.getContext('2d')?.drawImage(whole, cut.x, cut.y, cut.width, cut.height, (PICTURE_PX - cw) / 2, (PICTURE_PX - ch) / 2, cw, ch);
            done(canvas);
        };
        image.src = address;
    });
}

function element(kind: string, className: string, text = ''): HTMLElement {
    const made = document.createElement(kind);
    made.className = className;
    made.textContent = text;
    return made;
}

// the number as our chips write it, in the game's colour; empty for a single thing, as on the game's cards
function numberOf({ count, type }: KaspReward): HTMLElement {
    const made = element('span', 'kasp-cns-number', count > 1 ? `×${count.toLocaleString('en-US').replace(/,/g, ' ')}` : '');
    made.style.setProperty('color', NUMBER_COLOURS[type] ?? '#fff');
    return made;
}

// What the show's buttons do. over: the player leaves the summary. more: asked when the summary comes, Open more or null when no keys of
// the kind are left (the server lowers the count with its answer). skip: false for Legendary, which the game plays without a Skip button.
export interface ShowEnds {
    // how long the lid takes to open (s): the first reward waits for it
    readonly lidS: number;
    readonly over: () => void;
    readonly more: () => (() => void) | null;
    readonly skip: boolean;
}

export interface ContainerShow {
    readonly on: () => boolean;
    // host: the box the text and the buttons go in
    readonly start: (host: Element, loaded: LoadedRewards, ends: ShowEnds) => void;
    // the game's keys of its show: Space is its one button (Skip, Continue, Continue), Enter (and the numpad's) Open more; true when used
    readonly key: (code: string) => boolean;
    readonly stop: () => void;
    readonly step: (dt: number) => ShowStep | null;
    // puts the reward's number this far down the page (px)
    readonly place: (down: number) => void;
}

// sounds: the reward sound as each reward starts to rise, and Skip's speed (container_sounds.ts; the lid's too, containers_3d_loader.ts)
export function containerShow(feature: KaspBox, sounds: Pick<ContainerSounds, 'reward' | 'speed'>): ContainerShow {
    interface Running {
        readonly rewards: LoadedRewards['rewards'];
        readonly pictures: LoadedRewards['pictures'];
        readonly clock: ReturnType<typeof showClock>;
        readonly layer: HTMLElement;
        readonly label: HTMLElement;
        readonly buttons: HTMLElement;
        readonly button: HTMLElement;
        readonly words: HTMLElement; // the button's own text, beside its key
        readonly effects: CardEffects | null; // round the Legendary and Exotic cards at the end
        readonly ends: ShowEnds;
        more: (() => void) | null; // Open more, from the summary on
        speed: number;
        shown: number; // the reward whose number the label shows, -1 none
        risen: number; // the last reward whose sound was played, -1 none
        summary: boolean;
    }
    let running: Running | null = null;
    const texts = (): (typeof TEXTS)[KaspLanguageCode] => TEXTS[window.__kaspPage?.language() ?? 'EN'];

    function stop(): void {
        running?.effects?.free();
        running?.layer.remove();
        running = null;
    }

    // a button with the name of its key in a small box, as the game's buttons have it
    function keyButton(words: string, key: string, onClick: () => void): { readonly button: HTMLElement; readonly words: HTMLElement } {
        const button = element('button', 'kasp-cns-button');
        const text = element('span', '', words);
        button.append(element('span', 'kasp-cns-key', key), text);
        feature.onElement(button, 'click', onClick);
        return { button, words: text };
    }

    function openMore(): void {
        const more = running?.more;
        if (!running?.summary || more === undefined || more === null) return;
        stop();
        more();
    }

    function summarise(show: Running): void {
        show.summary = true;
        show.label.remove();
        show.words.textContent = texts().next;
        show.button.hidden = false;
        show.more = show.ends.more();
        if (show.more !== null) show.buttons.prepend(keyButton(texts().more, texts().enter, openMore).button);
        const cards = element('div', 'kasp-cns-cards');
        const shown = (window.__kaspPage?.isOn(JOIN_CARDS_KEY) ?? true) ? joinRewards(show.rewards) : show.rewards;
        // in the order they came, as the game has them, and they come in that order too
        const delays = cardDelays(shown.map(({ rank }) => rank));
        const best: ValuableCard[] = [];
        let nth = 0;
        for (const row of cardRows(shown)) {
            const line = element('div', 'kasp-cns-row');
            for (const { reward, rank } of row) {
                const card = element('div', 'kasp-cns-card');
                card.dataset['rank'] = rank;
                const delay = delays[nth++] ?? 0;
                card.style.setProperty('animation-delay', `${delay}ms`);
                if (isValuable(rank)) best.push({ card, rank, delay });
                const picture = element('div', 'kasp-cns-picture');
                picture.style.setProperty('background-image', `url("${reward.picture}")`);
                card.append(picture, numberOf(reward));
                line.append(card);
            }
            cards.append(line);
        }
        show.layer.insertBefore(cards, show.buttons);
        show.effects?.stand(cards, best);
    }

    // Skip, then Continue to the summary, then Continue out of it
    function press(): void {
        if (running === null) return;
        if (running.summary) {
            const { over } = running.ends;
            stop();
            over();
        } else if (!running.ends.skip) return;
        else if (running.speed === 1) {
            running.speed = SKIP;
            sounds.speed(SKIP);
            running.words.textContent = texts().next;
        } else summarise(running);
    }

    return {
        on: () => running !== null,
        key(code) {
            if (running === null) return false;
            if (code === 'Space') press();
            else if (code === 'Enter' || code === 'NumpadEnter') openMore();
            else return false;
            return true;
        },
        start(host, { rewards, pictures }, ends) {
            stop();
            const layer = element('div', 'kasp-cn-show');
            const label = element('div', 'kasp-cns-label');
            const { button, words } = keyButton(texts().skip, texts().space, press);
            // Legendary has no Skip: the button comes only with the summary
            button.hidden = !ends.skip;
            const buttons = element('div', 'kasp-cns-buttons');
            buttons.append(button);
            layer.append(label, buttons);
            host.append(layer);
            const effects = rewards.some(({ rank }) => isValuable(rank)) ? cardEffects(cardEffectOf(window.__kaspPage?.choice(CARD_EFFECT_KEY) ?? null)) : null;
            running = { rewards, pictures, clock: showClock(rewards.map(({ rank }) => rank), ends.lidS), layer, label, buttons, button, words, effects, ends, more: null, speed: 1, shown: -1, risen: -1, summary: false };
        },
        stop,
        place(down) {
            running?.label.style.setProperty('translate', `-50% ${down.toFixed(1)}px`);
        },
        step(dt) {
            if (running === null) return null;
            const show = running;
            const at = show.summary ? 'summary' : show.clock.step(dt * show.speed, (i) => show.pictures[i] !== undefined);
            if (at === 'lid') return null;
            if (at === 'summary') {
                if (!show.summary) summarise(show);
                show.effects?.draw();
                const best = show.rewards[show.rewards.length - 1];
                return best === undefined ? null : { picture: null, rank: best.rank, charge: 1, rise: 0, away: 0 };
            }
            const now = show.rewards[at.index];
            if (now === undefined) return null;
            // the reward sound comes with the reward, after its rarity's wait: the game's, or Legendary's and Exotic's own
            if (at.rise > 0 && show.risen !== at.index) {
                show.risen = at.index;
                sounds.reward(now.rank);
            }
            const shown = at.rise > 0.5 && at.away === 0 ? at.index : -1;
            if (shown !== show.shown) {
                show.shown = shown;
                show.label.classList.toggle('kasp-cns-on', shown !== -1);
                if (shown !== -1) show.label.replaceChildren(numberOf(now.reward));
            }
            const picture = show.pictures[at.index] ?? null;
            return { picture: picture ?? null, rank: now.rank, charge: at.charge, rise: at.rise, away: at.away };
        },
    };
}
