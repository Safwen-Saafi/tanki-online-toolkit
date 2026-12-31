// The designs a player can pick for two parts of the battle screen, beside the game's own (build-plan 52f; the owner's wish, 2026-12-29): the
// marks that Striker, Scorpion, Gauss and Juggernaut put on an enemy, and Magnum's angle and power. Shapes and numbers only, in the game's interface
// pixels from the middle of the mark or of the screen: the battle (src/hud_aim.ts, src/hud_pictures.ts, src/hud_parts.ts) and the editor's page
// draw from the same ones, so the page shows what the battle does. Their names are saved: never change one.

// ---- the lock marks ----

// Lines (as the `d` of an SVG path) and how wide each is drawn; one of no width is filled. The game's own ring, 50 across, stays in the middle.
export type HudStrokes = readonly (readonly [path: string, wide: number])[];
export const LOCK_DESIGNS = {
    corners: [['M-42-22V-42H-22M22-42H42V-22M42 22V42H22M-22 42H-42V22', 5]],
    sight: [['M-42 0A42 42 0 0 1 42 0A42 42 0 0 1-42 0ZM30 0H42M-30 0H-42M0 30V42M0-30V-42', 3.5]],
    arrows: [['M30 0L47-10L43 0L47 10ZM-30 0L-47 10L-43 0L-47-10ZM0 30L10 47L0 43L-10 47ZM0-30L-10-47L0-43L10-47Z', 0]],
    diamond: [['M31-16L47 0L31 16M-31 16L-47 0L-31-16M16 31L0 47L-16 31M-16-31L0-47L16-31', 5]],
    brackets: [['M28-40H44V40H28M-28 40H-44V-40H-28M44 0H33M-44 0H-33', 5.5]],
    cross: [['M46 0H30M-46 0H-30M0 46V30M0-46V-30', 3.5], ['M46-13V13M-46-13V13M-13 46H13M-13-46H13', 5]],
    claws: [
        ['M-24.69-33.98A42 42 0 0 1 24.69-33.98M41.77-4.39A42 42 0 0 1 17.08 38.37M-17.08 38.37A42 42 0 0 1-41.77-4.39', 6],
        ['M0-28L-8-41L8-41ZM24.25 14L39.51 13.57L31.51 27.43ZM-24.25 14L-31.51 27.43L-39.51 13.57Z', 0],
    ],
    rings: [
        ['M-29.57-35.24A46 46 0 0 1 29.57-35.24M45.3-7.99A46 46 0 0 1 15.73 43.23M-15.73 43.23A46 46 0 0 1-45.3-7.99', 3],
        ['M20.13-29.85A36 36 0 0 1 35.91-2.51M15.78 32.36A36 36 0 0 1-15.78 32.36M-35.91-2.51A36 36 0 0 1-20.13-29.85', 6],
    ],
} as const satisfies Readonly<Record<string, HudStrokes>>;
// The side of the game's picture in these pixels, a little more than its 100: room for a glow round the biggest of them. The glow is the
// colour itself, spread this far and this solid, as on the game's own marks.
export const LOCK_SIDE = 108;
export const LOCK_GLOW = { far: 3.5, solid: 0.7 } as const;

// ---- Magnum's angle and power ----

// A piece of a ring as the game builds one: its middle, its inner and outer radius, from one turn to another (0 is the bottom, a quarter of a
// turn the left side, half a turn the top) in so many straight steps. It fills from where it starts, or `back` from its end.
export interface HudArc {
    readonly x: number;
    readonly y: number;
    readonly inner: number;
    readonly outer: number;
    readonly from: number;
    readonly to: number;
    readonly steps: number;
    readonly back?: true;
}
// A number: the point it stands on, half way up it, and which part of its width that is: 0 its left side, 0.5 its middle, 1 its right side.
export interface HudNumber {
    readonly x: number;
    readonly y: number;
    readonly side: 0 | 0.5 | 1;
}
export interface HudGauges {
    readonly angle: HudArc;
    readonly power: HudArc;
    readonly numbers: readonly [angle: HudNumber, power: HudNumber];
    // all of it together, its middle always over the screen's: how wide and high, and how far under the screen's middle its top is
    readonly box: { readonly w: number; readonly h: number; readonly top: number };
}

const TURN = 2 * Math.PI;
// An angle on the left and the power on the right, which mirrors it: its numbers are those of the angle, turned round.
function mirrored(angle: HudArc, number: HudNumber, box: HudGauges['box']): HudGauges {
    const { x, from, to, back, ...same } = angle;
    const side = number.side === 0 ? 1 : number.side === 1 ? 0 : 0.5;
    const power = { ...same, x: -x, from: TURN - to, to: TURN - from, ...(back === true ? {} : { back: true as const }) };
    return { angle, power, numbers: [number, { x: -number.x, y: number.y, side }], box };
}
// A straight bar: one step of a ring so big that nothing of its bend is left. It stands with its inner side at this point, on the side of
// the screen's middle that this turn says, and its thickness goes away from there.
const FAR = 4000;
function bar(x: number, y: number, long: number, thick: number, turn: number): HudArc {
    const half = Math.asin(long / 2 / FAR);
    const flat = FAR * Math.cos(half);
    return { x: x + flat * Math.sin(turn), y: y - flat * Math.cos(turn), inner: FAR, outer: FAR + thick, from: turn - half, to: turn + half, steps: 1 };
}

export const GAME_GAUGES = mirrored({ x: -150, y: 0, inner: 50, outer: 55, from: TURN / 4, to: TURN / 2, steps: 20 }, { x: -185, y: -11, side: 0 }, { w: 410, h: 56, top: -56 });
const DIAL = { y: 0, inner: 34, outer: 42, from: TURN / 8, to: (7 * TURN) / 8, steps: 40 } as const;
export const MAGNUM_DESIGNS = {
    round: mirrored({ x: 0, y: 0, inner: 120, outer: 128, from: TURN / 8, to: (3 * TURN) / 8, steps: 24 }, { x: -140, y: 0, side: 1 }, { w: 400, h: 184, top: -92 }),
    bars: mirrored(bar(-120, 0, 120, 9, TURN / 4), { x: -124, y: 80, side: 0.5 }, { w: 308, h: 154, top: -62 }),
    lines: mirrored(bar(-72, 70, 124, 7, 0), { x: -72, y: 95, side: 0.5 }, { w: 270, h: 38, top: 69 }),
    cut: mirrored({ x: 0, y: 0, inner: 112, outer: 123, from: TURN / 16, to: (7 * TURN) / 16, steps: 3 }, { x: -94, y: 0, side: 0 }, { w: 230, h: 230, top: -115 }),
    // (both fill the same way round)
    dials: {
        angle: { x: -150, ...DIAL },
        power: { x: 150, ...DIAL },
        numbers: [{ x: -150, y: 0, side: 0.5 }, { x: 150, y: 0, side: 0.5 }],
        box: { w: 386, h: 74, top: -43 },
    },
    fans: mirrored({ x: -112, y: 24, inner: 0, outer: 58, from: TURN / 4, to: TURN / 2, steps: 20 }, { x: -141, y: 38, side: 0.5 }, { w: 342, h: 84, top: -35 }),
} as const satisfies Readonly<Record<string, HudGauges>>;
// A theme's own (src/hud_theme_choices.ts), never in the editor's list: a gauge of three straight pieces.
export const THEME_GAUGES = {
    facets: mirrored({ x: -150, y: 0, inner: 47.75, outer: 56.25, from: TURN / 4, to: TURN / 2, steps: 3 }, { x: -176, y: -13, side: 0.5 }, { w: 414, h: 57, top: -57 }),
} as const satisfies Readonly<Record<string, HudGauges>>;

// ---- the active effects, under a theme ----

// How much of an effect is left (the owner's pick, 2026-12-31): a thick ring on black, bright for what is left. The game's own is 3 thick with
// 1 of it solid, and what is used of it is see-through, so a theme's metal behind it looked like a ring that is still full. In the game's
// interface pixels: the icon's side and what is between two (32 and 5 in the game), the black round and the ring on it, and the sign, as big
// as before. The ring fades over a `soft`th of its thickness on each side. `up`: how much higher the row stands than the game's, clear of what a
// theme draws round the two bars, its heads and wheels too with seven effects at once (test/hud-theme.test.mjs measures it in every theme).
export const THEME_EFFECT = { side: 40, gap: 5, round: 16.6, ground: '#08090b', inner: 11.4, outer: 16.2, steps: 48, soft: 8, sign: 27.6, up: 12 } as const;
