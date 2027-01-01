// The lobby's made pictures (src/modules/lobby/picture_steps.ts): the floor, night, sky and shadow steps give exactly the pictures
// they gave before they were moved into a worker and made faster (the fingerprints below were taken from the code of 33d1a1e, on the
// same made-up pictures), and the worker's text runs on its own, with nothing of ours around it. The file is bundled here with
// esbuild, as the build does (nothing written); the canvas is a stand-in that keeps the pixels.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FINGERPRINTS = {
    512: { floor: '05b35ea5d7728dfb', wall: '972e9146b878c053', nightFloor: '05380d7dce317e6b', sky: 'dfa06815ed6a3209', shadows: '6b6c3e270ca4c6bb' },
    389: { floor: '39d93d809ec96e46', wall: '31f785381e21fb15', nightFloor: '5c25f8efe092d784', sky: '9ebeea4a8ebd4bf1', shadows: '4ef68200781ab87b' },
};
// lobby_pass.ts's numbers (NIGHT_OPTIONS)
const WALL = { lum: [0.45, 0.75], warm: [0.05, 0.18], radius: 14 };
const NIGHT_FLOOR = { lum: [0.26, 0.48], warm: [-0.04, 0.07], radius: 14, sun: true, flatten: true };
const GREY = { amount: 0.9, contrast: 0.5, tint: [0.62, 0.66, 0.72] };

// a made-up hangar picture that goes through every branch: plaster, orange bricks, a sun patch with soft edges, dark bars, a gutter
function hangarPicture(W, H) {
    const a = new Uint8ClampedArray(W * H * 4);
    let s = 3;
    for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
            s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
            const n = (s >> 16) % 14;
            const brick = x > W * 0.55 && x < W * 0.8 && y > H * 0.3 && y < H * 0.75 && ((x >> 3) + (y >> 4)) % 5 !== 0;
            const far = Math.max(Math.abs(x - W * 0.6) - W * 0.17, Math.abs(y - H * 0.5) - H * 0.16);
            const sun = Math.max(0, Math.min(1, 1 - far / 6));
            let c = brick ? [118 + n, 62 + n, 44 + n] : [104 + n, 103 + n, 101 + n];
            if (x % 97 < 5) c = [22 + n, 22 + n, 24 + n];
            c = [c[0] * (1 + sun * 0.95), c[1] * (1 + sun * 0.8), c[2] * (1 + sun * 0.5)];
            if (y > H - 14 || x > W - 10) c = [12, 12, 12];
            a.set([...c, 255], (y * W + x) * 4);
        }
    return a;
}
function skyPicture(W, H) {
    const a = new Uint8ClampedArray(W * H * 4);
    let s = 7;
    for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
            s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
            const n = (s >> 16) % 10;
            const cloud = Math.max(0, Math.sin(x / 23) * Math.cos(y / 17));
            const c = y > H * 0.75 ? [96 + n, 84 + n, 60 + n] : [70 + cloud * 170 + n, 120 + cloud * 125 + n, 205 + cloud * 45 + n];
            a.set([...c, 255], (y * W + x) * 4);
        }
    return a;
}
function shadowMask(W, H) {
    const m = new Float32Array(W * H);
    for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) m[y * W + x] = (x > W * 0.3 && x < W * 0.5 && y > H * 0.2 && y < H * 0.8) || (x + y) % 90 < 9 ? 1 : 0;
    return m;
}

// a picture here is { width, height, px }; what a canvas "saves" is its pixels and the asked file type
class Canvas {
    constructor(width, height) {
        Object.assign(this, { width, height, px: null });
    }
    getContext() {
        return {
            drawImage: (picture) => ((this.px = new Uint8ClampedArray(picture.px)), (this.from = picture)),
            getImageData: () => ({ data: new Uint8ClampedArray(this.px) }),
            putImageData: (image) => (this.px = new Uint8ClampedArray(image.data)),
        };
    }
    async convertToBlob(options) {
        return { px: this.px, size: [this.width, this.height], from: this.from, ...options };
    }
}
const fingerprint = (px) => createHash('sha256').update(px).digest('hex').slice(0, 16);
const browser = { OffscreenCanvas: Canvas, createImageBitmap: async (file) => ({ ...file, close() {} }) };

const bundled = build({ entryPoints: [path.join(ROOT, 'src/modules/lobby/picture_steps.ts')], bundle: true, format: 'esm', target: 'chrome139', write: false }).then(
    async (out) => import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`),
);
// the worker's text run by itself: it sees the browser parts a worker has and no name of our file (a new Function sees only globals)
async function startWorker() {
    const { workerText } = await bundled;
    const answers = [];
    const start = new Function('OffscreenCanvas', 'createImageBitmap', 'postMessage', 'onmessage', `${workerText()}\nreturn onmessage;`);
    const onmessage = start(browser.OffscreenCanvas, browser.createImageBitmap, (message) => answers.push(message));
    return async (kind, ...args) => {
        await onmessage({ data: { kind, args } });
        return answers.pop();
    };
}

for (const [W, H] of [[512, 512], [389, 301]]) {
    test(`the made pictures are the approved ones, made by the worker's text (${W} x ${H})`, async () => {
        const want = FINGERPRINTS[W];
        const run = await startWorker();
        const day = () => ({ width: W, height: H, px: hangarPicture(W, H) });
        const floor = (await run('floor', day())).made;
        assert.equal(fingerprint(floor.px), want.floor, 'the cleaned floor');
        assert.deepEqual([floor.type, floor.quality], ['image/webp', 0.95]);
        const wall = (await run('night', day(), WALL)).made;
        assert.equal(fingerprint(wall.px), want.wall, 'the night wall');
        assert.equal(wall.type, 'image/png', 'saved without loss');
        assert.equal(fingerprint((await run('night', day(), NIGHT_FLOOR)).made.px), want.nightFloor, 'the night floor');
        // the light version's: the same picture, made smaller only once it is finished
        const small = (await run('night', day(), { ...WALL, smaller: 4 })).made;
        assert.deepEqual([small.size, small.type], [[Math.round(W / 4), Math.round(H / 4)], 'image/png']);
        assert.deepEqual([small.from.width, small.from.height, fingerprint(small.from.px)], [W, H, want.wall]);
        assert.equal(fingerprint((await run('sky', { width: W, height: H, px: skyPicture(W, H) }, GREY)).made.px), want.sky, 'the grey sky');
        assert.equal(fingerprint((await run('shadows', hangarPicture(W, H), W, H, shadowMask(W, H))).made), want.shadows, "the Christmas wall's cleaned shadows");
    });
}

// The rain's hiss was made on the page, in the first click's way, until 2027-01-01; the worker makes the same sound (its fingerprints
// were taken from the code of a79b070).
for (const [rate, ears] of Object.entries({ 48000: ['cf13d631df5af79f', 'ec39816f0ecaa9d6'], 44100: ['63dc4bc9794bf6f1', '81294158cfbce9b1'] }))
    test(`the rain's hiss is the approved one (${rate} samples a second)`, async () => {
        const run = await startWorker();
        const { made } = await run('hiss', Number(rate));
        assert.deepEqual(made.map((samples) => samples.length), [rate * 15, rate * 15]);
        assert.deepEqual(made.map((samples) => fingerprint(new Uint8Array(samples.buffer))), ears);
    });

test('a step that fails in the worker answers with the error', async () => {
    const run = await startWorker();
    assert.match((await run('no such step')).error, /./);
});

// makePicture on a page whose worker is played by `Worker`
async function onPage(Worker) {
    Object.assign(globalThis, browser, { Worker });
    try {
        const { makePicture, picturesMade } = await bundled;
        const made = await makePicture('sky', { width: 389, height: 301, px: skyPicture(389, 301) }, GREY);
        return { made, where: picturesMade.at(-1).where };
    } finally {
        for (const name of ['OffscreenCanvas', 'createImageBitmap', 'Worker']) delete globalThis[name];
    }
}

test('makePicture takes the worker\'s answer and ends the worker', async () => {
    let ended = 0;
    const { made, where } = await onPage(
        class {
            postMessage() {
                queueMicrotask(() => this.onmessage({ data: { made: 'from the worker' } }));
            }
            terminate() {
                ended++;
            }
        },
    );
    assert.deepEqual([made, where, ended], ['from the worker', 'worker', 1]);
});

const BROKEN = {
    'the page refuses the worker': class {
        constructor() {
            throw new Error('refused');
        }
    },
    'the worker does not start': class {
        postMessage() {
            queueMicrotask(() => this.onerror());
        }
        terminate() {}
    },
    'the worker answers with an error': class {
        postMessage() {
            queueMicrotask(() => this.onmessage({ data: { error: 'no canvas' } }));
        }
        terminate() {}
    },
};
for (const [what, Worker] of Object.entries(BROKEN)) {
    test(`${what}: the picture is made on the page, the same`, async () => {
        const { made, where } = await onPage(Worker);
        assert.equal(where, 'page');
        assert.equal(fingerprint(made.px), FINGERPRINTS[389].sky);
    });
}
