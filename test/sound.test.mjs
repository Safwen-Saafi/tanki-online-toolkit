// The page world's sound file (src/modules/core/sound.ts, audit F-110 and F-113): its engine sleeps whenever nothing plays, so no
// silent engine runs through a battle, and every file is brought to the same loudest point. The file and the feature box are bundled
// here with esbuild (nothing written) and run with a stand-in engine. How it sounds is checked by ear.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';

const { startBox, soundEngine, fadeOut } = await (async () => {
    const built = await build({
        stdin: { contents: "export { startBox } from './src/modules/core/box'; export * from './src/modules/core/sound';", resolveDir: ROOT, loader: 'ts' },
        bundle: true,
        format: 'esm',
        write: false,
    });
    return import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
})();

class Source extends EventTarget {
    constructor(context) {
        super();
        this.context = context;
    }
    end() {
        this.dispatchEvent(new Event('ended'));
    }
    stop(at) {
        this.stopsAt = at;
    }
}
let engines;
let fetched;
let missing;
class Engine {
    constructor() {
        this.state = 'running';
        this.currentTime = 10;
        engines.push(this);
    }
    async suspend() {
        this.state = 'suspended';
    }
    async resume() {
        this.state = 'running';
    }
    async close() {
        this.state = 'closed';
    }
    async decodeAudioData(channels) {
        return { numberOfChannels: channels.length, getChannelData: (i) => channels[i] };
    }
    createBufferSource() {
        return new Source(this);
    }
}

beforeEach(() => {
    engines = [];
    fetched = [];
    missing = false;
    globalThis.AudioContext = Engine;
    globalThis.document = { documentElement: { getAttribute: () => 'sounds/' } };
    globalThis.fetch = async (address) => {
        fetched.push(address);
        return { ok: !missing, status: 404, arrayBuffer: async () => [Float32Array.of(0.1, -0.2), Float32Array.of(0.45, 0)] };
    };
});
const start = () => {
    let sounds;
    startBox('test', (feature) => {
        sounds = soundEngine(feature);
    });
    return sounds;
};
const now = () => engines.at(-1).state;

test('the engine sleeps once a file is read, is awake while one plays, and sleeps after the last one', async () => {
    const sounds = start();
    assert.equal(sounds.voice('a.ogg'), null, 'not read yet');
    await sounds.load('a.ogg');
    assert.equal(now(), 'suspended');
    const first = sounds.voice('a.ogg').source;
    const second = sounds.voice('a.ogg').source;
    assert.equal(now(), 'running');
    first.end();
    assert.equal(now(), 'running', 'the second one still plays');
    second.end();
    assert.equal(now(), 'suspended');
    assert.equal(engines.length, 1);
});

test('a screen keeps it awake while it is open, and a sound still playing as it closes is not cut', async () => {
    const sounds = start();
    sounds.awake(true);
    await sounds.load('a.ogg');
    assert.equal(now(), 'running');
    const { source } = sounds.voice('a.ogg');
    sounds.awake(false);
    assert.equal(now(), 'running');
    source.end();
    assert.equal(now(), 'suspended');
});

test('the loudest point of both sides goes to 0.9, and a file is read once', async () => {
    const sounds = start();
    await Promise.all([sounds.load('a.ogg'), sounds.load('a.ogg')]);
    await sounds.load('a.ogg');
    assert.deepEqual(fetched, ['sounds/a.ogg']);
    assert.ok(Math.abs(sounds.voice('a.ogg').norm - 2) < 1e-6);
});

test('a missing file is named and stays silent, and is read again at the next call', async () => {
    const sounds = start();
    missing = true;
    await assert.rejects(sounds.load('a.ogg'), /a\.ogg 404/);
    assert.equal(sounds.voice('a.ogg'), null);
    missing = false;
    await sounds.load('a.ogg');
    assert.notEqual(sounds.voice('a.ogg'), null);
});

test('closed, it cuts everything, and the next visit gets a new engine without reading the file again', async () => {
    const sounds = start();
    sounds.awake(true);
    await sounds.load('a.ogg');
    const { source } = sounds.voice('a.ogg');
    sounds.close();
    assert.equal(now(), 'closed');
    sounds.awake(true);
    await sounds.load('a.ogg');
    assert.equal(engines.length, 2);
    source.end();
    assert.equal(now(), 'running', 'a sound of the closed engine says nothing about the new one');
    assert.equal(fetched.length, 1);
});

test('a feature switched off puts its engine to sleep and plays nothing more', async () => {
    let sounds;
    let fail;
    startBox('test', (feature) => {
        sounds = soundEngine(feature);
        fail = feature.guard(() => {
            throw new Error('on purpose');
        });
    });
    await sounds.load('a.ogg');
    sounds.voice('a.ogg');
    for (let i = 0; i < 3; i++) fail();
    assert.equal(now(), 'suspended');
    assert.equal(sounds.voice('a.ogg'), null);
});

test('a fade ends in silence and stops every source just after it', () => {
    const context = { currentTime: 10 };
    const sources = [new Source(context), new Source(context)];
    const steps = [];
    const gain = { context, gain: { value: 0.5, cancelScheduledValues: (at) => steps.push(['cancel', at]), setValueAtTime: (to, at) => steps.push(['set', to, at]), linearRampToValueAtTime: (to, at) => steps.push(['ramp', to, at]) } };
    fadeOut(sources, gain, 2, 1);
    assert.deepEqual(steps, [['cancel', 11], ['set', 0.5, 11], ['ramp', 0, 13]]);
    assert.deepEqual(sources.map((source) => source.stopsAt), [13.05, 13.05]);
});
