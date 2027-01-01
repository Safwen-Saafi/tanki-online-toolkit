// The skins on the garage's tiles (build-plan 54): worn_skins.ts reads from the game which skin each owned turret and hull wears, and
// garage_skins.ts paints it over the plain picture. Nothing is saved, so the next account never sees this one's skins. The two source
// files are bundled here with esbuild (nothing written) on a small made-up garage; what the injector does is tested on the built one.
import { test, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { knownGood } from '../scripts/game-update-check/lib.mjs';
import { ROOT, openPage } from './page.mjs';

// every name of the game is its own word here
const NAMES = Object.fromEntries(['items', 'isLoaded', 'id', 'name', 'category', 'owned', 'mounted', 'preview', 'mountedSkin', 'skinPreview', 'url'].map((n) => [n, n]));
const art = (name) => `https://s.eu.tankionline.com/1/2/${name}/image.webp`;
const picture = (name) => ({ url: () => art(name) });
const item = (id, category, mountedSkin, look, over = {}) => ({ id, category, name: id, owned: true, mounted: false, preview: picture(look), mountedSkin, skinPreview: null, ...over });
const skin = (id, look, owned = true) => ({ id, category: 'SKIN', name: id, owned, mounted: false, preview: picture(`icon-${id}`), mountedSkin: null, skinPreview: picture(look) });

const bundled = async (contents) => {
    const built = await build({ stdin: { contents, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'esm', write: false });
    return import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
};

const OLD_KEYS = ['kasp_equipped_skins', 'kasp_base_images', 'kasp_skin_art'];

let garage;
let reads; // how many times the game's garage list was walked
let posted;
let game; // worn_skins.ts with the page marks it follows
let isolated; // garage_skins.ts with the switches
let sheet;
let listener;
const skins = () => posted.map((message) => message.skins);

before(async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    const store = new Map();
    globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
    globalThis.window = globalThis;
    globalThis.location = { origin: 'https://tankionline.com' };
    globalThis.postMessage = (message) => posted.push(message);
    globalThis.addEventListener = (type, action) => { if (type === 'message') listener = action; };
    globalThis.requestAnimationFrame = () => 0;
    sheet = { isConnected: false, textContent: '' };
    globalThis.document = {
        documentElement: { hasAttribute: () => false, setAttribute: () => {}, removeAttribute: () => {} },
        getElementsByClassName: () => [],
        createElement: () => sheet,
        head: { append: (el) => { el.isConnected = true; } },
    };
    globalThis.__kaspCombos = { names: NAMES, garage: () => garage };
    // the feature box keeps the console's two functions when it starts; one test makes it go off
    const { error, warn } = console;
    console.error = console.warn = () => {};
    game = await bundled("export { wornSkins } from './src/modules/garage/worn_skins'; export { readGarage } from './src/modules/garage/game_garage';");
    Object.assign(console, { error, warn });
    for (const old of OLD_KEYS) store.set(old, '{}');
    store.set('kasp_killsounds', '0');
    isolated = await bundled("import './src/modules/garage/garage_skins'; export { kaspSwitches } from './src/modules/core/switches';");
});

const give = (...items) => {
    garage = { isLoaded: true, get items() { reads++; return items; } };
};
beforeEach(() => {
    reads = 0;
    posted = [];
    give();
});
const worn = () => [...game.wornSkins(game.readGarage())].sort((a, b) => a.plain.localeCompare(b.plain));

test('an owned turret and hull in a skin give their plain picture and the skin’s, worn on the tank or not', () => {
    give(item('thunder', 'WEAPON', 'dark', 'thunder'), item('hornet', 'ARMOR', 'ice', 'hornet', { mounted: true }), skin('dark', 'thunder-dark'), skin('ice', 'hornet-ice'));
    assert.deepEqual(worn(), [{ plain: art('hornet'), skin: art('hornet-ice') }, { plain: art('thunder'), skin: art('thunder-dark') }]);
});

test('standard, a turret the account does not own, and a skin that is not in the garage keep the plain picture', () => {
    give(
        item('standard', 'WEAPON', 'std', 'a'), skin('std', 'a-std', false),
        item('not-mine', 'WEAPON', 'dark', 'b', { owned: false }), skin('dark', 'b-dark'),
        item('itself', 'ARMOR', 'itself', 'c'), item('none', 'ARMOR', null, 'd'), item('gone', 'ARMOR', 'nowhere', 'e'),
        item('drone', 'DRONE', 'dark', 'f'),
    );
    assert.deepEqual(worn(), []);
});

test('the Mk levels of one turret, which share a plain picture, give one skin', () => {
    give(item('thunder-1', 'WEAPON', 'dark', 'thunder'), item('thunder-7', 'WEAPON', 'dark', 'thunder'), skin('dark', 'thunder-dark'));
    assert.deepEqual(worn(), [{ plain: art('thunder'), skin: art('thunder-dark') }]);
});

test('a skin picture that is missing, fails or is not on the game’s hosts is left out', () => {
    const broken = { ...skin('two', ''), skinPreview: { url: () => { throw new Error('no picture'); } } };
    const elsewhere = { ...skin('three', ''), skinPreview: { url: () => 'https://example.com/x/image.webp' } };
    give(item('a', 'WEAPON', 'one', 'a'), { ...skin('one', ''), skinPreview: null }, item('b', 'WEAPON', 'two', 'b'), broken, item('c', 'WEAPON', 'three', 'c'), elsewhere);
    assert.deepEqual(worn(), []);
});

test('the garage coming in, item by item, is read once, and only after the game says it is loaded', () => {
    garage = { isLoaded: false, items: [] };
    for (let i = 0; i < 300; i++) globalThis.__kaspGarageChanged();
    mock.timers.tick(200);
    assert.deepEqual(posted, [], 'nothing before it is loaded');
    give(item('thunder', 'WEAPON', 'dark', 'thunder'), skin('dark', 'thunder-dark'));
    mock.timers.tick(60);
    assert.deepEqual(skins(), [[{ plain: art('thunder'), skin: art('thunder-dark') }]]);
    assert.equal(reads, 1);
    mock.timers.tick(60000);
    assert.equal(reads, 1, 'no clock runs on');
});

test('a change that leaves the skins as they were says nothing; another skin, and standard again, are told', () => {
    const dark = skin('dark', 'thunder-dark');
    const gold = skin('gold', 'thunder-gold');
    const wearing = (id) => {
        give(item('thunder', 'WEAPON', id, 'thunder'), dark, gold, skin('std', 'thunder', false));
        globalThis.__kaspGarageChanged();
        mock.timers.tick(60);
    };
    wearing('gold');
    wearing('gold');
    assert.equal(posted.length, 1);
    wearing('dark');
    wearing('std');
    assert.deepEqual(skins().slice(1), [[{ plain: art('thunder'), skin: art('thunder-dark') }], []]);
});

test('the reader switched off by its errors takes the painted skins with it', () => {
    give(item('thunder', 'WEAPON', 'dark', 'thunder'), skin('dark', 'thunder-dark'));
    globalThis.__kaspGarageChanged();
    mock.timers.tick(60);
    assert.equal(posted.length, 1);
    garage = { isLoaded: true, get items() { throw new Error('another game build'); } };
    for (let i = 0; i < 3; i++) {
        globalThis.__kaspGarageChanged();
        mock.timers.tick(60);
    }
    assert.deepEqual(skins().slice(1), [[]]);
});

const say = (list) => listener({ source: globalThis, data: { type: 'kasp:worn-skins', skins: list } });

test('the lists saved before the game was asked are taken away at the start, and nothing else', () => {
    for (const old of OLD_KEYS) assert.equal(globalThis.localStorage.getItem(old), null, old);
    assert.equal(globalThis.localStorage.getItem('kasp_killsounds'), '0');
});

test('the painted rules follow the game’s list', () => {
    say([{ plain: art('thunder'), skin: art('thunder-dark') }]);
    assert.ok(sheet.isConnected);
    assert.match(sheet.textContent, /img\[src="https:\/\/s\.eu\.tankionline\.com\/1\/2\/thunder\/image\.webp"\]/);
    assert.ok(sheet.textContent.includes(`content: url("${art('thunder-dark')}") !important`));
    say([]);
    assert.equal(sheet.textContent, '', 'another account with no skins');
});

test('an address that is not a plain game picture is refused, and a broken message changes nothing', () => {
    say([{ plain: art('a'), skin: 'https://example.com/x.webp' }, { plain: '"] , * { display: none', skin: art('b') }, null, { plain: art('c') }]);
    assert.equal(sheet.textContent, '');
    say([{ plain: art('thunder'), skin: art('thunder-dark') }]);
    const painted = sheet.textContent;
    say('nothing');
    assert.equal(sheet.textContent, painted);
});

test('the switch off takes the skins away at once, and on shows the ones worn now', () => {
    say([{ plain: art('thunder'), skin: art('thunder-dark') }]);
    isolated.kaspSwitches.set('kasp_garageskins', false);
    assert.equal(sheet.textContent, '');
    say([{ plain: art('thunder'), skin: art('thunder-gold') }]);
    assert.equal(sheet.textContent, '');
    isolated.kaspSwitches.set('kasp_garageskins', true);
    assert.ok(sheet.textContent.includes(art('thunder-gold')));
});

// ---- the injector ----

test('the game making a turret or a hull, worn or not, calls for a new read; any other item does not', async () => {
    const run = await openPage();
    let calls = 0;
    run.page.__kaspGarageChanged = () => calls++;
    const make = (c, m) => run.page.__kaspSendGarageItem({ i: '1', n: 'One', c, m }, 'i', 'n', 'c', 'm');
    make('WEAPON', false);
    make('WEAPON', true);
    make('ARMOR', false);
    assert.equal(calls, 3);
    make('SKIN', true);
    make('PAINT', true);
    assert.equal(calls, 3);
});

const saved = knownGood(path.join(ROOT, 'scripts', 'game-update-check', 'bundles'));
const skip = saved === null ? 'no saved game file: save one with the game update check (scripts/game-update-check/start.cmd)' : false;

test('with the Combo manager off the garage can still be read, and nothing of the combos goes in', { skip }, async () => {
    const run = await openPage({ kasp_combomanager: '0' });
    const result = await run.giveBundle(saved.name, fs.readFileSync(saved.file, 'utf8'));
    assert.equal(result.failed, null, `the stand-in run went wrong: ${result.failed}`);
    assert.ok(result.hooked.includes('combos'), result.warnings.join('; '));
    for (const label of ['combo-tab', 'garage-tiles', 'class-hash', 'socket-slices']) assert.ok(!result.hooked.includes(label), label);
});
