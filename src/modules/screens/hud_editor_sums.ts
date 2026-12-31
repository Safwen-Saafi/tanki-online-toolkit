// The sums of the battle screen editor's page (build-plan 52b, hud_editor.ts): where the game has each part, a saved place turned into a
// box on the window and back, sizes, edges, snapping, and undo. No browser call in here: the tests run it beside the engine that places
// the real parts (src/hud_parts.ts) and compare the two.
// Two boxes for a part. The engine places a part by its own rectangle (a supply button is 44 by 44): the saved numbers speak of that one.
// What the player sees is bigger where something hangs out of it (the button's key sign and number): the frame, the edges and the
// snapping go by that one.
// What is picked on the page is one part or a whole row of buttons (52c): the sums that move and size take all of it and move it as one.
import { HUD_PARTS, HUD_POINTS, acrossOf, gaugesOf, isOnPage, isPlaced, rgbaOf, sideOf, themeOf, writeHudChoices } from '../../hud_choices';
import type { HudChoice, HudChoices, HudColourName, HudPageName, HudPartName, HudPlace, HudPoint, HudSavedName, HudSign, HudSignName, HudThemeName } from '../../hud_choices';
import { THEME_EFFECT } from '../../hud_designs';
import { HUD_PAGE_HOMES, HUD_RADAR_HOME, radarUnderRank } from '../../hud_page';

export interface HudBox {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
}

// The window, in pixels, and how many of them one interface pixel of the game is. The parts that are elements of the game's page
// (src/hud_page.ts) have one of their own: its unit is without the interface size slider, they always hang on the window's own edges
// (`edge`), `wide` is how wide the player's own name and numbers are, in interface pixels, and `lower` and `aside` how much lower and
// further to the right than usual a part stands at the game's own place (with a theme on: the chat box, and what is beside the rank). What is picked is all of one kind.
export interface HudStage {
    readonly w: number;
    readonly h: number;
    readonly unit: number;
    // the game's interface size slider, as each account saved it
    readonly sliders?: readonly string[];
    readonly edge?: true;
    readonly wide?: { readonly [P in HudPageName]?: number };
    readonly lower?: { readonly [P in HudPageName]?: number };
    readonly aside?: { readonly [P in HudPageName]?: number };
}
// how far the sides that parts hang on are from the window's edges
const sideIn = ({ w, h, edge }: HudStage): number => (edge === true ? 0 : sideOf(w, h));

interface Home {
    readonly place: HudPlace;
    readonly w: number;
    readonly h: number;
    // how wide the box of its key sign is, when not as wide as high
    readonly key?: number;
    // how far its drawing goes past it, when the signs do not say (HudShape)
    readonly out?: readonly [number, number, number, number];
}

// a supply button: x is its distance from the window's right edge
const supply = (x: number): Home => ({ place: { at: 'bottom-right', x, y: -58, size: 100 }, w: 44, h: 44 });
// a side's score or its bar: x is from the window's middle to its own
const score = (x: number, w: number): Home => ({ place: { at: 'top', x, y: 19, size: 100 }, w, h: 24 });
// one of the buttons on the left: x is its distance from the left edge
const left = (x: number): Home => ({ place: { at: 'bottom-left', x, y: -58, size: 100 }, w: 44, h: 44 });

// Where the game itself has each part, in its interface pixels (measured on the owner's battle photos, 1920 by 1080, 2026-12-28; the
// emoji button's is the game's own sum). The game closes the left row up when a button of it is not there: here all of it shows. It puts
// the score beside the clock's text, so a pixel or two aside as the text is longer or shorter. A new part of the editor starts with its
// line here.
const HOMES: Readonly<Record<Exclude<HudPartName, 'log' | 'chat' | 'destroy' | 'magnum' | HudPageName>, Home>> = {
    radar: { place: HUD_RADAR_HOME, w: 150, h: 150 },
    health: { place: { at: 'bottom', x: 0, y: -68, size: 100 }, w: 302, h: 8 },
    repair: supply(-320),
    armour: supply(-270),
    damage: supply(-220),
    speed: supply(-170),
    mine: supply(-120),
    gold: supply(-70),
    nuclear: left(162),
    grenade: left(212),
    turret: left(262),
    hull: left(312),
    emoji: left(362),
    overdrive: { place: { at: 'bottom-left', x: 70, y: -40, size: 100 }, w: 88, h: 88, key: 68 },
    scoreBlue: score(-176, 62),
    barBlue: score(-93, 100),
    clock: { place: { at: 'top', x: 0, y: 16, size: 100 }, w: 64, h: 30 },
    barRed: score(93, 100),
    scoreRed: score(176, 62),
    reload: { place: { at: 'bottom', x: 0, y: -59, size: 100 }, w: 302, h: 8 },
    // (three of them, 37 from one to the next)
    effects: { place: { at: 'bottom', x: 0, y: -81, size: 100 }, w: 106, h: 32 },
    // (its place is the game's own numbers; how big it is, about: that goes by its two pictures and its number)
    fund: { place: { at: 'bottom-right', x: -70, y: -154, size: 100 }, w: 112, h: 28 },
    // (in battle it is on an enemy; here it stands in the middle)
    lock: { place: { at: 'middle', x: 0, y: 0, size: 100 }, w: 100, h: 100 },
    // (room for four signs of 72 with 10 between two; the game's own row stands with its middle 200 over the bottom. In window pixels: the
    // stage for it has a unit of 1, see hud_editor.ts)
    alert: { place: { at: 'bottom', x: 0, y: -164, size: 100 }, w: 318, h: 72 },
};

// The kill log's place is a share of the window (its numbers are in the game's code): from 70% to 98% across, from 20% down, as high as the
// lines that fit until 50%, 7 at most, each 22 high with 13 to the next. (So the game does not bring it in with the parts on its sides.)
function logHome({ w, h, unit }: HudStage): Home {
    const lines = Math.max(1, Math.min(7, Math.floor((0.3 * h) / unit / 35)));
    return { place: { at: 'top-right', x: (-0.02 * w) / unit, y: (0.2 * h) / unit, size: 100, edge: true }, w: (0.28 * w) / unit, h: lines * 35 - 13 };
}
// The chat's too: its left side is at 18 of 1920 across and its lower one at 65% down, and it grows up and to the right from there. It has
// room for 8 lines of 23, the newest at the bottom.
const chatHome = ({ w, h, unit }: HudStage): Home => ({ place: { at: 'bottom-left', x: ((18 / 1920) * w) / unit, y: (-0.35 * h) / unit, size: 100, edge: true }, w: 480, h: 184 });
// The self-destruct stripes are as wide as the window and 5% of it high; those at its bottom are drawn from the ones at its top.
const destroyHome = ({ w, h, unit }: HudStage): Home => ({ place: { at: 'top', x: 0, y: 0, size: 100 }, w: w / unit, h: (0.05 * h) / unit });
// Magnum's angle and power stand round the window's middle, each design with a box of its own, as the engine has it.
function magnumHome(choices: HudChoices): Home {
    const { w, h, top } = gaugesOf(choices).box;
    return { place: { at: 'middle', x: 0, y: top + h / 2, size: 100 }, w, h };
}
function pageHome(name: HudPageName, { h: high, unit, wide, lower, aside }: HudStage): Home {
    const { at, down = 0, x, y, w, h, out } = HUD_PAGE_HOMES[name];
    return { place: { at, x: x + (aside?.[name] ?? 0), y: y + (lower?.[name] ?? 0) + (down * high) / unit, size: 100, edge: true }, w: wide?.[name] ?? w, h, ...(out === undefined ? {} : { out }) };
}
// Under a theme the effects are bigger and stand higher, clear of its drawing round the bars.
function themedEffects({ place }: Home): Home {
    const { side, gap, up } = THEME_EFFECT;
    return { place: { ...place, y: place.y - up }, w: 3 * (side + gap) - gap, h: side };
}
// (`choices` is for a part whose place goes by its design)
export function homeOf(name: HudPartName, stage: HudStage, choices: HudChoices = new Map()): Home {
    if (isOnPage(name)) return pageHome(name, stage);
    if (name === 'magnum') return magnumHome(choices);
    if (name === 'effects' && themeOf(choices) !== null) return themedEffects(HOMES.effects);
    return name === 'log' ? logHome(stage) : name === 'chat' ? chatHome(stage) : name === 'destroy' ? destroyHome(stage) : HOMES[name];
}

// The parts that can be changed as one, from left to right (the ones round the tank and in the top corners from top to bottom). (The
// overdrive is no button of the left row: it is bigger, and stays.)
export const HUD_ROWS = {
    you: ['rank', 'name', 'xpBar', 'xpText'],
    screen: ['fullscreen', 'pause', 'table'],
    rates: ['fps', 'ping'],
    score: ['scoreBlue', 'barBlue', 'clock', 'barRed', 'scoreRed'],
    tank: ['effects', 'health', 'reload'],
    left: ['nuclear', 'grenade', 'turret', 'hull', 'emoji'],
    supplies: ['repair', 'armour', 'damage', 'speed', 'mine', 'gold'],
} as const satisfies Readonly<Record<string, readonly HudPartName[]>>;
export type HudRowName = keyof typeof HUD_ROWS;
export const isRow = (group: HudGroupName): group is HudRowName => group in HUD_ROWS;

// The groups of the list of parts: those rows, and parts that only stand together there.
export const HUD_GROUPS = {
    ...HUD_ROWS,
    radar: ['radar', 'log'],
    overdrive: ['overdrive'],
    chat: ['chat', 'chatBox', 'news', 'fund'],
    aim: ['magnum', 'lock'],
    alarm: ['alert', 'destroy'],
} as const satisfies Readonly<Record<string, readonly HudPartName[]>>;
export type HudGroupName = keyof typeof HUD_GROUPS;

// The tabs of the page (the owner's wish, 2026-12-29), each with its groups, a column of the list for each line here. Only the open tab's
// parts can be picked. `all` has every part and `teams`, the two team colours, none; each part is in one of the others.
export const HUD_TABS = {
    all: [['score', 'radar'], ['you', 'rates'], ['screen', 'tank'], ['left', 'overdrive'], ['supplies', 'alarm'], ['chat', 'aim']],
    score: [['score'], ['radar']],
    corners: [['you'], ['screen'], ['rates']],
    tank: [['tank']],
    buttons: [['left', 'overdrive'], ['supplies']],
    chat: [['chat']],
    moments: [['aim'], ['alarm']],
    teams: [],
} as const satisfies Readonly<Record<string, readonly (readonly HudGroupName[])[]>>;
export type HudTabName = keyof typeof HUD_TABS;
export const HUD_TAB_NAMES = Object.keys(HUD_TABS) as readonly HudTabName[];
export function partsOf(tab: HudTabName): ReadonlySet<HudPartName> {
    const columns: readonly (readonly HudGroupName[])[] = HUD_TABS[tab];
    return new Set(columns.flat().flatMap((group): readonly HudPartName[] => HUD_GROUPS[group]));
}
// the tab of its own that a part or the team colours are in (a theme is of all the parts)
export function tabOf(name: HudSavedName): HudTabName {
    if (name === 'teams') return name;
    return name === 'theme' ? 'all' : (HUD_TAB_NAMES.find((tab) => tab !== 'all' && partsOf(tab).has(name)) ?? 'all');
}

// What is picked: a part, alone or with its whole row.
export interface HudPick {
    readonly name: HudPartName;
    readonly whole: boolean;
}
export function rowOf(name: HudPartName): HudRowName | null {
    for (const row of Object.keys(HUD_ROWS) as HudRowName[]) if ((HUD_ROWS[row] as readonly HudPartName[]).includes(name)) return row;
    return null;
}
export function namesOf(pick: HudPick | null): readonly HudPartName[] {
    if (pick === null) return [];
    const row = pick.whole ? rowOf(pick.name) : null;
    return row === null ? [pick.name] : HUD_ROWS[row];
}

export const LEAST_SIZE = 50;
export const MOST_SIZE = 200;
const clamp = (n: number, least: number, most: number): number => Math.max(least, Math.min(most, n));
const wholeSize = (size: number): number => clamp(Math.round(size), LEAST_SIZE, MOST_SIZE);

// (of the place of a part that the game alone places, only the size counts)
const placed = (name: HudPartName, place: HudPlace, stage: HudStage): HudPlace => (isPlaced(name) ? place : { ...homeOf(name, stage).place, size: place.size });
export function placeOf(choices: HudChoices, name: HudPartName, stage: HudStage): HudPlace {
    const saved = (name === 'radar' ? radarUnderRank(choices, stage.sliders ?? []) : choices).get(name)?.place;
    return saved === undefined ? homeOf(name, stage, choices).place : placed(name, saved, stage);
}

// What the sums need to know of a part: its own size, and how far its drawing goes past it (left, up, right, down), in interface pixels
// at 100%.
export interface HudShape {
    readonly w: number;
    readonly h: number;
    readonly out: readonly [number, number, number, number];
}

// the key sign's box is 24 high and stands 6 over the button; the number's line is 20 high, hangs 4 under it and is about so wide
const SIGN = { gap: 6, high: 24 } as const;
const NUMBER = { gap: 4, high: 20, wide: 36 } as const;

// A part with its signs as the player has them now: bigger, smaller or not there. (The stripes only grow higher: they are as wide as the
// window at every size.)
export function shapeOf(choices: HudChoices, name: HudPartName, stage: HudStage): HudShape {
    const { w: own, h, key: wide = SIGN.high, out } = homeOf(name, stage, choices);
    const w = name === 'destroy' ? (own * 100) / (choices.get(name)?.place?.size ?? 100) : own;
    if (out !== undefined) return { w, h, out };
    const has: readonly HudSignName[] = HUD_PARTS[name].signs;
    const signs = choices.get(name)?.signs;
    const share = (sign: HudSignName): number => (!has.includes(sign) || signs?.[sign]?.off === true ? 0 : (signs?.[sign]?.size ?? 100) / 100);
    const [key, count] = [share('key'), share('count')];
    const side = Math.max(0, (wide * key - w) / 2, (NUMBER.wide * count - w) / 2);
    return { w, h, out: [side, key === 0 ? 0 : SIGN.gap + SIGN.high * key, side, count === 0 ? 0 : NUMBER.gap + NUMBER.high * count] };
}

// The part's own rectangle on the window, by the engine's sum.
export function boxOf(shape: HudShape, place: HudPlace, stage: HudStage): HudBox {
    const [across, down] = HUD_POINTS[place.at];
    const grown = (stage.unit * place.size) / 100;
    const w = shape.w * grown;
    const h = shape.h * grown;
    return { x: acrossOf(place, stage.w, stage.h) + place.x * stage.unit - w * across, y: stage.h * down + place.y * stage.unit - h * down, w, h };
}

// ... and with what hangs out of it.
function withOut({ out }: HudShape, box: HudBox, size: number, stage: HudStage): HudBox {
    const [left, up, right, below] = out.map((n) => (n * stage.unit * size) / 100) as [number, number, number, number];
    return { x: box.x - left, y: box.y - up, w: box.w + left + right, h: box.h + up + below };
}
export const seenBoxOf = (shape: HudShape, place: HudPlace, stage: HudStage): HudBox => withOut(shape, boxOf(shape, place, stage), place.size, stage);

// The point of the screen a part hangs on: the window in thirds, by the middle of the part. So a part near an edge stays near it when the
// window has another size.
function pointAt(x: number, y: number, stage: HudStage): HudPoint {
    const third = (n: number, whole: number): number => (n < whole / 3 ? 0 : n > (whole * 2) / 3 ? 1 : 0.5);
    const across = third(x, stage.w);
    const down = third(y, stage.h);
    for (const point of Object.keys(HUD_POINTS) as HudPoint[]) if (HUD_POINTS[point][0] === across && HUD_POINTS[point][1] === down) return point;
    return 'middle';
}

// How far a box must go to be wholly on the window: against its left or top edge when it is too big for it.
function backIn(from: number, length: number, whole: number): number {
    if (from < 0 || length > whole) return -from;
    return Math.min(0, whole - from - length);
}

// ---- moving and sizing what is picked ----

// One of the picked parts. All of them go as one, and each sum gives their new places in the same order. A button that is off goes along,
// but the box they make together is that of the others (of all of them when none is on): the player must see what he puts at an edge.
export interface HudMember {
    readonly shape: HudShape;
    readonly place: HudPlace;
    readonly off: boolean;
}
export const membersOf = (choices: HudChoices, names: readonly HudPartName[], stage: HudStage): readonly HudMember[] =>
    names.map((name) => ({ shape: shapeOf(choices, name, stage), place: placeOf(choices, name, stage), off: choices.get(name)?.off === true }));

function shown<T extends { readonly off: boolean }>(parts: readonly T[]): readonly T[] {
    const on = parts.filter(({ off }) => !off);
    return on.length === 0 ? parts : on;
}
function around(boxes: readonly HudBox[]): HudBox {
    const x = Math.min(...boxes.map((box) => box.x));
    const y = Math.min(...boxes.map((box) => box.y));
    return { x, y, w: Math.max(...boxes.map((box) => box.x + box.w)) - x, h: Math.max(...boxes.map((box) => box.y + box.h)) - y };
}

// All of it on the window, as the player sees it, and its size: its biggest part's.
export const seenOf = (parts: readonly HudMember[], stage: HudStage): HudBox => around(shown(parts).map(({ shape, place }) => seenBoxOf(shape, place, stage)));
export const sizeOf = (parts: readonly HudMember[]): number => Math.max(...shown(parts).map(({ place }) => place.size));

// a part on its way: its own rectangle on the window, and its size
interface Going {
    readonly shape: HudShape;
    readonly off: boolean;
    readonly box: HudBox;
    readonly size: number;
}

// The places to save for parts that go here: whole on the window, in whole interface pixels, and all hung on one point of the screen, the
// one of their middle, so a row stays a row in a window of another size. They hang on the game's sides, or on the window's edges when they
// stand out of those. (Page elements always hang on the window's edges, as the game's own do: one the player moved stays beside the others
// in any window.)
function landed(parts: readonly Going[], stage: HudStage): readonly HudPlace[] {
    const all = parts.map((part) => ({ ...part, seen: withOut(part.shape, part.box, part.size, stage) }));
    const seen = around(shown(all).map((part) => part.seen));
    const own = around(shown(all).map((part) => part.box));
    const dx = backIn(seen.x, seen.w, stage.w);
    const dy = backIn(seen.y, seen.h, stage.h);
    const at = pointAt(own.x + dx + own.w / 2, own.y + dy + own.h / 2, stage);
    const [across, down] = HUD_POINTS[at];
    const side = sideIn(stage) - stage.unit / 2;
    const out = stage.edge === true || (across === 0 ? own.x + dx < side : across === 1 && own.x + dx + own.w > stage.w - side);
    const hung = { at, ...(out ? { edge: true as const } : {}) };
    const from = acrossOf({ ...hung, x: 0, y: 0, size: 100 }, stage.w, stage.h);
    return all.map(({ box, size, seen: mine }) => {
        // (a button that is off, or one of a row longer than the window, is brought back alone)
        const x = box.x + dx + backIn(mine.x + dx, mine.w, stage.w);
        const y = box.y + dy + backIn(mine.y + dy, mine.h, stage.h);
        return { ...hung, x: Math.round((x + box.w * across - from) / stage.unit), y: Math.round((y + box.h * down - stage.h * down) / stage.unit), size };
    });
}

// Moved by so many window pixels, never off the window.
export const movedPlaces = (parts: readonly HudMember[], dx: number, dy: number, stage: HudStage): readonly HudPlace[] =>
    landed(
        parts.map(({ shape, place, off }) => {
            const box = boxOf(shape, place, stage);
            return { shape, off, box: { ...box, x: box.x + dx, y: box.y + dy }, size: place.size };
        }),
        stage,
    );

// One interface pixel at a time, for the arrow keys: a move in window pixels could round back to where it was.
export const nudgedPlaces = (parts: readonly HudMember[], x: number, y: number, stage: HudStage): readonly HudPlace[] => movedPlaces(parts, x * stage.unit, y * stage.unit, stage);

// Another size for all of it, the gaps between its parts too, with this point of the window kept still. Parts of several sizes keep their
// shares: it stops where the smallest or the biggest one does.
function grown(parts: readonly HudMember[], size: number, x: number, y: number, stage: HudStage): readonly HudPlace[] {
    const sizes = shown(parts).map(({ place }) => place.size);
    const by = clamp(wholeSize(size) / sizeOf(parts), LEAST_SIZE / Math.min(...sizes), MOST_SIZE / Math.max(...sizes));
    return landed(
        parts.map(({ shape, place, off }) => {
            const box = boxOf(shape, place, stage);
            const next = wholeSize(place.size * by);
            const share = (stage.unit * next) / 100;
            return { shape, off, box: { x: x + (box.x - x) * by, y: y + (box.y - y) * by, w: shape.w * share, h: shape.h * share }, size: next };
        }),
        stage,
    );
}

// By the slider and the wheel: the point it hangs on stays still, so what is at an edge stays at that edge.
export function sizedPlaces(parts: readonly HudMember[], size: number, stage: HudStage): readonly HudPlace[] {
    const own = around(shown(parts).map(({ shape, place }) => boxOf(shape, place, stage)));
    const points = new Set(shown(parts).map(({ place }) => place.at));
    const [only] = points;
    const [across, down] = HUD_POINTS[only !== undefined && points.size === 1 ? only : pointAt(own.x + own.w / 2, own.y + own.h / 2, stage)];
    return grown(parts, size, own.x + own.w * across, own.y + own.h * down, stage);
}

// The frame's eight handles, by the side of the window each one looks to: which way it grows the part, to the right and down (-1: to the
// left and up).
export const HUD_PULLS = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0], nw: [-1, -1], ne: [1, -1], se: [1, 1], sw: [-1, 1] } as const;
export type HudPull = keyof typeof HUD_PULLS;

// a side is pulled as if the part were at least so long, in window pixels: one pixel on the edge of a thin bar would be a tenth of its size
const SHORT = 40;

// By a handle of the frame: it goes with the mouse, and the corner or the middle of the side across from it stays still.
export function pulledPlaces(parts: readonly HudMember[], by: HudPull, dx: number, dy: number, stage: HudStage): readonly HudPlace[] {
    const seen = seenOf(parts, stage);
    const [right, down] = HUD_PULLS[by];
    const [w, h] = [right === 0 ? 0 : seen.w, down === 0 ? 0 : seen.h];
    const long = Math.hypot(w, h);
    const share = 1 + (dx * right * w + dy * down * h) / (long * (w === 0 || h === 0 ? Math.max(long, SHORT) : long));
    return grown(parts, sizeOf(parts) * share, seen.x + (seen.w * (1 - right)) / 2, seen.y + (seen.h * (1 - down)) / 2, stage);
}

// The same places, or the nearest ones with all of it on the window.
export function keptPlaces(parts: readonly HudMember[], stage: HudStage): readonly HudPlace[] {
    const seen = seenOf(parts, stage);
    return backIn(seen.x, seen.w, stage.w) === 0 && backIn(seen.y, seen.h, stage.h) === 0 ? parts.map(({ place }) => place) : movedPlaces(parts, 0, 0, stage);
}

// from an edge of the window to a part put at it, in interface pixels: the game's own margin
const MARGIN = 24;

// One of the nine spots of the window: against the game's margins, or in its middle.
export function spotPlaces(parts: readonly HudMember[], spot: HudPoint, stage: HudStage): readonly HudPlace[] {
    const [across, down] = HUD_POINTS[spot];
    const seen = seenOf(parts, stage);
    const margin = MARGIN * stage.unit;
    const to = (share: number, length: number, whole: number, side: number): number => side + margin + (whole - 2 * (side + margin) - length) * share;
    return movedPlaces(parts, to(across, seen.w, stage.w, sideIn(stage)) - seen.x, to(down, seen.h, stage.h, 0) - seen.y, stage);
}

// ---- where the card stands ----

// from the part to the card (the green frame and its corner are in there), and from the card to the window's edge, in window pixels
const GAP = 24;
const EDGE = 12;

export const overlap = (a: HudBox, b: HudBox): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// Beside the part, on its right or else its left; with room on neither side, over it or else under it. Always whole on the window, and under
// the bar (`tools`) where the two would meet, if the window is high enough for that.
export function cardSpot(part: HudBox, card: { readonly w: number; readonly h: number }, tools: HudBox, stage: HudStage): { readonly x: number; readonly y: number } {
    const inside = (n: number, length: number, whole: number): number => Math.max(EDGE, Math.min(whole - EDGE - length, n));
    const right = part.x + part.w + GAP;
    const left = part.x - GAP - card.w;
    const beside = right + card.w + EDGE <= stage.w ? right : left >= EDGE ? left : null;
    const x = beside ?? inside(part.x + (part.w - card.w) / 2, card.w, stage.w);
    const clear = tools.y + tools.h + EDGE;
    const clears = clear + card.h + EDGE <= stage.h && x < tools.x + tools.w + EDGE && tools.x < x + card.w + EDGE;
    const settled = (from: number): number => {
        const y = inside(from, card.h, stage.h);
        return clears && y < clear && y + card.h + EDGE > tools.y ? clear : y;
    };
    const spots = (beside !== null ? [part.y + (part.h - card.h) / 2] : [part.y - GAP - card.h, part.y + part.h + GAP]).map(settled);
    return { x, y: spots.find((y) => !overlap({ x, y, ...card }, part)) ?? spots[spots.length - 1] ?? clear };
}

// ---- snapping ----

// how near is near, in window pixels
const REACH = 6;

export interface HudSnap {
    readonly dx: number;
    readonly dy: number;
    // where the gold lines are drawn, null for none
    readonly lineX: number | null;
    readonly lineY: number | null;
}

// Each edge and the middle of the box against the margins (the game's and, in a wide window, the window's own too) and the window's
// middle, and only where none of those is near, against the edges and the middles of the other parts: there are many, and one of them is
// near almost everywhere.
export function snapped(seen: HudBox, others: readonly HudBox[], stage: HudStage): HudSnap {
    const nearest = (lines: readonly number[], spots: readonly number[]): { readonly by: number; readonly line: number } | null => {
        let best: { readonly by: number; readonly line: number } | null = null;
        for (const line of lines) {
            for (const spot of spots) {
                const by = line - spot;
                if (Math.abs(by) <= REACH && (best === null || Math.abs(by) < Math.abs(best.by))) best = { by, line };
            }
        }
        return best;
    };
    const margin = MARGIN * stage.unit;
    const lineFor = (from: number, length: number, whole: number, side: number, theirs: readonly (readonly [number, number])[]): ReturnType<typeof nearest> => {
        const spots = [from, from + length / 2, from + length];
        return nearest([side + margin, margin, whole / 2, whole - margin, whole - side - margin], spots) ?? nearest(theirs.flatMap(([at, long]) => [at, at + long / 2, at + long]), spots);
    };
    const across = lineFor(seen.x, seen.w, stage.w, sideIn(stage), others.map(({ x, w }) => [x, w]));
    const down = lineFor(seen.y, seen.h, stage.h, 0, others.map(({ y, h }) => [y, h]));
    return { dx: across?.by ?? 0, dy: down?.by ?? 0, lineX: across?.line ?? null, lineY: down?.line ?? null };
}

// ---- what the player has changed, and undo ----

// The player's work on the page. `others`: keep what the saved layout has that this version does not know; Reset all lets it go.
export interface HudDraft {
    readonly choices: HudChoices;
    readonly others: boolean;
}

// The draft with one part changed; a field given as undefined, and a part, signs, colours or designs with nothing left in them, go away.
export function withPart(draft: HudDraft, name: HudSavedName, change: { readonly [F in keyof HudChoice]?: HudChoice[F] | undefined }): HudDraft {
    const { place, solid, off, signs, colours, designs } = { ...draft.choices.get(name), ...change };
    const choice: HudChoice = {
        ...(place === undefined ? {} : { place }),
        ...(solid === undefined ? {} : { solid }),
        ...(off === undefined ? {} : { off }),
        ...(signs === undefined || Object.keys(signs).length === 0 ? {} : { signs }),
        ...(colours === undefined || Object.keys(colours).length === 0 ? {} : { colours }),
        ...(designs === undefined || Object.keys(designs).length === 0 ? {} : { designs }),
    };
    const choices = new Map(draft.choices);
    if (Object.keys(choice).length === 0) choices.delete(name);
    else choices.set(name, choice);
    return { ...draft, choices };
}

// How solid a colour is, a percent, and the same colour (#rrggbb of it) that solid. A whole one is saved short.
export const solidOf = (colour: string): number => Math.round(rgbaOf(colour)[3] * 100);
export const solidColour = (colour: string, percent: number): string =>
    colour.slice(0, 7) + (percent >= 100 ? '' : Math.round((percent * 255) / 100).toString(16).padStart(2, '0'));

// The theme of the whole screen, a full one or one of colours: it takes the place of the other; null: the game's own.
export const withTheme = (draft: HudDraft, theme: HudThemeName | HudColourName | null): HudDraft => withPart(draft, 'theme', { designs: theme === null ? undefined : { screen: theme } });

// One colour of a part changed; undefined: the game's own again.
export function withColour(draft: HudDraft, name: HudSavedName, colour: string, value: string | undefined): HudDraft {
    const others = Object.fromEntries(Object.entries(draft.choices.get(name)?.colours ?? {}).filter(([other]) => other !== colour));
    return withPart(draft, name, { colours: value === undefined ? others : { ...others, [colour]: value } });
}

// Another design of what of a part has one; undefined: the game's own again. A design can have another place and size of its own: a part he
// moved or sized stays as far from the new one's own place as it was from the old one's, or as near as the window lets it.
export function withDesign(draft: HudDraft, name: HudPartName, slots: readonly string[], design: string | undefined, stage: HudStage): HudDraft {
    const { place, designs = {} } = draft.choices.get(name) ?? {};
    const others = Object.fromEntries(Object.entries(designs).filter(([slot]) => !slots.includes(slot)));
    const next = withPart(draft, name, { designs: { ...others, ...(design === undefined ? {} : Object.fromEntries(slots.map((slot) => [slot, design]))) } });
    if (place === undefined) return next;
    const [was, is] = [draft, next].map(({ choices }) => homeOf(name, stage, choices).place) as [HudPlace, HudPlace];
    const moved = withPart(next, name, { place: place.at === is.at ? { ...place, y: place.y + is.y - was.y } : place });
    return withPlaces(moved, [name], keptPlaces(membersOf(moved.choices, [name], stage), stage), stage);
}

// One sign changed on each of these buttons that has it; a field given as undefined goes away. A sign that grew over the window's edge
// pushes them all in.
export function withSign(draft: HudDraft, names: readonly HudPartName[], sign: HudSignName, change: { readonly [F in keyof HudSign]?: HudSign[F] | undefined }, stage: HudStage): HudDraft {
    let next = draft;
    for (const name of names) {
        if (!(HUD_PARTS[name].signs as readonly HudSignName[]).includes(sign)) continue;
        const signs = draft.choices.get(name)?.signs ?? {};
        const { size, off } = { ...signs[sign], ...change };
        const others = Object.fromEntries(Object.entries(signs).filter(([other]) => other !== sign));
        const made: HudSign = { ...(size === undefined ? {} : { size }), ...(off === undefined ? {} : { off }) };
        next = withPart(next, name, { signs: Object.keys(made).length === 0 ? others : { ...others, [sign]: made } });
    }
    return withPlaces(next, names, keptPlaces(membersOf(next.choices, names, stage), stage), stage);
}

// Parts put at these places, given in the order of their names. One exactly where the game has it, at the game's size, is not changed (a
// saved place is in whole pixels, the kill log's own is not).
export function withPlaces(draft: HudDraft, names: readonly HudPartName[], places: readonly HudPlace[], stage: HudStage): HudDraft {
    let next = draft;
    names.forEach((name, i) => {
        const home = homeOf(name, stage, draft.choices).place;
        const place = placed(name, places[i] ?? home, stage);
        // (where it stands, as the point it hangs on is only the nearest one: the kill log's own is another in some windows)
        const shape = shapeOf(draft.choices, name, stage);
        const [is, was] = [boxOf(shape, place, stage), boxOf(shape, home, stage)];
        const near = (a: number, b: number): boolean => Math.abs(a - b) < 0.51 * stage.unit;
        const isHome = near(is.x, was.x) && near(is.y, was.y) && place.size === home.size;
        next = withPart(next, name, { place: isHome ? undefined : place });
    });
    return next;
}

// What two drafts have differently: the parts, and `teams` for the team colours.
export const changedIn = (a: HudDraft, b: HudDraft): readonly HudSavedName[] =>
    [...new Set([...a.choices.keys(), ...b.choices.keys()])].filter((name) => JSON.stringify(a.choices.get(name)) !== JSON.stringify(b.choices.get(name)));

export const sameDraft = (a: HudDraft, b: HudDraft): boolean => a.others === b.others && writeHudChoices(null, a.choices) === writeHudChoices(null, b.choices);

const MOST_STEPS = 60;

// Undo and redo. A step is what the draft was before a change; a whole drag is one step.
export interface HudSteps {
    readonly keep: (before: HudDraft) => void;
    readonly undo: (now: HudDraft) => HudDraft | null;
    readonly redo: (now: HudDraft) => HudDraft | null;
    readonly canUndo: () => boolean;
    readonly canRedo: () => boolean;
}

export function hudSteps(): HudSteps {
    const past: HudDraft[] = [];
    let future: HudDraft[] = [];
    return {
        keep: (before) => {
            past.push(before);
            if (past.length > MOST_STEPS) past.shift();
            future = [];
        },
        undo: (now) => {
            const step = past.pop() ?? null;
            if (step !== null) future.push(now);
            return step;
        },
        redo: (now) => {
            const step = future.pop() ?? null;
            if (step !== null) past.push(now);
            return step;
        },
        canUndo: () => past.length > 0,
        canRedo: () => future.length > 0,
    };
}
