// The battle's enemies and the counting behind the protections by battle (build-plan 49b). Read from the game's own state when a
// screen asks (combos.ts, battle()), never by itself: no timer, no watcher. A protection is named here by the game's word for what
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
export interface ProtectionCount {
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

// The protections worth wearing, best first: the most kills, then the most enemies. One whose turret no enemy uses is left out.
export function rankProtections(counts: ReadonlyMap<string, ProtectionCount>): string[] {
    return [...counts]
        .filter(([, count]) => count.users > 0)
        .sort(([a, x], [b, y]) => y.kills - x.kills || y.users - x.users || (a < b ? -1 : 1))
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
