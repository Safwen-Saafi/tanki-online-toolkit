// The New Year 2027 square's model made for the lobby (src/modules/lobby/square_model.ts, build-plan 46a): the game's object.a3d with
// its four street lamps taken out into parts of their own and its small white bulbs folded away. The made file goes straight to the
// game's loader, so it must read back whole, and the lights read from it are the ones the owner tuned the looks against. The source
// file is bundled here with esbuild (nothing written) and run in Node on the model bundled in extension/hangars/.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let model;
let source;

before(async () => {
    const out = await build({ entryPoints: [path.join(ROOT, 'src/modules/lobby/square_model.ts')], bundle: true, format: 'esm', write: false });
    ({ kaspSquareModel: model } = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`));
    const file = fs.readFileSync(path.join(ROOT, 'extension/hangars/newyear2027-object.a3d'));
    source = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
});

const LAMP_PARTS = [1, 2, 3, 4].flatMap((k) => [`kasp_lamp${k}_base`, `kasp_lamp${k}_top`]);

test('the made model reads back whole: every part of the game model, in its place, then the eight lamp parts', () => {
    const before = model.names(source);
    assert.equal(before.length, 20, "the game model's parts");
    assert.ok(['wall', 'gsky', 'garland', 'xmas_tree', 'light1', 'light4', 'tnk_base'].every((name) => before.includes(name)));
    const made = model.split(source);
    assert.ok(made instanceof ArrayBuffer, 'a model is made');
    assert.notEqual(made.byteLength, source.byteLength);
    assert.deepEqual(model.names(made), [...before, ...LAMP_PARTS]);
    assert.deepEqual(new Uint8Array(source).subarray(0, 8), new Uint8Array(made).subarray(0, 8), 'the same file kind and version');
});

test('each street lamp is found, its globe too, and the 99 small bulbs over the square are folded away', () => {
    model.split(source);
    const last = model.last();
    assert.equal(last.bulbs, 99);
    assert.deepEqual(last.lamps.map((l) => l.lamp), [0, 1, 2, 3]);
    for (const lamp of last.lamps) {
        assert.equal(lamp.base, 2, `lamp ${lamp.lamp + 1}: the post and the collar`);
        assert.ok(lamp.top > 0, `lamp ${lamp.lamp + 1}: the pole and the head`);
        assert.ok(lamp.globe !== null, `lamp ${lamp.lamp + 1}: its globe`);
        const [, , z, radius] = lamp.globe;
        assert.ok(z > 600 && z < 700, `lamp ${lamp.lamp + 1}: the globe up at the head (${z})`);
        assert.ok(radius > 15 && radius < 25, `lamp ${lamp.lamp + 1}: the globe's size (${radius})`);
    }
});

test('the lights read from the model are the ones the looks were tuned against', () => {
    model.split(source);
    const lights = model.festive();
    assert.equal(lights.garland.length / 4, 257, 'bulbs on the string lights');
    assert.equal(lights.baubles.length / 4, 47, "the tree's baubles");
    assert.equal(lights.star.length, 4, "the tree's star");
    assert.equal(lights.windows.length / 12, 15, 'lit windows');
    assert.equal(lights.moons.length / 4, 3, 'painted moons, one a sky panel');
    assert.equal(lights.sky.length / 20, 6, "the sky panels' triangles");
});

test('a model already made, or a file that is not a model, gives nothing (the game keeps its own)', () => {
    const made = model.split(source);
    assert.equal(model.split(made), null, 'not split twice');
    assert.equal(model.split(new Uint8Array(64).buffer), null);
    assert.equal(model.split(source.slice(0, 4000)), null, 'a cut file');
    assert.deepEqual(model.names(new Uint8Array(64).buffer), []);
});
