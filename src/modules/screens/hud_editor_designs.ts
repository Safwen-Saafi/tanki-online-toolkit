// The designs on the battle screen editor's page (build-plan 52f; the owner's wish, 2026-12-29): how the lock mark and Magnum's angle and power
// look in the design picked, on the photo and as the small samples on the card (hud_editor_card.ts), and the card's block to pick one: Striker
// (with Scorpion), Gauss and Juggernaut each have a lock mark of their own. The shapes are the battle's own (src/hud_designs.ts), each drawn as a mask over
// its colour, so a new colour needs no new drawing. The angle, the power and how far the ring is filled are samples.
import { element } from '../../dom';
import { designsOf } from '../../hud_choices';
import type { HudChoices, HudPartName } from '../../hud_choices';
import { GAME_GAUGES, LOCK_DESIGNS, LOCK_GLOW, LOCK_SIDE, MAGNUM_DESIGNS } from '../../hud_designs';
import type { HudArc, HudGauges, HudNumber, HudStrokes } from '../../hud_designs';
import type { KaspBox } from '../core/box';
import { tint } from './hud_editor_drawings';
import { TEXT } from './hud_editor_texts';

// flat shapes in a box of these pixels (left, top, width, height), as a mask that fills an element
function mask(box: readonly number[], shapes: string): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}">${shapes}</svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}") center / 100% 100% no-repeat`;
}

function markMask(strokes: HudStrokes): string {
    const lines = strokes.map(([path, wide]) => `<path d="${path}" ${wide === 0 ? '' : `fill="none" stroke="#000" stroke-width="${wide}"`}/>`).join('');
    const from = -LOCK_SIDE / 2;
    const glow = `<filter id="g" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="${LOCK_GLOW.far}"/></filter><g filter="url(#g)" opacity="${LOCK_GLOW.solid}">${lines}</g>`;
    return mask([from, from, LOCK_SIDE, LOCK_SIDE], glow + lines);
}

// A piece of an arc, between two shares of its way, as the game builds it: straight from one of its steps to the next.
function pieceOf({ x, y, inner, outer, from, to, steps }: HudArc, first: number, last: number): string {
    const corner = (radius: number, step: number): readonly [number, number] => {
        const turn = from + ((to - from) * step) / steps;
        return [x - radius * Math.sin(turn), y + radius * Math.cos(turn)];
    };
    const at = (radius: number, share: number): string => {
        const step = Math.min(steps - 1, Math.floor(share * steps));
        const [a, b] = [corner(radius, step), corner(radius, step + 1)];
        return [0, 1].map((i) => ((a[i] ?? 0) + ((b[i] ?? 0) - (a[i] ?? 0)) * (share * steps - step)).toFixed(2)).join(' ');
    };
    const between = Array.from({ length: steps - 1 }, (_, i) => (i + 1) / steps).filter((share) => share > first && share < last);
    const shares = [first, ...between, last];
    return `<path d="M${[...shares.map((share) => at(outer, share)), ...shares.reverse().map((share) => at(inner, share))].join('L')}Z"/>`;
}

function drawLock(made: HTMLElement, turret: string, design: string | undefined): void {
    // (the game's own three are pictures: hud_editor.css. Gauss's has a thin white line, which keeps its colour)
    const marks = (design !== undefined ? [''] : turret === 'gauss' ? [turret, 'line'] : [turret]).map((own) => {
        const mark = element('i', 'kasp-hud-mark');
        mark.dataset['own'] = own;
        return mark;
    });
    if (design !== undefined) marks[0]?.style.setProperty('mask', markMask(LOCK_DESIGNS[design as keyof typeof LOCK_DESIGNS]));
    made.replaceChildren(...marks, element('i', 'kasp-hud-ring'));
}

const gaugesFor = (design: string | undefined): HudGauges => (design === undefined ? GAME_GAUGES : MAGNUM_DESIGNS[design as keyof typeof MAGNUM_DESIGNS]);
function drawMagnum(made: HTMLElement, _gauges: string, design: string | undefined): void {
    const { angle, power, numbers, box } = gaugesFor(design);
    const piece = (look: string, arc: HudArc, first: number, last: number): HTMLElement => {
        const one = element('i', look);
        one.style.setProperty('mask', mask([-box.w / 2, box.top, box.w, box.h], pieceOf(arc, first, last)));
        return one;
    };
    const gauge = (look: string, arc: HudArc, share: number): readonly HTMLElement[] =>
        arc.back === true ? [piece(look, arc, 1 - share, 1), piece('', arc, 0, 1 - share)] : [piece(look, arc, 0, share), piece('', arc, share, 1)];
    const number = ({ x, y, side }: HudNumber, words: string): HTMLElement => {
        const one = element('span', '', words);
        one.style.setProperty('left', `${50 + (100 * x) / box.w}%`);
        one.style.setProperty('top', `${(100 * (y - box.top)) / box.h}%`);
        one.style.setProperty('transform', `translate(${-100 * side}%, -50%)`);
        return one;
    };
    made.replaceChildren(...gauge('kasp-hud-angle', angle, 0.5), ...gauge('kasp-hud-power', power, 0.7), number(numbers[0], '45°'), number(numbers[1], '70%'));
}

// The parts with designs: how each is drawn, and how its small samples stand on the card: their size there, in em, and how big the part is.
interface Designed {
    readonly draw: (made: HTMLElement, slot: string, design: string | undefined) => void;
    readonly room: readonly [w: number, h: number];
    readonly size: (design: string | undefined) => { readonly w: number; readonly h: number };
}
const DESIGNED: Readonly<Partial<Record<HudPartName, Designed>>> = {
    lock: { draw: drawLock, room: [4.7, 4.7], size: () => ({ w: 100, h: 100 }) },
    magnum: { draw: drawMagnum, room: [8.8, 3.6], size: (design) => gaugesFor(design).box },
};

// what of a part has a design of its own, and which of it shows: this turret's mark, or the only one there is
export const slotsOf = (name: HudPartName): readonly string[] => Object.keys(designsOf(name));
const shownOf = (name: HudPartName, turret: string): string => slotsOf(name).find((slot) => slot === turret) ?? slotsOf(name)[0] ?? '';

// Draws it in this design; nothing to do when it has it already.
function dress(made: HTMLElement, name: HudPartName, slot: string, design: string | undefined): void {
    const now = `${slot} ${design ?? ''}`;
    if (made.dataset['design'] === now) return;
    made.dataset['design'] = now;
    DESIGNED[name]?.draw(made, slot, design);
}
export function dressPart(made: HTMLElement, name: HudPartName, choices: HudChoices, turret: string): void {
    if (DESIGNED[name] === undefined) return;
    const slot = shownOf(name, turret);
    dress(made, name, slot, choices.get(name)?.designs?.[slot]);
}

// The turret whose mark is another one in the second of two layouts, for an Undo of a mark that does not show.
export function turretChanged(a: HudChoices, b: HudChoices): string | null {
    const [was, is] = [a, b].map((choices) => choices.get('lock')?.designs);
    return slotsOf('lock').find((turret) => was?.[turret] !== is?.[turret]) ?? null;
}

export interface HudDesigns {
    readonly box: HTMLElement;
    readonly show: (name: HudPartName, choices: HudChoices, turret: string) => void;
}

// The card's block: the turrets, when the part has a design for each, then the game's own and ours, and one button that gives the picked one to
// all of them. `pick` says what the player asks for, `turn` which turret he wants to see.
export function hudDesigns(feature: KaspBox, pick: (slots: readonly string[], design: string | undefined) => void, turn: (turret: string) => void): HudDesigns {
    const button = (className: string, press: () => void): HTMLButtonElement => {
        const made = document.createElement('button');
        made.type = 'button';
        made.className = className;
        feature.onElement(made, 'click', press);
        return made;
    };
    const radio = (made: HTMLElement): HTMLElement => {
        made.setAttribute('role', 'radio');
        return made;
    };
    const box = element('div', 'kasp-hud-designs');
    const turrets = element('div', 'kasp-hud-two');
    turrets.setAttribute('role', 'radiogroup');
    const samples = element('div', 'kasp-hud-samples');
    samples.setAttribute('role', 'radiogroup');
    samples.setAttribute('aria-label', TEXT.design);
    let shown = '';
    let picked: string | undefined;
    const toAll = button('kasp-hud-small', () => pick(slotsOf('lock'), picked));
    toAll.textContent = TEXT.toAll;
    box.append(turrets, samples, toAll);

    // made when another part is picked
    let of: HudPartName | null = null;
    let turns: readonly { readonly slot: string; readonly made: HTMLElement }[] = [];
    let ways: readonly { readonly design: string | undefined; readonly made: HTMLElement; readonly sample: HTMLElement }[] = [];
    function makeFor(name: HudPartName, { room, size }: Designed): void {
        of = name;
        const words = TEXT.turrets[window.__kaspPage?.language() ?? 'EN'];
        turns = slotsOf(name).map((slot) => {
            const made = radio(button('', () => turn(slot)));
            made.textContent = words[slot] ?? '';
            return { slot, made };
        });
        turrets.replaceChildren(...turns.map(({ made }) => made));
        turrets.hidden = toAll.hidden = turns.length === 1;
        ways = [undefined, ...(Object.values(designsOf(name))[0] ?? [])].map((design) => {
            const made = radio(button('', () => pick([shown], design)));
            const words = design === undefined ? TEXT.games : (TEXT.designs[design] ?? '');
            made.title = words;
            made.setAttribute('aria-label', words);
            const { w, h } = size(design);
            const sample = element('div', `kasp-hud-sample kasp-hud-${name}`);
            const px = Math.min(room[0] / w, room[1] / h);
            sample.style.setProperty('--kasp-hud-px', `${px.toFixed(4)}em`);
            sample.style.setProperty('width', `${(w * px).toFixed(2)}em`);
            sample.style.setProperty('height', `${(h * px).toFixed(2)}em`);
            made.append(sample);
            return { design, made, sample };
        });
        samples.replaceChildren(...ways.map(({ made }) => made));
        samples.dataset['of'] = name;
    }

    return {
        box,
        show: (name, choices, turret) => {
            const designed = DESIGNED[name];
            box.hidden = designed === undefined;
            if (designed === undefined) return;
            if (name !== of) makeFor(name, designed);
            shown = shownOf(name, turret);
            const { designs, colours } = choices.get(name) ?? {};
            picked = designs?.[shown];
            tint(samples, name, colours);
            for (const { slot, made } of turns) made.setAttribute('aria-checked', String(slot === shown));
            for (const { design, made, sample } of ways) {
                dress(sample, name, shown, design);
                made.setAttribute('aria-checked', String(design === picked));
            }
            toAll.disabled = turns.every(({ slot }) => designs?.[slot] === picked);
        },
    };
}
