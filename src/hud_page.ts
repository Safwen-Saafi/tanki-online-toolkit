// The parts of the battle screen that are elements of the game's page and not pictures in its canvas (build-plan 52e): where the game has
// each, and the style sheet that shows them as the player wants them. Pure: no browser call, so the editor's sums, the file that puts the
// sheet on the page (src/modules/battle/hud_page_sheet.ts) and the tests all import it.
// - One sheet, written once when the game loads, and nothing for a part that is not changed: no code of ours runs in a battle. The place
//   is a sum of the window (vw, vh) and the game's own unit (rem), so the browser works it out again when the window changes.
// - A part is moved with `translate` and sized with `scale`, and an off one is only hidden: it keeps its room, so what stands beside it
//   never jumps.
// - The game's interface size slider does not reach these parts, and they stand on the window's own edges in a wide window too.
// - The rank block is the lobby's own component, so every rule starts with the battle's box. `!important`: some of the game's own rules
//   are on the element itself.
import { GAME_CLASS, dot } from './game_classes';
import { HUD_PAGE_NAMES, HUD_POINTS, rgbaOf, type HudChoice, type HudChoices, type HudPageName, type HudPlace } from './hud_choices';

// Where the game has a part: the corner of the window it hangs on, how far its same corner is from there, and its size, in the game's
// interface pixels (16 of them are one rem). Read in the game's code and measured on the owner's battle photos (2026-12-29).
interface PageHome {
    readonly at: 'top-left' | 'top-right';
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
    // how far what is seen goes past it (left, up, right, down); less than 0 where it is smaller
    readonly out?: readonly [number, number, number, number];
}

// The rank's picture has empty room over and under it. The name and the numbers are as wide as their text: here a usual one, the editor
// measures the player's own. (The bar grows with a long name; a moved one is as wide as here.)
// The buttons, FPS and ping are one column, each as wide as the widest line in it, here "Ping:" with its number. So the width is a usual
// one too, and they hang on their right side, which is always there. (Whole numbers, as every saved place: all of a moved row goes by the
// same, and keeps the game's own gaps.)
export const HUD_PAGE_HOMES: Readonly<Record<HudPageName, PageHome>> = {
    rank: { at: 'top-left', x: 12, y: 12, w: 70, h: 70, out: [0, -9, 0, -9] },
    name: { at: 'top-left', x: 95, y: 17, w: 130, h: 20 },
    xpBar: { at: 'top-left', x: 95, y: 43, w: 200, h: 4 },
    xpText: { at: 'top-left', x: 95, y: 56, w: 194, h: 14, out: [0, 0, 0, 4] },
    fullscreen: { at: 'top-right', x: -13, y: 13, w: 92, h: 33 },
    pause: { at: 'top-right', x: -13, y: 52, w: 92, h: 33 },
    table: { at: 'top-right', x: -13, y: 92, w: 92, h: 33 },
    fps: { at: 'top-right', x: -26, y: 147, w: 74, h: 19 },
    ping: { at: 'top-right', x: -26, y: 166, w: 74, h: 19 },
};

// The game's own colours of them, as the editor shows and changes them. (The game fades the numbers with two rules of their own; here that
// is in their colours, so a colour the player picks is as solid as he says.)
const SCREEN_BUTTON = { text: '#ffffff', icon: '#ffffff', ground: '#2c314380' } as const;
export const HUD_PAGE_COLOURS = {
    rank: {},
    name: { text: '#ffffff' },
    xpBar: { fill: '#76ff33', rest: '#76ff3380' },
    xpText: { text: '#76ff33cc', next: '#76ff337a', icon: '#76ff33cc' },
    fullscreen: SCREEN_BUTTON,
    pause: SCREEN_BUTTON,
    table: SCREEN_BUTTON,
    fps: {},
    ping: {},
} as const satisfies Readonly<Record<HudPageName, Readonly<Record<string, string>>>>;

const BATTLE = dot(GAME_CLASS.battleHud);
// In the block beside the rank: the name's box, the name's menu while it is open, the bar, the numbers.
const BLOCK = `${BATTLE} ${dot(GAME_CLASS.progress)}`;
const BAR = `${BLOCK} > :nth-last-child(2)`;
const NUMBERS = `${BLOCK} > ${dot(GAME_CLASS.xpText)}`;
// FPS is the first row of its box and ping the last.
const ROWS = `${BATTLE} ${dot(GAME_CLASS.fpsBox)}`;
const PARTS: Readonly<Record<HudPageName, string>> = {
    rank: `${BATTLE} ${dot(GAME_CLASS.rankIcon)}`,
    name: `${BLOCK} > :first-child`,
    xpBar: BAR,
    xpText: NUMBERS,
    fullscreen: `${BATTLE} ${dot(GAME_CLASS.fullScreenButton)}`,
    pause: `${BATTLE} ${dot(GAME_CLASS.pauseButton)}`,
    table: `${BATTLE} ${dot(GAME_CLASS.tabButton)}`,
    fps: `${ROWS} > :first-child`,
    ping: `${ROWS} > :last-child`,
};

// A picture of the game painted in one colour: the shape stays the game's own, whatever file it is.
export interface HudPaint {
    readonly id: string;
    // #rrggbb, and how solid, 0 to 1
    readonly colour: string;
    readonly solid: number;
}
export interface HudSheet {
    readonly rules: readonly string[];
    readonly paints: readonly HudPaint[];
}

const short = (n: number): string => String(Math.round(n * 1e5) / 1e5);
const rule = (selector: string, lines: readonly string[]): string => `${selector} { ${lines.map((line) => `${line} !important;`).join(' ')} }`;
// the soft dark round the game's letters, as solid as they are
const letters = (colour: string): readonly string[] => [`color: ${colour}`, `text-shadow: 0 0 0.25em rgb(0 0 0 / ${short(rgbaOf(colour)[3] / 2)})`];

// The part's point goes from where the game has it to the player's place, and it grows from that point. Per cents are the part's own size.
function placed(name: HudPageName, { at, x, y, size }: HudPlace): readonly string[] {
    const home = HUD_PAGE_HOMES[name];
    const [across, down] = HUD_POINTS[at];
    const [homeAcross, homeDown] = HUD_POINTS[home.at];
    return [
        `translate: calc(${across - homeAcross} * (100vw - 100%) + ${short((x - home.x) / 16)}rem) calc(${down - homeDown} * (100vh - 100%) + ${short((y - home.y) / 16)}rem)`,
        `scale: ${short(size / 100)}`,
        `transform-origin: ${across * 100}% ${down * 100}%`,
        // the game stretches these over the block: their own width, or their right side would be the block's
        ...(name === 'name' || name === 'xpText' ? ['align-self: flex-start', 'width: max-content'] : []),
        ...(name === 'xpBar' ? ['align-self: flex-start', `width: ${short(home.w / 16)}rem`] : []),
    ];
}

function rulesOf(name: HudPageName, { place, solid, off, colours }: HudChoice, paints: HudPaint[]): readonly string[] {
    const part = PARTS[name];
    if (off === true) return [rule(part, ['visibility: hidden'])];
    const own = [...(place === undefined ? [] : placed(name, place)), ...(solid === undefined ? [] : [`opacity: ${short(solid / 100)}`])];
    const more: string[] = [];
    if (name === 'name' && colours?.['text'] !== undefined) {
        // (under the mouse it keeps the game's own colour: a click there opens the player's menu)
        more.push(rule(`${part}:not(:hover), ${part}:not(:hover) *`, letters(colours['text'])));
    }
    if (name === 'xpBar') {
        if (colours?.['rest'] !== undefined) own.push(`background-color: ${colours['rest']}`);
        if (colours?.['fill'] !== undefined) more.push(rule(`${part}::after`, [`background-color: ${colours['fill']}`]));
    }
    if (name === 'xpText') {
        // the game's two fades go, and each piece has its colour, the player's or the game's with its fade in it
        const { text, next, icon } = { ...HUD_PAGE_COLOURS.xpText, ...colours };
        if (solid === undefined) own.push('opacity: 1');
        const value = `${part} ${dot(GAME_CLASS.xpValue)}`;
        more.push(rule(value, letters(text)), rule(`${value} > *`, [...letters(next), 'opacity: 1']));
        const sign = `${part} ${dot(GAME_CLASS.xpIcon)}`;
        if (icon === HUD_PAGE_COLOURS.xpText.icon) more.push(rule(sign, [`opacity: ${short(rgbaOf(icon)[3])}`]));
        else more.push(rule(sign, [`filter: url("#${painted(name, icon, paints)}")`]));
    }
    if (name === 'fullscreen' || name === 'pause' || name === 'table') {
        // (the full screen button has two pictures, one at a time: the filter paints whichever is there)
        if (colours?.['ground'] !== undefined) own.push(`background-color: ${colours['ground']}`);
        if (colours?.['text'] !== undefined) more.push(rule(`${part} > :not(img)`, [`color: ${colours['text']}`]));
        if (colours?.['icon'] !== undefined) more.push(rule(`${part} > img`, [`filter: url("#${painted(name, colours['icon'], paints)}")`]));
    }
    return [...(own.length === 0 ? [] : [rule(part, own)]), ...more];
}

function painted(name: HudPageName, colour: string, paints: HudPaint[]): string {
    const id = `kasp-hud-paint-${name}`;
    paints.push({ id, colour: colour.slice(0, 7), solid: rgbaOf(colour)[3] });
    return id;
}

// The sheet for what the player changed; null when none of these parts is changed.
export function hudSheet(choices: HudChoices): HudSheet | null {
    const paints: HudPaint[] = [];
    const rules = HUD_PAGE_NAMES.flatMap((name) => {
        const choice = choices.get(name);
        return choice === undefined ? [] : rulesOf(name, choice, paints);
    });
    return rules.length === 0 ? null : { rules, paints };
}
