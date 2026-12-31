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
import { GAME_CLASS, dot, having } from './game_classes';
import { HUD_PAGE_NAMES, HUD_POINTS, rgbaOf, themeOf, type HudChoice, type HudChoices, type HudPageName, type HudPlace } from './hud_choices';

// Where the game has a part: the corner of the window it hangs on, how far its same corner is from there, and its size, in the game's
// interface pixels (16 of them are one rem). Read in the game's code and measured on the owner's battle photos (2026-12-29).
interface PageHome {
    readonly at: 'top-left' | 'top' | 'top-right';
    // it starts at this share of the window's height
    readonly down?: number;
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
    // (the game keeps empty room under the box)
    chatBox: { at: 'top-left', down: 0.65, x: 16, y: 0, w: 640, h: 80, out: [0, 0, 0, -16] },
    // two messages under one another, each 35 high; as wide as the editor's two samples
    news: { at: 'top', down: 0.1, x: 0, y: 0, w: 260, h: 78 },
};
// from one battle message to the next
const NEWS_GAP = 8;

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
    chatBox: { ground: '#000a0f80' },
    news: { ground: '#1a1a1a80' },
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
    chatBox: `${BATTLE} ${dot(GAME_CLASS.battleChatPlace)}`,
    news: `${BATTLE} ${dot(GAME_CLASS.battleNews)}`,
};

// A full theme's pictures behind the parts (build-plan 52h, src/hud_theme.ts), in the same pixels, two of the file's for each. Each is the
// `border-image` of the part itself: that takes no room and is under what the part shows, and it goes, grows, fades and hides with the part.
// `out`: how far it goes past the part (top, right, bottom, left). `ends`: how much of its right and left side keeps its shape on a part that
// is as wide as its words; the middle is stretched. `on`: a piece of the part, or when it is there.
interface PageFrame {
    readonly file: string;
    // the longer picture for a chat box with the translation buttons in it
    readonly wide?: string;
    readonly out: readonly [number, number, number, number];
    readonly ends?: readonly [right: number, left: number];
    readonly on?: string;
}
// (a button is as wide as the words in it: its ends stand beside them, not on them)
const BUTTON_FRAME: PageFrame = { file: 'top-button', out: [0, 7, 0, 7], ends: [25, 17] };
const FRAMES: Readonly<Partial<Record<HudPageName, PageFrame>>> = {
    rank: { file: 'rank', out: [5, 13, 9, 12] },
    xpBar: { file: 'xp', out: [6, 20, 6, 5], ends: [26, 10] },
    fullscreen: BUTTON_FRAME,
    pause: BUTTON_FRAME,
    table: BUTTON_FRAME,
    // (its place is on the page also while nobody types)
    chatBox: { file: 'chat-box', wide: 'chat-box-wide', out: [11, 7, 1, 9], on: `:has(${having(GAME_CLASS.battleChatInputBox)})` },
    news: { file: 'news', out: [5.5, 38, 5.5, 38], ends: [48, 48], on: ` ${dot(GAME_CLASS.battleNewsLine)}` },
};
export const HUD_PAGE_FILES: readonly string[] = [...new Set(Object.values(FRAMES).flatMap(({ file, wide }) => (wide === undefined ? [file] : [file, wide])))];

// ---- the game's interface size slider ----

// It sizes what is in the game's canvas and none of the parts here. The game saves it with a number for the account in front of the key.
export function interfaceSliders(storage: Pick<Storage, 'length' | 'key' | 'getItem'>): readonly string[] {
    const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i));
    return keys.flatMap((key) => (key?.endsWith('settings.battle..battle_ui_scale') === true ? [storage.getItem(key) ?? ''] : []));
}
// Those of this browser; none when it does not let the page read what is saved.
export function savedSliders(): readonly string[] {
    try {
        return interfaceSliders(localStorage);
    } catch {
        return [];
    }
}
// How much bigger than usual the slider draws the battle screen: 0 to 100 gives 0.75 to 1.5, its middle 1 (read in the game's code).
function scaleOf(saved: string): number | null {
    const slider = Number.parseFloat(saved);
    if (!(slider >= 0 && slider <= 100)) return null;
    return slider < 50 ? 0.75 + slider / 200 : 1 + (slider - 50) / 100;
}
// Given each account's: none, or two that differ, and it is not known which one plays, so the usual size.
export function interfaceScale(sliders: readonly string[]): number {
    const [only, ...more] = new Set(sliders);
    return (only === undefined || more.length > 0 ? null : scaleOf(only)) ?? 1;
}

// The radar is in the canvas, right under the rank, which is not: a small interface brings the radar up, onto the plate that a theme has round
// the rank. There it stands so much lower that the two are clear, by the smallest of the accounts' sizes: only a radar at the game's own point
// (the "Big" look has it there too), and only under a rank that is there and at its own place.
export const HUD_RADAR_HOME: HudPlace = { at: 'top-left', x: 24, y: 100, size: 100 };
// (the plate ends 91 from the window's top: the rank's 82 and 9 of the frame)
const UNDER_RANK = 94;
export function radarUnderRank(choices: HudChoices, sliders: readonly string[]): HudChoices {
    const [rank, radar] = [choices.get('rank'), choices.get('radar')];
    const place = radar?.place ?? HUD_RADAR_HOME;
    const isUnder = place.at === HUD_RADAR_HOME.at && place.x === HUD_RADAR_HOME.x && place.y === HUD_RADAR_HOME.y;
    if (themeOf(choices) === null || !isUnder || rank?.off === true || rank?.place !== undefined) return choices;
    const y = Math.ceil(UNDER_RANK / Math.min(...sliders.map((slider) => scaleOf(slider) ?? 1), 1));
    return y <= place.y ? choices : new Map(choices).set('radar', { ...radar, place: { ...place, y } });
}

// On the page's root element. The first: which theme is on (hud_page_sheet.ts writes it). The second, while the translation buttons are switched
// on: their languages, as "ru en pt" (chat_translation.ts writes it, in the extension's own world; styles/chat_translation.css goes by the first).
export const HUD_THEME_MARK = 'data-kasp-hud-theme';
export const CHAT_BUTTONS_MARK = 'data-kasp-chat-buttons';
// With a theme on, its frame is all there is of the chat box: the game's own box has no ground and no edge, and what is in it stands in the hole of
// the frame, which starts so far in from the part's sides (top, right, bottom, left). With the translation buttons on, the box is longer by the room
// they take (three of 44, 4 between two, 8 before them) and they stand in it too: no longer, or it lies over the player's tank in the window's
// middle. The editor's page draws it with the same numbers (hud_editor_themes.css).
// The frame goes 11 over the box, and the chat's newest line ends right over it: so a box the player has not moved stands so much lower.
const CHAT_HOLE = [11, 18, 20, 14] as const;
const CHAT_BUTTONS_ROOM = 148;
export const HUD_LOWER: { readonly [P in HudPageName]?: number } = { chatBox: 12 };
export const HUD_CHAT_WIDE = HUD_PAGE_HOMES.chatBox.w + CHAT_BUTTONS_ROOM;
// The rank's plate is wider than the game's rank, up to where the name, the bar and the numbers beside it begin, and the bar's frame begins before the
// bar: so the three stand so much further to the right, those the player has not moved.
const BESIDE_RANK = 7;
export const HUD_ASIDE: { readonly [P in HudPageName]?: number } = { name: BESIDE_RANK, xpBar: BESIDE_RANK, xpText: BESIDE_RANK };
const WITH_BUTTONS = `:root[${CHAT_BUTTONS_MARK}]`;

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
    const share = home.down === undefined ? '' : ` - ${short(home.down * 100)}vh`;
    return [
        `translate: calc(${across - homeAcross} * (100vw - 100%) + ${short((x - home.x) / 16)}rem) calc(${down - homeDown} * (100vh - 100%)${share} + ${short((y - home.y) / 16)}rem)`,
        `scale: ${short(size / 100)}`,
        `transform-origin: ${across * 100}% ${down * 100}%`,
        // the game stretches these over the block: their own width, or their right side would be the block's
        ...(name === 'name' || name === 'xpText' ? ['align-self: flex-start', 'width: max-content'] : []),
        ...(name === 'xpBar' ? ['align-self: flex-start', `width: ${short(home.w / 16)}rem`] : []),
    ];
}

// The box of the battle messages is as big as the window, and they run down its middle, each as wide as its words. So the whole box is moved,
// and they stand in it on the side it hangs on, as the lines of the kill log do. At the bottom of the window they go up from there.
function placedNews({ at, x, y, size }: HudPlace): readonly string[] {
    const { h, down: from = 0 } = HUD_PAGE_HOMES.news;
    const [across, down] = HUD_POINTS[at];
    const up = down === 1;
    // from the box's first message to the place, the share of the window aside: under the first one of a row that goes up is the game's gap
    const more = up ? NEWS_GAP : -h * down;
    return [
        `translate: ${short(x / 16)}rem calc(${short(((up ? 0 : down) - from) * 100)}vh + ${short((y + (more * size) / 100) / 16)}rem)`,
        `scale: ${short(size / 100)}`,
        `transform-origin: ${across * 100}% ${up ? 100 : 0}%`,
        `align-items: ${across === 0 ? 'flex-start' : across === 1 ? 'flex-end' : 'center'}`,
        ...(up ? ['flex-direction: column-reverse'] : []),
    ];
}

const rems = (sides: readonly number[]): string => sides.map((n) => (n === 0 ? '0' : `${short(n / 16)}rem`)).join(' ');

function fittedChat(): readonly string[] {
    const part = PARTS.chatBox;
    const inside = `${part} > ${dot(GAME_CLASS.battleChat)}`;
    const field = `${part} ${having(GAME_CLASS.battleChatInputBox)}`;
    return [
        rule(inside, ['box-sizing: border-box', `padding: ${rems(CHAT_HOLE)}`]),
        rule(`${inside} > *`, ['height: 100%', 'align-items: center']),
        // (to whom he writes is still said by the round button and by the words, both in the colour the edge had)
        rule(field, ['height: 100%', 'border: 0']),
        // the button after it, a red "!": its picture is higher than the hole and has a box of its own drawn in it, so only the round sign is left
        rule(`${field} ~ * > img`, ['width: 3rem', 'height: 3rem', 'clip-path: circle(27%)']),
        rule(`${WITH_BUTTONS} ${part}`, [`width: ${rems([HUD_CHAT_WIDE])}`]),
        rule(`${WITH_BUTTONS} ${inside}`, [`padding-right: ${rems([CHAT_HOLE[1] + CHAT_BUTTONS_ROOM])}`]),
    ];
}

function framed(name: HudPageName, folder: string): readonly string[] {
    const frame = FRAMES[name];
    if (frame === undefined) return [];
    const { file, wide, out, ends = [0, 0], on = '' } = frame;
    const [right, left] = ends;
    const picture = (before: string, of: string): string => rule(`${before}${PARTS[name]}${on}`, [`border-image: url("${folder}${of}.png") 0 ${right * 2} 0 ${left * 2} fill / ${rems([0, right, 0, left])} / ${rems(out)}`]);
    return [picture('', file), ...(wide === undefined ? [] : [picture(`${WITH_BUTTONS} `, wide)]), ...(name === 'chatBox' ? fittedChat() : [])];
}

function rulesOf(name: HudPageName, { place, solid, off, colours }: HudChoice, paints: HudPaint[], folder: string | null): readonly string[] {
    const part = PARTS[name];
    if (off === true) return [rule(part, ['visibility: hidden'])];
    const own = [...(place === undefined ? [] : name === 'news' ? placedNews(place) : placed(name, place)), ...(solid === undefined ? [] : [`opacity: ${short(solid / 100)}`])];
    const more: string[] = [];
    const [aside, lower] = folder === null || place !== undefined ? [] : [HUD_ASIDE[name], HUD_LOWER[name]];
    if (aside !== undefined) own.push(`translate: ${rems([aside])}`);
    if (lower !== undefined) own.push(`margin-top: ${rems([lower])}`);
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
    if (name === 'chatBox' || name === 'news') {
        const on = name === 'news' ? dot(GAME_CLASS.battleNewsLine) : having(GAME_CLASS.battleChatInputBox);
        if (colours?.['ground'] !== undefined) more.push(rule(`${part} ${on}`, [`background-color: ${colours['ground']}`]));
    }
    return [...(own.length === 0 ? [] : [rule(part, own)]), ...more, ...(folder === null ? [] : framed(name, folder))];
}

function painted(name: HudPageName, colour: string, paints: HudPaint[]): string {
    const id = `kasp-hud-paint-${name}`;
    paints.push({ id, colour: colour.slice(0, 7), solid: rgbaOf(colour)[3] });
    return id;
}

// The sheet for what the player changed; null when none of these parts is changed. `folder`: where a full theme's pictures are, if one is on.
export function hudSheet(choices: HudChoices, folder: string | null = null): HudSheet | null {
    const paints: HudPaint[] = [];
    const rules = HUD_PAGE_NAMES.flatMap((name) => {
        const choice = choices.get(name) ?? (folder === null ? undefined : {});
        return choice === undefined ? [] : rulesOf(name, choice, paints, folder);
    });
    return rules.length === 0 ? null : { rules, paints };
}
