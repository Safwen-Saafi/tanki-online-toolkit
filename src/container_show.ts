// The rewards of the opened containers, one after the other out of the 3D box (build-plan 47d): when each one comes, its number and the
// button over the scene, and the cards at the end. No reward has its name written (owner 2026-12-20). The 3D of it is src/containers_3d_show.ts; containers_3d_loader.ts runs both.
// The order and the waits are the game's own show's (main.3c2ed6ee.js): the lowest rarity first; the glow in the reward's colour comes
// first and the reward only after the rarity's wait; Skip plays it 4 times faster, and Continue then goes to the summary.
// Nothing here talks to the game or its server: it shows the list it is given.
import { CARD_EFFECT_KEY, cardEffectOf, cardEffects, isValuable } from './card_effects';
import type { CardEffects, ValuableCard } from './card_effects';
import type { KaspBox } from './modules/core/box';

export const RANKS = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY', 'EXOTIC'] as const;
export type Rank = (typeof RANKS)[number];
const isRank = (word: string): word is Rank => (RANKS as readonly string[]).includes(word);

// the game's wait before the reward of each rarity (s)
const WAIT_S: Readonly<Record<Rank, number>> = { COMMON: 0, UNCOMMON: 0, RARE: 0.5, EPIC: 2, LEGENDARY: 3, EXOTIC: 4 };
const LID_S = 0.7; // the lid opens first
const GLOW_S = 0.3;
const RISE_S = 0.55;
const HOLD_S = 1;
const LAST_HOLD_S = 1.6;
const AWAY_S = 0.3;
const SKIP = 4;

// What the 3D draws now. charge: the glow before the reward, 0 to 1. rise: the reward out of the box, 0 to 1. away: it leaves, 0 to 1.
export interface ShowStep {
    readonly picture: HTMLCanvasElement | null;
    // how much of the square picture's height the reward itself fills, 0 to 1: its number goes right under it
    readonly tall: number;
    readonly rank: Rank;
    readonly charge: number;
    readonly rise: number;
    readonly away: number;
}

// the most containers the game opens at once, Common and Epic (containers-3d-research.md)
const PRETEND_CONTAINERS = 15;

// A made-up opening of 15 containers: one reward each, drawn with the odds the game shows; all the same odds when it shows none.
export function pretendRewards(possible: readonly KaspReward[], random: () => number): KaspReward[] {
    const known = possible.some(({ chance }) => chance > 0);
    const odds = possible.map(({ chance }) => (known ? chance : 1));
    const all = odds.reduce((sum, chance) => sum + chance, 0);
    return Array.from({ length: possible.length === 0 ? 0 : PRETEND_CONTAINERS }, () => {
        let left = random() * all;
        const at = odds.findIndex((chance) => (left -= chance) < 0);
        return possible[at === -1 ? possible.length - 1 : at];
    }).filter((reward) => reward !== undefined);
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

// The show's clock: which reward is on, and where it stands. ready: its picture is there (the glow waits for it).
export function showClock(ranks: readonly Rank[]): {
    readonly step: (dt: number, ready: (index: number) => boolean) => { readonly index: number; readonly charge: number; readonly rise: number; readonly away: number } | 'lid' | 'summary';
} {
    let index = 0;
    let time = -LID_S;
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
    EN: { skip: 'Skip', next: 'Continue', pretend: 'Test show: nothing was opened, no key was used' },
    RU: { skip: 'Пропустить', next: 'Продолжить', pretend: 'Пробный показ: ничего не открыто, ключ не потрачен' },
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

interface Picture {
    readonly canvas: HTMLCanvasElement;
    readonly tall: number;
}

// The reward's picture on a canvas of one size; null when it cannot be loaded (the reward then comes with its number only).
function loadPicture(address: string): Promise<Picture | null> {
    return new Promise((done) => {
        const image = new Image();
        // the game's picture server lets other pages use its pictures, and the 3D needs that asked for
        image.crossOrigin = 'anonymous';
        image.onerror = () => done(null);
        image.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = PICTURE_PX;
            // a drawing without a size of its own fills the square
            const [w, h] = [image.naturalWidth || PICTURE_PX, image.naturalHeight || PICTURE_PX];
            const scale = PICTURE_PX / Math.max(w, h);
            canvas.getContext('2d')?.drawImage(image, (PICTURE_PX - w * scale) / 2, (PICTURE_PX - h * scale) / 2, w * scale, h * scale);
            done({ canvas, tall: (h * scale) / PICTURE_PX });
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

export interface ContainerShow {
    readonly on: () => boolean;
    // host: the box the text and the buttons go in. over: called when the player leaves the summary.
    readonly start: (host: Element, rewards: readonly KaspReward[], over: () => void) => void;
    readonly stop: () => void;
    readonly step: (dt: number) => ShowStep | null;
    // puts the reward's number this far down the page (px)
    readonly place: (down: number) => void;
}

export function containerShow(feature: KaspBox): ContainerShow {
    interface Running {
        readonly rewards: readonly { readonly reward: KaspReward; readonly rank: Rank }[];
        readonly pictures: (Picture | null | undefined)[]; // undefined: still loading
        readonly clock: ReturnType<typeof showClock>;
        readonly layer: HTMLElement;
        readonly label: HTMLElement;
        readonly button: HTMLElement;
        readonly effects: CardEffects | null; // round the Legendary and Exotic cards at the end
        readonly over: () => void;
        speed: number;
        shown: number; // the reward whose number the label shows, -1 none
        summary: boolean;
    }
    let running: Running | null = null;
    const texts = (): (typeof TEXTS)[KaspLanguageCode] => TEXTS[window.__kaspPage?.language() ?? 'EN'];

    function stop(): void {
        running?.effects?.free();
        running?.layer.remove();
        running = null;
    }

    function summarise(show: Running): void {
        show.summary = true;
        show.label.remove();
        show.button.textContent = texts().next;
        const cards = element('div', 'kasp-cns-cards');
        // in the order they came, as the game has them, and they come in that order too
        const delays = cardDelays(show.rewards.map(({ rank }) => rank));
        const best: ValuableCard[] = [];
        let nth = 0;
        for (const row of cardRows(show.rewards)) {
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
        show.layer.insertBefore(cards, show.button);
        show.effects?.stand(cards, best);
    }

    // Skip, then Continue to the summary, then Continue out of it
    function press(): void {
        if (running === null) return;
        if (running.summary) {
            const { over } = running;
            stop();
            over();
        } else if (running.speed === 1) {
            running.speed = SKIP;
            running.button.textContent = texts().next;
        } else summarise(running);
    }

    return {
        on: () => running !== null,
        start(host, given, over) {
            stop();
            const rewards = given
                .flatMap((reward) => (isRank(reward.rank) ? [{ reward, rank: reward.rank }] : []))
                .sort((a, b) => RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank));
            const layer = element('div', 'kasp-cn-show');
            const label = element('div', 'kasp-cns-label');
            const button = element('button', 'kasp-cns-button', texts().skip);
            feature.onElement(button, 'click', press);
            layer.append(element('div', 'kasp-cns-note', texts().pretend), label, button);
            host.append(layer);
            const pictures: (Picture | null | undefined)[] = rewards.map(() => undefined);
            const effects = rewards.some(({ rank }) => isValuable(rank)) ? cardEffects(cardEffectOf(window.__kaspPage?.choice(CARD_EFFECT_KEY) ?? null)) : null;
            running = { rewards, pictures, clock: showClock(rewards.map(({ rank }) => rank)), layer, label, button, effects, over, speed: 1, shown: -1, summary: false };
            rewards.forEach(({ reward }, i) => void loadPicture(reward.picture).then((picture) => (pictures[i] = picture)));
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
                return best === undefined ? null : { picture: null, tall: 1, rank: best.rank, charge: 1, rise: 0, away: 0 };
            }
            const now = show.rewards[at.index];
            if (now === undefined) return null;
            const shown = at.rise > 0.5 && at.away === 0 ? at.index : -1;
            if (shown !== show.shown) {
                show.shown = shown;
                show.label.classList.toggle('kasp-cns-on', shown !== -1);
                if (shown !== -1) show.label.replaceChildren(numberOf(now.reward));
            }
            const picture = show.pictures[at.index] ?? null;
            return { picture: picture?.canvas ?? null, tall: picture?.tall ?? 1, rank: now.rank, charge: at.charge, rise: at.rise, away: at.away };
        },
    };
}
