// The protections by battle (build-plan 49b): the reading and counting of src/modules/garage/battle_protections.ts on made-up
// battles, bundled here with esbuild (nothing written), and the battle's names the injector finds in the saved game file (skipped
// with none saved, as on GitHub's machines).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { knownGood } from '../scripts/game-update-check/lib.mjs';
import { ROOT, openPage } from './page.mjs';

const saved = knownGood(path.join(ROOT, 'scripts', 'game-update-check', 'bundles'));
const skip = saved === null ? 'no saved game file: save one with the game update check (scripts/game-update-check/start.cmd)' : false;

let battle;
before(async () => {
    const built = await build({ entryPoints: [path.join(ROOT, 'src/modules/garage/battle_protections.ts')], bundle: true, format: 'esm', write: false });
    battle = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
});

const STOPS = new Map([['rail', 'RAILGUN_RESISTANCE'], ['smoky', 'SMOKY_RESISTANCE'], ['twins', 'TWINS_RESISTANCE'], ['isida', 'ISIS_RESISTANCE']]);
const enemy = (turret, kills, ...worn) => ({ turret, kills, protections: worn.map((property) => ({ property, percent: 50 })) });

test('each protection counts the enemies it stops, their kills, and the enemies who wear it', () => {
    const counts = battle.countProtections([enemy('rail', 7, 'SMOKY_RESISTANCE'), enemy('rail', 4), enemy('smoky', 0, 'SMOKY_RESISTANCE', 'MINE_RESISTANCE')], STOPS);
    assert.deepEqual(counts.get('RAILGUN_RESISTANCE'), { users: 2, kills: 11, shield: 0 });
    assert.deepEqual(counts.get('SMOKY_RESISTANCE'), { users: 1, kills: 0, shield: 2 });
    assert.deepEqual(counts.get('TWINS_RESISTANCE'), { users: 0, kills: 0, shield: 0 });
});

test('an enemy with Spectrum counts once against every turret', () => {
    const counts = battle.countProtections([enemy('rail', 1, 'ALL_RESISTANCE'), enemy('rail', 1, 'TWINS_RESISTANCE')], STOPS);
    assert.deepEqual([...counts.values()].map((c) => c.shield), [1, 1, 2, 1]);
});

test('an enemy with no tank for the moment, or a turret the game has no protection for, is never guessed', () => {
    const counts = battle.countProtections([enemy(null, 9, 'RAILGUN_RESISTANCE'), enemy('brand-new', 5)], STOPS);
    assert.deepEqual([...counts.values()].map((c) => c.users), [0, 0, 0, 0]);
    assert.equal(counts.get('RAILGUN_RESISTANCE').shield, 1);
});

test('the best protections: most kills, then most enemies, and none nobody needs', () => {
    const enemies = [enemy('smoky', 3), enemy('rail', 1), enemy('rail', 2), enemy('isida', 8)];
    assert.deepEqual(battle.rankProtections(battle.countProtections(enemies, STOPS)), ['ISIS_RESISTANCE', 'RAILGUN_RESISTANCE', 'SMOKY_RESISTANCE']);
    // at the start of a battle nobody has a kill
    assert.deepEqual(battle.rankProtections(battle.countProtections([enemy('smoky', 0), enemy('rail', 0), enemy('rail', 0)], STOPS)), ['RAILGUN_RESISTANCE', 'SMOKY_RESISTANCE']);
});

test('an enemy is in another team; with no teams everybody else is', () => {
    assert.equal(battle.isEnemy('CTF', 'TEAM_A', 'TEAM_B'), true);
    assert.equal(battle.isEnemy('CTF', 'TEAM_A', 'TEAM_A'), false);
    for (const mode of ['DM', 'JGR', 'AR']) assert.equal(battle.isEnemy(mode, 'NONE', 'NONE'), true, mode);
});

// a made-up game state in the game's shape, its fields named by themselves
const NAMES = Object.fromEntries(
    ['user', 'statistics', 'users', 'userId', 'loaded', 'mode', 'online', 'teams', 'stats', 'tanks', 'resistances', 'kills', 'statUser', 'weapon', 'weaponBase', 'percent', 'property', 'get', 'has'].map((n) => [n, n]),
);
function stateOf(players, { mode = 'CTF', loaded = true } = {}) {
    const mapOf = (field) => new Map(players.filter((p) => p[field] !== undefined).map((p) => [p.id, p[field]]));
    const online = new Set(players.filter((p) => p.left !== true).map((p) => p.id));
    return {
        user: { userId: 'me' },
        statistics: { loaded, mode },
        users: { online, teams: mapOf('team'), stats: new Map(players.map((p) => [p.id, { statUser: p.id, kills: p.kills ?? 0 }])), tanks: mapOf('tank'), resistances: mapOf('worn') },
    };
}
const family = (id) => (id.startsWith('rail') ? 'rail' : null);

test('the reading takes the enemies only: not the player, not his team, not a player who left', () => {
    const players = [
        { id: 'me', team: 'TEAM_A', kills: 20, tank: { weapon: 'rail-7', weaponBase: 'rail' } },
        { id: 'mate', team: 'TEAM_A', kills: 3 },
        { id: 'gone', team: 'TEAM_B', kills: 9, left: true },
        { id: 'foe', team: 'TEAM_B', kills: 5, tank: { weapon: 'rail-3', weaponBase: 'x' }, worn: [{ percent: 40, property: 'SMOKY_RESISTANCE' }] },
        { id: 'reloading', team: 'TEAM_B', kills: 2 },
    ];
    const read = battle.readEnemies(stateOf(players), NAMES, family);
    assert.equal(read.mode, 'CTF');
    assert.deepEqual([...read.enemies].sort((a, b) => b.kills - a.kills), [
        { turret: 'rail', kills: 5, protections: [{ property: 'SMOKY_RESISTANCE', percent: 40 }] },
        { turret: null, kills: 2, protections: [] },
    ]);
    const all = battle.readEnemies(stateOf(players.map((p) => ({ ...p, team: 'NONE' })), { mode: 'DM' }), NAMES, family);
    assert.deepEqual(all.enemies.map((e) => e.kills).sort(), [2, 3, 5]);
});

test('no battle loaded, or a state of another shape, reads as no battle', () => {
    assert.equal(battle.readEnemies(stateOf([], { loaded: false }), NAMES, family), null);
    for (const state of [null, undefined, 5, {}, { user: {}, statistics: null, users: {} }]) assert.equal(battle.readEnemies(state, NAMES, family), null);
});

const namesIn = (run) => /window\.__kaspCombos=.*?,battle:(null|\{[^}]*\}),state:/.exec(run.patchedCode)?.[1];

test('in the saved game file every battle name is found, and fits the way the game reads the same lists', { skip }, async () => {
    const code = fs.readFileSync(saved.file, 'utf8');
    const run = await (await openPage({})).giveBundle(saved.name, code);
    const n = JSON.parse(namesIn(run) ?? 'null');
    assert.notEqual(n, null, `the battle was not found: ${run.warnings.join('; ')}`);
    assert.equal(new Set(Object.values(n)).size, Object.values(n).length, 'two names are the same field');
    // the game's battle tab makes each row from these very lists
    for (const list of [n.tanks, n.resistances, n.teams]) assert.ok(code.includes(`.${n.users}.${list}.${n.get}(`), `${list} is not read by ${n.get}`);
    assert.ok(code.includes(`.${n.users}.${n.online}.${n.has}(`));
});

test('a battle the injector does not know leaves the combos in, with one warning', { skip }, async () => {
    const code = fs.readFileSync(saved.file, 'utf8').replace('return"BattleUsers(onlineUsers=', 'return"BattleCrowd(onlineUsers=');
    const run = await (await openPage({})).giveBundle(saved.name, code);
    assert.equal(namesIn(run), 'null');
    assert.ok(run.hooked.includes('combos'), run.hooked.join(', '));
    assert.equal(run.warnings.filter((w) => w.includes('protections by battle')).length, 1);
});
