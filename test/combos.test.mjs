// The combo service (src/modules/garage/combos.ts) on a small made-up garage: combos carry no protections (build-plan 49b), while the
// combos, files and chat codes older versions made still work. The source file is bundled here with esbuild (nothing written).
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';

// every name of the game is its own word here
const NAMES = Object.fromEntries(
    ['items', 'devices', 'isLoaded', 'delay', 'id', 'name', 'category', 'owned', 'mounted', 'mountIndex', 'modification', 'preview', 'mountedSkin', 'mountedShotSkin', 'skinPreview',
        'availableSkins', 'availableShotSkins', 'base', 'mk', 'deviceId', 'deviceBase', 'installed', 'deviceOwned', 'deviceName', 'devicePicture', 'url'].map((n) => [n, n]),
);
const item = (id, category, name, mounted = false, mountIndex = 0) => ({ id, category, name, owned: true, mounted, mountIndex, modification: null, preview: null, mountedSkin: null, mountedShotSkin: null, availableSkins: '[]', availableShotSkins: '[]' });
const PROT = 'RESISTANCE_MODULE';
const part = (id, name) => ({ id, base: id, name, picture: null });

let sent;
let garage;
let state;
let service;
let codes;
const failures = []; // what the feature box printed as errors
const ACCOUNT = '100200300'; // a made-up account number
let account;
let full = false; // the browser's storage has no room left
const store = new Map();
const saved = (key = `kasp_combos_${ACCOUNT}`) => JSON.parse(store.get(key)).combos;
const combo = (over = {}) => ({
    id: 'one', name: 'Old one', order: 0, turret: part('10', 'Railgun'), hull: part('20', 'Hornet'), grenade: null, drone: null, paint: null,
    turretAugment: null, hullAugment: null, turretSkin: null, hullSkin: null, turretShot: null, ...over,
});
const save = (...combos) => store.set(`kasp_combos_${ACCOUNT}`, JSON.stringify({ v: 1, combos }));
const OLD_PROTECTIONS = [part('30', 'Falcon'), null, part('31', 'Dolphin'), null];

const bundled = async (file) => {
    const built = await build({ entryPoints: [path.join(ROOT, file)], bundle: true, format: 'esm', write: false });
    return import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
};

before(async () => {
    const write = (k, v) => {
        if (full) throw new Error('QuotaExceededError');
        store.set(k, String(v));
    };
    globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: write, removeItem: (k) => store.delete(k) };
    globalThis.document = { documentElement: { hasAttribute: () => false } };
    const act = (what) => (it, at) => {
        sent.push(at === undefined ? `${what} ${it.id ?? it}` : `${what} ${it.id ?? it} in ${typeof at === 'number' ? at : 'item'}`);
        return true;
    };
    const quiet = () => true;
    globalThis.window = globalThis;
    globalThis.location = { origin: 'https://tankionline.com' };
    globalThis.postMessage = () => {};
    globalThis.__kaspPage = { isOn: () => true, language: () => 'EN', account: () => account };
    globalThis.__kaspCombos = {
        names: NAMES, icons: {}, protectionIcons: { RAILGUN_RESISTANCE: 'https://s.eu.tankionline.com/static/images/railgun_resistance.1.svg' }, battle: null, state: () => state, garage: () => garage,
        mount: act('mount'), protect: act('protect'), unprotect: act('unprotect'), select: quiet, loadDevices: quiet,
        removeDevice: act('remove'), insertDevice: act('insert'), skin: act('skin'), shot: act('shot'), load: quiet,
    };
    // the box keeps the console's error function when it starts
    const { error } = console;
    console.error = (...said) => failures.push(said);
    service = (await bundled('src/modules/garage/combos.ts')).kaspComboService;
    console.error = error;
    codes = await bundled('src/modules/garage/combo_code.ts');
});

beforeEach(() => {
    store.clear();
    account = ACCOUNT;
    full = false;
    sent = [];
    state = null;
    globalThis.__kaspCombos.battle = null;
    garage = {
        isLoaded: true, delay: '0',
        items: [item('10', 'WEAPON', 'Railgun'), item('11', 'WEAPON', 'Smoky', true), item('20', 'ARMOR', 'Hornet', true), item('30', PROT, 'Falcon'), item('31', PROT, 'Dolphin'), item('32', PROT, 'Owl', true, 0)],
        // each turret's and hull's augment list, already there, so an equip waits for nothing
        devices: ['10', '11', '20'].map((base) => ({ deviceId: `9${base}`, deviceBase: base, installed: false, deviceOwned: true, deviceName: 'Augment', devicePicture: null })),
    };
    save();
});

test('a combo saved with protections by an older version still loads, without them', () => {
    save(combo({ protections: OLD_PROTECTIONS }));
    const [had] = service.list();
    assert.equal(had.turret.name, 'Railgun');
    assert.equal('protections' in had, false);
    assert.ok(service.rename('one', 'Renamed'));
    assert.equal('protections' in saved()[0], false);
});

test('two combos that differed only by their protections both stay, and the first counts as worn', () => {
    garage.items[0].mounted = true;
    garage.items[1].mounted = false;
    save(combo({ protections: OLD_PROTECTIONS }), combo({ id: 'two', name: 'Other prots', order: 1, protections: null }));
    assert.equal(service.list().length, 2);
    assert.equal(service.snapshot().worn, 'one');
    assert.equal(service.snapshot().views.get('one').some((v) => v.slot === 'protection'), false);
});

test('an equip leaves the worn protections alone', async () => {
    save(combo({ protections: OLD_PROTECTIONS }));
    const report = await service.equip('one');
    assert.equal(report.ok, true, JSON.stringify(report));
    assert.deepEqual(sent, ['mount 10']);
});

test('an equip given protections takes the others off and puts these on, one worn already left as it is', async () => {
    save(combo());
    garage.items.push(item('33', PROT, 'Fox', true, 2));
    const report = await service.equip('one', [part('31', 'Dolphin'), part('32', 'Owl'), part('30', 'Falcon')]);
    assert.deepEqual(sent, ['mount 10', 'unprotect 33', 'protect 31 in 1', 'protect 30 in 2']);
    assert.equal(report.ok, true, JSON.stringify(report));
});

test('an equip that comes while the game searches for a battle sends nothing and says so', async () => {
    save(combo());
    const { documentElement } = globalThis.document;
    const { hasAttribute } = documentElement;
    documentElement.hasAttribute = (name) => name === 'data-kasp-at-search';
    const report = await service.equip('one');
    documentElement.hasAttribute = hasAttribute;
    assert.deepEqual([report.ok, report.reason], [false, 'searching']);
    assert.deepEqual(sent, []);
});

test('saving what is worn saves no protections', async () => {
    const done = await service.save();
    assert.equal(done.ok, true);
    assert.equal(saved()[0].turret.name, 'Smoky');
    assert.equal('protections' in saved()[0], false);
});

test('a chat code is written with its 4 protection places empty', async () => {
    save(combo({ protections: OLD_PROTECTIONS }));
    const line = await service.shareLine('one');
    const ids = await codes.decode(codes.LINE.exec(line)[2]);
    assert.deepEqual(ids, ['10', '20', ...Array(12).fill('')]);
});

test('an old chat code with protections adds its combo, and they do not count as left out', async () => {
    const line = `TOTK1 Railgun + Hornet: ${await codes.encode(['10', '20', '', '', '', '', '', '', '', '', '30', '', '999', ''])}`;
    assert.deepEqual(await service.codeStates([line]), ['new']);
    assert.deepEqual(await service.addCode(line), { ok: true, name: 'Railgun + Hornet', left: 0 });
    assert.equal('protections' in saved()[0], false);
    assert.deepEqual(await service.codeStates([line]), ['saved']);
    assert.deepEqual(await service.addCode(line), { ok: false, reason: 'known' });
});

const fileOf = (...combos) => {
    const check = crypto.createHash('sha256').update(JSON.stringify(combos)).digest('hex');
    return new Blob([JSON.stringify({ app: 'tanki-online-toolkit-combos', v: 1, exported: '', combos, check })]);
};

test('an old file with protections adds its combo', async () => {
    const { id, order, ...inFile } = combo({ protections: OLD_PROTECTIONS });
    const combos = [inFile, { ...inFile, name: 'No prots', hull: null, protections: null }];
    assert.deepEqual(await service.importFile(fileOf(...combos)), { ok: true, added: 2, known: 0, broken: 0 });
    assert.deepEqual(saved().map((c) => [c.name, 'protections' in c]), [['Old one', false], ['No prots', false]]);
});

// the battle's names, each its own word, and a battle against two Railguns and a Smoky
const BATTLE = Object.fromEntries(
    ['user', 'statistics', 'users', 'userId', 'loaded', 'mode', 'online', 'teams', 'stats', 'tanks', 'resistances', 'kills', 'statUser', 'weapon', 'weaponBase', 'percent', 'property',
        'modules', 'params', 'paramProperty', 'paramValue', 'paramStart', 'level', 'upgrade', 'levels', 'slots', 'get', 'has'].map((n) => [n, n]),
);
function inBattle(slots = 4) {
    const about = (it, property, level) => ({ ...it, params: { level, upgrade: { levels: 45, list: [{ paramProperty: property, paramStart: 5, paramValue: 50 }] } } });
    const kinds = { 30: ['RAILGUN_RESISTANCE', 45], 31: ['SMOKY_RESISTANCE', 20], 32: ['GAUSS_RESISTANCE', 45] };
    garage.items = garage.items.map((it) => (kinds[it.id] === undefined ? it : about(it, ...kinds[it.id])));
    garage.items.push({ ...about(item('34', PROT, 'Armadillo'), 'CRITICAL_RESISTANCE', 0) }, { ...about(item('35', PROT, 'Fox'), 'FIREBIRD_RESISTANCE', 0), owned: false });
    garage.modules = new Map([['10', '30'], ['11', '31']]);
    garage.slots = slots;
    const foes = [['a', '10', 4], ['b', '10', 2], ['c', '11', 1]];
    globalThis.__kaspCombos.battle = BATTLE;
    state = {
        user: { userId: 'me' },
        statistics: { loaded: true, mode: 'CTF' },
        users: {
            online: new Set(['me', ...foes.map(([id]) => id)]),
            teams: new Map([['me', 'TEAM_A'], ...foes.map(([id]) => [id, 'TEAM_B'])]),
            stats: new Map(foes.map(([id, , kills]) => [id, { statUser: id, kills }])),
            tanks: new Map(foes.map(([id, weapon]) => [id, { weapon, weaponBase: weapon }])),
            resistances: new Map([['a', [{ percent: 50, property: 'SMOKY_RESISTANCE' }]]]),
        },
    };
}

test('in a battle the snapshot carries the needed protections first, with their strength, then the other owned ones', () => {
    inBattle();
    const { battle } = service.snapshot();
    assert.deepEqual(battle.protections.map((p) => [p.part.name, p.turret, p.percent, p.users, p.kills, p.owned, p.worn]), [
        ['Falcon', 'Railgun', 50, 2, 6, true, false],
        ['Dolphin', 'Smoky', 25, 1, 1, true, false],
        ['Armadillo', null, 5, 0, 0, true, false],
        ['Owl', null, 50, 0, 0, true, true],
    ]);
    assert.match(battle.protections[0].icon, /railgun_resistance/);
    assert.equal(battle.protections[1].icon, null);
    assert.equal(battle.turrets.find((t) => t.name === 'Smoky').shield, 1);
    assert.equal(battle.turrets.find((t) => t.name === 'Railgun').shield, 0);
});

test('outside a battle the snapshot has none', () => {
    assert.equal(service.snapshot().battle, null);
    inBattle();
    state.statistics.loaded = false;
    assert.equal(service.snapshot().battle, null);
});

test('an equip never puts a protection in a slot the player has not unlocked', async () => {
    inBattle(1);
    save(combo());
    const report = await service.equip('one', [part('30', 'Falcon'), part('31', 'Dolphin')]);
    assert.deepEqual(sent, ['mount 10', 'unprotect 32', 'protect 30 in 0']);
    assert.equal(report.parts.find((p) => p.name === 'Dolphin').status, 'failed');
});

test("in a battle each turret and protection tile has its number, by the item's id", () => {
    inBattle(1);
    const numbers = service.tileNumbers();
    const users = (n, kills, best) => ({ kind: 'users', users: n, kills, best });
    assert.deepEqual(Object.fromEntries(numbers), {
        10: { kind: 'shield', shield: 0 },
        11: { kind: 'shield', shield: 1 },
        30: users(2, 6, true),
        // one slot unlocked: the second best is not green
        31: users(1, 1, false),
    });
});

test('a protection the player does not own is never green, and the tiles have no numbers outside a battle', () => {
    assert.equal(service.tileNumbers(), null);
    inBattle();
    garage.items = garage.items.map((it) => (it.id === '30' ? { ...it, owned: false } : it));
    const numbers = service.tileNumbers();
    assert.equal(numbers.get('30').best, false);
    assert.equal(numbers.get('31').best, true);
    assert.equal(numbers.has('34'), false, 'Armadillo is about no turret');
    assert.equal(numbers.has('20'), false, 'a hull');
    state.statistics.loaded = false;
    assert.equal(service.tileNumbers(), null);
});

test('an error in the game\'s own garage request counts as not loaded, and the next try asks again', async () => {
    const hook = globalThis.__kaspCombos;
    const { load } = hook;
    garage = null;
    hook.load = () => {
        throw new Error('the game changed');
    };
    assert.equal(await service.loadGarage(), false);
    assert.equal(failures.length, 1);
    hook.load = () => false;
    assert.equal(await service.loadGarage(), false);
    assert.equal(failures.length, 1);
    hook.load = load;
});
// ---- one list per account (build-plan 54) ----

const names = () => service.list().map((c) => c.name);
const shared = (...combos) => store.set('kasp_combos', JSON.stringify({ v: 1, combos }));

test('each account has its own combos, and comes back to them', async () => {
    save(combo({ name: 'First' }));
    account = '7';
    assert.deepEqual(names(), []);
    assert.equal((await service.save()).ok, true);
    assert.equal(names().length, 1);
    assert.ok(!names().includes('First'));
    account = ACCOUNT;
    assert.deepEqual(names(), ['First']);
});

test('the list all accounts shared goes whole to the first account that comes, once', () => {
    store.clear();
    shared(combo({ name: 'Old one' }), { id: 'broken' });
    const before = store.get('kasp_combos');
    assert.deepEqual(names(), ['Old one']);
    assert.equal(store.get(`kasp_combos_${ACCOUNT}`), before, 'moved as it was saved, with what our check would drop');
    assert.equal(store.has('kasp_combos'), false);
    account = '7';
    assert.deepEqual(names(), []);
});

test('an account with a list of its own, even an empty one, never takes the shared one', () => {
    save();
    shared(combo({ name: 'Old one' }));
    assert.deepEqual(names(), []);
    assert.equal(saved('kasp_combos')[0].name, 'Old one');
});

test('with no room for the copy the shared list stays, is still shown, and moves later', () => {
    store.clear();
    shared(combo({ name: 'Old one' }));
    full = true;
    assert.deepEqual(names(), ['Old one']);
    assert.equal(service.rename('one', 'New name'), false);
    assert.deepEqual([...store.keys()], ['kasp_combos']);
    full = false;
    assert.deepEqual(names(), ['Old one']);
    assert.deepEqual([...store.keys()], [`kasp_combos_${ACCOUNT}`]);
});

test('with no account known the list is empty, nothing is saved, the reason says so and the shared list waits', async () => {
    store.clear();
    shared(combo({ name: 'Old one' }));
    const line = `TOTK1 Railgun + Hornet: ${await codes.encode(['10', '20', ...Array(12).fill('')])}`;
    for (account of ['', 'null', '../x']) {
        assert.deepEqual(names(), []);
        assert.equal(service.accountKnown(), false);
        assert.deepEqual(await service.save(), { ok: false, reason: 'account' });
        assert.deepEqual(await service.addCode(line), { ok: false, reason: 'account' });
        assert.deepEqual(await service.importFile(fileOf(combo())), { ok: false, reason: 'account' });
    }
    assert.deepEqual([...store.keys()], ['kasp_combos']);
    assert.equal(saved('kasp_combos').length, 1);
});
