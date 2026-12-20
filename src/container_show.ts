// The rewards of an opened container, one after the other out of the 3D box (build-plan 47d): when each one comes, the text and the
// buttons over the scene, and the summary at the end. The 3D of it is src/containers_3d_show.ts; containers_3d_loader.ts runs both.
// The order and the waits are the game's own show's (main.3c2ed6ee.js): the lowest rarity first; the glow in the reward's colour comes
// first and the reward only after the rarity's wait; Skip plays it 4 times faster, and Continue then goes to the summary.
// Nothing here talks to the game or its server: it shows the list it is given.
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
    readonly rank: Rank;
    readonly charge: number;
    readonly rise: number;
    readonly away: number;
}

// A made-up opening: one random reward of every rarity this container can give.
export function pretendRewards(possible: readonly KaspReward[], random: () => number): KaspReward[] {
    return RANKS.flatMap((rank) => {
        const some = possible.filter((reward) => reward.rank === rank);
        const one = some[Math.floor(random() * some.length)];
        return one === undefined ? [] : [one];
    });
}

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

// The reward's picture on a canvas of one size; null when it cannot be loaded (the reward then comes with its name only).
function loadPicture(address: string): Promise<HTMLCanvasElement | null> {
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

const countText = (count: number): string => (count > 1 ? `×${count.toLocaleString('en-US').replace(/,/g, ' ')}` : '');

export interface ContainerShow {
    readonly on: () => boolean;
    // host: the box the text and the buttons go in. over: called when the player leaves the summary.
    readonly start: (host: Element, rewards: readonly KaspReward[], over: () => void) => void;
    readonly stop: () => void;
    readonly step: (dt: number) => ShowStep | null;
}

export function containerShow(feature: KaspBox): ContainerShow {
    interface Running {
        readonly rewards: readonly { readonly reward: KaspReward; readonly rank: Rank }[];
        readonly pictures: (HTMLCanvasElement | null | undefined)[]; // undefined: still loading
        readonly clock: ReturnType<typeof showClock>;
        readonly layer: HTMLElement;
        readonly label: HTMLElement;
        readonly button: HTMLElement;
        readonly over: () => void;
        speed: number;
        shown: number; // the reward the label names, -1 none
        summary: boolean;
    }
    let running: Running | null = null;
    const texts = (): (typeof TEXTS)[KaspLanguageCode] => TEXTS[window.__kaspPage?.language() ?? 'EN'];

    function stop(): void {
        running?.layer.remove();
        running = null;
    }

    function summarise(show: Running): void {
        show.summary = true;
        show.label.remove();
        show.button.textContent = texts().next;
        const grid = element('div', 'kasp-cns-grid');
        // the best one first, as it is what the player looks for
        for (const { reward, rank } of [...show.rewards].reverse()) {
            const tile = element('div', 'kasp-cns-tile');
            tile.dataset['rank'] = rank;
            const picture = element('div', 'kasp-cns-picture');
            picture.style.setProperty('background-image', `url("${reward.picture}")`);
            tile.append(picture, element('span', 'kasp-cns-count', countText(reward.count)), element('span', 'kasp-cns-name', reward.name));
            grid.append(tile);
        }
        show.layer.insertBefore(grid, show.button);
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
            const pictures: (HTMLCanvasElement | null | undefined)[] = rewards.map(() => undefined);
            running = { rewards, pictures, clock: showClock(rewards.map(({ rank }) => rank)), layer, label, button, over, speed: 1, shown: -1, summary: false };
            rewards.forEach(({ reward }, i) => void loadPicture(reward.picture).then((picture) => (pictures[i] = picture)));
        },
        stop,
        step(dt) {
            if (running === null) return null;
            const show = running;
            const at = show.summary ? 'summary' : show.clock.step(dt * show.speed, (i) => show.pictures[i] !== undefined);
            if (at === 'lid') return null;
            if (at === 'summary') {
                if (!show.summary) summarise(show);
                const best = show.rewards[show.rewards.length - 1];
                return best === undefined ? null : { picture: null, rank: best.rank, charge: 1, rise: 0, away: 0 };
            }
            const now = show.rewards[at.index];
            if (now === undefined) return null;
            const named = at.rise > 0.5 && at.away === 0 ? at.index : -1;
            if (named !== show.shown) {
                show.shown = named;
                show.label.dataset['rank'] = now.rank;
                show.label.classList.toggle('kasp-cns-on', named !== -1);
                if (named !== -1) show.label.replaceChildren(element('span', 'kasp-cns-title', now.reward.name), element('span', 'kasp-cns-number', countText(now.reward.count)));
            }
            return { picture: show.pictures[at.index] ?? null, rank: now.rank, charge: at.charge, rise: at.rise, away: at.away };
        },
    };
}
