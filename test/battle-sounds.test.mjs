// The battle sounds that must go before they end (owner 2027-01-01): a stronger sound fades the one playing instead of cutting it,
// and no sound of ours follows the player out of the battle. The three sound files of the extension's world are bundled here with
// esbuild (nothing written) and run on a stand-in page. How the fade sounds is checked by ear.
import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';

const SOUNDS = fs.readFileSync(path.join(ROOT, 'extension', 'data', 'killsounds.json'), 'utf8');
const built = await build({
    stdin: { contents: "import './src/modules/sounds/kill_sounds'; import './src/modules/sounds/battle_music'; import './src/modules/sounds/grenade_sounds';", resolveDir: ROOT, loader: 'ts' },
    bundle: true,
    format: 'esm',
    write: false,
});

class Sound {
    constructor(address) {
        this.file = address;
        this.volume = 1;
        this.currentTime = 0;
        this.paused = true;
        this.ended = false;
        made.push(this);
    }
    async play() {
        this.paused = false;
        this.ended = false;
    }
    pause() {
        this.paused = true;
    }
    removeAttribute() {
        this.file = null;
    }
    load() {}
}
class Engine {
    constructor() {
        this.state = 'running';
        this.currentTime = 10;
        engine = this;
    }
    async suspend() {
        this.state = 'suspended';
    }
    async resume() {
        this.state = 'running';
    }
    async decodeAudioData() {
        return {};
    }
    createGain() {
        const steps = [];
        this.steps = steps;
        return { gain: { value: 1, setValueAtTime: (to, at) => steps.push([to, at]), linearRampToValueAtTime: (to, at) => steps.push([to, at]) }, connect() {}, disconnect() {} };
    }
    createBufferSource() {
        this.source = Object.assign(new EventTarget(), { connect() {}, start() {}, stop: (at) => { this.stopsAt = at; } });
        return this.source;
    }
}
const storage = () => {
    const kept = new Map();
    return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) };
};

let made;
let engine;
let inBattle;
let marksChanged;
let post;
let pages = 0;
const replaced = ['window', 'document', 'chrome', 'Audio', 'AudioContext', 'MutationObserver', 'localStorage', 'sessionStorage', 'fetch'];
const before = new Map(replaced.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));

const settle = async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
};
async function pass(ms) {
    for (let gone = 0; gone < ms; gone += 10) {
        mock.timers.tick(10);
        await settle();
    }
}

beforeEach(async () => {
    made = [];
    engine = null;
    inBattle = true;
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_000_000 });
    mock.method(performance, 'now', () => Date.now());
    const page = {
        window: { addEventListener: (type, action) => { if (type === 'message') post = (data) => action({ source: globalThis.window, data }); } },
        document: { documentElement: { hasAttribute: (name) => name === 'data-kasp-at-battle' && inBattle }, querySelector: () => null },
        chrome: { runtime: { getURL: (file) => file } },
        Audio: Sound,
        AudioContext: Engine,
        MutationObserver: class {
            constructor(action) { marksChanged = action; }
            observe() {}
            disconnect() {}
        },
        localStorage: storage(),
        sessionStorage: storage(),
        fetch: async () => ({ ok: true, json: async () => JSON.parse(SOUNDS), arrayBuffer: async () => new ArrayBuffer(0) }),
    };
    for (const name of replaced) Object.defineProperty(globalThis, name, { value: page[name], configurable: true, writable: true });
    localStorage.setItem('kasp_own_player', JSON.stringify({ uid: 'me', userId: '1' }));
    // a fresh copy of the three files for each test: another address is another module
    await import(`data:text/javascript;base64,${Buffer.from(`${built.outputFiles[0].text}\n//${pages++}`).toString('base64')}`);
    await settle();
});
afterEach(() => {
    mock.timers.reset();
    mock.restoreAll();
    for (const [name, was] of before) {
        if (was === undefined) delete globalThis[name];
        else Object.defineProperty(globalThis, name, was);
    }
});

const me = { userId: '1', uid: 'me', clanTag: null, teamRelation: 'ALLY' };
const enemy = { userId: '2', uid: 'them', clanTag: null, teamRelation: 'ENEMY' };
const event = (killer, victim, damageType = 'SMOKY') => post({ type: 'kasp:kill', detail: { killer, victim, damageType, critical: false, kind: 'KILL' } });
const die = () => event(enemy, me);
const grenadeKill = () => event(me, enemy, 'CHAOS_GRENADE');
const playing = () => made.filter((sound) => !sound.paused);
const named = (file) => made.filter((sound) => !sound.paused && sound.file === `sounds/${file}`);
const leave = () => {
    inBattle = false;
    marksChanged();
};
// two deaths in a row: the second one always has its sound (the first one plays only half the time)
async function taunt() {
    mock.method(Math, 'random', () => 0.99);
    die();
    die();
    await settle();
    const [sound] = named('death-2.ogg');
    assert.ok(sound, 'the death taunt does not play');
    return sound;
}

test('a stronger sound starts at once at full volume while the one playing fades away under it', async () => {
    const old = await taunt();
    grenadeKill();
    await settle();
    const [strong] = named('grenade-kill.ogg');
    assert.equal(strong.volume, 0.8);
    assert.equal(old.paused, false, 'the old one was cut');
    await pass(200);
    assert.ok(old.volume > 0.3 && old.volume < 0.5, `half way it is at ${old.volume}`);
    assert.equal(old.paused, false);
    await pass(220);
    assert.equal(old.paused, true);
    assert.equal(strong.paused, false);
    assert.equal(strong.volume, 0.8);
});

test('the same sound starts again over its own fade, at full volume', async () => {
    grenadeKill();
    await pass(600);
    const [first] = named('grenade-kill.ogg');
    grenadeKill();
    await pass(100);
    const both = named('grenade-kill.ogg');
    assert.equal(both.length, 2);
    assert.ok(first.volume < 0.8);
    assert.equal(both.find((sound) => sound !== first).volume, 0.8);
});

test('a weaker sound neither starts over a grenade kill sound nor fades it', async () => {
    grenadeKill();
    await pass(600);
    await assert.rejects(taunt(), /does not play/);
    await pass(500);
    assert.equal(named('grenade-kill.ogg')[0].volume, 0.8);
});

test('leaving the battle fades the sounds away and the lobby is silent, and the next battle has them again', async () => {
    const old = await taunt();
    post({ type: 'kasp:grenade-throw', reloadMs: 25000 });
    await settle();
    assert.equal(playing().length, 2);
    leave();
    await pass(200);
    assert.ok(old.volume > 0.3 && old.volume < 0.5, `half way it is at ${old.volume}`);
    await pass(220);
    assert.deepEqual(playing(), []);
    inBattle = true;
    marksChanged();
    const again = await taunt();
    assert.equal(again.volume, 0.8);
    await pass(30000);
    post({ type: 'kasp:grenade-throw', reloadMs: 25000 });
    await settle();
    assert.equal(named('grenade-throw.mp3')[0].volume, 0.8);
});

test('leaving in the last seconds fades the end music, and its engine sleeps only after the fade', async () => {
    post({ type: 'kasp:battle-time', detail: { remaining: 30, roundStarted: true, battleLoaded: true } });
    await settle();
    assert.equal(engine.state, 'running');
    leave();
    // the game's own end message may come just after: it must not cut the fade
    post({ type: 'kasp:battle-time', detail: { remaining: 0, roundStarted: false, battleLoaded: true } });
    await settle();
    assert.deepEqual(engine.steps, [[0.7, 10], [0, 10.4]]);
    assert.equal(engine.stopsAt, 10.4);
    assert.equal(engine.state, 'running');
    engine.source.dispatchEvent(new Event('ended'));
    await settle();
    assert.equal(engine.state, 'suspended');
});
