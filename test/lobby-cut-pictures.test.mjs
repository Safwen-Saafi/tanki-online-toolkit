// The big pictures of the bundled hangars that our looks show only small parts of (src/modules/lobby/lobby_pass.ts, cutPictures): the
// lamp heads and the Christmas fireplace. Each part cut out shows the very same points of the picture, with a border round them, and
// what is sent to the card is a small part of the whole. Run on the real models and the pictures' real sizes; nothing is drawn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HANGARS = path.join(ROOT, 'extension', 'hangars');
const BASE = 'https://ours/';

// a .webp's width and height, from its first bytes
function sizeOf(b) {
    const kind = b.toString('latin1', 12, 16);
    if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    return [(b.readUInt32LE(21) & 0x3fff) + 1, ((b.readUInt32LE(21) >> 14) & 0x3fff) + 1];
}
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.document = { documentElement: { getAttribute: () => null, hasAttribute: () => false, setAttribute() {} } };
globalThis.fetch = async (address) => new Response(fs.readFileSync(path.join(HANGARS, decodeURIComponent(String(address).slice(BASE.length)))));
// small: every picture is read as a small one, which is never cut: the pieces as they were before the cutting
let small = false;
globalThis.createImageBitmap = async (from, ...rest) => {
    if (rest.length < 4) {
        const [width, height] = small ? [1024, 1024] : sizeOf(Buffer.from(await from.arrayBuffer()));
        return { width, height, at: [0, 0], whole: [width, height] };
    }
    const [x, y, width, height] = rest;
    assert.ok(x >= 0 && y >= 0 && x + width <= from.width && y + height <= from.height, 'the part lies in the picture');
    return { width, height, at: [x, y], whole: [from.width, from.height] };
};
const out = await build({ entryPoints: [path.join(ROOT, 'src/modules/lobby/lobby_pass.ts')], bundle: true, format: 'esm', write: false });
const load = async (copy) => (await import(`data:text/javascript;base64,${Buffer.from(`${out.outputFiles[0].text}\n// ${copy}`).toString('base64')}`)).kaspLobbyPass;
const kaspLobbyPass = await load('cut');
const wholePass = await load('whole');
async function uncut(read) {
    small = true;
    try {
        return await read(wholePass);
    } finally {
        small = false;
    }
}

const megabytes = (assets) => [...new Set(assets.flatMap((a) => [...a.pics.values()]))].reduce((sum, p) => sum + (p.width * p.height * 4 * 4) / 3, 0) / 1024 / 1024;
// every corner of every face, as its place in the hangar and its point in the whole picture (in shares of it)
const corners = (assets) =>
    assets.flatMap((a) =>
        a.batches.flatMap((b) => {
            const p = a.pics.get(b.pic);
            const list = [];
            for (let i = 0; i * 2 < b.uv.length; i++) {
                const x = b.uv[i * 2] * p.width + p.at[0];
                const y = b.uv[i * 2 + 1] * p.height + p.at[1];
                if (p.width !== p.whole[0] || p.height !== p.whole[1]) {
                    assert.ok(x - p.at[0] >= 64 || p.at[0] === 0, 'a border on the left');
                    assert.ok(p.at[0] + p.width - x >= 64 || p.at[0] + p.width === p.whole[0], 'on the right');
                    assert.ok(y - p.at[1] >= 64 || p.at[1] === 0, 'at the top');
                    assert.ok(p.at[1] + p.height - y >= 64 || p.at[1] + p.height === p.whole[1], 'at the bottom');
                    for (const v of [...p.at, p.width, p.height]) assert.equal(v % 64, 0);
                }
                list.push({ place: [b.mode, ...b.pos.subarray(i * 3, i * 3 + 3)].join(' '), x: x / p.whole[0], y: y / p.whole[1] });
            }
            return list;
        }),
    );
// every corner of the one is in the other, on the same point of the picture (to a hundredth of a point of a 4096 one)
function same(now, was) {
    assert.equal(now.length, was.length, 'every face is still there');
    const left = Map.groupBy(was, (c) => c.place);
    for (const c of now) {
        const there = left.get(c.place) ?? [];
        const at = there.findIndex((o) => Math.hypot(o.x - c.x, o.y - c.y) * 4096 < 0.01);
        assert.ok(at >= 0, `the corner at ${c.place} shows ${c.x}, ${c.y}`);
        there.splice(at, 1);
    }
}

test('the lamp heads: the wall picture is cut to the parts they show', async () => {
    const lamps = await kaspLobbyPass.loadFixtures(BASE, []);
    same(corners([lamps]), corners([await uncut((p) => p.loadFixtures(BASE, []))]));
    assert.ok(megabytes([lamps]) < 8, `${megabytes([lamps]).toFixed(1)} MB on the card, 87 before`);
});

test('the fireplace, its logs and its rug: cut to the parts they show', async () => {
    const { fire, logs, rug } = await kaspLobbyPass.loadFireplace(BASE);
    const before = await uncut((p) => p.loadFireplace(BASE));
    for (const [now, was] of [[fire, before.fire], [logs, before.logs], [rug, before.rug]]) {
        assert.ok(corners([now]).length > 30);
        same(corners([now]), corners([was]));
    }
    assert.ok(megabytes([fire, logs, rug]) < 20, `${megabytes([fire, logs, rug]).toFixed(1)} MB on the card, 85 before`);
});

test('a picture shown nearly whole stays whole', async () => {
    const trees = await kaspLobbyPass.loadTrees(BASE);
    for (const asset of Object.values(trees)) if (asset?.pics) for (const p of asset.pics.values()) assert.deepEqual([p.width, p.height], p.whole);
});
