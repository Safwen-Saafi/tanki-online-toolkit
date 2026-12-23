// The numbers on the garage's tiles in a battle (build-plan 49d): battle_tiles.ts on made-up tiles, with the battle's numbers and the
// garage's lit tab given by the test. The numbers themselves are tested in combos.test.mjs, the game edit in battle-protections.test.mjs.
import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';

let tiles = [];
let numbers = null;
let reads = 0;
let language = 'EN';

function element() {
    const attributes = {};
    const el = {
        children: [], className: '', textContent: '',
        classList: { contains: (name) => el.className.split(' ').includes(name) },
        setAttribute: (name, value) => { attributes[name] = value; },
        getAttribute: (name) => attributes[name] ?? null,
        appendChild: (child) => { el.children.push(child); child.remove = () => { el.children = el.children.filter((c) => c !== child); }; return child; },
    };
    return el;
}

// the game draws a tile: a new one, or the same one again
function draw(id, tile = element()) {
    if (!tiles.includes(tile)) tiles.push(tile);
    globalThis.__kaspGarageTile(tile, id);
    return tile;
}
const said = (tile) => tile.children.map((c) => `${c.className.replace('kasp-tile-number ', '').replaceAll('kasp-tile-', '')}: ${c.textContent}`);
const users = (n, kills, best) => ({ kind: 'users', users: n, kills, best });

before(async () => {
    globalThis.window = globalThis;
    globalThis.document = { createElement: element, querySelectorAll: () => tiles, documentElement: element() };
    globalThis.__kaspPage = { isOn: () => true, language: () => language };
    globalThis.testService = { tileNumbers: () => { reads++; return numbers; } };
    const stand = { './combos': 'export const kaspComboService = globalThis.testService;', '../core/page_marks': 'export const linkBattleTiles = (seen) => { globalThis.testTab = seen; };' };
    const made = await build({
        entryPoints: [path.join(ROOT, 'src/modules/garage/battle_tiles.ts')], bundle: true, write: false, format: 'esm', logLevel: 'silent',
        plugins: [{ name: 'stand-ins', setup(b) {
            b.onResolve({ filter: /combos$|page_marks$/ }, (a) => (stand[a.path] === undefined ? undefined : { path: a.path, namespace: 'stand' }));
            b.onLoad({ filter: /.*/, namespace: 'stand' }, (a) => ({ contents: stand[a.path] }));
        } }],
    });
    await import(`data:text/javascript;base64,${Buffer.from(made.outputFiles[0].text).toString('base64')}`);
});

beforeEach(() => {
    globalThis.testTab(null);
    tiles = [];
    reads = 0;
    language = 'EN';
    numbers = new Map([['1', { kind: 'shield', shield: 0 }], ['2', { kind: 'shield', shield: 2 }], ['3', { kind: 'shield', shield: 3 }], ['4', users(2, 11, true)], ['5', users(1, 1, false)], ['6', users(0, 0, false)]]);
});

test('a tile has its number whether the game draws it before the tab lights or after', () => {
    const early = draw('1');
    assert.deepEqual(said(early), []);
    globalThis.testTab('0');
    assert.deepEqual(said(early), ['shield green: 0']);
    assert.deepEqual([said(draw('2')), said(draw('3')), said(draw('99'))], [['shield yellow: 2'], ['shield red: 3'], []]);
    assert.equal(reads, 1, 'the battle is read once for the screen');
});

test('a tile drawn again keeps one number, and takes the one of its new item', () => {
    globalThis.testTab('4');
    const tile = draw('4');
    draw('4', tile);
    assert.deepEqual(said(tile), ['users green: ×2 · 11 kills']);
    assert.deepEqual(said(draw('5', tile)), ['users white: ×1 · 1 kill']);
    assert.deepEqual(said(draw('6', tile)), ['users grey: ×0']);
    assert.deepEqual(said(draw('99', tile)), []);
    language = 'RU';
    assert.deepEqual(said(draw('4', tile)), ['users green: ×2 · 11 уб.']);
});

test('no numbers on another tab or outside a battle, and none left behind', () => {
    globalThis.testTab('0');
    const tile = draw('1');
    globalThis.testTab('1');
    assert.deepEqual([said(tile), reads], [[], 1]);
    numbers = null;
    globalThis.testTab('0');
    assert.deepEqual(said(draw('1')), []);
});
