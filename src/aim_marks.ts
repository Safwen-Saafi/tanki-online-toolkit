// The custom aim marks (build-plan 39): the nine marks the owner picked from an examples page (now gone), their six colours and the hit
// flash, each built as an SVG data address. Plain data: the injector imports it by name (it hands the game the pictures at start) and
// so does settings_lists.ts (the dropdown's pictures), so each built script that needs it carries its own copy.
// The game loads its HUD pictures with no error handler: a picture that does not decode would leave the game loading for ever. Only
// the pictures made here go to the game, from a known id and colour (test/aim-marks.test.mjs draws every one of them).

export const AIM_MARK_IDS = ['gap-cross', 'cross-dot', 'red-dot', 'holo', 'mil-dot', 'lock-box', 'diamond', 'gunner', 'micro-cross'] as const;
export type AimMarkId = (typeof AIM_MARK_IDS)[number];
export const AIM_MARK_FALLBACK: AimMarkId = 'gap-cross';

export const AIM_COLOURS = {
    white: '#ffffff',
    green: '#5cff7a',
    red: '#ff4d4d',
    cyan: '#4fd8ff',
    yellow: '#ffe14d',
    pink: '#ff7bf2',
} as const;
export type AimColour = keyof typeof AIM_COLOURS;
export const AIM_COLOUR_FALLBACK: AimColour = 'white';

// A hit, a crit, a kill: the kind numbers the game's edited hit handler passes to window.__kaspAimHit.
export const AIM_FLASH_COLOURS = ['#ffffff', '#ffb02e', '#ff3b3b'] as const;
export type AimHitKind = 0 | 1 | 2;

// The pictures are drawn on a 64 grid and handed over at 128 pixels, so the game's biggest size step stays sharp.
const PICTURE_SIZE = 128;

const round = (n: number): number => Math.round(n * 100) / 100;
const line = (x1: number, y1: number, x2: number, y2: number): string => `<line x1="${round(x1)}" y1="${round(y1)}" x2="${round(x2)}" y2="${round(y2)}"/>`;
// a filled circle at the centre (it takes the group's fill)
const dot = (r: number): string => `<circle cx="32" cy="32" r="${r}"/>`;
const ring = (r: number, extra = ''): string => `<circle cx="32" cy="32" r="${r}" fill="none"${extra}/>`;
const corner = (x: number, y: number, dx: number, dy: number): string => `<polyline fill="none" points="${x},${y + dy} ${x},${y} ${x + dx},${y}"/>`;
// a line along a direction from the centre, from radius r1 to r2
const polar = (degrees: number, r1: number, r2: number): string => {
    const a = (degrees * Math.PI) / 180;
    return line(32 + Math.cos(a) * r1, 32 + Math.sin(a) * r1, 32 + Math.cos(a) * r2, 32 + Math.sin(a) * r2);
};

interface MarkDrawing {
    // the line width on the 64 grid
    readonly width: number;
    readonly body: string;
    // the mark's own hit flash; with none it flashes an X
    readonly flash?: string;
}

const X_FLASH = polar(45, 12, 22) + polar(135, 12, 22) + polar(225, 12, 22) + polar(315, 12, 22);

const MARKS: Record<AimMarkId, MarkDrawing> = {
    'gap-cross': { width: 2.5, body: line(32, 14, 32, 26) + line(32, 38, 32, 50) + line(14, 32, 26, 32) + line(38, 32, 50, 32) },
    'cross-dot': { width: 2.5, body: line(32, 16, 32, 26) + line(32, 38, 32, 48) + line(16, 32, 26, 32) + line(38, 32, 48, 32) + dot(2) },
    'red-dot': { width: 2.2, body: ring(14) + dot(2.5) },
    holo: { width: 2, body: ring(19) + line(32, 9, 32, 16) + line(32, 48, 32, 55) + line(9, 32, 16, 32) + line(48, 32, 55, 32) + dot(2.2) },
    'mil-dot': {
        width: 1.4,
        body:
            line(4, 32, 28, 32) +
            line(36, 32, 60, 32) +
            line(32, 4, 32, 28) +
            line(32, 36, 32, 60) +
            [12, 20, 44, 52].map((p) => `<circle cx="${p}" cy="32" r="1.8"/><circle cx="32" cy="${p}" r="1.8"/>`).join(''),
    },
    // its flash is four lines in the gaps between its corners (the owner's drawing, blueprint/reference/aim-mark-lockbox-flash.png)
    'lock-box': {
        width: 2.5,
        body: corner(14, 14, 9, 9) + corner(50, 14, -9, 9) + corner(14, 50, 9, -9) + corner(50, 50, -9, -9) + dot(2),
        flash: polar(0, 6, 27) + polar(90, 6, 27) + polar(180, 6, 27) + polar(270, 6, 27),
    },
    diamond: { width: 2.2, body: '<polygon fill="none" points="32,19 45,32 32,45 19,32"/>' + dot(2) },
    gunner: {
        width: 2,
        body:
            '<polyline fill="none" points="27,38 32,31 37,38"/>' +
            line(5, 32, 24, 32) +
            line(40, 32, 59, 32) +
            [9, 15, 49, 55].map((x) => line(x, 28, x, 36)).join('') +
            line(32, 42, 32, 47) +
            line(29, 51, 35, 51),
    },
    'micro-cross': { width: 2.5, body: line(32, 24, 32, 29) + line(32, 35, 32, 40) + line(24, 32, 29, 32) + line(35, 32, 40, 32) },
};

// The drawing twice: a dark outline under it, so it reads on bright maps, then the colour.
function picture(body: string, width: number, colour: string, outlineWidth: number, outlineOpacity: number): string {
    const group = (stroke: string, opacity: number, w: number): string =>
        `<g stroke="${stroke}" fill="${stroke}" stroke-opacity="${opacity}" fill-opacity="${opacity}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
    const svg =
        `<svg xmlns="http://www.w3.org/2000/svg" width="${PICTURE_SIZE}" height="${PICTURE_SIZE}" viewBox="0 0 64 64">` +
        group('#000000', outlineOpacity, outlineWidth) +
        group(colour, 1, width) +
        '</svg>';
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function aimMarkId(saved: string | null): AimMarkId {
    return AIM_MARK_IDS.find((id) => id === saved) ?? AIM_MARK_FALLBACK;
}

export function aimColour(saved: string | null): AimColour {
    return saved !== null && Object.prototype.hasOwnProperty.call(AIM_COLOURS, saved) ? (saved as AimColour) : AIM_COLOUR_FALLBACK;
}

export function aimMarkPicture(id: AimMarkId, colour: AimColour): string {
    const mark = MARKS[id];
    return picture(mark.body, mark.width, AIM_COLOURS[colour], mark.width + 2.6, 0.55);
}

export function aimFlashPicture(id: AimMarkId, kind: AimHitKind): string {
    return picture(MARKS[id].flash ?? X_FLASH, 3, AIM_FLASH_COLOURS[kind], 5.5, 0.5);
}

// The damage total's heat colours (build-plan 39, part 3b): the number starts in the first colour, is the second at half of the
// heat and the third from it on. Saved by the player under kasp_dmgheat: never rename an id; a removed one reads as classic.
export const DAMAGE_HEATS = {
    classic: ['#ffffff', '#ffe14d', '#ff7800'],
    ice: ['#ffffff', '#7fe3ff', '#2f7bff'],
    toxic: ['#ffffff', '#c6ff4d', '#2bd94a'],
    royal: ['#ffffff', '#ff8ad8', '#a04bff'],
} as const;
export type DamageHeatId = keyof typeof DAMAGE_HEATS;
export const DAMAGE_HEAT_IDS = Object.keys(DAMAGE_HEATS) as DamageHeatId[];
export const DAMAGE_HEAT_FALLBACK: DamageHeatId = 'classic';

export function damageHeatId(saved: string | null): DamageHeatId {
    return DAMAGE_HEAT_IDS.find((id) => id === saved) ?? DAMAGE_HEAT_FALLBACK;
}

// The dropdown's picture: a bar going through the three colours, on the dropdown's dark tile.
export function damageHeatPicture(id: DamageHeatId): string {
    const [from, middle, to] = DAMAGE_HEATS[id];
    const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">' +
        `<defs><linearGradient id="h"><stop offset="0" stop-color="${from}"/><stop offset=".5" stop-color="${middle}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>` +
        '<rect x="8" y="22" width="48" height="20" rx="6" fill="url(#h)" stroke="#000000" stroke-opacity=".55" stroke-width="2"/></svg>';
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
