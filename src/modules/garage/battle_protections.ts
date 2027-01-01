// The battle's enemies and the counting behind the protections by battle (build-plan 49b). Read from the game's own state when a
// screen asks (combos.ts, snapshot() and tileNumbers()), never by itself: no timer, no watcher. A protection is named here by the game's word for what
// it stops ("RAILGUN_RESISTANCE"), the same word on a turret's protection in the garage and on an enemy's in the battle.
import { ask, collect, isObject, text } from './game_objects';

// The game's modes without teams (its own test for its battle tab): there everybody else is an enemy
const NO_TEAMS: readonly string[] = ['TUTORIAL', 'DM', 'JGR', 'AR'];
// Spectrum: a protection against every turret
const EVERY_TURRET = 'ALL_RESISTANCE';

export interface BattleEnemy {
    // his turret's family (the garage's base item id), or null while the game has no tank for him (it is reloading)
    readonly turret: string | null;
    readonly kills: number;
    readonly protections: ReadonlyArray<{ readonly property: string; readonly percent: number }>;
}

// Of one protection: the enemies whose turret it stops and their kills, and the enemies who wear it themselves
interface ProtectionCount {
    readonly users: number;
    readonly kills: number;
    readonly shield: number;
}

// The game's own rule: another player, unless the mode has teams and his is the player's
export function isEnemy(mode: string, mine: string, his: string): boolean {
    return NO_TEAMS.includes(mode) || mine !== his;
}

// The count of each protection in `stops` (turret family to the protection against it). An enemy with no tank for the moment still
// counts with what he wears, never with a guessed turret.
export function countProtections(enemies: readonly BattleEnemy[], stops: ReadonlyMap<string, string>): Map<string, ProtectionCount> {
    const counts = new Map<string, ProtectionCount>();
    for (const property of stops.values()) {
        const users = enemies.filter((e) => e.turret !== null && stops.get(e.turret) === property);
        counts.set(property, {
            users: users.length,
            kills: users.reduce((sum, e) => sum + e.kills, 0),
            shield: enemies.filter((e) => e.protections.some((p) => p.property === property || p.property === EVERY_TURRET)).length,
        });
    }
    return counts;
}

// The protections worth wearing, best first: the most enemies who use the turret, then the most kills (the owner, 2026-12-23). One
// whose turret no enemy uses is left out.
export function rankProtections(counts: ReadonlyMap<string, ProtectionCount>): string[] {
    return [...counts]
        .filter(([, count]) => count.users > 0)
        .sort(([a, x], [b, y]) => y.users - x.users || y.kills - x.kills || (a < b ? -1 : 1))
        .map(([property]) => property);
}

// The enemies of the battle that is loaded, or null when none is. `familyOf` turns an item's id into its family's.
export function readEnemies(state: unknown, n: KaspBattleNames, familyOf: (id: string) => string | null): { readonly mode: string; readonly enemies: BattleEnemy[] } | null {
    if (!isObject(state)) return null;
    const battle = state[n.statistics];
    const users = state[n.users];
    const user = state[n.user];
    if (!isObject(battle) || !isObject(users) || !isObject(user) || battle[n.loaded] !== true) return null;
    const mode = text(battle[n.mode]);
    const me = user[n.userId];
    const mine = text(ask(users[n.teams], n.get, me));
    const enemies: BattleEnemy[] = [];
    for (const stat of collect(users[n.stats], [n.kills, n.statUser])) {
        const id = stat[n.statUser];
        const kills = stat[n.kills];
        // the list keeps players who left: the game's battle tab asks the same
        if (text(id) === text(me) || ask(users[n.online], n.has, id) !== true) continue;
        if (!isEnemy(mode, mine, text(ask(users[n.teams], n.get, id)))) continue;
        const tank = ask(users[n.tanks], n.get, id);
        const protections = collect(ask(users[n.resistances], n.get, id), [n.percent, n.property]).map((r) => ({ property: text(r[n.property]), percent: Number(r[n.percent]) || 0 }));
        enemies.push({
            turret: isObject(tank) ? (familyOf(text(tank[n.weapon])) ?? familyOf(text(tank[n.weaponBase]))) : null,
            kills: typeof kills === 'number' ? kills : 0,
            protections,
        });
    }
    return { mode, enemies };
}

// ---- the Choose prots page (build-plan 49c) ----

// Armadillo, mine and Spectrum: about no turret, so they come first among the others and have no numbers
const ARMADILLO = 'CRITICAL_RESISTANCE';
export const NO_TURRET: readonly string[] = [ARMADILLO, 'MINE_RESISTANCE', EVERY_TURRET];

// What the page's ticks need to know of a protection of the player's
export interface TickProtection {
    readonly property: string;
    readonly owned: boolean;
    readonly worn: boolean;
    // the enemies whose turret it stops
    readonly users: number;
}

// How strong a protection is at its level (%), as the game works it out; null when a number is missing
export function percentAt(first: unknown, last: unknown, level: unknown, levels: unknown): number | null {
    if (typeof first !== 'number' || typeof last !== 'number' || typeof level !== 'number' || typeof levels !== 'number' || levels <= 0) return null;
    const value = Math.round(first + ((last - first) * level) / levels);
    return Number.isFinite(value) ? value : null;
}

// The ticks the page opens with, at most `slots`: a worn Armadillo, then the best the player owns (`list` is best first), then what is
// worn now in the places left, so putting them on takes nothing off for nothing. Spectrum only goes on alone, so a worn one stays only
// when nothing else is ticked.
export function startingTicks(list: readonly TickProtection[], slots: number): string[] {
    const wanted = [
        ...list.filter((p) => p.worn && p.property === ARMADILLO),
        ...list.filter((p) => p.owned && p.users > 0),
        ...list.filter((p) => p.worn && p.property !== EVERY_TURRET),
    ];
    const ticks = [...new Set(wanted.map((p) => p.property))].slice(0, slots);
    if (ticks.length > 0) return ticks;
    return list.some((p) => p.worn && p.property === EVERY_TURRET) ? [EVERY_TURRET] : [];
}

// The ticks after a click on one: off when it was on; Spectrum alone, and gone when another is ticked; nothing when all places are taken
export function clickTick(ticks: readonly string[], property: string, slots: number): string[] {
    if (ticks.includes(property)) return ticks.filter((p) => p !== property);
    if (property === EVERY_TURRET) return slots > 0 ? [property] : [];
    const others = ticks.filter((p) => p !== EVERY_TURRET);
    return others.length < slots ? [...others, property] : [...ticks];
}

// The protections worth wearing now: the best the player owns (`list` is best first), as many as he may wear. Green on the garage's
// Protection tiles (build-plan 49d).
export function bestOwned(list: readonly TickProtection[], slots: number): string[] {
    return list
        .filter((p) => p.owned && p.users > 0)
        .slice(0, slots)
        .map((p) => p.property);
}

export const goesAlone = (property: string): boolean => property === EVERY_TURRET;
