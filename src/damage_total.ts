// The damage total (build-plan 39, parts 2 and 3): one number per enemy that adds up the player's hits, in place of the game's one
// number per hit. patchDamageTotal (src/injector.ts) finds the game's code, reads the names below from it and leaves only short calls
// there; what the total does is all here. Built into js/injector.js, and called by the game's code as window.__kaspDamage:
// - hit: the game is about to show a number on a tank. A hit that goes on a live total is added to it and that number given back
//   (the game then makes none); with null the game makes a number, and made is called with it.
// - made: the game started a new number. It becomes this tank's total, or stays the game's own.
// - frame: called every frame while one of our numbers counts up or pops (the game's edited code asks that first).
// - died: a tank was destroyed; it may be the player's assist.
// What we keep on the game's own objects has names that start with kasp. The edited code reads five of them on the number (kaspTank,
// kaspFollow, kaspRises, kaspRolling, kaspPopping): rename one here and there together.

// The names this build of the game gives to what the total reads and writes (they change with the game's updates).
export interface DamageNames {
    // the event of a hit: its amount, its kind (an entry of the game's list, with its place in it), a crit, a kill
    readonly amount: string;
    readonly kind: string;
    readonly ordinal: string;
    readonly crit: string;
    readonly kill: string;
    // the look the game picked for the hit: the text, the colour, the size
    readonly lookText: string;
    readonly lookColour: string;
    readonly lookSize: string;
    // the number: its age, the end of its fast rise, the start and end of its fade (all in seconds), its text object
    readonly age: string;
    readonly rise: string;
    readonly fadeFrom: string;
    readonly fadeTo: string;
    readonly label: string;
    // the text object: its set function, the text it has, its colour, its scale, and the way to its font's table of letters
    readonly setText: string;
    readonly shownText: string;
    readonly colour: string;
    readonly scale: string;
    readonly font: string;
    readonly metrics: string;
    readonly letters: string;
    // a colour's channels, each from 0 to 1
    readonly red: string;
    readonly green: string;
    readonly blue: string;
    // the tank's number handler: its battle, and the way to its turret's position (which the game moves every frame)
    readonly world: string;
    readonly skin: string;
    readonly root: string;
    readonly position: string;
}

export interface DamageSettings {
    // part 3: the crit spark, the size with the total, the 1000 pops, the heal total, the best, the shot's x2 and the assist mark
    readonly extras: boolean;
    // the total's colour at 0, at half of the heat, and from the full heat on
    readonly heat: readonly [string, string, string];
}

interface GameObject {
    [name: string]: unknown;
}

interface HitEvent extends GameObject {
    // set on our own stand-in event only: the assist mark's number, with the total it shows
    readonly kaspAssist?: number;
}

// The battle's World, which the game makes new for each battle: what is kept on it starts again with every battle.
interface World extends GameObject {
    // the best damage total of the battle so far, from the totals that are over
    kaspBest?: number;
    // the tanks whose damage total may still grow
    kaspOpen?: Tank[];
    // the numbers of the last shot's kills, and when the first of them came
    kaspShot?: GameNumber[];
    kaspShotAt?: number;
}

// A tank's number handler.
interface Tank extends GameObject {
    // its total: the live number (null when the next hit starts a new one), the sum, the last hit's time and kind
    kaspLive?: GameNumber | null;
    kaspSum: number;
    kaspAt: number;
    kaspKind: number;
    // for the assist: the player's damage in this life of the tank and its last hit's time (null with none), the time of his kill
    kaspLifeSum?: number;
    kaspLifeAt?: number | null;
    kaspKillAt?: number;
    // the game's own entry for damage, seen on a hit, for our stand-in event
    kaspDamageKind?: unknown;
}

// One of the game's number objects, which it takes from a pool and uses again and again. Everything but the first two groups is
// written by made, each time.
interface GameNumber extends GameObject {
    // the text's scale as the game made it (kept for good, a number of ours goes back to it), and how many times of it is on now
    kaspOwnScale?: number;
    kaspScale: number;
    // our copies of the game's colour, one for each use, so the game's shared colours never change
    kaspHeat?: GameObject;
    kaspFlash?: GameObject;
    kaspPurple?: GameObject;
    // the tank it counts for; null: the game's own number
    kaspTank: Tank | null;
    // the turret position it follows; null: it stays where it is
    kaspFollow: unknown;
    // a kill's number: it floats up while it fades
    kaspRises: boolean;
    // the count up: from, to, since when, and the whole number written last
    kaspRolling: boolean;
    kaspFrom: number;
    kaspTo: number;
    kaspRollAt: number;
    kaspShown: number | null;
    // the pop: since when, how much bigger at its start, how long
    kaspPopping: boolean;
    kaspPopAt: number;
    kaspPopSize: number;
    kaspPopMs: number;
    // the size that goes with the total
    kaspGrow: number;
    // its resting colour, and until when a flash is on instead (0: none)
    kaspColour: unknown;
    kaspFlashUntil: number;
    // how many times DAMAGE_MILESTONE it passed
    kaspMilestones: number;
    // what is written after the number: the game's extra text, x2 for this many kills in one shot, BEST, or ASSIST alone
    kaspExtra: string;
    kaspKills: number;
    kaspGold: boolean;
    kaspAssist: boolean;
    kaspTail: string;
}

export interface DamageTotal {
    readonly names: DamageNames;
    readonly hit: (tank: Tank, event: HitEvent, look: GameObject) => GameNumber | null;
    readonly made: (tank: Tank, event: HitEvent, number: GameNumber, look: GameObject) => void;
    readonly frame: (number: GameNumber) => void;
    readonly died: (tank: Tank, showNumber: ((event: HitEvent) => unknown) | null | undefined, event: GameObject) => void;
}

// the places of damage and heals in the game's list of kinds; the other kinds stay the game's own numbers
const DAMAGE = 0;
const HEAL = 1;
// the size of the numbers in the game's big pool, where ours come from
const BIG = 20;

// A hit within this time of the last one on that tank adds to its total. The number stays for LIVE_S after the last hit, a kill's
// (and an assist's) for ENDED_S, then fades in FADE_S (the game counts a number's age in seconds).
const RESET_MS = 1000;
const LIVE_S = 1;
const ENDED_S = 1.3;
const FADE_S = 0.3;
// the count up to a new total
const ROLL_MS = 200;
// the heat colours reach the last one at this total
const HEAT_FULL = 2000;
// the number grows with the total, by this share at GROW_FULL and on
const GROW = 0.4;
const GROW_FULL = 2000;

// Each hit pops the number: bigger by this share at once, then eased back. A hit takes the first of these that is its own: a kill, a
// passed multiple of DAMAGE_MILESTONE (or a new best), a crit, a plain hit.
interface Pop {
    readonly size: number;
    readonly ms: number;
}
const POP_KILL: Pop = { size: 0.7, ms: 380 };
const POP_MILESTONE: Pop = { size: 0.6, ms: 320 };
const POP_CRIT: Pop = { size: 0.5, ms: 220 };
const POP_HIT: Pop = { size: 0.3, ms: 170 };
const POP_ASSIST: Pop = { size: 0.5, ms: 300 };
// each multiple of it passed pops once
const DAMAGE_MILESTONE = 1000;

// The kills that come within SHOT_MS of the first are one shot (a splash, or a cone's tick): the game's event has no shot number, and
// the kills of one shot arrive together. Only the last kill's number gets x2, x3 (owner 2026-12-08: one tag per shot); all the
// shot's numbers pop together, the kill's pop and SHOT_POP_STEP more for each extra kill.
const SHOT_MS = 50;
const SHOT_POP_STEP = 0.3;
const SHOT_POP_MS = 420;

// a flash always ends before its pop (frame, which ends it, runs only while a count or a pop is on)
const FLASH_CRIT_MS = 150;
const FLASH_MILESTONE_MS = 120;
const FLASH_SHOT_MS = 120;

// The assist mark goes by the game's own rule (the wiki's "Participation in destruction", and the hint in its reward table): in team
// battles, an enemy destroyed by a teammate within a set time after the player's last damage on it is his assist, not when it
// self-destructs. The time depends on the weapon: the wiki's table, by the plain turret name.
const ASSIST_TIMES: ReadonlyMap<string, number> = new Map([
    ['firebird', 5000], ['freeze', 1000], ['isida', 3000], ['tesla', 2000], ['hammer', 1000], ['twins', 3000],
    ['ricochet', 3000], ['vulcan', 500], ['smoky', 3000], ['striker', 3000], ['thunder', 3000], ['tsunami', 3000],
    ['scorpion', 3000], ['magnum', 5000], ['railgun', 3000], ['gauss', 5000], ['shaft', 5000], ['terminator', 3000],
]);
// The player's own kill flag comes after the enemy's death (1 to 120 ms in the owner's battles of 2026-12-08), so the mark waits
// this long for it (my margin).
const ASSIST_WAIT_MS = 300;

const BEST_TEXT = '  BEST';
const ASSIST_TEXT = '  ASSIST';

type Rgb = readonly [number, number, number];

function rgb(hex: string): Rgb {
    const channel = (at: number): number => parseInt(hex.slice(at, at + 2), 16) / 255;
    return [channel(1), channel(3), channel(5)];
}

const WHITE = rgb('#ffffff');
// the game's own colours of a crit, a heal and a heal crit
const CRIT = rgb('#ff7800');
const HEALED = rgb('#05d118');
const HEAL_CRIT = rgb('#5bb5f6');
// a total that beats the battle's best, and an assist (approved by the owner)
const GOLD = rgb('#ffc83d');
const PURPLE = rgb('#b77bff');

const growth = (sum: number): number => 1 + GROW * Math.min(1, sum / GROW_FULL);

const copyOf = (colour: object): GameObject => Object.assign(Object.create(Object.getPrototypeOf(colour) as object) as GameObject, colour);

// Whether a weapon destroyed the tank: the event of a death names it (SMOKY, MACHINE_GUN), a self-destruct names none.
function killedByWeapon(event: GameObject): boolean {
    try {
        for (const name in event) {
            const value = event[name];
            if (typeof value === 'object' && value !== null && /^[A-Z][A-Z0-9_]+$/.test(String(value))) return true;
        }
    } catch {
        // an event that cannot be read names no weapon
    }
    return false;
}

export function damageTotal(names: DamageNames, { extras, heat }: DamageSettings): DamageTotal {
    const [cold, warm, hot] = [rgb(heat[0]), rgb(heat[1]), rgb(heat[2])];

    // in a straight line from the first colour to the second over the first half of the heat, then to the third
    function heatOf(sum: number): Rgb {
        const share = 2 * Math.min(1, sum / HEAT_FULL);
        const [from, to, part] = share < 1 ? [cold, warm, share] : [warm, hot, share - 1];
        const channel = (i: 0 | 1 | 2): number => from[i] + (to[i] - from[i]) * part;
        return [channel(0), channel(1), channel(2)];
    }

    function paint(colour: GameObject, [red, green, blue]: Rgb): GameObject {
        colour[names.red] = red;
        colour[names.green] = green;
        colour[names.blue] = blue;
        return colour;
    }

    const labelOf = (number: GameNumber): GameObject => number[names.label] as GameObject;
    const worldOf = (tank: Tank): World => (tank[names.world] as () => World)();
    const kindOf = (event: HitEvent): number => (event[names.kind] as GameObject)[names.ordinal] as number;
    // the amount may be one of the game's own long numbers, which reads as a number only through its text
    const amountText = (event: HitEvent): string => '' + (event[names.amount] as number);

    // the kinds that are added up: damage, and heals with the extras
    function counts(event: HitEvent): boolean {
        const kind = kindOf(event);
        return (kind === DAMAGE || (extras && kind === HEAL)) && Number(amountText(event)) >= 0;
    }

    // moves the fade to its time after the last hit
    function keep(number: GameNumber, ended: boolean): void {
        const fadeFrom = Math.max(number[names.age] as number, number[names.rise] as number) + (ended ? ENDED_S : LIVE_S);
        number[names.fadeFrom] = fadeFrom;
        number[names.fadeTo] = fadeFrom + FADE_S;
        number.kaspRises = ended;
    }

    // where the count is now
    function countOf(number: GameNumber, now: number): number {
        const part = number.kaspRolling ? (now - number.kaspRollAt) / ROLL_MS : 1;
        return part >= 1 ? number.kaspTo : number.kaspFrom + (number.kaspTo - number.kaspFrom) * part;
    }

    function pop(number: GameNumber, { size, ms }: Pop, now: number): void {
        number.kaspPopping = true;
        number.kaspPopAt = now;
        number.kaspPopSize = size;
        number.kaspPopMs = ms;
        // the text after the number may have changed
        number.kaspShown = null;
    }

    // starts the count from where it is to a new total, with a pop
    function countTo(number: GameNumber, sum: number, move: Pop, now: number): void {
        number.kaspFrom = countOf(number, now);
        number.kaspTo = sum;
        number.kaspRollAt = now;
        number.kaspRolling = true;
        pop(number, move, now);
    }

    // The text after the number. The game's set function reads its font's table with no check, so a letter the font lacks would throw:
    // each of our words shows only when the font has all of it (a plain x in place of the times sign, or nothing).
    function writeTail(number: GameNumber): void {
        const font = labelOf(number)[names.font] as Record<string, GameObject>;
        const letters = (font[names.metrics] as GameObject)[names.letters] as Record<number, unknown>;
        const ifDrawn = (text: string): string => ([...text].every((letter) => letters[letter.charCodeAt(0)]) ? text : '');
        if (number.kaspAssist) {
            number.kaspTail = ifDrawn(ASSIST_TEXT);
            return;
        }
        const kills = number.kaspKills > 1 ? ifDrawn(`  \u00d7${number.kaspKills}`) || ifDrawn(`  x${number.kaspKills}`) : '';
        number.kaspTail = number.kaspExtra + kills + (number.kaspGold ? ifDrawn(BEST_TEXT) : '');
    }

    // puts a flash's colour on until its time (frame puts the resting colour back)
    function flash(number: GameNumber, colour: Rgb, ms: number, now: number): void {
        number.kaspFlashUntil = now + ms;
        number.kaspFlash ??= copyOf(labelOf(number)[names.colour] as object);
        labelOf(number)[names.colour] = paint(number.kaspFlash, colour);
    }

    // the damage totals of this battle that are over go into its best
    function closeOver(world: World, now: number): void {
        world.kaspOpen = world.kaspOpen?.filter((tank) => {
            if (now - tank.kaspAt <= RESET_MS) return true;
            if (tank.kaspKind === DAMAGE) world.kaspBest = Math.max(world.kaspBest ?? 0, tank.kaspSum);
            return false;
        });
    }

    // a kill: with others of the same shot, all their numbers pop and flash together and the last one says how many
    function addToShot(world: World, number: GameNumber, now: number): void {
        if (world.kaspShot === undefined || world.kaspShotAt === undefined || now - world.kaspShotAt > SHOT_MS) {
            world.kaspShot = [number];
            world.kaspShotAt = now;
            return;
        }
        const shot = world.kaspShot;
        shot.push(number);
        for (const one of shot) {
            one.kaspKills = one === number ? shot.length : 0;
            writeTail(one);
            pop(one, { size: POP_KILL.size + SHOT_POP_STEP * (shot.length - 1), ms: SHOT_POP_MS }, now);
            flash(one, WHITE, FLASH_SHOT_MS, now);
        }
    }

    // a hit brought this number to a new sum
    function raise(number: GameNumber, tank: Tank, event: HitEvent, look: GameObject): void {
        const now = performance.now();
        const sum = tank.kaspSum;
        const heal = kindOf(event) === HEAL;
        const kill = !!event[names.kill];
        const crit = extras && !!event[names.crit];
        // the best is of damage only
        const world = heal ? null : worldOf(tank);
        const best = world?.kaspBest ?? 0;
        const milestones = extras && !heal ? Math.floor(sum / DAMAGE_MILESTONE) : 0;
        const passed = milestones > number.kaspMilestones;
        const beaten = extras && !heal && !number.kaspGold && best > 0 && sum > best;

        countTo(number, sum, kill ? POP_KILL : passed || beaten ? POP_MILESTONE : crit ? POP_CRIT : POP_HIT, now);
        number.kaspGrow = extras && !heal ? growth(sum) : 1;
        if (beaten) number.kaspGold = true;
        // the look's text is the amount and the game's extra text
        number.kaspExtra = (look[names.lookText] as string).slice(amountText(event).length);
        writeTail(number);

        if (kill) {
            // the game's red, and the number stays where the tank died
            number.kaspColour = look[names.lookColour];
            number.kaspFollow = null;
        } else {
            number.kaspHeat ??= copyOf(look[names.lookColour] as object);
            number.kaspColour = paint(number.kaspHeat, heal ? HEALED : number.kaspGold ? GOLD : heatOf(sum));
        }
        // (a flash of an earlier hit goes on to its end)
        if (now >= number.kaspFlashUntil) labelOf(number)[names.colour] = number.kaspColour;
        if (passed) {
            number.kaspMilestones = milestones;
            flash(number, WHITE, FLASH_MILESTONE_MS, now);
        } else if (crit) flash(number, heal ? HEAL_CRIT : CRIT, FLASH_CRIT_MS, now);

        if (world === null) return;
        const open = (world.kaspOpen ??= []);
        const at = open.indexOf(tank);
        if (!kill) {
            if (at < 0) open.push(tank);
            return;
        }
        world.kaspBest = Math.max(best, sum);
        if (at >= 0) open.splice(at, 1);
        if (extras) addToShot(world, number, now);
    }

    function hit(tank: Tank, event: HitEvent, look: GameObject): GameNumber | null {
        if (event.kaspAssist !== undefined) {
            look[names.lookSize] = BIG;
            return null;
        }
        if (!counts(event)) return null;
        const now = performance.now();
        const amount = Number(amountText(event));
        const kind = kindOf(event);
        const kill = !!event[names.kill];
        const live = tank.kaspLive ?? null;
        if (kind === DAMAGE) {
            tank.kaspDamageKind = event[names.kind];
            if (kill) tank.kaspKillAt = now;
            else {
                tank.kaspLifeSum = (tank.kaspLifeSum ?? 0) + amount;
                tank.kaspLifeAt = now;
            }
            closeOver(worldOf(tank), now);
        }
        // (the game may have taken the number for another tank since)
        const goesOn = live !== null && live.kaspTank === tank && tank.kaspKind === kind && now - tank.kaspAt <= RESET_MS;
        tank.kaspSum = goesOn ? tank.kaspSum + amount : amount;
        tank.kaspAt = now;
        tank.kaspKind = kind;
        if (!goesOn) {
            tank.kaspLive = null;
            look[names.lookSize] = BIG;
            return null;
        }
        keep(live, kill);
        raise(live, tank, event, look);
        if (kill) tank.kaspLive = null;
        return live;
    }

    function made(tank: Tank, event: HitEvent, number: GameNumber, look: GameObject): void {
        const label = labelOf(number);
        if (!counts(event)) {
            number.kaspTank = null;
            // one of ours, taken by the game in the middle of a pop (at a battle's end): its text at its own scale again
            if (number.kaspOwnScale !== undefined && number.kaspScale !== 1) {
                label[names.scale] = number.kaspOwnScale;
                label[names.shownText] = null;
                (label[names.setText] as (text: unknown) => void)(look[names.lookText]);
                number.kaspScale = 1;
            }
            return;
        }
        const kill = !!event[names.kill];
        const skin = tank[names.skin] as GameObject | null | undefined;
        tank.kaspLive = kill || event.kaspAssist !== undefined ? null : number;
        number.kaspTank = tank;
        number.kaspFollow = skin == null ? null : (skin[names.root] as () => GameObject)()[names.position];
        number.kaspOwnScale ??= label[names.scale] as number;
        number.kaspScale = 1;
        number.kaspTo = 0;
        number.kaspRolling = false;
        number.kaspMilestones = 0;
        number.kaspFlashUntil = 0;
        number.kaspGold = false;
        number.kaspKills = 0;
        number.kaspAssist = false;
        keep(number, kill);
        if (event.kaspAssist !== undefined) turnToAssist(number, event.kaspAssist, performance.now());
        else raise(number, tank, event, look);
    }

    function frame(number: GameNumber): void {
        const label = labelOf(number);
        const now = performance.now();
        const count = countOf(number, now);
        const whole = Math.round(count);
        const part = (now - number.kaspPopAt) / number.kaspPopMs;
        const scale = number.kaspGrow * (number.kaspPopping && part < 1 ? 1 + number.kaspPopSize * Math.pow(1 - part, 3) : 1);
        if (count === number.kaspTo) number.kaspRolling = false;
        if (part >= 1) number.kaspPopping = false;
        if (number.kaspFlashUntil > 0 && now >= number.kaspFlashUntil) {
            number.kaspFlashUntil = 0;
            label[names.colour] = number.kaspColour;
        }
        if (scale !== number.kaspScale) {
            number.kaspScale = scale;
            label[names.scale] = (number.kaspOwnScale ?? 1) * scale;
            // the game's set function skips a text it already has: with none it lays the letters out at the new scale
            label[names.shownText] = null;
        }
        if (whole !== number.kaspShown || label[names.shownText] === null) {
            number.kaspShown = whole;
            (label[names.setText] as (text: string) => void)(`${whole}${number.kaspTail}`);
        }
    }

    // the number becomes the assist mark: purple, with ASSIST, where the tank died
    function turnToAssist(number: GameNumber, sum: number, now: number): void {
        const label = labelOf(number);
        countTo(number, sum, POP_ASSIST, now);
        number.kaspGrow = growth(sum);
        number.kaspAssist = true;
        writeTail(number);
        number.kaspPurple ??= copyOf(label[names.colour] as object);
        number.kaspColour = paint(number.kaspPurple, PURPLE);
        number.kaspFlashUntil = 0;
        label[names.colour] = number.kaspColour;
        number.kaspFollow = null;
        keep(number, true);
        if (number.kaspTank?.kaspLive === number) number.kaspTank.kaspLive = null;
    }

    // The mark goes on the tank's live number, or, when that one has faded, on a new one the game's own handler makes for a stand-in
    // event of ours.
    function showAssist(tank: Tank, sum: number, showNumber: ((event: HitEvent) => unknown) | null | undefined): void {
        const now = performance.now();
        const live = tank.kaspLive ?? null;
        if (live !== null && live.kaspTank === tank && now - tank.kaspAt <= RESET_MS) {
            turnToAssist(live, sum, now);
            return;
        }
        if (typeof showNumber !== 'function' || tank.kaspDamageKind == null) return;
        try {
            showNumber({ kaspAssist: sum, [names.amount]: 0, [names.kind]: tank.kaspDamageKind, [names.crit]: false, [names.kill]: false });
        } catch {
            // no mark
        }
    }

    function died(tank: Tank, showNumber: ((event: HitEvent) => unknown) | null | undefined, event: GameObject): void {
        const now = performance.now();
        const sum = tank.kaspLifeSum ?? 0;
        const lastAt = tank.kaspLifeAt ?? null;
        tank.kaspLifeSum = 0;
        tank.kaspLifeAt = null;
        if (lastAt === null || !window.__kaspTeam) return;
        const time = ASSIST_TIMES.get(window.__kaspTurret?.plain ?? '');
        if (time === undefined || now - lastAt > time || !killedByWeapon(event)) return;
        setTimeout(() => {
            const ownKill = tank.kaspKillAt !== undefined && now - tank.kaspKillAt <= ASSIST_WAIT_MS;
            if (!ownKill) showAssist(tank, sum, showNumber);
        }, ASSIST_WAIT_MS);
    }

    return { names, hit, made, frame, died };
}
