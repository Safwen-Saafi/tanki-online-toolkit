// The 3D containers leave RAM as soon as the graphics card has them, without waiting for Chrome's garbage collection (2026-12-22: over 1 GB
// stayed in the lobby for minutes). The real model files and the real three.js, with a stand-in graphics card and picture unpacker.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';
import { standInBrowser } from './webgl.mjs';

const BASE = 'https://containers.test/';
const KINDS = ['common', 'rare', 'epic', 'legendary'];
const BPTC = 36492; // three.js's number for the packed pictures of a desktop graphics card
const bundle = await build({
    stdin: { contents: "export { openContainers } from './src/containers_3d.ts'; export { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';", resolveDir: ROOT },
    bundle: true,
    format: 'esm',
    write: false,
    logLevel: 'silent',
});
const code = `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].contents).toString('base64')}`;

// Everything big the scene takes into RAM, and everything the graphics card was given.
async function stand(t, look = 'eclipse') {
    const blocks = { files: [], shapes: [], pictures: [] };
    // depths: the depth buffers it was asked for
    const card = { shapes: 0, pictures: 0, empty: 0, depths: [] };
    const depth = (format, width, height, samples = 1) => String(format).startsWith('DEPTH') && card.depths.push(`${width}x${height}${samples > 1 ? ` ${samples} samples` : ''}`);
    const workers = { started: 0, stopped: 0 };
    const skies = { read: 0, closed: 0 };
    const given = (what, view) => {
        if (!ArrayBuffer.isView(view) || view.byteLength === 0) card.empty++;
        else card[what] += view.byteLength;
    };
    const maps = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'];
    const { fetch } = globalThis;
    standInBrowser(
        t,
        {
            getExtension: (name) => (name === 'EXT_texture_compression_bptc' ? { COMPRESSED_RGBA_BPTC_UNORM_EXT: 0x8e8c, COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT: 0x8e8d } : null),
            getProgramParameter: (_program, name) => (name === 'ACTIVE_UNIFORMS' ? maps.length : name === 'ACTIVE_ATTRIBUTES' ? 0 : true),
            getActiveUniform: (_program, i) => ({ name: maps[i], type: 0x8b5e, size: 1 }),
            bufferData: (_target, data) => given('shapes', data),
            compressedTexSubImage2D: (...args) => given('pictures', args[7]),
            renderbufferStorage: (_target, format, width, height) => depth(format, width, height),
            renderbufferStorageMultisample: (_target, samples, format, width, height) => depth(format, width, height, samples),
            texStorage2D: (_target, _levels, format, width, height) => depth(format, width, height),
        },
        {
            ProgressEvent: class extends Event {},
            createImageBitmap: async (file) => {
                assert.ok(file.size > 0);
                skies.read++;
                return { width: 1024, height: 1024, close: () => skies.closed++ };
            },
            fetch: async (asked) => {
                const address = typeof asked === 'string' ? asked : asked.url;
                if (!address.startsWith(BASE)) return fetch(asked);
                const answer = new Response(readFileSync(join(ROOT, 'extension/containers', address.slice(BASE.length))));
                if (!address.endsWith('.glb')) return answer;
                const file = await answer.arrayBuffer();
                blocks.files.push(file);
                return { ok: true, status: 200, arrayBuffer: async () => file };
            },
            // unpacks every picture to two small levels in one block of their own each
            Worker: class extends EventTarget {
                postMessage(message) {
                    if (message.type === 'init') workers.started++;
                    if (message.type !== 'transcode') return;
                    const mipmaps = [8, 4].map((side) => ({ data: new Uint8Array(side * side).fill(1), width: side, height: side }));
                    for (const { data } of mipmaps) blocks.pictures.push(data.buffer);
                    const face = { mipmaps, width: 8, height: 8, format: BPTC, type: 1009 };
                    setTimeout(() => this.dispatchEvent(Object.assign(new Event('message'), { data: { type: 'transcode', data: { faces: [face], width: 8, height: 8, format: BPTC, type: 1009, hasAlpha: false, dfdFlags: 0 } } })), 1);
                }
                terminate() {
                    workers.stopped++;
                }
            },
        },
    );
    const { MeshoptDecoder, openContainers } = await import(`${code}#${Math.random()}`);
    const decode = MeshoptDecoder.decodeGltfBuffer;
    MeshoptDecoder.decodeGltfBuffer = (target, ...rest) => {
        blocks.shapes.push(target.buffer);
        decode(target, ...rest);
    };
    const waits = MeshoptDecoder.decodeGltfBufferAsync;
    if (waits !== undefined) {
        MeshoptDecoder.decodeGltfBufferAsync = async (...args) => {
            const made = await waits(...args);
            blocks.shapes.push(made.buffer);
            return made;
        };
    }
    const scene = openContainers(BASE, () => {}, () => {}, { hue: null, look, first: 'common' }, () => {});
    await scene.ready;
    return { blocks, card, scene, skies, workers };
}
const kept = (blocks) => blocks.filter((block) => !block.detached).reduce((sum, block) => sum + block.byteLength, 0);

test('every file, shape and picture leaves RAM once the graphics card has it', async (t) => {
    const { blocks, card, scene, skies, workers } = await stand(t);
    assert.deepEqual(skies, { read: 6, closed: 6 }, "the sky's picture");
    const room = card.shapes;
    await Promise.all(
        KINDS.map(async (kind) => {
            await scene.load(kind);
            await scene.loadKey(kind, () => {});
        }),
    );
    assert.equal(blocks.files.length, 8);
    assert.ok(blocks.pictures.length >= 16 && card.pictures > 0, 'the pictures came to the graphics card');
    assert.ok(card.shapes - room > 100 * 1048576, `the shapes came to the graphics card (${card.shapes - room} bytes)`);
    assert.equal(card.empty, 0, 'nothing empty may be given to the graphics card');
    assert.deepEqual({ files: kept(blocks.files), shapes: kept(blocks.shapes), pictures: kept(blocks.pictures) }, { files: 0, shapes: 0, pictures: 0 });
    // the unpackers' memory goes too, once everything is there
    scene.loaded(false);
    assert.equal(workers.stopped, 0);
    scene.loaded(true);
    assert.ok(workers.started > 0);
    assert.equal(workers.stopped, workers.started);
    // frames go on without them, in front and from close up
    scene.drop('common');
    scene.view.closer();
    for (let i = 0; i < 90; i++) scene.draw(i / 60, 1 / 60, i < 45 ? 'common' : 'epic');
    assert.equal(card.empty, 0, 'a later frame asked for what is gone');
    scene.free();
});

test('leaving while the containers load leaves nothing in RAM', async (t) => {
    const { blocks, scene } = await stand(t);
    const loading = KINDS.map((kind) => scene.load(kind));
    await new Promise((resolve) => setTimeout(resolve, 30));
    scene.free();
    await Promise.allSettled(loading);
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.ok(blocks.files.length > 0 && blocks.shapes.length > 0);
    assert.deepEqual({ files: kept(blocks.files), shapes: kept(blocks.shapes), pictures: kept(blocks.pictures) }, { files: 0, shapes: 0, pictures: 0 });
});

// One of 2048x2048 is 16 MB, a sky's six are 24 MB: 96 MB too many in the space look until 2026-12-22.
for (const look of ['eclipse', 'fluid', 'space']) {
    test(`the ${look} look has one depth buffer for its four shadows, and none for its painted sky`, async (t) => {
        const { card, scene } = await stand(t, look);
        await Promise.all(KINDS.map((kind) => scene.load(kind)));
        scene.drop('common');
        for (let i = 0; i < 5; i++) scene.draw(i / 60, 1 / 60, 'common');
        // the mirror's two and the one three.js uses for what shines in the metal, all small
        const small = ['1280x720', '1280x720 2 samples', '768x1024'];
        assert.deepEqual(card.depths.filter((one) => !small.includes(one)), ['2048x2048']);
        scene.free();
    });
}
