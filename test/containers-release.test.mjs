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
const LOOKS = ['eclipse', 'fluid', 'space'];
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
async function stand(t, look = 'eclipse', { light = false, screen = 1 } = {}) {
    const blocks = { files: [], shapes: [], pictures: [] };
    // depths: the depth buffers it was asked for
    const card = { shapes: 0, pictures: 0, empty: 0, depths: [] };
    const depth = (format, width, height, samples = 1) => String(format).startsWith('DEPTH') && card.depths.push(`${width}x${height}${samples > 1 ? ` ${samples} samples` : ''}`);
    const workers = { started: 0, stopped: 0 };
    const skies = { read: 0, closed: 0 };
    const asked = []; // the files, by their names
    const shaders = []; // the code of every shader it built
    const opened = []; // the kinds whose lid opened for its key
    const told = []; // what the page heard of: landings, keys in, the moments of the sounds
    const alive = { Buffer: new Set(), Framebuffer: new Set(), Program: new Set(), Renderbuffer: new Set(), Texture: new Set(), VertexArray: new Set() }; // on the graphics card now
    const lives = Object.entries(alive).flatMap(([what, all]) => [
        [`create${what}`, () => {
            const one = {};
            all.add(one);
            return one;
        }],
        [`delete${what}`, (one) => all.delete(one)],
    ]);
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
            shaderSource: (_shader, code) => shaders.push(code),
            bufferData: (_target, data) => given('shapes', data),
            compressedTexSubImage2D: (...args) => given('pictures', args[7]),
            renderbufferStorage: (_target, format, width, height) => depth(format, width, height),
            renderbufferStorageMultisample: (_target, samples, format, width, height) => depth(format, width, height, samples),
            texStorage2D: (_target, _levels, format, width, height) => depth(format, width, height),
            ...Object.fromEntries(lives),
        },
        {
            devicePixelRatio: screen,
            ProgressEvent: class extends Event {},
            createImageBitmap: async (file) => {
                assert.ok(file.size > 0);
                skies.read++;
                return { width: 1024, height: 1024, close: () => skies.closed++ };
            },
            fetch: async (what) => {
                const address = typeof what === 'string' ? what : what.url;
                if (!address.startsWith(BASE)) return fetch(what);
                asked.push(address.slice(BASE.length));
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
    const scene = openContainers(
        BASE,
        (kind) => {
            opened.push(kind);
            told.push(`${kind} opens`);
        },
        (inFront) => told.push(`landed ${inFront}`),
        { hue: null, look, light },
        (kind, moment, inS) => told.push(`${kind} ${moment} in ${inS.toFixed(3)} s`),
    );
    await scene.ready;
    return { alive, asked, blocks, card, opened, scene, shaders, skies, told, workers };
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

for (const light of [false, true]) test(`leaving while the ${light ? 'light ' : ''}containers load leaves nothing in RAM`, async (t) => {
    const { blocks, scene } = await stand(t, 'eclipse', { light });
    const loading = KINDS.map((kind) => scene.load(kind));
    await new Promise((resolve) => setTimeout(resolve, 30));
    scene.free();
    await Promise.allSettled(loading);
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.ok(blocks.files.length > 0 && blocks.shapes.length > 0);
    assert.deepEqual({ files: kept(blocks.files), shapes: kept(blocks.shapes), pictures: kept(blocks.pictures) }, { files: 0, shapes: 0, pictures: 0 });
});

for (const look of LOOKS) test(`leaving the light containers in the ${look} look, a key used and a reward shown, gives the graphics card everything back`, async (t) => {
    const { alive, scene } = await stand(t, look, { light: true });
    assert.deepEqual(await scene.planets(), []);
    for (const kind of KINDS) {
        await scene.load(kind);
        await scene.loadKey(kind, () => {});
    }
    scene.fit();
    scene.loaded(true);
    scene.showKeys();
    for (let i = 0; i < 480; i++) {
        const kind = KINDS[Math.floor(i / 120)];
        if (i % 120 === 0) scene.drop(kind);
        if (i === 400) scene.peek(kind);
        scene.showReward(i < 440 ? null : { picture: null, rank: 'EPIC', charge: 1, rise: 0.5, away: 0 });
        scene.draw(i / 60, 1 / 60, kind);
    }
    assert.ok(alive.Texture.size > 30 && alive.Buffer.size > 30, 'it was all there');
    scene.free();
    await new Promise((resolve) => setTimeout(resolve, 20));
    const left = Object.fromEntries(Object.entries(alive).map(([what, all]) => [what, all.size]));
    // three.js's own four empty pictures, one point each: they go with the drawing context
    assert.deepEqual(left, { Buffer: 0, Framebuffer: 0, Program: 0, Renderbuffer: 0, Texture: 4, VertexArray: 0 });
});

// Built as it is first drawn, a program holds the page up: 126 ms for the key's (2026-12-24). three.js builds a key's ahead without the plane
// that cuts it, so they were never the right ones, and those of its see-through fade were built in the middle of the show.
for (const light of [true, false]) {
    test(`${light ? 'light' : 'full'} containers: a key's programs are built while it loads, the right ones, and none as it is used or on Open more`, async (t) => {
        const { opened, scene, shaders } = await stand(t, 'eclipse', { light });
        // of the models' materials: is each cut by a plane
        const built = () => shaders.splice(0).filter((code) => code.includes('#define STANDARD') && code.includes('gl_FragColor')).map((code) => code.includes('clippingPlanes[ 1 ]'));
        scene.canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 });
        scene.fit();
        await scene.load('common');
        assert.ok(built().every((cut) => !cut));
        await scene.loadKey('common', () => {});
        // the key as it is and see-through, for the screen, and the full one for the mirror too
        assert.deepEqual(built(), Array(light ? 2 : 4).fill(true));
        scene.loaded(true);
        scene.drop('common');
        scene.showKeys();
        let time = 0;
        const frames = (count) => {
            for (let i = 0; i < count; i++) scene.draw((time += 1 / 60), 1 / 60, 'common');
        };
        frames(500);
        // the hand carries the key over the container until its keyhole catches it
        let at = [78, 36];
        for (let i = 0; i < 400 && !scene.keyBusy(); i++) {
            scene.takeKey(...at);
            at = [24 + (i % 19) * 3, 24 + Math.floor(i / 19) * 3];
            scene.moveKey(...at);
            frames(12);
            scene.letGoKey(true);
            frames(1);
        }
        frames(200);
        assert.deepEqual(opened, [], 'the lid waits for the rewards');
        scene.knock('common');
        frames(60);
        scene.openLid('common');
        frames(100);
        assert.deepEqual(opened, ['common']);
        scene.returnKey(true);
        frames(400);
        scene.openLid('common');
        assert.deepEqual(opened, ['common', 'common'], 'Open more puts it in again');
        assert.deepEqual(built(), []);
        scene.free();
    });
}

// One of 2048x2048 is 16 MB, a sky's six are 24 MB: 96 MB too many in the space look until 2026-12-22.
for (const look of LOOKS) {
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

// The switch for slow PCs (build-plan 50), which goes with every look.
const SKIES = { eclipse: ['clouds'], fluid: [], space: ['milky', 'nebulae'] };
for (const look of LOOKS) test(`the light containers in the ${look} look: only the light files, that look's sky, no buffer but the one for the shine in the metal, and nothing in RAM`, async (t) => {
    const { asked, blocks, card, scene, skies } = await stand(t, look, { light: true });
    const sides = SKIES[look].flatMap((name) => [0, 1, 2, 3, 4, 5].map((side) => `sky-${name}-${side}.webp`));
    assert.deepEqual([asked.toSorted(), skies, card.depths], [sides, { read: sides.length, closed: sides.length }, []]);
    await Promise.all(
        KINDS.map(async (kind) => {
            await scene.load(kind);
            await scene.loadKey(kind, () => {});
        }),
    );
    scene.loaded(true);
    scene.showKeys();
    scene.fit();
    for (const kind of KINDS) {
        scene.drop(kind);
        for (let i = 0; i < 90; i++) scene.draw(i / 60, 1 / 60, kind);
    }
    assert.deepEqual(asked.filter((name) => name.endsWith('.glb')).toSorted(), KINDS.flatMap((kind) => [`light-${kind}-key.glb`, `light-${kind}.glb`]).toSorted());
    assert.deepEqual(card.depths, ['768x1024']);
    assert.ok(card.shapes < (look === 'space' ? 10 : 7) * 1048576, `${(card.shapes / 1048576).toFixed(1)} MB of shapes`);
    assert.equal(card.empty, 0);
    assert.deepEqual({ files: kept(blocks.files), shapes: kept(blocks.shapes), pictures: kept(blocks.pictures) }, { files: 0, shapes: 0, pictures: 0 });
    scene.free();
});

// Epic has everything a container can have: latches, handles, a lamp.
test('with a light container the key, the lid and the rewards do the same as with the full one, at every frame', async (t) => {
    const played = [];
    for (const light of [true, false]) {
        const { scene, told } = await stand(t, 'eclipse', { light });
        scene.canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 });
        await scene.load('epic');
        await scene.loadKey('epic', () => told.push('its key is whole'));
        scene.fit();
        scene.loaded(true);
        scene.showKeys();
        const seen = [];
        let time = 0;
        let hand = [78.5, 36];
        const frames = (count) => {
            for (let i = 0; i < count; i++) {
                scene.draw((time += 1 / 60), 1 / 60, 'epic');
                seen.push([told.splice(0), scene.keyBusy(), scene.overKey(78.5, 36), scene.under(52, 55), scene.canPeek('epic'), scene.standing('epic'), Math.round(scene.underReward() * 10)].join());
                scene.moveKey(...hand); // the questions have moved the mouse
            }
        };
        const drag = (x, y, whole) => {
            hand = [78.5, 36];
            scene.takeKey(...hand);
            frames(5);
            hand = [x, y];
            scene.moveKey(...hand);
            frames(40);
            scene.letGoKey(whole);
            frames(1);
            return scene.keyBusy();
        };
        scene.drop('epic');
        frames(500);
        assert.equal(drag(90, 80, true), false, 'dropped beside the container');
        frames(200); // home again: taken on its way, it hangs beside the mouse and misses the hole
        assert.equal(drag(52, 55, false), false, 'a press the browser broke off, over the keyhole');
        frames(200);
        assert.equal(drag(52, 55, true), true, 'into the keyhole');
        frames(120);
        scene.knock('epic');
        frames(60);
        scene.openLid('epic');
        frames(60);
        scene.opening(true);
        for (let i = 0; i < 60; i++) {
            scene.showReward({ picture: null, rank: 'EPIC', charge: Math.min(1, i / 20), rise: Math.max(0, (i - 20) / 40), away: 0 });
            frames(1);
        }
        scene.showReward(null);
        scene.opening(false);
        scene.returnKey(true); // Open more, and the rewards are there before the key is in
        frames(150);
        scene.openLid('epic');
        frames(180);
        scene.returnKey();
        frames(260);
        scene.peek('epic');
        frames(100);
        scene.peek('epic');
        frames(100);
        scene.keyless(['epic']);
        frames(80);
        assert.equal(scene.overKey(78.5, 36), false, 'no keys, no 3D key');
        scene.keyless([]);
        frames(80);
        played.push(seen);
        scene.free();
    }
    const [lighter, full] = played;
    const other = lighter.findIndex((one, i) => one !== full[i]);
    assert.equal(other, -1, `frame ${other}: ${lighter[other]} but with the full one ${full[other]}`);
    const all = lighter.join();
    for (const moment of ['landed true', 'its key is whole', 'epic in in', 'epic knock in', 'epic lid in', 'epic shut in', 'epic back in']) assert.ok(all.includes(moment), moment);
    assert.equal(all.split('epic opens').length - 1, 2, 'once for the hand, and once for Open more');
});

for (const look of LOOKS) test(`the ${look} look with the light containers is drawn often while something moves and seldom while only the key turns, without them at every frame`, async (t) => {
    const { scene } = await stand(t, look, { light: true });
    for (const kind of ['common', 'rare']) {
        await scene.load(kind);
        await scene.loadKey(kind, () => {});
    }
    scene.loaded(true);
    scene.fit();
    scene.showKeys();
    let at = 0;
    // a screen of 180 frames a second: how many of them are drawn in this time (s)
    let last = 0;
    const drawn = (seconds, kind, busy = false) => {
        let count = 0;
        for (const end = at + seconds * 1000; at < end; at += 1000 / 180) {
            if (!scene.due(at, kind, busy)) continue;
            scene.draw(at / 1000, (at - last) / 1000, kind);
            last = at;
            count++;
        }
        return count / seconds;
    };
    scene.drop('common');
    assert.ok(Math.abs(drawn(0.8, 'common') - 120) <= 2, 'let fall');
    drawn(0.1, 'common');
    assert.ok(Math.abs(drawn(1, 'common') - 120) <= 2, "the key's entrance");
    drawn(4, 'common');
    // 30 a second, give or take the one at the stretch's end
    const seldom = (what, kind) => {
        const count = drawn(3, kind);
        assert.ok(Math.abs(count - 30) <= 0.34, `${what}: ${count} a second`);
        assert.ok(!hurries(kind), what);
    };
    // is a frame drawn a 60th of a second after the last one
    const hurries = (kind) => scene.due(last + 1000 / 60, kind, false);
    seldom('the key turns in its place', 'common');
    assert.ok(Math.abs(drawn(1, 'common', true) - 120) <= 2, 'the page says something moves');
    scene.drop('rare');
    assert.ok(hurries('rare'), 'another one is picked');
    assert.ok(drawn(1, 'rare') >= 118);
    drawn(6, 'rare');
    seldom('its key turns', 'rare');
    scene.peek('rare');
    assert.ok(drawn(0.6, 'rare') >= 115, 'the lid opens');
    drawn(3, 'rare');
    seldom('the lid stands open', 'rare');
    assert.ok(hurries('common'), 'back to one that has fallen before');
    seldom('and not gone there', 'rare');
    scene.showReward({});
    assert.ok(hurries('rare'), 'a reward shows');
    scene.free();
    const { scene: full } = await stand(t, look);
    assert.ok([0, 1, 2, 3].every((time) => full.due(time, 'common', false)));
    full.free();
});

// What is loaded is drawn once ahead, on the canvas the player sees: the browser has emptied it by then, so it stays blank until a whole
// frame is drawn, and the frame rule must not leave that one out.
for (const look of LOOKS) test(`the ${look} look with the light containers: whatever is loaded, the very next frame is drawn`, async (t) => {
    const { scene } = await stand(t, look, { light: true });
    scene.fit();
    let at = 0;
    // 1 ms after the last frame, too early for another one
    const next = () => scene.due((at += 1), 'common', true);
    const load = { planets: () => scene.planets(), container: () => scene.load('common'), key: () => scene.loadKey('common', () => {}) };
    for (const [what, start] of Object.entries(load)) {
        assert.equal(scene.due((at += 100), 'common', true), true);
        scene.draw(at / 1000, 0.1, 'common');
        assert.equal(next(), false, `${what}: nothing loaded yet`);
        await start();
        assert.equal(next(), true, `${what}: loaded`);
        scene.draw(at / 1000, 0.001, 'common');
        assert.equal(next(), false, `${what}: drawn`);
    }
    scene.free();
});

test('with the light containers the picture is drawn at three quarters of the size without smoothed edges, whatever the screen and the look, else as before', async (t) => {
    for (const look of LOOKS) for (const [light, screen, width, antialias] of [[true, 1, 75, false], [true, 2, 75, false], [true, 0.5, 37, false], [false, 1, 100, true], [false, 1.5, 150, true]]) {
        const { scene } = await stand(t, look, { light, screen });
        scene.fit();
        assert.deepEqual([scene.canvas.width, scene.canvas.asked.antialias], [width, antialias], `${look} at ${screen}, ${light ? 'light' : 'full'}`);
        scene.free();
    }
});
