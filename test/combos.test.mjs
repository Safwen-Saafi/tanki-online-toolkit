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
let service;
let codes;
const saved = () => JSON.parse(globalThis.localStorage.getItem('kasp_combos')).combos;
const combo = (over = {}) => ({
    id: 'one', name: 'Old one', order: 0, turret: part('10', 'Railgun'), hull: part('20', 'Hornet'), grenade: null, drone: null, paint: null,
    turretAugment: null, hullAugment: null, turretSkin: null, hullSkin: null, turretShot: null, ...over,
});
const save = (...combos) => globalThis.localStorage.setItem('kasp_combos', JSON.stringify({ v: 1, combos }));
const OLD_PROTECTIONS = [part('30', 'Falcon'), null, part('31', 'Dolphin'), null];

const bundled = async (file) => {
    const built = await build({ entryPoints: [path.join(ROOT, file)], bundle: true, format: 'esm', write: false });
    return import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
};

before(async () => {
    const store = new Map();
    globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
    globalThis.document = { documentElement: { hasAttribute: () => false } };
    const act = (what) => (it, at) => {
        sent.push(at === undefined ? `${what} ${it.id ?? it}` : `${what} ${it.id ?? it} in ${typeof at === 'number' ? at : 'item'}`);
        return true;
    };
    const quiet = () => true;
    globalThis.window = globalThis;
    globalThis.location = { origin: 'https://tankionline.com' };
    globalThis.postMessage = () => {};
    globalThis.__kaspPage = { isOn: () => true, language: () => 'EN' };
    globalThis.__kaspCombos = {
        names: NAMES, icons: {}, battle: null, state: () => null, garage: () => garage,
        mount: act('mount'), protect: act('protect'), unprotect: act('unprotect'), select: quiet, loadDevices: quiet,
        removeDevice: act('remove'), insertDevice: act('insert'), skin: act('skin'), shot: act('shot'), load: quiet,
    };
    service = (await bundled('src/modules/garage/combos.ts')).kaspComboService;
    codes = await bundled('src/modules/garage/combo_code.ts');
});

beforeEach(() => {
    sent = [];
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

test('an old file with protections adds its combo', async () => {
    const { id, order, ...inFile } = combo({ protections: OLD_PROTECTIONS });
    const combos = [inFile, { ...inFile, name: 'No prots', hull: null, protections: null }];
    const check = crypto.createHash('sha256').update(JSON.stringify(combos)).digest('hex');
    const file = new Blob([JSON.stringify({ app: 'tanki-online-toolkit-combos', v: 1, exported: '', combos, check })]);
    assert.deepEqual(await service.importFile(file), { ok: true, added: 2, known: 0, broken: 0 });
    assert.deepEqual(saved().map((c) => [c.name, 'protections' in c]), [['Old one', false], ['No prots', false]]);
});
