// What the player chose for the parts of the battle screen (build-plan 52): how it is saved, its one reader and its one writer. Pure: no
// browser call, so the injector and the editor's page both import it. The saved text comes from outside (another version, a hand edit),
// so each field is checked alone: a wrong one is as if it were not there, and what is beside it is kept. The reader never throws.
//     { "v": 1, "parts": { "radar": { "place": { "at": "right", "x": -24, "y": 0, "size": 70 }, "solid": 50 }, "mine": { "off": true },
//       "gold": { "place": { "at": "bottom-right", "x": -10, "y": -58, "size": 100, "edge": true } },
//       "health": { "colours": { "fill": "#ff4fd8", "rest": "#2b1052" } }, "teams": { "colours": { "allies": "#40e0d0" } },
//       "repair": { "signs": { "key": { "size": 150 }, "count": { "off": true } }, "colours": { "key": "#ff4fd8" } },
//       "lock": { "designs": { "gauss": "corners" } }, "theme": { "designs": { "screen": "ice" } } } }
// A colour is #rrggbb, or #rrggbbaa when it can be seen through (aa: 00 is not there at all).
import { isRecord } from './dom';
import { GAME_GAUGES, LOCK_DESIGNS, MAGNUM_DESIGNS, THEME_GAUGES, type HudGauges, type HudStrokes } from './hud_designs';

export const HUD_KEY = 'kasp_hud';
// The editor's switch in our settings tab (52g). Off: no icon in the lobby, and what is saved under HUD_KEY stays there unread, so the battle
// screen is the game's own: the injector, hud_page_sheet.ts and hud_editor.ts each ask it once, when the game loads.
export const HUD_SWITCH = 'kasp_hudedit';
const VERSION = 1;

// The points of the screen a part can hang on, as shares of its width and height.
export const HUD_POINTS = {
    'top-left': [0, 0],
    top: [0.5, 0],
    'top-right': [1, 0],
    left: [0, 0.5],
    middle: [0.5, 0.5],
    right: [1, 0.5],
    'bottom-left': [0, 1],
    bottom: [0.5, 1],
    'bottom-right': [1, 1],
} as const;
export type HudPoint = keyof typeof HUD_POINTS;

// In a window wider than 16:9 the game brings the parts on its left and right sides in, this far from its edges, so they stand as they do
// in a 16:9 one. A browser window that is not full screen is such a window.
export const sideOf = (width: number, height: number): number => Math.max(0, (width - (height * 16) / 9) / 2);

// How far from the window's left edge the point is that a part hangs on.
export function acrossOf({ at, edge }: HudPlace, width: number, height: number): number {
    const [across] = HUD_POINTS[at];
    const side = edge === true ? 0 : sideOf(width, height);
    return side + (width - 2 * side) * across;
}

// What hangs on a button and has a size and an off of its own: the sign with its key over it, the number under it.
export type HudSignName = 'key' | 'count';
interface HudPart {
    readonly colours: readonly string[];
    readonly signs: readonly HudSignName[];
    // what of it has other designs than the game's own (src/hud_designs.ts), each with their names
    readonly designs?: Readonly<Record<string, readonly string[]>>;
    // it cannot be turned off
    readonly always?: true;
    // the game alone places it: of its place only the size counts
    readonly follows?: true;
}

// the designs a turret's lock mark can have
const LOCK_NAMES = Object.keys(LOCK_DESIGNS);

// The colours: `key` is the sign's box and `letter` the key on it, `count` the number under a button, `wait` the seconds counted down on
// it, `icon` and `ground` its picture and what is behind it. A ring's or a bar's `rest` is the part of it that is still empty. The effects'
// `ring` is that of one that helps, `harm` of one that harms. The kill log's `mark` is its white weapon signs, the chat's `system` the game's
// own lines in it. The XP numbers' `next` is what the next rank needs. Magnum's `angle` and `power` are two quarters of a ring, with the numbers
// (`text`) in them. The lock mark's `target` is the mark itself, round its `ring`. The self-destruct's `glow` is the shade behind its
// `stripes`.
const SUPPLY = { colours: ['key', 'letter', 'count', 'wait', 'icon', 'ground'], signs: ['key', 'count'] } as const satisfies HudPart;
const DEVICE = { colours: ['icon', 'ground'], signs: [] } as const satisfies HudPart;
const SCORE = { colours: ['ground'], signs: [] } as const satisfies HudPart;
const SCREEN_BUTTON = { colours: ['text', 'icon', 'ground'], signs: [] } as const satisfies HudPart;

// The parts, by our own names (never the game's), each with its colours and its signs. `grenade` is also the flag or the ball the player
// carries: the game puts them in its place. A `score` is the ground, the number and the mode's sign of a side, a `bar` how far it is.
export const HUD_PARTS = {
    // the stripes along the window's top and bottom while the player's tank destroys itself: the first, so on the page they lie under all others
    destroy: { colours: ['stripes', 'glow'], signs: [], follows: true },
    radar: { colours: [], signs: [] },
    health: { colours: ['fill', 'rest'], signs: [] },
    repair: SUPPLY,
    armour: SUPPLY,
    damage: SUPPLY,
    speed: SUPPLY,
    mine: SUPPLY,
    gold: SUPPLY,
    nuclear: { colours: ['count', 'wait', 'ring', 'icon', 'ground'], signs: ['count'] },
    grenade: SUPPLY,
    turret: DEVICE,
    hull: DEVICE,
    emoji: { colours: ['key', 'letter', 'wait', 'icon', 'ground'], signs: ['key'] },
    overdrive: { colours: ['key', 'letter', 'ring', 'rest', 'percent', 'ground'], signs: ['key'] },
    scoreBlue: SCORE,
    barBlue: SCORE,
    clock: { colours: ['text'], signs: [] },
    barRed: SCORE,
    scoreRed: SCORE,
    log: { colours: ['mark'], signs: [] },
    reload: { colours: ['fill', 'rest'], signs: [] },
    effects: { colours: ['ring', 'harm', 'ground'], signs: [] },
    rank: { colours: [], signs: [] },
    name: { colours: ['text'], signs: [] },
    xpBar: { colours: ['fill', 'rest'], signs: [] },
    xpText: { colours: ['text', 'next', 'icon'], signs: [] },
    // the full screen (F11), menu (P) and battle table (TAB) buttons
    fullscreen: SCREEN_BUTTON,
    pause: SCREEN_BUTTON,
    table: SCREEN_BUTTON,
    // (no colours: the game's own say how good they are, the owner's wish)
    fps: { colours: [], signs: [] },
    ping: { colours: [], signs: [] },
    // the box the player types a chat message in (with it off he would type blind), and the messages at the top of the battle
    chatBox: { colours: ['ground'], signs: [], always: true },
    news: { colours: ['ground'], signs: [] },
    // the messages of the chat, and the fund of a valuable pro battle
    chat: { colours: ['text', 'system'], signs: [] },
    fund: { colours: ['text', 'ground'], signs: [] },
    // Magnum's angle and power, and the mark on the enemy that Striker (and Scorpion with it), Gauss and Juggernaut (terminator) lock on
    magnum: { colours: ['angle', 'power', 'rest', 'text'], signs: [], designs: { gauges: Object.keys(MAGNUM_DESIGNS) } },
    lock: { colours: ['target', 'ring', 'rest'], signs: [], designs: { striker: LOCK_NAMES, gauss: LOCK_NAMES, terminator: LOCK_NAMES }, follows: true },
    // the signs of the enemies whose turrets are locking on the player: the turret's `icon` on a triangle, its `ground`
    alert: { colours: ['icon', 'ground'], signs: [] },
} as const satisfies Readonly<Record<string, HudPart>>;
export type HudPartName = keyof typeof HUD_PARTS;

// Those of them that are elements of the game's page: a style sheet changes them (hud_page.ts). The others are pictures in the battle's
// canvas (src/hud_parts.ts).
export const HUD_PAGE_NAMES = ['rank', 'name', 'xpBar', 'xpText', 'fullscreen', 'pause', 'table', 'fps', 'ping', 'chatBox', 'news'] as const satisfies readonly HudPartName[];
export type HudPageName = (typeof HUD_PAGE_NAMES)[number];
export const isOnPage = (name: HudPartName): name is HudPageName => (HUD_PAGE_NAMES as readonly HudPartName[]).includes(name);

// The two sides and the game's own colours of them, blue and red. The player's go on everything of the battle that shows a side
// (src/hud_teams.ts), so they are no part's: they are saved beside the parts, as `teams`, and are never see-through.
export const HUD_SIDES = { allies: '#33bbff', enemies: '#ff6666' } as const;
export type HudSide = keyof typeof HUD_SIDES;
export const HUD_SIDE_NAMES = Object.keys(HUD_SIDES) as readonly HudSide[];
// The full themes (src/hud_theme_choices.ts, build-plan 52h): another drawing of all of the battle screen. Saved beside the parts too, as the
// design of `theme`; not there: the game's own drawing.
export const HUD_THEME_NAMES = ['demonic', 'ice', 'retrofuture', 'xt', 'dark', 'steampunk', 'gt', 'vt', 'legacy', 'kitty'] as const;
export type HudThemeName = (typeof HUD_THEME_NAMES)[number];
// The colour themes (src/hud_colour_themes.ts): the game's own drawings in other colours. Saved in the same place, so one theme is on, never two.
export const HUD_COLOUR_NAMES = ['neon', 'cyber', 'acid', 'emerald', 'ocean', 'amethyst', 'rose', 'ruby', 'sunset', 'gold', 'silver'] as const;
export type HudColourName = (typeof HUD_COLOUR_NAMES)[number];
export type HudSavedName = HudPartName | 'teams' | 'theme';
const SAVED: Readonly<Record<HudSavedName, HudPart>> = { ...HUD_PARTS, teams: { colours: HUD_SIDE_NAMES, signs: [] }, theme: { colours: [], signs: [], designs: { screen: [...HUD_THEME_NAMES, ...HUD_COLOUR_NAMES] } } };
const SAVED_NAMES = Object.keys(SAVED) as readonly HudSavedName[];
export const staysOn = (name: HudSavedName): boolean => SAVED[name].always === true;
export const isPlaced = (name: HudSavedName): boolean => SAVED[name].follows !== true;
export const designsOf = (name: HudSavedName): Readonly<Record<string, readonly string[]>> => SAVED[name].designs ?? {};

// From a point of the screen to the same point of the part, right and down, in the game's interface pixels (they grow with the game's
// interface size, as the game's own places do); size is a percent of the game's. The left and the right points are the game's own sides
// (sideOf), so a part moved alone stays beside those that were not; with `edge`, for one put nearer to the edge than the game puts any,
// they are the window's edges.
export interface HudPlace {
    readonly at: HudPoint;
    readonly x: number;
    readonly y: number;
    readonly size: number;
    readonly edge?: true;
}

// size is a percent of the game's, on top of the button's own
export interface HudSign {
    readonly size?: number;
    readonly off?: true;
}
export type HudSigns = { readonly [S in HudSignName]?: HudSign };

export interface HudChoice {
    readonly place?: HudPlace;
    // a percent
    readonly solid?: number;
    readonly off?: true;
    readonly signs?: HudSigns;
    readonly colours?: Readonly<Record<string, string>>;
    // by what it is of; one that is not there has the game's own
    readonly designs?: Readonly<Record<string, string>>;
}

export type HudChoices = ReadonlyMap<HudSavedName, HudChoice>;

// the player's colour of a side, #rrggbb, or null for the game's own
export const sideColour = (choices: HudChoices, side: HudSide): string | null => choices.get('teams')?.colours?.[side]?.slice(0, 7) ?? null;

// the full theme he picked, or null for the game's own drawing; and the colour theme, null with none or with a full one
const pickedOf = <T extends string>(names: readonly T[], choices: HudChoices): T | null => names.find((name) => name === choices.get('theme')?.designs?.['screen']) ?? null;
export const themeOf = (choices: HudChoices): HudThemeName | null => pickedOf(HUD_THEME_NAMES, choices);
export const colourThemeOf = (choices: HudChoices): HudColourName | null => pickedOf(HUD_COLOUR_NAMES, choices);

// The design he picked for one of the three lock marks, or null for the game's own, and Magnum's gauges, his, a theme's or the game's own.
const GAUGES = { ...MAGNUM_DESIGNS, ...THEME_GAUGES } as const;
export function lockDesign(choices: HudChoices, turret: string): HudStrokes | null {
    const name = choices.get('lock')?.designs?.[turret];
    return name === undefined ? null : LOCK_DESIGNS[name as keyof typeof LOCK_DESIGNS];
}
export const gaugesNamed = (name: string | undefined): HudGauges => (name === undefined ? GAME_GAUGES : GAUGES[name as keyof typeof GAUGES]);
// (all themes have the same)
export const THEME_DESIGN = 'facets' satisfies keyof typeof THEME_GAUGES;
export const gaugesOf = (choices: HudChoices): HudGauges => gaugesNamed(themeOf(choices) === null ? choices.get('magnum')?.designs?.['gauges'] : THEME_DESIGN);

// A colour as numbers: red, green and blue, 0 to 255, and how solid it is, 0 to 1.
export type Rgba = readonly [red: number, green: number, blue: number, solid: number];
export function rgbaOf(colour: string): Rgba {
    const at = (i: number): number => Number.parseInt(colour.slice(i, i + 2), 16);
    return [at(1), at(3), at(5), colour.length > 7 ? at(7) / 255 : 1];
}

// The game draws in two ways on the team colour of a sign: in white (the flag, the ball, the arrows of a base) or in this dark (the
// letter of a point). On a very light colour the white would not be seen, and on a very dark one the dark, so there it is drawn in the
// other one (the owner, 2026-12-29: white enemies made the rugby goal's sign an empty square). The battle's pictures (src/hud_pictures.ts)
// and the editor's page both ask here. How light: 0 for black, 1 for white, as the eye sees it; the game's own two are 0.43 and 0.32.
export const HUD_DRAWN = { white: '#ffffff', dark: '#001926' } as const;
export type HudDrawn = keyof typeof HUD_DRAWN;
export function drawnOn([red, green, blue]: Rgba, own: HudDrawn): HudDrawn {
    const seen = (n: number): number => (n / 255 <= 0.04045 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4);
    const light = 0.2126 * seen(red) + 0.7152 * seen(green) + 0.0722 * seen(blue);
    if (own === 'white') return light > 0.55 ? 'dark' : 'white';
    return light < 0.1 ? 'white' : 'dark';
}

const FAR = 4000;
const within = (value: unknown, least: number, most: number): value is number => typeof value === 'number' && value >= least && value <= most;
const isSize = (value: unknown): value is number => within(value, 50, 200);
const isEmpty = (value: object): boolean => Object.keys(value).length === 0;
const isPoint = (value: unknown): value is HudPoint => typeof value === 'string' && Object.keys(HUD_POINTS).includes(value);

function readPlace(value: unknown): HudPlace | null {
    if (!isRecord(value)) return null;
    const { at, x, y, size, edge } = value;
    if (!isPoint(at) || !within(x, -FAR, FAR) || !within(y, -FAR, FAR) || !isSize(size)) return null;
    return { at, x, y, size, ...(edge === true ? { edge } : {}) };
}

function readColours(value: unknown, names: readonly string[]): Record<string, string> {
    const colours: Record<string, string> = {};
    if (!isRecord(value)) return colours;
    for (const name of names) {
        const colour = value[name];
        if (typeof colour === 'string' && /^#[\da-f]{6}([\da-f]{2})?$/i.test(colour)) colours[name] = colour;
    }
    return colours;
}

function readDesigns(value: unknown, of: Readonly<Record<string, readonly string[]>>): Record<string, string> {
    const designs: Record<string, string> = {};
    if (!isRecord(value)) return designs;
    for (const [one, names] of Object.entries(of)) {
        const name = value[one];
        if (typeof name === 'string' && names.includes(name)) designs[one] = name;
    }
    return designs;
}

function readSigns(value: unknown, names: readonly HudSignName[]): HudSigns {
    const signs: Partial<Record<HudSignName, HudSign>> = {};
    if (!isRecord(value)) return signs;
    for (const name of names) {
        const saved = value[name];
        if (!isRecord(saved)) continue;
        const { size, off } = saved;
        const sign: HudSign = { ...(isSize(size) ? { size } : {}), ...(off === true ? { off } : {}) };
        if (!isEmpty(sign)) signs[name] = sign;
    }
    return signs;
}

// The parts in a saved text, unchecked; none for no text, a broken one or another version's.
function savedParts(text: string | null): Record<string, unknown> {
    let saved: unknown;
    try {
        saved = text === null ? null : JSON.parse(text);
    } catch {
        return {};
    }
    return isRecord(saved) && saved['v'] === VERSION && isRecord(saved['parts']) ? saved['parts'] : {};
}

export const HUD_PART_NAMES = Object.keys(HUD_PARTS) as readonly HudPartName[];

// A part with nothing good in it is not in the answer, so a part that is there has something changed.
export function readHudChoices(text: string | null): HudChoices {
    const choices = new Map<HudSavedName, HudChoice>();
    const saved = savedParts(text);
    for (const name of SAVED_NAMES) {
        const part = saved[name];
        if (!isRecord(part)) continue;
        const place = readPlace(part['place']);
        const solid = part['solid'];
        const signs = readSigns(part['signs'], SAVED[name].signs);
        const colours = readColours(part['colours'], SAVED[name].colours);
        const designs = readDesigns(part['designs'], designsOf(name));
        const choice: HudChoice = {
            ...(place === null ? {} : { place }),
            ...(within(solid, 10, 100) ? { solid } : {}),
            ...(part['off'] === true && !staysOn(name) ? { off: true } : {}),
            ...(isEmpty(signs) ? {} : { signs }),
            ...(isEmpty(colours) ? {} : { colours }),
            ...(isEmpty(designs) ? {} : { designs }),
        };
        if (!isEmpty(choice)) choices.set(name, choice);
    }
    return choices;
}

const without = (from: unknown, names: readonly string[]): Record<string, unknown> =>
    Object.fromEntries(Object.entries(isRecord(from) ? from : {}).filter(([name]) => !names.includes(name)));

// The text to save for these choices, or null when nothing is changed (then the key is removed). What `before`, the text saved until
// now, has that this version does not know (a part, a field, a sign, a colour, what has a design) goes back in as it was, so an older version never deletes a
// newer one's work; null for `before` drops it.
export function writeHudChoices(before: string | null, choices: HudChoices): string | null {
    const saved = savedParts(before);
    const parts = without(saved, SAVED_NAMES);
    for (const name of SAVED_NAMES) {
        const { place, solid, off, signs, colours, designs } = choices.get(name) ?? {};
        const { signs: signNames, colours: colourNames } = SAVED[name];
        const old = isRecord(saved[name]) ? saved[name] : {};
        const allColours = without(old['colours'], colourNames);
        for (const colour of colourNames) if (colours?.[colour] !== undefined) allColours[colour] = colours[colour];
        const allDesigns = { ...without(old['designs'], Object.keys(designsOf(name))), ...designs };
        const oldSigns = isRecord(old['signs']) ? old['signs'] : {};
        const allSigns = without(oldSigns, signNames);
        for (const one of signNames) {
            const { size, off: signOff } = signs?.[one] ?? {};
            const sign = {
                ...without(oldSigns[one], ['size', 'off']),
                ...(size === undefined ? {} : { size: Math.round(size) }),
                ...(signOff === undefined ? {} : { off: signOff }),
            };
            if (!isEmpty(sign)) allSigns[one] = sign;
        }
        const part = {
            ...without(old, ['place', 'solid', 'off', 'signs', 'colours', 'designs']),
            ...(place === undefined ? {} : { place: { ...place, x: Math.round(place.x), y: Math.round(place.y), size: Math.round(place.size) } }),
            ...(solid === undefined ? {} : { solid: Math.round(solid) }),
            ...(off === undefined ? {} : { off }),
            ...(isEmpty(allSigns) ? {} : { signs: allSigns }),
            ...(isEmpty(allColours) ? {} : { colours: allColours }),
            ...(isEmpty(allDesigns) ? {} : { designs: allDesigns }),
        };
        if (!isEmpty(part)) parts[name] = part;
    }
    return isEmpty(parts) ? null : JSON.stringify({ v: VERSION, parts });
}
