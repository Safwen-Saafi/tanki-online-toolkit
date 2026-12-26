// The order the 3D Containers screen comes in (owner 2026-12-23): the background at once, the containers only when every container, key and
// planet is ready. src/modules/screens/containers_3d_loader.ts with stand-ins for the page, its helpers and the scene.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';

const STANDS = {
    box: 'export const startBox = (_name, start) => start(globalThis.stand.feature);',
    page_marks: 'export const linkContainers = (link) => { globalThis.stand.link = link; };',
    status: 'export const addStatusLine = (line) => { globalThis.stand.status = line; };',
    container_sounds: 'export const containerSounds = () => ({ load: async () => {}, free() {}, key() {} });',
    container_show: 'export const openAmount = (_kind, keys) => keys; export const containerShow = () => globalThis.stand.show;',
    container_view: 'export const holdToOpen = () => ({ cancel() {}, press() {}, letGo() {}, busy: () => false, move: () => 0 }); export const viewHand = () => ({ held: () => false }); export const viewSigns = () => ({ remove() {}, stand() {}, show() {}, hold() {} });',
};
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'containers-loader-'));
test.after(() => fs.rmSync(folder, { recursive: true }));
const bundle = await build({
    entryPoints: [path.join(ROOT, 'src/modules/screens/containers_3d_loader.ts')],
    bundle: true,
    format: 'esm',
    write: false,
    logLevel: 'silent',
    plugins: [{
        name: 'stands',
        setup(b) {
            b.onResolve({ filter: /\/(box|page_marks|status|container_sounds|container_show|container_view)$/ }, ({ path: name }) => ({ path: name.split('/').at(-1), namespace: 'stand' }));
            b.onLoad({ filter: /.*/, namespace: 'stand' }, ({ path: name }) => ({ contents: STANDS[name] }));
        },
    }],
});
fs.mkdirSync(path.join(folder, 'js'));
fs.writeFileSync(path.join(folder, 'js/containers_3d.js'), 'export const openContainers = (_base, seated, _landed, pick, heard) => (globalThis.stand.picks.push(pick), Object.assign(globalThis.stand, { seated, heard }), globalThis.stand.scene);\n');
let pages = 0;

const element = () => {
    const one = { className: '', src: '', textContent: '', parentElement: null, lastElementChild: null, children: [], classList: { add() {} }, closest: () => null, remove() { this.parentElement = null; }, getBoundingClientRect: () => ({ width: 100, height: 100, left: 0, top: 0 }) };
    one.append = (...all) => all.forEach((child) => (child.parentElement = one));
    return one;
};
const later = () => {
    const one = {};
    one.promise = new Promise((resolve, reject) => Object.assign(one, { resolve, reject }));
    return one;
};
const rest = (ms = 10) => new Promise((resolve) => setTimeout(resolve, ms));

// the page with the Containers screen just opened. ready: what the 3D waits for. look: the saved one, light: the switch for slow PCs,
// hue: the game colour's (null: blue), kind: the one the game opens on.
async function open(t, { ready = Promise.resolve(), look = null, light = false, hue = null, kind = 'common', on = true } = {}) {
    const marks = new Map([['data-kasp-lobby-ui', ''], ['data-kasp-containers-base', pathToFileURL(path.join(folder, 'containers/')).href]]);
    const calls = [];
    const planets = later();
    const models = later();
    let frames = [];
    const nothing = () => {};
    const heard = []; // the page's listeners: [type, action]
    const stand = {
        // the rewards' show: started with its ends, on until it is stopped
        show: { ends: null, step: () => null, on: () => stand.show.ends !== null, stop: () => (stand.show.ends = null), place() {}, key: () => false, start: (_host, _rewards, ends) => (stand.show.ends = ends) },
        picks: [], // how the room was asked for
        scene: {
            canvas: element(),
            ready,
            planets: () => (calls.push('planets'), planets.promise),
            load: () => models.promise,
            loadKey: async () => {},
            drop: (kind) => calls.push(`drop ${kind}`),
            showKeys: () => calls.push('keys'),
            loaded: (done) => calls.push(`loaded ${done}`),
            due: () => true,
            draw: () => calls.push('draw'),
            keyBusy: () => false,
            standing: () => false,
            peeked: () => false,
            canPeek: () => false,
            underReward: () => 0,
            ...Object.fromEntries(['fit', 'arrive', 'showReward', 'opening', 'keyless', 'free', 'resetKeys'].map((name) => [name, nothing])),
        },
        feature: {
            on: () => true,
            guard: (work) => work,
            frame: (work) => frames.push(work),
            sleep: () => rest(1),
            listen: (_on, type, action) => heard.push([type, action]),
            ...Object.fromEntries(['clear', 'onElement', 'onOff', 'timeout'].map((name) => [name, nothing])),
        },
    };
    const root = {
        style: { getPropertyValue: (name) => (hue === null ? '' : name === '--kasp-theme-hue' ? String(hue) : '1') },
        getAttribute: (name) => marks.get(name) ?? null,
        hasAttribute: (name) => marks.has(name),
        setAttribute: (name, value) => marks.set(name, value),
        removeAttribute: (name) => marks.delete(name),
        toggleAttribute: (name, on) => (on ? marks.set(name, '') : marks.delete(name)),
    };
    const tile = element();
    const made = [];
    const make = () => (made.push(element()), made.at(-1));
    class KeyboardEvent { constructor(type) { this.type = type; } }
    const own = { stand, KeyboardEvent, __kaspPage: { isOn: (key) => (key === 'kasp_containerslight' ? light : on), choice: () => look, language: () => 'EN' }, window: globalThis, document: { documentElement: root, createElement: make, querySelector: () => null, querySelectorAll: () => [tile] }, getComputedStyle: () => ({ backgroundImage: 'none' }) };
    for (const [name, value] of Object.entries(own)) {
        const was = Object.getOwnPropertyDescriptor(globalThis, name);
        Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
        t.after(() => (was === undefined ? delete globalThis[name] : Object.defineProperty(globalThis, name, was)));
    }
    const file = path.join(folder, `loader-${++pages}.mjs`);
    fs.writeFileSync(file, bundle.outputFiles[0].text);
    await import(pathToFileURL(file).href);
    const box = element();
    if (kind !== 'common') stand.link.pick(kind);
    const shown = Promise.resolve(stand.link.show(box));
    shown.catch(() => {}); // a start that fails is the test's to look at
    // the pictures of a first view in the box, by their files
    const views = () => made.filter((one) => one.className === 'kasp-cn-first' && one.parentElement === box).map((one) => one.src.split('/').at(-1));
    const atOnce = views();
    const run = (count) => {
        for (let i = 0; i < count; i++) {
            const now = frames;
            frames = [];
            for (const work of now) work(1000 + i * 16);
        }
    };
    await rest();
    // true: the page's own listeners kept this key from the game
    const press = (code) => {
        let kept = false;
        const event = Object.assign(new KeyboardEvent('keydown'), { code, repeat: false, target: { dispatchEvent: nothing }, preventDefault: nothing, stopImmediatePropagation: () => (kept = true) });
        for (const [type, action] of heard) if (type === 'keydown') action(event);
        return kept;
    };
    return { atOnce, box, calls, link: stand.link, marks, press, stand, models, planets, run, shown, status: () => stand.status(), views };
}

test('the background is drawn before the containers and the planets, which then come together', async (t) => {
    const { calls, marks, models, planets, run, shown, status } = await open(t);
    run(5);
    assert.ok(calls.includes('draw') && marks.get('data-kasp-cn3d').includes('common'), 'the background shows at once');
    assert.ok(calls.includes('planets'), 'the planets are on their way');
    models.resolve();
    await rest();
    run(5);
    assert.ok(!calls.some((call) => /^drop|^keys|loaded true/.test(call)), 'the containers wait for the planets');
    planets.resolve([]);
    await shown;
    run(5);
    assert.deepEqual(calls.filter((call) => /^drop|^keys/.test(call)), ['drop common', 'keys']);
    assert.ok(calls.includes('loaded true'));
    assert.match(status(), /planets \d+\.\d\d s/);
    assert.doesNotMatch(status(), /FAILED/);
});

test('the planets wait for the containers too, and one that failed is named and holds nothing up', async (t) => {
    const { calls, models, planets, shown, status } = await open(t);
    planets.resolve(['rare']);
    await rest();
    assert.ok(!calls.some((call) => /^drop/.test(call)));
    models.resolve();
    await shown;
    assert.ok(calls.includes('drop common'));
    assert.match(status(), /FAILED: rare planet/);
});

test('planets that break leave the containers coming', async (t) => {
    const { calls, models, planets, shown, status } = await open(t);
    planets.reject(new Error('no luck'));
    models.resolve();
    await shown;
    assert.ok(calls.includes('drop common'));
    assert.match(status(), /FAILED: planets: no luck/);
});

// The 3D needs 0.15 to 0.4 s to be ready, and that time was black (the owner's recording, 2026-12-23).
test('the first view stands there in the very moment the screen opens, and goes only after the 3D was on the page', async (t) => {
    const ready = later();
    const { atOnce, calls, run, views } = await open(t, { ready: ready.promise, look: 'space' });
    assert.deepEqual(atOnce, ['view-space-common.webp']);
    run(5);
    assert.deepEqual([views(), calls.includes('draw')], [atOnce, false], 'it waits for the 3D');
    ready.resolve();
    await rest();
    assert.ok(calls.includes('draw'));
    assert.deepEqual(views(), atOnce, 'still under the 3D in its first picture');
    run(1);
    assert.deepEqual(views(), atOnce);
    run(1);
    assert.deepEqual(views(), []);
});

test('the first view is that of the picked look and game colour, and the first container\'s on every visit', async (t) => {
    for (const [pick, file] of [
        [{ look: 'eclipse', kind: 'legendary', hue: 330 }, 'view-eclipse-common.webp'],
        [{ look: 'fluid', kind: 'epic', hue: 275 }, 'view-fluid-common-275.webp'],
        [{ look: 'fluid', kind: 'rare' }, 'view-fluid-common-208.webp'],
        [{ kind: 'rare' }, 'view-eclipse-common.webp'],
    ]) for (const light of [false, true]) assert.deepEqual((await open(t, { ...pick, light })).atOnce, [file]);
});

test('the switch for slow PCs goes with every look, and only it makes the containers light', async (t) => {
    for (const look of [null, 'fluid', 'space', 'light']) {
        for (const light of [false, true]) {
            await open(t, { look, light });
            assert.deepEqual(globalThis.stand.picks, [{ hue: null, look: look === null || look === 'light' ? 'eclipse' : look, light }]);
        }
    }
});

test('with the 3D off, or failed, no first view stands there', async (t) => {
    assert.deepEqual((await open(t, { on: false })).atOnce, []);
    const failed = await open(t, { ready: Promise.reject(new Error('no luck')) });
    await assert.rejects(failed.shown, /no luck/);
    assert.deepEqual(failed.views(), []);
});

test('a screen drawn anew while the 3D starts gets the first view too', async (t) => {
    const { link, views } = await open(t, { ready: new Promise(() => {}), look: 'space' });
    link.show(null);
    const box = element();
    let inside = null;
    box.append = (one) => {
        one.parentElement = box;
        if (one.className === 'kasp-cn-first') inside = one.src;
    };
    link.show(box);
    assert.match(inside, /view-space-common\.webp$/);
    assert.deepEqual(views(), []);
});

test('a frame the scene leaves out is not drawn, and the next one is asked for all the same; while loading it is told to hurry', async (t) => {
    const { calls, models, planets, run, shown } = await open(t, { light: true });
    const asked = [];
    let due = true;
    globalThis.stand.scene.due = (time, front, busy) => (asked.push([front, busy]), due);
    run(3);
    assert.deepEqual(asked.at(-1), ['common', true]);
    models.resolve();
    planets.resolve([]);
    await shown;
    run(2);
    assert.deepEqual(asked.at(-1), ['common', false]);
    due = false;
    calls.length = asked.length = 0;
    run(5);
    assert.deepEqual([calls, asked.length], [[], 5]);
    due = true;
    run(1);
    assert.ok(calls.includes('draw'));
});

// The game's own opening stands alone on the screen: no top bar, no Escape (owner 2026-12-26).
test('an opening hides the rest of the screen and rests Escape, from the key going in to the last Continue, Open more included', async (t) => {
    const { box, marks, models, planets, press, shown, stand } = await open(t);
    models.resolve();
    planets.resolve([]);
    await shown;
    box.closest = () => ({ querySelector: () => null, append() {} });
    const back = [];
    stand.scene.returnKey = (more = false) => back.push(more);
    Object.assign(globalThis, { __kaspContainerOpen: () => 2, __kaspContainerOpened: () => ({ failed: false, rewards: [{}] }) });
    t.after(() => ['__kaspContainerOpen', '__kaspContainerOpened'].forEach((name) => delete globalThis[name]));
    const alone = () => [marks.has('data-kasp-cn-show'), press('Escape'), press('KeyT')];
    const [ON, OFF] = [[true, true, true], [false, false, false]];

    assert.deepEqual(alone(), OFF);
    stand.heard('common', 'in', 0.6);
    assert.deepEqual(alone(), ON, 'as soon as the key goes in, before the server answers');
    stand.seated('common');
    assert.notEqual(stand.show.ends, null);
    assert.deepEqual(alone(), ON);

    // Open more: the show stops, the lid shuts and the key goes in again
    const tab = { querySelector: () => ({ textContent: '3' }) }; // 3 keys left
    document.querySelector = () => ({ getElementsByClassName: () => [tab, tab, tab, tab] });
    const more = stand.show.ends.more;
    stand.show.stop();
    more()();
    assert.deepEqual(back, [true]);
    assert.deepEqual(alone(), ON, 'nothing comes back between two openings');
    stand.heard('common', 'in', 1.5);
    stand.seated('common');

    stand.show.ends.over();
    assert.deepEqual(alone(), OFF);
    assert.equal(back.at(-1), false);
});

test('an opening that fails, or whose screen goes, gives the screen and Escape back', async (t) => {
    const { box, link, marks, models, planets, press, shown, stand } = await open(t);
    models.resolve();
    planets.resolve([]);
    await shown;
    box.closest = () => ({ querySelector: () => null, append() {} });
    stand.heard('common', 'in', 0.6);
    stand.seated('common'); // the game's open cannot be reached
    assert.deepEqual([marks.has('data-kasp-cn-show'), press('Escape')], [false, false]);

    let reset = 0;
    stand.scene.resetKeys = () => reset++;
    link.show(null);
    assert.equal(reset, 0, 'outside an opening the keys are left alone');
    link.show(box);
    stand.heard('common', 'in', 0.6);
    link.show(null);
    assert.deepEqual([marks.has('data-kasp-cn-show'), press('Escape'), reset], [false, false, 1]);
});
