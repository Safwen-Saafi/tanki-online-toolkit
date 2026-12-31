// A theme's pictures that are made of the game's own (build-plan 52h, src/hud_theme.ts): the active effects, the lock marks, the self-destruct
// stripes, the target warning, the signs beside the score and those over the map. Each is painted once, on a copy of the game's picture, when
// the game loads that one (src/hud_pictures.ts calls these). What says something in the game's sign stays: an effect's and a turret's sign,
// the colour of a side, the sign over the map itself.
import { THEME_EFFECT } from './hud_designs';
import { drawnOn, HUD_SIDES, rgbaOf, sideColour, type HudChoices } from './hud_choices';
import { repaintBehind } from './hud_pictures';
import type { HudThemeStyle } from './hud_theme_choices';

type Context = CanvasRenderingContext2D;
// The game's picture is on the canvas, this wide and high; ours is what it leaves there, of any size (the game draws all these at sizes of its own).
export type HudPaintOver = (on: Context, w: number, h: number) => void;
export const THEME_PAINT_FILES = ['effect', 'lock-striker', 'lock-gauss', 'lock-terminator', 'alert', 'teeth', 'points', 'flag', 'horn'] as const;
type HudPaintFile = (typeof THEME_PAINT_FILES)[number];

export interface HudThemePaints {
    readonly effect: HudPaintOver;
    readonly lock: (turret: string) => HudPaintOver;
    readonly stripes: HudPaintOver;
    readonly alert: HudPaintOver;
    // by the game's name of the picture; null for one that stays the game's
    readonly side: (name: string) => HudPaintOver | null;
    // a sign over the map, and how much bigger the picture is than the game's: the sign on it is as big as before
    readonly marker: HudPaintOver;
    readonly markerSize: number;
}

// A sign of the target warning, a white turret sign on a red triangle: leaves the white sign alone, and says whether it was the one with
// the half solid frame, which the game shows in turn with the other once the lock is complete, and how far down the middle of the white sign
// is: not the same in all of them. (The soft edge of the triangle itself is a little pale too: a pixel with one that is not solid beside it is
// none of the sign's.)
export function turretSign(data: Uint8ClampedArray, w: number): { readonly isFramed: boolean; readonly middle: number } {
    let [half, first, last] = [0, -1, -1];
    const game = data.slice();
    const solidAt = (i: number): number => game[i + 3] ?? 0;
    for (let i = 0; i < data.length; i += 4) {
        const solid = solidAt(i);
        const inside = Math.min(solid, solidAt(i - 4), solidAt(i + 4), solidAt(i - 4 * w), solidAt(i + 4 * w)) >= 250;
        const [red, green, blue] = [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0];
        if (solid > 60 && solid < 200) half++;
        const covers = inside ? 1 - Math.min(1, (Math.max(red, green, blue) - Math.min(red, green, blue)) / 205) : 0;
        data[i] = data[i + 1] = data[i + 2] = 255;
        data[i + 3] = covers * 255;
        if (covers <= 0.5) continue;
        last = Math.floor(i / 4 / w);
        if (first < 0) first = last;
    }
    return { isFramed: half > (data.length / 4) * 0.05, middle: (first + last + 1) / 2 };
}

// The warning's red face, hot or dark: the red that is joined to its middle, `down` pixels from the top. All round it stays as it is, a red
// eye or a lamp in the frame too, and how solid a pixel is: so its frame stands still while the face beats (src/hud_alarms.ts, hudBeat).
export function lightFace(data: Uint8ClampedArray, w: number, down: number, isHot: boolean): void {
    const seen = new Set<number>();
    const next = [Math.round(down) * w + Math.floor(w / 2)];
    for (let at = next.pop(); at !== undefined; at = next.pop()) {
        const i = at * 4;
        if (at < 0 || i >= data.length || seen.has(at)) continue;
        seen.add(at);
        const [red, green, blue] = [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0];
        const share = Math.min(1, (red - Math.max(green, blue) - 60) / 90);
        if (share <= 0) continue;
        for (const [n, [was, more, less]] of ([[red, 60, 0.3], [green, 50, 0.5], [blue, 12, 0.5]] as const).entries()) data[i + n] = was * (1 - share) + (isHot ? was + more : was * less) * share;
        next.push(at - w, at + w, ...(at % w > 0 ? [at - 1] : []), ...(at % w < w - 1 ? [at + 1] : []));
    }
}

// Where a horn stands on a sign over the map: the highest solid pixel this far across what is drawn, from the left (0) to the right (1); and
// how solid the sign is.
export function hornsOn(data: Uint8ClampedArray, w: number, across: number): { readonly feet: readonly [left: readonly [number, number], right: readonly [number, number]]; readonly solid: number } | null {
    let [first, last, most] = [w, -1, 0];
    for (let i = 3; i < data.length; i += 4) {
        const solid = data[i] ?? 0;
        most = Math.max(most, solid);
        if (solid < 40) continue;
        const x = ((i - 3) / 4) % w;
        first = Math.min(first, x);
        last = Math.max(last, x);
    }
    if (last < first) return null;
    const foot = (share: number): readonly [number, number] => {
        const x = Math.round(first + (last - first) * share);
        let y = 0;
        while ((data[(y * w + x) * 4 + 3] ?? 255) < 40) y++;
        return [x, y];
    };
    return { feet: [foot(across), foot(1 - across)], solid: most / 255 };
}

const POINT = /^hudBattleScoreCP(Blue|Red|Neutral)([A-H])$/;
const FLAG = /^hudBattleScoreCTF(?:(Blue|Red)|(?:Left|Right)White)Indicator$/;

// `file`: a loaded file of the theme's, an error when it is not there (then the game's picture stays).
export function hudThemePaints(file: (name: HudPaintFile) => HTMLImageElement, choices: HudChoices, { rims, neutral, warning }: Pick<HudThemeStyle, 'rims' | 'neutral' | 'warning'>): HudThemePaints {
    const canvasOf = (w: number, h: number): Context => {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const on = canvas.getContext('2d');
        if (on === null) throw new Error('no canvas');
        on.imageSmoothingQuality = 'high';
        return on;
    };
    // takes what is on the canvas off it, onto one of its own, and leaves the canvas empty at this size
    const lift = (on: Context, w: number, h: number): HTMLCanvasElement => {
        const was = canvasOf(on.canvas.width, on.canvas.height);
        was.drawImage(on.canvas, 0, 0);
        on.canvas.width = w;
        on.canvas.height = h;
        on.imageSmoothingQuality = 'high';
        return was.canvas;
    };
    const colourOf = (side: string | undefined): string => {
        if (side === 'Blue') return sideColour(choices, 'allies') ?? HUD_SIDES.allies;
        if (side === 'Red') return sideColour(choices, 'enemies') ?? HUD_SIDES.enemies;
        return side === 'Neutral' ? neutral : '#ffffff';
    };
    // one of our white drawings in a colour, its dark edge still dark: a square of the file, as big as this canvas
    const tinted = (from: HTMLImageElement, left: number, w: number, h: number, colour: string): HTMLCanvasElement => {
        const on = canvasOf(w, h);
        const side = from.naturalHeight;
        const draw = (): void => on.drawImage(from, left, 0, side, side, 0, 0, w, h);
        draw();
        on.globalCompositeOperation = 'multiply';
        on.fillStyle = colour;
        on.fillRect(0, 0, w, h);
        on.globalCompositeOperation = 'destination-in';
        draw();
        return on.canvas;
    };

    // the file: a dark disc and a letter from A to H, each a square
    const point =
        (side: string | undefined, letter: string): HudPaintOver =>
        (on, w, h) => {
            const from = file('points');
            const cell = from.naturalHeight;
            const colour = colourOf(side);
            const sign = tinted(from, cell * (letter.charCodeAt(0) - 64), w, h, colour);
            lift(on, w, h);
            on.drawImage(from, 0, 0, cell, cell, 0, 0, w, h);
            if (drawnOn(rgbaOf(colour), 'dark') === 'white') {
                // (a colour so dark that it would not be seen on ours)
                on.fillStyle = neutral;
                on.beginPath();
                on.arc(w / 2, h / 2, w * 0.4, 0, 2 * Math.PI);
                on.fill();
            }
            on.drawImage(sign, 0, 0);
        };
    const flag =
        (side: string | undefined): HudPaintOver =>
        (on, w, h) => {
            const sign = tinted(file('flag'), 0, w, h, colourOf(side));
            lift(on, w, h);
            on.drawImage(sign, 0, 0);
        };

    // Round the sign goes a rim that follows its own outline, and a horn (or a shard of ice) on each side of its top. All of it is as solid as the sign.
    const MORE = 1.44;
    const marker: HudPaintOver = (on, w, h) => {
        const horn = file('horn');
        const found = hornsOn(on.getImageData(0, 0, w, h).data, w, 0.2);
        if (found === null) return;
        // (a small picture is painted bigger, for the horns)
        const scale = Math.max(1, Math.ceil(64 / Math.min(w, h)));
        const [wide, high] = [Math.round(w * MORE) * scale, Math.round(h * MORE) * scale];
        const sign = lift(on, wide, high);
        const [left, top] = [(wide - w * scale) / 2, (high - h * scale) / 2];
        // one of the 32 pixels the smallest of the game's signs is wide
        const one = (Math.min(w, h) * scale) / 32;
        const under = canvasOf(wide, high);
        for (const [n, [x, y]] of found.feet.entries()) {
            const tall = 13.5 * one;
            under.save();
            under.translate(left + x * scale, top + y * scale);
            if (n === 1) under.scale(-1, 1);
            // (its foot is in the lower right corner of the file)
            under.drawImage(horn, -tall * 0.62, -tall * 0.72, (tall * horn.naturalWidth) / horn.naturalHeight, tall);
            under.restore();
        }
        for (const [far, colour] of rims) {
            const rim = canvasOf(wide, high);
            for (let turn = 0; turn < 24; turn++) {
                const way = (turn / 24) * 2 * Math.PI;
                rim.drawImage(sign, left + Math.cos(way) * far * one, top + Math.sin(way) * far * one, w * scale, h * scale);
            }
            rim.globalCompositeOperation = 'source-in';
            rim.fillStyle = colour;
            rim.fillRect(0, 0, wide, high);
            under.drawImage(rim.canvas, 0, 0);
        }
        on.globalAlpha = found.solid;
        on.drawImage(under.canvas, 0, 0);
        on.globalAlpha = 1;
        on.drawImage(sign, left, top, w * scale, h * scale);
    };

    return {
        // the file: what is behind the sign, then the teeth over it, each a square; the ring's black round covers all but their outer ends
        effect: (on, w, h) => {
            const from = file('effect');
            const side = from.naturalHeight;
            const pixels = on.getImageData(0, 0, w, h);
            repaintBehind(pixels.data, w, [0, 0, 0, 0]);
            on.putImageData(pixels, 0, 0);
            const { side: whole, round, ground, sign: signs } = THEME_EFFECT;
            // (as many pixels more as the game draws it bigger than its own 32: the sign stays as sharp)
            const [wide, high] = [w, h].map((n) => Math.round((n * whole) / 32)) as [number, number];
            const sign = lift(on, wide, high);
            on.drawImage(from, 0, 0, side, side, 0, 0, wide, high);
            on.drawImage(from, side, 0, side, side, 0, 0, wide, high);
            on.fillStyle = ground;
            on.beginPath();
            on.arc(wide / 2, high / 2, (wide * round) / whole, 0, 2 * Math.PI);
            on.fill();
            const share = signs / whole;
            on.drawImage(sign, (wide * (1 - share)) / 2, (high * (1 - share)) / 2, wide * share, high * share);
        },
        lock: (turret) => (on) => {
            const mark = file(`lock-${turret}` as HudPaintFile);
            lift(on, mark.naturalWidth, mark.naturalHeight);
            on.drawImage(mark, 0, 0);
        },
        // (as big as the game's: it lays them side by side)
        stripes: (on, w, h) => {
            const teeth = file('teeth');
            lift(on, w, h);
            on.drawImage(teeth, 0, 0, w, h);
        },
        alert: (on, w, h) => {
            const head = file('alert');
            const pixels = on.getImageData(0, 0, w, h);
            const { isFramed, middle } = turretSign(pixels.data, w);
            on.putImageData(pixels, 0, 0);
            const sign = lift(on, w, h);
            on.drawImage(head, 0, 0, w, h);
            const shield = on.getImageData(0, 0, w, h);
            const down = (warning / 144) * h;
            lightFace(shield.data, w, down, isFramed);
            on.putImageData(shield, 0, 0);
            on.drawImage(sign, 0, Math.round(down - middle));
        },
        side: (name) => {
            const [, held, letter] = POINT.exec(name) ?? [];
            if (letter !== undefined) return point(held, letter);
            const found = FLAG.exec(name);
            return found === null ? null : flag(found[1]);
        },
        marker,
        markerSize: MORE,
    };
}
