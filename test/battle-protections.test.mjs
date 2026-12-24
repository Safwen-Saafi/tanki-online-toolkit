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

test('the best protections: most enemies, then most kills, and none nobody needs', () => {
    const enemies = [enemy('smoky', 3), enemy('rail', 1), enemy('rail', 2), enemy('isida', 8)];
    assert.deepEqual(battle.rankProtections(battle.countProtections(enemies, STOPS)), ['RAILGUN_RESISTANCE', 'ISIS_RESISTANCE', 'SMOKY_RESISTANCE']);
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

const prot = (property, over = {}) => ({ property: `${property}_RESISTANCE`, owned: true, worn: false, users: 0, ...over });
const words = (ticks) => ticks.map((t) => t.replace('_RESISTANCE', ''));

test('the page opens with a worn Armadillo, then the best owned, then what is worn, never over the slots', () => {
    const list = [prot('RAILGUN', { users: 2 }), prot('SMOKY', { users: 1, owned: false }), prot('TWINS', { users: 1 }), prot('CRITICAL', { worn: true }), prot('SHAFT', { worn: true }), prot('FREEZE', { worn: true }), prot('MINE')];
    assert.deepEqual(words(battle.startingTicks(list, 4)), ['CRITICAL', 'RAILGUN', 'TWINS', 'SHAFT']);
    assert.deepEqual(words(battle.startingTicks(list, 2)), ['CRITICAL', 'RAILGUN']);
    assert.deepEqual(battle.startingTicks(list, 0), []);
    const many = ['A', 'B', 'C', 'D', 'E'].map((p) => prot(p, { users: 1 }));
    assert.deepEqual(words(battle.startingTicks(many, 4)), ['A', 'B', 'C', 'D']);
});

test('a worn Spectrum stays ticked only when the battle asks for nothing else', () => {
    const spectrum = prot('ALL', { worn: true });
    assert.deepEqual(words(battle.startingTicks([prot('RAILGUN'), spectrum], 4)), ['ALL']);
    assert.deepEqual(words(battle.startingTicks([prot('RAILGUN', { users: 1 }), spectrum], 4)), ['RAILGUN']);
});

test('a click ticks and unticks, stops at the slots, and Spectrum goes alone', () => {
    assert.deepEqual(battle.clickTick(['A', 'B'], 'A', 4), ['B']);
    assert.deepEqual(battle.clickTick(['A', 'B'], 'C', 4), ['A', 'B', 'C']);
    assert.deepEqual(battle.clickTick(['A', 'B'], 'C', 2), ['A', 'B']);
    assert.deepEqual(battle.clickTick(['A', 'B', 'C', 'D'], 'ALL_RESISTANCE', 4), ['ALL_RESISTANCE']);
    assert.deepEqual(battle.clickTick(['ALL_RESISTANCE'], 'A', 4), ['A']);
});

test('green goes to the best owned ones, never more than the slots', () => {
    const list = [prot('RAILGUN', { users: 2 }), prot('SMOKY', { users: 1, owned: false }), prot('TWINS', { users: 1 }), prot('SHAFT', { users: 1 }), prot('MINE')];
    assert.deepEqual(words(battle.bestOwned(list, 4)), ['RAILGUN', 'TWINS', 'SHAFT']);
    assert.deepEqual(words(battle.bestOwned(list, 2)), ['RAILGUN', 'TWINS']);
    assert.deepEqual(battle.bestOwned(list, 0), []);
});

test('the percent grows with the level, and is unknown when a number is missing', () => {
    assert.equal(battle.percentAt(5, 50, 45, 45), 50);
    assert.equal(battle.percentAt(5, 50, 0, 45), 5);
    assert.equal(battle.percentAt(5, 50, 20, 45), 25);
    for (const bad of [[undefined, 50, 1, 45], [5, 50, null, 45], [5, 50, 1, 0]]) assert.equal(battle.percentAt(...bad), null);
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
    // every protection a turret has gets its icon, under the game's own word for it
    const icons = JSON.parse(/,protectionIcons:(\{[^}]*\})/.exec(run.patchedCode)[1]);
    const properties = [...new Set([...code.matchAll(/new [\w$]+\("([A-Z_]+_RESISTANCE)",\d+\)/g)].map((m) => m[1]))];
    for (const [property, address] of Object.entries(icons)) {
        assert.ok(properties.includes(property), `${property} is no word of the game`);
        assert.match(address, /^https:\/\/[a-z0-9.-]*tankionline\.com\/static\/images\/[a-z_]+\.[0-9a-f]+\.svg$/);
    }
    assert.equal(Object.keys(icons).length, 20);
    // the garage's tile function (build-plan 49d) hands us the tile and its item's id each time, and still does what it did
    assert.ok(run.hooked.includes('garage-tiles'), run.warnings.join('; '));
    const [text, state, field] = /function\(t\)\{if\(null==t\);else if\(window\.__kaspGarageTile&&[^{]*?,s\.([\w$]+)\.([\w$]+)\)\{t\.setAttribute\("garage_item_id",s\.props\.itemId\.toString\(\)\)/.exec(run.patchedCode);
    const seen = [];
    const window = { __kaspGarageTile: (tile, id) => seen.push([tile, id]) };
    const written = (isNew) => {
        const tile = { ids: [], setAttribute: (_, id) => tile.ids.push(id) };
        const call = new Function('window', 's', `return ${text}}}`)(window, { [state]: { [field]: isNew }, props: { itemId: 4310 } });
        call(tile);
        call(null);
        return tile;
    };
    const marked = written(true);
    const plain = written(false);
    assert.deepEqual(seen, [[marked, '4310'], [plain, '4310']]);
    assert.deepEqual([marked.ids, plain.ids], [['4310'], []]);
});

test('a battle or a tile the injector does not know leaves the combos in, with one warning each', { skip }, async () => {
    const code = fs.readFileSync(saved.file, 'utf8').replace('return"BattleUsers(onlineUsers=', 'return"BattleCrowd(onlineUsers=').replace('setAttribute("garage_item_id"', 'setAttribute("garage_id"');
    const run = await (await openPage({})).giveBundle(saved.name, code);
    assert.equal(namesIn(run), 'null');
    assert.ok(run.hooked.includes('combos'), run.hooked.join(', '));
    assert.equal(run.warnings.filter((w) => w.includes('protections by battle')).length, 1);
    assert.ok(!run.hooked.includes('garage-tiles') && !run.patchedCode.includes('__kaspGarageTile'));
    assert.equal(run.warnings.filter((w) => w.includes('draws a tile')).length, 1);
});
