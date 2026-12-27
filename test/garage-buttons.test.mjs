// The garage main screen's Paints and Combos buttons (src/modules/garage/garage_buttons.ts): what __kaspStatus() says of them (audit
// F-80, 2026-12-27: they could be missing with nothing said). The file is bundled here with esbuild (nothing written) and run with
// stand-ins. The game edit behind them is tested in garage-open.test.mjs, how they look is checked by hand.
import { before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';

const stand = {};
before(async () => {
    const stands = {
        page_marks: 'export const onScreen = (_part, show) => { globalThis.garageStand.show = show; };',
        status: 'export const addStatusLine = (line) => { globalThis.garageStand.line = line; };',
    };
    globalThis.window = globalThis;
    globalThis.garageStand = stand;
    const made = await build({
        entryPoints: [path.join(ROOT, 'src/modules/garage/garage_buttons.ts')], bundle: true, write: false, format: 'esm', logLevel: 'silent',
        plugins: [{ name: 'stand-ins', setup(b) {
            b.onResolve({ filter: /\/(page_marks|status)$/ }, ({ path: name }) => ({ path: name.split('/').at(-1), namespace: 'stand' }));
            b.onLoad({ filter: /.*/, namespace: 'stand' }, ({ path: name }) => ({ contents: stands[name] }));
        } }],
    });
    await import(`data:text/javascript;base64,${Buffer.from(made.outputFiles[0].text).toString('base64')}`);
});

// the page as the injector leaves it: the edits that went in, whether the game ran the one behind the buttons, the switch
let showroom;
const page = (hooks, ran, on = true) => {
    globalThis.__kaspInjector = { hooks };
    globalThis.__kaspGarageOpen = ran ? () => true : undefined;
    showroom = on;
};
beforeEach(() => {
    globalThis.__kaspPage = { isOn: (key) => key !== 'kasp_showroom' || showroom, language: () => 'EN' };
});

test('the status says the buttons are there, off by their switch, or missing although their edit went in', () => {
    page(['combos', 'garage-open'], true);
    assert.equal(stand.line(), 'garage buttons (Paints, Combos): there');
    page(['combos'], false, false);
    assert.equal(stand.line(), 'garage buttons (Paints, Combos): off (the switch "Showroom garage")');
    page(['combos', 'garage-open'], false);
    assert.equal(stand.line(), "garage buttons (Paints, Combos): MISSING: the edit went into the game's code, but the game never ran it");
    page(['combos'], false);
    assert.equal(stand.line(), "garage buttons (Paints, Combos): MISSING: the edit did not go into the game's code");
});

test('a box with no way to open the screens gets no buttons', () => {
    const added = [];
    page(['garage-open'], false);
    stand.show({ append: (row) => added.push(row) });
    assert.deepEqual(added, []);
});
