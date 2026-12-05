// The game colour (patchColours in src/injector.ts): with a colour saved, the game's weak blues are rewritten in its hue before
// the game runs, each colour in its own form, and every other colour stays. A wrong sum paints the game wrong without an error.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openPage } from './page.mjs';

// The same colour in each form the game's code writes one: hex, hex with alpha digits, short hex, rgb(), rgba(), and a call to
// one of the game's colour makers with plain numbers.
const BLUES = {
    hex: '#1e3650',
    hexAlpha: '#1e3650cc',
    shortHex: '#246',
    rgb: 'rgb(20, 40, 60)',
    rgba: 'rgba(20, 40, 60, 0.5)',
    call: 'Xe(20,40,60)',
    callAlpha: 'Xe(20,40,60,.8)',
};

// Pink (hue 330) keeps a colour's lightness and saturation. Worked out by hand: at that hue the new red is the colour's strongest
// channel, the new green its weakest, and the new blue halfway between them. #1e3650 (30, 54, 80) becomes (80, 30, 55); #246
// (34, 68, 102) becomes (102, 34, 68), written in full; (20, 40, 60) becomes (60, 20, 40).
const PINKS = {
    hex: '#501e37',
    hexAlpha: '#501e37cc',
    shortHex: '#662244',
    rgb: 'rgb(60, 20, 40)',
    rgba: 'rgba(60, 20, 40, 0.5)',
    call: 'Xe(60,20,40)',
    callAlpha: 'Xe(60,20,40,.8)',
};

// Colours that are not the game's weak blues: a red, a grey, a pale blue over the lightness limit (the icons and pale text), a
// strong blue (the rare items' cyan, the blue team), and an SVG id inside url(...), which is not a colour.
const KEPT = 'var red="#c83232",grey="#808080",pale="#c8dcf0",strong="#0050ff",icon="url(#1e3650)"';

// The start screen's loading ring keeps the game's blue: its style function, then the style object made from it, in the shape
// src/injector.ts describes (keptStyleSpan).
const KEPT_STYLE =
    'function Os(t){return t.color="#1e3650",t}function Cs(){var a=this.quw([],Os),c=se;this.o1x4_1=a.iuv(this,gt("circleLoader",1,c))}' +
    'Ss(Cs,"StartScreenComponentStyle")';

// The safety net's first line, in front of every edited game file (test/safety-net.test.mjs).
const MARK = 'window.__kaspGameRan=1;\n';

// A tiny made-up game file holding the given colours.
const gameFile = (c) =>
    [
        `var box="${c.hex}",boxFaded="${c.hexAlpha}",ring="${c.shortHex}"`,
        `var line="${c.rgb}",glow="${c.rgba}"`,
        `var made=${c.call},madeFaded=${c.callAlpha}`,
        KEPT,
        KEPT_STYLE,
    ].join(';');

const patchedWith = async (storage) => {
    const run = await openPage(storage);
    const result = await run.giveBundle('main.c0105e57.js', gameFile(BLUES));
    assert.equal(result.failed, null, `the stand-in run went wrong: ${result.failed}`);
    return result;
};

test('a saved colour repaints every game blue in its own form and keeps every other colour', async () => {
    const result = await patchedWith({ kasp_theme: 'pink' });
    assert.equal(result.patchedCode, MARK + gameFile(PINKS));
    assert.ok(result.hooked.some((hook) => hook.startsWith('game-colour (') && hook.includes('1 kept styles')), `hooks: ${result.hooked.join(', ')}`);
});

test('no saved colour leaves the game file as it was', async () => {
    const result = await patchedWith({});
    assert.equal(result.patchedCode, MARK + gameFile(BLUES));
});

test('a colour saved before the current list (grey) leaves the game file as it was', async () => {
    const result = await patchedWith({ kasp_theme: 'grey' });
    assert.equal(result.patchedCode, MARK + gameFile(BLUES));
});
