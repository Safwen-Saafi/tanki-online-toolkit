// Extension-world helper: which turret (or the hulls) each augment on the Containers screen belongs to. augments.ts gives it the whole
// list and draws the answers; it is a file of its own so test/reward-turrets.test.mjs can check it. It touches no page and no storage.
// A reward says its name and its picture, never its turret. Each augment's picture draws its turret's badge in the corner, so the badges
// are learned from the list itself, never from a table: a table would need a refresh with each new augment.
// See blueprint/context/containers-augments-research.md.

export const NOT_SURE = '?';
// a shot colour, which has no advantages to show
export const NOT_AUGMENT = '-';

export interface RewardPicture {
    // normalised, so one name written two ways is one name
    readonly name: string;
    readonly drawings: ReadonlySet<string>;
    // the turrets, or "hulls", whose wiki list has the name
    readonly turrets: ReadonlySet<string>;
}

// The devs redrew most augment pictures but not all, and an old file can write a badge's numbers rounded another way
// (17.255 in the old Vulcan Excelsior, 17.2549 in the new Vulcan tiles). So two drawings with the same letters whose numbers all
// differ by at most this much are one drawing: in the game's 527 pictures the same drawing differs by at most 0.0005, two
// different ones by at least 0.25.
const DRAWING_ALLOWANCE = 0.001;
const DRAWING_TOKEN = /[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g;
const drawingsByShape = new Map<string, { readonly drawing: string; readonly numbers: readonly number[] }[]>();

// The first drawing seen that is the same as this one within the allowance, or this one.
export function sameDrawing(drawing: string): string {
    const tokens = drawing.match(DRAWING_TOKEN) ?? [];
    const shape = tokens.map((token) => (/[A-Za-z]/.test(token) ? token : 'n')).join('');
    const numbers = tokens.filter((token) => !/[A-Za-z]/.test(token)).map(Number);
    const known = drawingsByShape.get(shape) ?? [];
    const same = known.find((other) => other.numbers.every((value, index) => Math.abs(value - (numbers[index] ?? NaN)) <= DRAWING_ALLOWANCE));
    if (same !== undefined) return same.drawing;
    known.push({ drawing, numbers });
    drawingsByShape.set(shape, known);
    return drawing;
}

// A shot colour is an SVG with a turret's badge too, and it can carry an augment's name: the Epic container's Blaster for Twins and for
// Ricochet took the hull augment's (2026-12-22). Its body is round where an augment's has cut corners: no picture of the 527 augments
// has this drawing.
const SHOT_COLOUR_BODY = sameDrawing(
    'M23 12C23 5.92487 18.0751 1 12 1C5.92487 1 1 5.92487 1 12C1 18.0751 5.92487 23 12 23H18.6957C21.0729 23 23 21.0729 23 18.6957V12Z',
);

// How many of a turret's reference tiles must have a drawing for it to count as the turret's badge.
const BADGE_SHARE = 0.6;
const BADGE_MIN_TILES = 2;
// A reference can sit under the wrong turret (the wiki lacks Tsunami's Uranium Shells and gives that name to Scorpion). So a badge may
// also be seen under this many other turrets, as long as it is not the usual drawing there. More than that is a common drawing.
const MAX_ODD_TURRETS = 2;

interface Tally {
    readonly tiles: ReadonlySet<string>;
    readonly counts: ReadonlyMap<string, number>;
}

// Every tile is judged against the badges learned from the given reference tiles.
function judge(tiles: ReadonlyMap<string, RewardPicture>, references: ReadonlyMap<string, readonly string[]>): ReadonlyMap<string, string> {
    const drawingsOf = (key: string): ReadonlySet<string> => tiles.get(key)?.drawings ?? new Set();
    const tallies = new Map<string, Tally>();
    for (const [turret, keys] of references) {
        const counts = new Map<string, number>();
        for (const key of keys) for (const drawing of drawingsOf(key)) counts.set(drawing, (counts.get(drawing) ?? 0) + 1);
        tallies.set(turret, { tiles: new Set(keys), counts });
    }
    const keysByName = new Map<string, string[]>();
    for (const [key, { name }] of tiles) keysByName.set(name, [...(keysByName.get(name) ?? []), key]);

    const answerOf = (judged: string, { name, drawings, turrets }: RewardPicture): string => {
        // Tiles of the judged name teach nothing about it: an Excelsior has the same symbol on every turret, so it would pass for a badge.
        // They still count against a badge, or the frame every augment has would pass for one in a list of few turrets.
        const sameName = keysByName.get(name) ?? [];
        const itself = [judged];
        const sizeOf = ({ tiles: own }: Tally, without: readonly string[]): number => own.size - without.filter((key) => own.has(key)).length;
        const countOf = ({ tiles: own, counts }: Tally, drawing: string, without: readonly string[]): number =>
            (counts.get(drawing) ?? 0) - without.filter((key) => own.has(key) && drawingsOf(key).has(drawing)).length;
        const isUsual = (tally: Tally, drawing: string, without: readonly string[]): boolean => {
            const size = sizeOf(tally, without);
            return size > 0 && countOf(tally, drawing, without) >= (size === 1 ? 1 : Math.max(BADGE_MIN_TILES, BADGE_SHARE * size));
        };
        const isBadge = (turret: string, tally: Tally, drawing: string): boolean => {
            if (!isUsual(tally, drawing, sameName)) return false;
            const others = [...tallies].filter(([other, otherTally]) => other !== turret && countOf(otherTally, drawing, itself) > 0);
            if (others.length === 0) return true;
            return (
                others.length <= MAX_ODD_TURRETS &&
                countOf(tally, drawing, sameName) >= BADGE_MIN_TILES &&
                !others.some(([, otherTally]) => isUsual(otherTally, drawing, itself))
            );
        };
        const shown: string[] = [];
        const withoutReferences: string[] = [];
        for (const turret of turrets) {
            const tally = tallies.get(turret);
            if (tally === undefined || sizeOf(tally, sameName) === 0) withoutReferences.push(turret);
            else if ([...drawings].some((drawing) => isBadge(turret, tally, drawing))) shown.push(turret);
        }
        const [badge] = shown;
        if (badge !== undefined) return shown.length === 1 ? badge : NOT_SURE;
        // Only two turrets are possible, and one of them has no tile of its own to learn from (Firebird and Freeze share their mixes).
        const [lone] = withoutReferences;
        return lone !== undefined && withoutReferences.length === 1 && turrets.size === 2 ? lone : NOT_SURE;
    };
    return new Map([...tiles].map(([key, tile]) => [key, answerOf(key, tile)]));
}

// Shot colours go out first, so however many there are, they never teach a badge. Then two rounds: the first learns from the tiles whose
// name belongs to one turret only, the second from every tile the first placed, because a turret with few such tiles has little to learn
// from (Firebird has none, so its Camper needs its mixes placed first).
export function workOutTurrets(pictures: ReadonlyMap<string, RewardPicture>): ReadonlyMap<string, string> {
    const answers = new Map<string, string>();
    const tiles = new Map<string, RewardPicture>();
    const namedOnce = new Map<string, string[]>();
    for (const [key, picture] of pictures) {
        if (picture.drawings.has(SHOT_COLOUR_BODY)) {
            answers.set(key, NOT_AUGMENT);
            continue;
        }
        tiles.set(key, picture);
        const [only] = picture.turrets;
        if (picture.turrets.size === 1 && only !== undefined) namedOnce.set(only, [...(namedOnce.get(only) ?? []), key]);
    }
    const placed = new Map<string, string[]>();
    for (const [key, answer] of judge(tiles, namedOnce)) {
        if (answer !== NOT_SURE) placed.set(answer, [...(placed.get(answer) ?? []), key]);
    }
    for (const [key, answer] of judge(tiles, placed)) answers.set(key, answer);
    return answers;
}
