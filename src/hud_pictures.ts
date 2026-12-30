// The pictures of the battle screen's buttons in the player's colours (build-plan 52c): the icon, what is behind it, and the box of the
// emoji button's key sign; and what is behind the scores, their bars and the effects, the kill log's weapon signs and every sign in a team's colour (52d), the lock mark, the self-destruct stripes and the target warning (52f). The game draws all of them from flat pictures: one sheet with the supplies' buttons, small ones for the others.
// Where it hands such a picture on to be drawn, one call of ours gives it a repainted copy in its place. That happens once for each
// picture, when a battle's buttons are first made; nothing of it runs while the game draws. A picture nobody recoloured gets no call.
// Built into js/injector.js; the game's edited code reaches it as window.__kaspHudPictures.
import type { KaspEdit } from './patch_edits';
import { findShape } from './patch_search';
import { LOCK_GLOW, LOCK_SIDE, type HudStrokes } from './hud_designs';
import type { HudThemePaints } from './hud_theme_paint';
import { HUD_DRAWN, HUD_SIDES, HUD_SIDE_NAMES, drawnOn, lockDesign, rgbaOf, sideColour, type HudChoices, type HudPartName, type HudSavedName, type HudSide, type Rgba } from './hud_choices';

// ---- the pixels: four numbers each, red, green, blue and how solid, 0 to 255 ----

type Pixels = Uint8ClampedArray;

// A cell of the sheet: a flat icon over a flat ground, each with its own colour. `whole` is the icon as it is seen, over the ground.
interface Layers {
    readonly ground: Rgba;
    readonly icon: Rgba;
    readonly whole: Rgba;
}

const near = (a: Rgba, b: Rgba, most: number): boolean => [0, 1, 2].every((i) => Math.abs((a[i] ?? 0) - (b[i] ?? 0)) <= most);
// a ground this solid lets nothing through: icon and ground are told apart by their colours, not by how solid they are
const isSolid = (colour: Rgba): boolean => colour[3] > 0.99;

// The two colours most of a cell is made of, or null for an empty one: the ground, then the icon.
function layersOf(data: Pixels, ready: Layers | null): Layers | null {
    const counts = new Map<number, number>();
    for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        const key = ((data[i] ?? 0) * 0x1000000 + ((data[i + 1] ?? 0) << 16) + ((data[i + 2] ?? 0) << 8) + (data[i + 3] ?? 0)) >>> 0;
        counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const flats = [...counts].sort((a, b) => b[1] - a[1]).map(([key]): Rgba => [key >>> 24, (key >>> 16) & 255, (key >>> 8) & 255, (key & 255) / 255]);
    const ground = flats[0];
    // (the pixels of a soft edge are too few to count, but the ground's own come in two shades one step apart)
    const whole = ground === undefined ? undefined : flats.find((flat) => !near(flat, ground, 16) || Math.abs(flat[3] - ground[3]) > 0.06);
    if (ground === undefined || whole === undefined) return null;
    if (isSolid(ground)) return { ground, icon: whole, whole };
    const solid = (whole[3] - ground[3]) / (1 - ground[3]);
    const own = (i: 0 | 1 | 2): number => (whole[i] * whole[3] - ground[i] * ground[3] * (1 - solid)) / solid;
    const icon: Rgba = [own(0), own(1), own(2), solid];
    // a faint icon's own colour is not read exactly: it is the ready one's
    return { ground, whole, icon: ready !== null && near(icon, ready.icon, 24) ? [ready.icon[0], ready.icon[1], ready.icon[2], solid] : icon };
}

// what the game draws on a button lit up in the icon's colour: white, and dark on a white one
const ON_COLOUR = [255, 255, 255] as const;
const ON_WHITE = [0, 25, 38] as const;

// One cell in the player's colours. `ready` is the button's first cell, null for that one itself: a cell with its ground is a ready or a
// resting button, one with a solid ground is lit up in the icon's colour, any other (the red of a blocked supply) keeps the game's ground.
export function repaintCell(data: Pixels, ready: Layers | null, icon: Rgba | null, ground: Rgba | null): Layers | null {
    const cell = layersOf(data, ready);
    if (cell === null) return null;
    const first = ready ?? cell;
    const resting = near(cell.ground, first.ground, 2) && Math.abs(cell.ground[3] - first.ground[3]) < 0.02;
    const lit = !resting && isSolid(cell.ground);
    let below = cell.ground;
    let above = cell.icon;
    if (resting && ground !== null) below = ground;
    if (icon !== null) {
        const [red, green, blue, solid] = icon;
        if (lit) below = [red, green, blue, 1];
        above = lit ? [...(Math.min(red, green, blue) > 200 ? ON_WHITE : ON_COLOUR), solid] : [red, green, blue, solid * cell.icon[3]];
    }
    if (below === cell.ground && above === cell.icon) return cell;

    const { ground: was, whole } = cell;
    // the colour in which icon and ground are furthest apart
    const far = ([0, 1, 2] as const).reduce((a, b) => (Math.abs(whole[b] - was[b]) > Math.abs(whole[a] - was[a]) ? b : a));
    for (let i = 0; i < data.length; i += 4) {
        const solid = (data[i + 3] ?? 0) / 255;
        if (solid === 0) continue;
        // how much of this pixel the icon covers, and how much the ground (less than all of it only in its round corners)
        let covers = 0;
        if (!isSolid(was)) covers = (solid - was[3] - 0.004) / (whole[3] - was[3] - 0.004);
        else if (solid > 0.99) covers = ((data[i + far] ?? 0) - was[far]) / (whole[far] - was[far]);
        covers = Math.max(0, Math.min(1, covers));
        const under = covers > 0 ? 1 : Math.min(1, solid / was[3]);
        const top = covers * above[3];
        const low = under * below[3] * (1 - top);
        const all = top + low;
        for (const c of [0, 1, 2] as const) data[i + c] = all === 0 ? 0 : (above[c] * top + below[c] * low) / all;
        data[i + 3] = all * 255;
    }
    return cell;
}

// A picture of one flat colour. An icon keeps how solid it is where it is, a ground is made as solid as the colour says.
export function repaintFlat(data: Pixels, colour: Rgba, isGround: boolean): void {
    let most = 255;
    if (isGround) {
        most = 1;
        for (let i = 3; i < data.length; i += 4) most = Math.max(most, data[i] ?? 0);
    }
    for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        for (const c of [0, 1, 2] as const) data[i + c] = colour[c];
        data[i + 3] = ((data[i + 3] ?? 0) / most) * colour[3] * 255;
    }
}

// An effect's picture: a sign of any colours on a flat ground. The sign keeps its colours, and the ground its shape: its rim is fainter
// than its middle. Where a pixel is part sign and part ground, only the ground's part changes.
export function repaintBehind(data: Pixels, width: number, colour: Rgba): void {
    type Colour = readonly [number, number, number];
    const at = (i: number): Colour => [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0];
    const apart = (a: Colour, b: Colour): number => Math.max(...([0, 1, 2] as const).map((c) => Math.abs(a[c] - b[c])));
    const counts = new Map<number, { readonly of: Colour; count: number }>();
    for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        const of = at(i);
        const key = of[0] * 0x10000 + of[1] * 0x100 + of[2];
        const same = counts.get(key);
        if (same === undefined) counts.set(key, { of, count: 1 });
        else same.count++;
    }
    const [most] = [...counts.values()].sort((a, b) => b.count - a.count);
    if (most === undefined) return;
    const was = most.of;
    // the sign's own colours, and the pixels that have one: like the four round them, so never one of its soft edges
    const signs: Colour[] = [];
    const whole = new Map<number, Colour>();
    for (let i = width * 4; i < data.length - width * 4; i += 4) {
        const own = at(i);
        if (data[i + 3] !== 255 || apart(own, was) <= 24 || [-4, 4, -width * 4, width * 4].some((step) => apart(at(i + step), own) > 3)) continue;
        const known = signs.find((sign) => apart(sign, own) <= 8);
        if (known === undefined) signs.push(own);
        whole.set(i, known ?? own);
    }
    const far = (a: Colour): number => Math.hypot(a[0] - was[0], a[1] - was[1], a[2] - was[2]);
    // how much of a pixel's colour is the sign's: its place on the way from the ground to the sign colour it fits best, one that is close by
    // when there is one; all of it when it fits none
    const beside = [-2, -1, 0, 1, 2].flatMap((row) => [-2, -1, 0, 1, 2].map((column) => (row * width + column) * 4));
    const share = (own: Colour, i: number): number => {
        if (apart(own, was) <= 3) return 0;
        const close = new Set<Colour>();
        for (const step of beside) {
            const sign = whole.get(i + step);
            if (sign !== undefined) close.add(sign);
        }
        let [best, least] = [1, 24];
        for (const sign of close.size > 0 ? close : signs) {
            const way = far(sign);
            const along = ([0, 1, 2] as const).reduce<number>((sum, c) => sum + (own[c] - was[c]) * (sign[c] - was[c]), 0) / (way * way);
            const part = Math.max(0, Math.min(1, along));
            const off = Math.hypot(...([0, 1, 2] as const).map((c) => own[c] - was[c] - part * (sign[c] - was[c])));
            if (off < least) [best, least] = [part, off];
        }
        return best;
    };
    for (let i = 0; i < data.length; i += 4) {
        const solid = (data[i + 3] ?? 0) / 255;
        if (solid === 0) continue;
        const own = at(i);
        const under = solid * (1 - share(own, i));
        const all = solid - under + under * colour[3];
        for (const c of [0, 1, 2] as const) data[i + c] = all === 0 ? 0 : (own[c] * solid - was[c] * under + colour[c] * under * colour[3]) / all;
        data[i + 3] = all * 255;
    }
}

// A sign of the kill log's sheet: white with a soft dark edge, which stays dark. One with a colour of its own (yellow) is not changed.
export function repaintMark(data: Pixels, colour: Rgba): void {
    for (let i = 0; i < data.length; i += 4) {
        const [red, green, blue] = [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0];
        if ((data[i + 3] ?? 0) >= 64 && Math.max(red, green, blue) - Math.min(red, green, blue) > 48) return;
    }
    for (let i = 0; i < data.length; i += 4) {
        for (const c of [0, 1, 2] as const) data[i + c] = ((data[i + c] ?? 0) * colour[c]) / 255;
        data[i + 3] = (data[i + 3] ?? 0) * colour[3];
    }
}

// A lock mark: lines in one red with a soft glow of it round them, on Gauss's a thin white line too. What it has of that red becomes the
// player's, so the glow stays as soft as it is and white stays white; all of it is made as solid as the colour says.
const LOCK_RED = [255, 49, 49] as const;
export function repaintLock(data: Pixels, colour: Rgba): void {
    for (let i = 0; i < data.length; i += 4) {
        const [red, green, blue] = [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0];
        // (the faintest pixels of the glow are rounded to a redder red)
        const share = Math.min(1, (Math.max(red, green, blue) - Math.min(red, green, blue)) / (LOCK_RED[0] - LOCK_RED[1]));
        for (const c of [0, 1, 2] as const) data[i + c] = (data[i + c] ?? 0) + share * (colour[c] - LOCK_RED[c]);
        data[i + 3] = (data[i + 3] ?? 0) * colour[3];
    }
}

// A design of ours in a lock mark's place, drawn as big as the picture is (`side`): its glow under it, then its lines, all of it as solid as
// the colour says.
function drawLock(on: CanvasRenderingContext2D, design: HudStrokes, [red, green, blue, solid]: Rgba, side: number): void {
    const scale = side / LOCK_SIDE;
    // (another size empties a canvas)
    on.canvas.width = on.canvas.height = side;
    on.setTransform(scale, 0, 0, scale, side / 2, side / 2);
    on.fillStyle = on.strokeStyle = `rgb(${red} ${green} ${blue})`;
    for (const glow of [LOCK_GLOW.solid, 0]) {
        on.shadowColor = `rgb(${red} ${green} ${blue} / ${glow})`;
        // (a shadow is blurred in the canvas's own pixels, half as far as its number)
        on.shadowBlur = 2 * LOCK_GLOW.far * scale;
        for (const [path, wide] of design) {
            on.lineWidth = wide;
            if (wide === 0) on.fill(new Path2D(path));
            else on.stroke(new Path2D(path));
        }
    }
    on.globalCompositeOperation = 'destination-in';
    on.fillStyle = `rgb(0 0 0 / ${solid})`;
    on.fillRect(-LOCK_SIDE / 2, -LOCK_SIDE / 2, LOCK_SIDE, LOCK_SIDE);
}

// A sign of the target warning: a white turret sign on a flat red triangle, with or without a half solid frame of the same red round it. The
// icon stands only where the triangle is whole; the frame stays half as solid as the triangle. Null keeps the game's colour.
const ALERT = { icon: [255, 255, 255, 1], ground: [255, 50, 51, 1] } as const;
export function repaintAlert(data: Pixels, icon: Rgba | null, ground: Rgba | null): void {
    const above: Rgba = icon ?? ALERT.icon;
    const below: Rgba = ground ?? ALERT.ground;
    for (let i = 0; i < data.length; i += 4) {
        const solid = data[i + 3] ?? 0;
        const [red, green, blue] = [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0];
        const covers = solid < 250 ? 0 : 1 - Math.min(1, (Math.max(red, green, blue) - Math.min(red, green, blue)) / (ALERT.ground[0] - ALERT.ground[1]));
        const top = covers * above[3];
        const low = below[3] * (1 - top);
        const all = top + low;
        for (const c of [0, 1, 2] as const) data[i + c] = all === 0 ? 0 : (above[c] * top + below[c] * low) / all;
        data[i + 3] = solid * all;
    }
}

// A sign of a side: flat in the game's blue or red, with white, dark or nothing on it. What it has of that colour becomes the player's, so
// white and grey stay as they are and dark stays dark, unless it could not be seen on his colour (redrawn). A picture is of the side it has
// most of; null for a side keeps the game's colour.
const SIDES = HUD_SIDE_NAMES.map((side) => {
    const own = rgbaOf(HUD_SIDES[side]);
    const [red, green, blue] = own;
    return { side, own, gap: Math.max(red, green, blue) - Math.min(red, green, blue), hue: hueOf(red, green, blue) };
});
const NEAR_HUE = 35;
function hueOf(red: number, green: number, blue: number): number {
    const most = Math.max(red, green, blue);
    const gap = most - Math.min(red, green, blue);
    if (gap === 0) return Number.NaN;
    return 60 * (most === red ? (green - blue) / gap : most === green ? 2 + (blue - red) / gap : 4 + (red - green) / gap);
}
export function repaintSide(data: Pixels, width: number, colours: Readonly<Record<HudSide, Rgba | null>>): void {
    const found = SIDES.map((one) => ({ ...one, places: [] as (readonly [at: number, share: number])[], all: 0 }));
    for (let i = 0; i < data.length; i += 4) {
        const [red, green, blue, solid] = [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0, data[i + 3] ?? 0];
        if (solid === 0) continue;
        const hue = hueOf(red, green, blue);
        // (the hue of a red goes from -60 to 60)
        const of = found.find((one) => Math.abs(hue - one.hue) <= NEAR_HUE);
        if (of === undefined) continue;
        const share = (Math.max(red, green, blue) - Math.min(red, green, blue)) / of.gap;
        of.places.push([i, share]);
        of.all += share * solid;
    }
    const most = found.reduce((a, b) => (b.all > a.all ? b : a));
    const colour = colours[most.side];
    if (colour === null) return;
    const done = redrawn(data, width, most.places, most.own, colour);
    for (const [i, share] of most.places) {
        if (!done.has(i)) for (const c of [0, 1, 2] as const) data[i + c] = (data[i + c] ?? 0) + share * (colour[c] - most.own[c]);
    }
}

// What is drawn on a sign, in the other of the two ways where it would not be seen on this colour (drawnOn); the answer is the pixels it
// has painted, ground under their soft edges and all. A drawing is a patch of one tone, white or dark, with the ground all round it: a
// dark line round the whole sign touches the picture's edge or its empty corners and stays, and so does a patch with both tones in it.
function redrawn(data: Pixels, width: number, places: readonly (readonly [at: number, share: number])[], was: Rgba, colour: Rgba): ReadonlySet<number> {
    const done = new Set<number>();
    const [onWhite, onDark] = [drawnOn(colour, 'white'), drawnOn(colour, 'dark')];
    if (onWhite === 'white' && onDark === 'dark') return done;
    const shares = new Map(places);
    // (the ground itself, which a patch ends at)
    const seen = new Set(places.filter(([, share]) => share >= 0.9).map(([i]) => i));
    const line = width * 4;
    for (let first = 0; first < data.length; first += 4) {
        if (seen.has(first) || data[first + 3] === 0) continue;
        const patch = [first];
        seen.add(first);
        let inside = true;
        const tones = { white: 0, dark: 0, other: 0 };
        // (it grows while it is walked)
        for (const i of patch) {
            const values = [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0];
            // the soft edges are half ground: they say nothing of the tone
            if ((shares.get(i) ?? 0) < 0.3) tones[Math.min(...values) >= 160 ? 'white' : Math.max(...values) <= 90 ? 'dark' : 'other']++;
            const across = i % line;
            const beside = [...(across > 0 ? [i - 4] : []), ...(across < line - 4 ? [i + 4] : []), i - line, i + line];
            if (beside.length < 4) inside = false;
            for (const next of beside) {
                if (next < 0 || next >= data.length || data[next + 3] === 0) inside = false;
                else if (!seen.has(next)) {
                    seen.add(next);
                    patch.push(next);
                }
            }
        }
        const all = tones.white + tones.dark + tones.other;
        const own = tones.white > all * 0.8 ? 'white' : tones.dark > all * 0.8 ? 'dark' : null;
        const drawn = own === 'white' ? onWhite : own === 'dark' ? onDark : own;
        if (!inside || own === null || drawn === null || drawn === own) continue;
        const [from, to] = [rgbaOf(HUD_DRAWN[own]), rgbaOf(HUD_DRAWN[drawn])];
        const way = ([0, 1, 2] as const).map((c) => was[c] - from[c]);
        const far = way.reduce((sum, n) => sum + n * n, 0);
        for (const i of patch) {
            // how much of the pixel is ground: its place on the way from the drawing's tone to the ground's colour
            const along = way.reduce((sum, n, c) => sum + n * ((data[i + c] ?? 0) - (from[c] ?? 0)), 0) / far;
            const ground = Math.max(0, Math.min(1, along));
            for (const c of [0, 1, 2] as const) data[i + c] = ground * colour[c] + (1 - ground) * to[c];
            done.add(i);
        }
    }
    return done;
}

// ---- the game's pictures ----

// The sheet: a column for each button (the flag and the ball stand in the grenade's place), a row for each state: ready, resting,
// blocked, pressed. The nuclear charge's column is its icon alone; its ground is the devices'.
const COLUMNS: readonly HudPartName[] = ['repair', 'armour', 'damage', 'speed', 'mine', 'gold', 'grenade', 'grenade', 'grenade', 'nuclear'];
const ROWS = 4;
// The buttons whose ground is a picture of its own, all three the same one, by the game's names of what they are for; and the parts of the
// score, by our own names: both sides have the same two pictures.
const ON_SCORE = ['scoreBlue', 'barBlue', 'barRed', 'scoreRed'] as const satisfies readonly HudPartName[];
const ON_GROUND: ReadonlyMap<string, HudPartName> = new Map([
    ['NUCLEAR', 'nuclear'],
    ['WEAPON_DEVICE', 'turret'],
    ['HULL_DEVICE', 'hull'],
    ...ON_SCORE.map((name) => [name, name] as const),
]);

// The game's holder of a loaded picture: one field.
export type HudHeld = Record<string, unknown>;
type Part = 'icon' | 'ground' | 'key';

export interface HudPictures {
    // each gives back a repainted copy, or what it got when the player did not recolour it, and after an error of ours
    readonly sheet: (held: HudHeld) => HudHeld;
    readonly picture: (name: HudPartName, part: Part, held: HudHeld) => HudHeld;
    // The ground of a button of the row or of a part of the score: `put` is the game's own step that makes it ready to be drawn, `game` what it made of its own.
    readonly ground: <T extends object>(type: unknown, game: T, held: HudHeld, put: (held: HudHeld) => T) => T;
    // An effect's picture and the kill log's sheet of signs, which the game draws on their own: `game` is one as the game loaded it, `open` and
    // `make` its own steps to the holder in it and back. `map` says where each sign is, a line for each, and `names` which are the weapons'.
    readonly effect: <T extends object>(game: T, open: (game: T) => HudHeld, make: (held: HudHeld) => T) => T;
    readonly marks: <T extends object>(game: T, open: (game: T) => HudHeld, make: (held: HudHeld) => T, map: string, names: readonly string[]) => T;
    // One of the three lock marks, in the same way: the game's in the player's colour, or the design he picked for it.
    readonly lock: <T extends object>(game: T, open: (game: T) => HudHeld, make: (held: HudHeld) => T, turret: string) => T;
    // One of the two pictures of the self-destruct stripes: a stripe, or else the shade behind them.
    readonly destroy: <T extends object>(game: T, open: (game: T) => HudHeld, make: (held: HudHeld) => T, isStripe: boolean) => T;
    // One of the signs of the target warning, which the game's server sends for each battle.
    readonly alert: <T extends object>(game: T, open: (game: T) => HudHeld, make: (held: HudHeld) => T) => T;
    // One of all the battle screen's pictures, by the game's name of it: a sign of a side in the player's colour of that side.
    readonly team: <T extends object>(game: T, open: (game: T) => HudHeld, make: (held: HudHeld) => T, name: unknown) => T;
    // One of the signs over the map, only with a theme, and the size the game draws it at, by its two fields: ours has room round the sign.
    readonly marker: <T extends object>(game: T, open: (game: T) => HudHeld, make: (held: HudHeld) => T) => T;
    readonly markerSize: <S extends object>(game: object, size: S, wide: string, high: string) => S;
}

// The signs of a side, by the game's names: those of the battle screen's pictures ("ctfBlueBase", "hudBattleScoreCPRedA"), and those on the
// kill log's sheet ("blue_flag", "red-a").
const SIDE_PICTURE = /Blue|Red(?![a-z])/;
const SIDE_MARK = /^(?:blue|red)[-_]/;

export const colourOf = (choices: HudChoices, name: HudSavedName, part: Part | 'mark' | 'target' | 'stripes' | 'glow'): Rgba | null => {
    const { off, colours } = choices.get(name) ?? {};
    const colour = off === true ? undefined : colours?.[part];
    return colour === undefined ? null : rgbaOf(colour);
};

// `image`: the holder's field with the picture itself. `theme`: what a full theme makes of some of them, in the stead of his colours.
export function hudPictures(image: string, choices: HudChoices, warn: (line: string) => void, theme: HudThemePaints | null = null): HudPictures {
    // one copy for each of the game's pictures: it keeps those it has drawn, and its canvas for them has an end (a copy goes when the game
    // lets its picture go: those of the target warning come from its server)
    const made = new WeakMap<HudHeld, Map<string, HudHeld>>();
    const sideOwn = (side: HudSide): Rgba | null => {
        const colour = sideColour(choices, side);
        return colour === null ? null : rgbaOf(colour);
    };
    const sides = { allies: sideOwn('allies'), enemies: sideOwn('enemies') };
    const hasSides = sides.allies !== null || sides.enemies !== null;
    // (the effects are many pictures: what goes wrong with all of them is said once)
    const told = new Set<string>();
    const say = (what: string, line: string): void => {
        if (!told.has(what)) warn(line);
        told.add(what);
    };

    function copy(held: HudHeld, what: string, paint: (on: CanvasRenderingContext2D, w: number, h: number) => void): HudHeld {
        const copies = made.get(held) ?? new Map<string, HudHeld>();
        made.set(held, copies);
        const before = copies.get(what);
        if (before !== undefined) return before;
        let copied = held;
        try {
            const picture = held[image] as HTMLImageElement;
            const canvas = document.createElement('canvas');
            canvas.width = picture.width;
            canvas.height = picture.height;
            const on = canvas.getContext('2d', { willReadFrequently: true });
            if (on === null) throw new Error('no canvas');
            on.drawImage(picture, 0, 0);
            paint(on, canvas.width, canvas.height);
            copied = Object.assign(Object.create(Object.getPrototypeOf(held)), held, { [image]: canvas });
        } catch (error) {
            say(what, `the colours of ${what} could not be painted, they stay the game's: ${String(error)}`);
        }
        copies.set(what, copied);
        return copied;
    }

    // what the game loaded, and ours of it: it is loaded once for the page, so it is painted once too
    const loaded = new WeakMap<object, unknown>();
    function reload<T extends object>(game: T, open: (game: T) => HudHeld, make: (held: HudHeld) => T, what: string, paint: Parameters<typeof copy>[2]): T {
        const before = loaded.get(game);
        if (before !== undefined) return before as T;
        let ours = game;
        try {
            const held = open(game);
            const painted = copy(held, what, paint);
            if (painted !== held) ours = make(painted);
        } catch (error) {
            say(what, `${what} could not be used, the game's stay: ${String(error)}`);
        }
        loaded.set(game, ours);
        return ours;
    }

    const flat = (on: CanvasRenderingContext2D, w: number, h: number, colour: Rgba, isGround: boolean): void => {
        const pixels = on.getImageData(0, 0, w, h);
        repaintFlat(pixels.data, colour, isGround);
        on.putImageData(pixels, 0, 0);
    };

    // a picture that is painted as a whole, all of it by one rule
    const whole =
        (repaint: (data: Pixels, width: number) => void): Parameters<typeof copy>[2] =>
        (on, w, h) => {
            const pixels = on.getImageData(0, 0, w, h);
            repaint(pixels.data, w);
            on.putImageData(pixels, 0, 0);
        };

    const picture: HudPictures['picture'] = (name, part, held) => {
        const colour = colourOf(choices, name, part);
        return colour === null ? held : copy(held, `the ${name} part's ${part}`, (on, w, h) => flat(on, w, h, colour, part === 'ground'));
    };

    return {
        picture,
        sheet: (held) =>
            copy(held, 'the buttons', (on, width, height) => {
                const [w, h] = [width / COLUMNS.length, height / ROWS];
                if (!Number.isInteger(w) || !Number.isInteger(h)) throw new Error(`a sheet of ${width} by ${height}`);
                COLUMNS.forEach((name, column) => {
                    const [icon, ground] = [colourOf(choices, name, 'icon'), colourOf(choices, name, 'ground')];
                    const alone = name === 'nuclear';
                    if (icon === null && (alone || ground === null)) return;
                    let ready: Layers | null = null;
                    for (let row = 0; row < ROWS; row++) {
                        const pixels = on.getImageData(column * w, row * h, w, h);
                        if (!alone) {
                            const cell = repaintCell(pixels.data, ready, icon, ground);
                            ready ??= cell;
                        } else if (icon !== null) repaintFlat(pixels.data, icon, false);
                        on.putImageData(pixels, column * w, row * h);
                    }
                });
            }),
        ground: (type, game, held, put) => {
            const name = ON_GROUND.get(String(type));
            if (name === undefined || colourOf(choices, name, 'ground') === null) return game;
            const ours = picture(name, 'ground', held);
            try {
                return ours === held ? game : put(ours);
            } catch (error) {
                warn(`the ${name} part's ground could not be used, it stays the game's: ${String(error)}`);
                return game;
            }
        },
        effect: (game, open, make) => {
            if (theme !== null) return reload(game, open, make, 'the active effects', theme.effect);
            const colour = colourOf(choices, 'effects', 'ground');
            if (colour === null) return game;
            return reload(game, open, make, "the effects' ground", whole((data, w) => repaintBehind(data, w, colour)));
        },
        lock: (game, open, make, turret) => {
            if (theme !== null) return reload(game, open, make, 'the lock mark', theme.lock(turret));
            const colour = colourOf(choices, 'lock', 'target');
            const design = lockDesign(choices, turret);
            // (a mark made bigger is drawn finer than the game's own, which is 128 pixels)
            const side = (choices.get('lock')?.place?.size ?? 100) > 128 ? 256 : 128;
            if (design !== null) return reload(game, open, make, 'the lock mark', (on) => drawLock(on, design, colour ?? [...LOCK_RED, 1], side));
            return colour === null ? game : reload(game, open, make, 'the lock mark', whole((data) => repaintLock(data, colour)));
        },
        // (the shade is as solid as its colour says, a stripe keeps how it fades)
        destroy: (game, open, make, isStripe) => {
            if (theme !== null) return isStripe ? reload(game, open, make, 'the self-destruct stripes', theme.stripes) : game;
            const colour = colourOf(choices, 'destroy', isStripe ? 'stripes' : 'glow');
            const what = isStripe ? 'the self-destruct stripes' : 'the shade of the self-destruct stripes';
            return colour === null ? game : reload(game, open, make, what, (on, w, h) => flat(on, w, h, colour, !isStripe));
        },
        alert: (game, open, make) => {
            if (theme !== null) return reload(game, open, make, 'the target warning', theme.alert);
            const [icon, ground] = [colourOf(choices, 'alert', 'icon'), colourOf(choices, 'alert', 'ground')];
            if (icon === null && ground === null) return game;
            return reload(game, open, make, 'the target warning', whole((data) => repaintAlert(data, icon, ground)));
        },
        marks: (game, open, make, map, names) => {
            const colour = colourOf(choices, 'log', 'mark');
            if (colour === null && !hasSides) return game;
            return reload(game, open, make, "the kill log's signs", (on) => {
                const paint = (wanted: (name: string) => boolean, repaint: (data: Pixels, width: number) => void): void => {
                    // a line: its name, then x, y, width and height (two names can have one place)
                    const places = new Map<string, readonly number[]>();
                    for (const line of map.split('\n')) {
                        const [name = '', ...numbers] = line.trim().split(/\s+/);
                        if (wanted(name)) places.set(numbers.slice(0, 4).join(' '), numbers.slice(0, 4).map(Number));
                    }
                    if (places.size === 0) throw new Error('no such sign on the sheet');
                    for (const [x = 0, y = 0, w = 0, h = 0] of places.values()) {
                        const pixels = on.getImageData(x, y, w, h);
                        repaint(pixels.data, w);
                        on.putImageData(pixels, x, y);
                    }
                };
                if (colour !== null) paint((name) => names.includes(name), (data) => repaintMark(data, colour));
                if (hasSides) paint((name) => SIDE_MARK.test(name), (data, w) => repaintSide(data, w, sides));
            });
        },
        team: (game, open, make, name) => {
            const own = theme?.side(String(name)) ?? null;
            if (own !== null) return reload(game, open, make, 'the signs beside the score', own);
            if (!hasSides || !SIDE_PICTURE.test(String(name))) return game;
            return reload(game, open, make, 'the signs of the teams', whole((data, w) => repaintSide(data, w, sides)));
        },
        marker: (game, open, make) => (theme === null ? game : reload(game, open, make, 'the signs over the map', theme.marker)),
        // (one that could not be painted is still the game's, and as big as it was)
        markerSize: (game, size, wide, high) => {
            if (theme === null || (loaded.get(game) ?? game) === game) return size;
            const was = size as Record<string, number>;
            const more = (field: string): number => (was[field] ?? 0) * theme.markerSize;
            return Object.assign(Object.create(Object.getPrototypeOf(size)), size, { [wide]: more(wide), [high]: more(high) });
        },
    };
}

// ---- the edits ----

const HOOK = 'window.__kaspHudPictures';

// The field of the game's holder of a loaded picture.
//     Ms(WC).h29=function(){var t=this.n77_1.width;if(null==t)throw lo(co("Required value was null."));return t}
export function findHudImage(code: string, warn: (line: string) => void): string | null {
    const held = findShape(code, '=function(){var t=this.«image».width;if(null==t)throw «error»(«say»("Required value was null."));return t}');
    if (held === null) warn("could not find how a picture is held in this bundle, the buttons' pictures stay the game's");
    return held?.names['image'] ?? null;
}

// The game's own steps from a loaded picture to its holder and back, as two functions in the game's code; null when this build has other
// code there. The way back stands in many places, always in the same words: this is where it makes a picture of a text.
//     u.fillStyle="white",u.fillText(t,4,18.5);var a=new HK(r),h=VK.g6g(a);return new xC(h)}
//     Ms(Mj).q6f=function(){if(this.z64_1.r())throw lo(co("Empty texture data"));return this.z64_1.g1(0)}
export function findHudSteps(code: string): { readonly held: string; readonly make: string; readonly holder: string; readonly kind: string } | null {
    const back = findShape(code, '«on».fillStyle="white",«on».fillText(«text»,4,18.5);var «one»=new «holder»(«canvas»),«two»=«maker».«make»(«one»);return new «kind»(«two»)}');
    const opened = findShape(code, '=function(){if(this.«levels».«empty»())throw «error»(«say»("Empty texture data"));return this.«levels».«get»(0)}');
    const held = opened === null ? undefined : /([\w$]+)$/.exec(code.slice(Math.max(0, opened.at - 60), opened.at))?.[1];
    if (back === null || held === undefined) return null;
    const { maker, make, holder = '', kind = '' } = back.names;
    return { held, make: `${maker}.${make}`, holder, kind };
}

// A loaded picture of the game's own, given to one of our calls with both steps.
export const handOver = (call: 'effect' | 'marks' | 'team' | 'lock' | 'destroy' | 'alert' | 'marker', game: string, { held, make }: { readonly held: string; readonly make: string }, more = ''): string =>
    `${HOOK}.${call}(${game},function(t){return t.${held}()},function(t){return ${make}(t)}${more})`;

// Where the row's pictures are made ready for the game's shared sheet: the buttons' icons, the ground of three of them, the key signs' box.
export const findRowPictures = (code: string): ReturnType<typeof findShape> =>
    findShape(
        code,
        '«turret»=«file»(«first»).«load»(),«hull»=«file»(«second»).«load»(),«icons»=«maker».«cut»(«sheet»().«held»(),«whole»(«size»().«w»),«whole»(«size»().«h»),' +
            '«turret».«held»(),«hull».«held»(),«world»),«ground»=«world».«batch».«put»(«back»().«held»()),«keys»=«world».«batch».«put»(«sign»().«held»()),'
    );

// The row's buttons: the sheet, the two devices' icons and the ground of three of them. The edits, or null: with nothing to paint, or (with
// a warning) when this build of the game has other code there.
//     v=mOn(u).r87(),w=mOn(s).r87(),d=de.b12g(BHn().q6f(),Zy(VHn().i4t_1),Zy(VHn().j4t_1),v.q6f(),w.q6f(),e),
//     p=e.c4m_1.w4s(UHn().q6f()),m=e.c4m_1.w4s(FHn().q6f()),…,T=C.v(),I=ZHn(T,JHn(T),d,p,m),
export function patchHudRowPictures(code: string, choices: HudChoices, warn: (line: string) => void): readonly KaspEdit[] | null {
    const has = (name: HudPartName, part: Part): boolean => colourOf(choices, name, part) !== null;
    const sheet = COLUMNS.some((name) => has(name, 'icon') || (name !== 'nuclear' && has(name, 'ground')));
    const grounds = (['nuclear', 'turret', 'hull'] as const).some((name) => has(name, 'ground'));
    const devices = (['turret', 'hull'] as const).filter((name) => has(name, 'icon'));
    if (!sheet && !grounds && devices.length === 0) return null;
    const made = findRowPictures(code);
    const { icons, ground, keys } = made?.names ?? {};
    const used =
        icons === undefined || ground === undefined || keys === undefined
            ? null
            : findShape(code, '«type»=«list».«next»(),«look»=«lookOf»(«type»,«flash»(«type»),«icons»,«ground»,«keys»),', { icons, ground, keys });
    if (made === null || used === null) {
        warn("could not find the row's pictures in this bundle, hud-pictures hook skipped");
        return null;
    }
    const { held, world, batch, put, back } = made.names;
    const edits: KaspEdit[] = [];
    const wrap = (shape: { readonly at: number; readonly text: string }, before: string, what: string, text: string): void => {
        edits.push({ at: shape.at + shape.text.indexOf(`${before}${what}`) + before.length, length: what.length, text });
    };
    const all = `${made.names['sheet']}().${held}()`;
    if (sheet) wrap(made, '(', all, `${HOOK}.sheet(${all})`);
    for (const name of devices) {
        const own = `${made.names[name]}.${held}()`;
        wrap(made, ',', own, `${HOOK}.picture("${name}","icon",${own})`);
    }
    if (grounds) {
        const step = `function(t){return ${world}.${batch}.${put}(t)}`;
        wrap(used, `,${icons},`, String(ground), `${HOOK}.ground(${used.names['type']},${ground},${back}().${held}(),${step})`);
    }
    return edits;
}

// The emoji button's three pictures, each made once for the page.
export const findEmojiPictures = (code: string): ReturnType<typeof findShape> =>
    findShape(
        code,
        '{return «ready»(),«texture»(«icon»().«load»())}function «second»(){return «ready»(),«texture»(«ground»().«load»())}' +
            'function «third»(){return «ready»(),«texture»(«key»())}'
    );

//     function AHn(){return MHn(),IHn(PZ().r87())}function RHn(){return MHn(),IHn(MZ().r87())}function PHn(){return MHn(),IHn(FHn())}
export function patchHudEmojiPictures(code: string, choices: HudChoices, warn: (line: string) => void): readonly KaspEdit[] | null {
    const parts = (['icon', 'ground', 'key'] as const).filter((part) => colourOf(choices, 'emoji', part) !== null);
    if (parts.length === 0) return null;
    const own = findEmojiPictures(code);
    const steps = findHudSteps(code);
    if (own === null || steps === null) {
        warn("could not find the emoji button's pictures in this bundle, hud-emoji-pictures hook skipped");
        return null;
    }
    const { texture, icon, ground, key, load } = own.names;
    const calls = { icon: `${icon}().${load}()`, ground: `${ground}().${load}()`, key: `${key}()` };
    return parts.map((part) => {
        const before = `${texture}(`;
        const text = `${steps.make}(${HOOK}.picture("emoji","${part}",${calls[part]}.${steps.held}()))`;
        return { at: own.at + own.text.indexOf(`${before}${calls[part]})`) + before.length, length: calls[part].length, text };
    });
}

// The overdrive's ground.
//     return zYn(),new sht(16,LC(-4608),kC().w2q_1,n.c4m_1.w4s(dYn().q6f()),new xC(pYn()),
export function patchHudOverdriveGround(code: string, choices: HudChoices, warn: (line: string) => void): readonly KaspEdit[] | null {
    if (colourOf(choices, 'overdrive', 'ground') === null) return null;
    const made = findShape(code, '(16,«colour»(-4608),«white»().«is»,n.«batch».«put»(«ground»().«held»()),new «texture»(«ready»()),');
    if (made === null) {
        warn("could not find the overdrive's ground in this bundle, hud-overdrive-ground hook skipped");
        return null;
    }
    const own = `${made.names['ground']}().${made.names['held']}()`;
    return [{ at: made.at + made.text.indexOf(own), length: own.length, text: `${HOOK}.picture("overdrive","ground",${own})` }];
}

// Where the game puts the ground of a score bar and the one behind a score into its shared sheet, one of each, and hands both to the two sides.
export function findScoreGrounds(code: string): ReturnType<typeof findShape> {
    const half = (side: string): string => `this.«${side}Half»=new «half»(«${side}»(),«mode»,«world»,«fonts».«font»(«kind»()),«hang»,«bar»,«score»),`;
    return findShape(
        code,
        `«bar»=«world».«batch».«put»(«barPicture»().«load»().«held»()),«score»=«world».«batch».«put»(«scorePicture»().«load»().«held»());${half('blue')}${half('red')}`
    );
}

// What is behind the scores and their bars: the game makes the two pictures ready once and gives them to both halves of the score.
//     var s,o=u.c4m_1.w4s(jJ().r87().q6f()),_=u.c4m_1.w4s(yJ().r87().q6f());this.n1hk_1=new hHn(ZGn(),i,u,r.p65(ZA()),n,o,_),
export function patchHudScoreGrounds(code: string, choices: HudChoices, warn: (line: string) => void): readonly KaspEdit[] | null {
    if (!ON_SCORE.some((name) => colourOf(choices, name, 'ground') !== null)) return null;
    const made = findScoreGrounds(code);
    if (made === null) {
        warn("could not find the score's grounds in this bundle, hud-score-grounds hook skipped");
        return null;
    }
    const { bar, score, world, batch, put, load, held, barPicture, scorePicture } = made.names;
    const step = `function(t){return ${world}.${batch}.${put}(t)}`;
    const both = `${bar},${score})`;
    const edits: KaspEdit[] = [];
    let at = 0;
    for (const side of ['Blue', 'Red'] as const) {
        at = made.text.indexOf(both, at + 1);
        for (const [name, game, picture, from] of [[`bar${side}`, bar, barPicture, at], [`score${side}`, score, scorePicture, at + `${bar},`.length]] as const) {
            if (colourOf(choices, name, 'ground') === null) continue;
            edits.push({ at: made.at + from, length: String(game).length, text: `${HOOK}.ground("${name}",${game},${picture}().${load}().${held}(),${step})` });
        }
    }
    return edits;
}
