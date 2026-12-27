// The marks of the game's screens on <html> (src/modules/core/page_marks.ts) when one of their checks fails: every glass screen, the
// garage and the battle follow them, so an error must not stop them (audit F-111, 2026-12-27). The file is bundled here with esbuild
// (nothing written) and run on a small stand-in page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';

const BATTLE = 'BattleComponentStyle-canvasContainer';
const GARAGE = 'GarageCommonStyle-garageContainer';
const bundle = build({ entryPoints: [path.join(ROOT, 'src/modules/core/page_marks.ts')], bundle: true, format: 'esm', write: false });
let opened = 0;

// on: the class names on the page now, each with its element; errors: what the file printed; frame(): one frame of the page
async function openPage(t) {
    const on = new Map();
    const marks = new Set();
    const errors = [];
    let queue = [];
    const { error } = console;
    const page = {
        documentElement: { hasAttribute: (name) => marks.has(name), setAttribute: (name) => marks.add(name), removeAttribute: (name) => marks.delete(name) },
        // live, as the browser's lists are
        getElementsByClassName: (name) => new Proxy([], { get: (list, key) => (key === '0' ? on.get(name) : key === 'length' ? Number(on.has(name)) : list[key]) }),
    };
    const before = { document: globalThis.document, window: globalThis.window, requestAnimationFrame: globalThis.requestAnimationFrame };
    t.after(() => Object.assign(globalThis, before));
    Object.assign(globalThis, { document: page, window: globalThis, requestAnimationFrame: (action) => queue.push(action) });
    console.error = (...said) => errors.push(said);
    const code = (await bundle).outputFiles[0].text;
    await import(`data:text/javascript;base64,${Buffer.from(`${code}\n// ${++opened}`).toString('base64')}`);
    console.error = error;
    return {
        errors,
        marks,
        on,
        frame() {
            const now = queue;
            queue = [];
            for (const action of now) action();
        },
    };
}
const element = (over = {}) => ({ isConnected: true, parentElement: null, children: [], classList: { contains: () => false }, getElementsByClassName: () => [], ...over });

test('a check that fails once stops nothing: the next frame sets every mark', async (t) => {
    const { errors, frame, marks, on } = await openPage(t);
    let failures = 1;
    on.set(GARAGE, element({ getElementsByClassName: () => { if (failures-- > 0) throw new Error('a changed screen'); return []; } }));
    frame();
    assert.equal(errors.length, 1);
    assert.ok(!marks.has('data-kasp-at-item'));
    on.set(BATTLE, element());
    frame();
    assert.ok(marks.has('data-kasp-at-battle') && marks.has('data-kasp-at-garage'));
});

test('a check that fails on every frame is said once, and the marks before it still follow the game', async (t) => {
    const { errors, frame, marks, on } = await openPage(t);
    on.set(GARAGE, element({ getElementsByClassName: () => { throw new Error('a changed screen'); } }));
    on.set(BATTLE, element());
    for (let i = 0; i < 5; i++) frame();
    assert.ok(marks.has('data-kasp-at-battle'));
    on.clear();
    frame();
    assert.ok(!marks.has('data-kasp-at-battle') && !marks.has('data-kasp-at-garage'));
    assert.equal(errors.length, 1);
});
