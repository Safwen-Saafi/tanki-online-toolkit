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
    page_marks: "export const onScreen = (part, action) => { globalThis.stand.link[{ 'containers-box': 'show', 'containers-kind': 'pick', 'containers-left': 'leave' }[part]] = action; };",
    status: 'export const addStatusLine = (line) => { globalThis.stand.status = line; };',
    container_sounds: 'export const containerSounds = () => ({ load: async () => {}, free() {}, key() {} });',
    container_show: 'export const openAmount = (_kind, keys) => keys; export const containerShow = () => globalThis.stand.show; export const loadRewards = (given) => globalThis.stand.loadRewards(given);',
    container_view: 'export const holdToOpen = () => ({ cancel() {}, press() {}, letGo() {}, busy: () => false, move: () => 0 }); export const viewHand = () => globalThis.stand.hand; export const viewSigns = () => ({ remove() {}, stand() {}, show() {}, hold() {} });',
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
fs.writeFileSync(path.join(folder, 'js/containers_3d.js'), 'export const openContainers = (_base, opens, _landed, pick, heard) => (globalThis.stand.picks.push(pick), Object.assign(globalThis.stand, { opens, heard }), globalThis.stand.scene);\n');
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
// hue: the game colour's (null: blue), kind: the one the game opens on, errors: a list that takes what a guarded call throws.
async function open(t, { ready = Promise.resolve(), look = null, light = false, hue = null, kind = 'common', on = true, errors = null } = {}) {
    const marks = new Map([['data-kasp-lobby-ui', ''], ['data-kasp-containers-base', pathToFileURL(path.join(folder, 'containers/')).href]]);
    const calls = [];
    const planets = later();
    const models = later();
    let frames = [];
    const nothing = () => {};
    const heard = []; // the page's listeners on now: [type, action]
    const timers = new Map(); // the timers set and not cleared: [ms, action]
    const touched = new Map(); // the scene's own listeners by event type, the last made
    let held = false;
    const stand = {
        hand: { held: () => held, grab: () => (held = true), drag: () => calls.push('turned'), dragging: () => true, letGo: () => (held = false), cancel: () => (held = false) },
        // the rewards' show: started with its ends, on until it is stopped
        loadRewards: (given) => ({ rewards: given, pictures: given.map(() => null), ready: Promise.resolve() }),
        show: { ends: null, step: () => null, on: () => stand.show.ends !== null, stop: () => (stand.show.ends = null), place() {}, key: () => false, start: (_host, _rewards, ends) => (stand.show.ends = ends) },
        picks: [], // how the room was asked for
        link: {}, // what page_marks.ts tells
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
            openLid: (kind) => (calls.push(`lid ${kind}`), stand.opens(kind)),
            ...Object.fromEntries(['fit', 'arrive', 'showReward', 'opening', 'keyless', 'free', 'resetKeys', 'knock'].map((name) => [name, nothing])),
        },
        feature: {
            on: () => true,
            guard: (work) => (errors === null ? work : (...args) => {
                try {
                    return work(...args);
                } catch (e) {
                    return void errors.push(e.message);
                }
            }),
            hook: (work) => work,
            frame: (work) => frames.push(work),
            sleep: () => rest(1),
            timeout: (action, ms) => (timers.set(timers.size + 1, [ms, action]), timers.size),
            clear: (id) => timers.has(id) && timers.set(id, null),
            listen: (_on, type, action) => {
                const one = [type, action];
                heard.push(one);
                return () => void heard.splice(heard.indexOf(one), 1);
            },
            onElement: (_on, type, action) => touched.set(type, action),
            onOff: nothing,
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
    const popUps = []; // the game's, over the screen
    const own = { stand, KeyboardEvent, Element: class {}, HTMLElement: class {}, __kaspPage: { isOn: (key) => (key === 'kasp_containerslight' ? light : on), choice: () => look, language: () => 'EN' }, window: globalThis, document: { documentElement: root, createElement: make, querySelector: () => null, querySelectorAll: () => [tile], getElementById: (id) => (id === 'modal-root' ? { hasChildNodes: () => popUps.length > 0 } : null) }, getComputedStyle: () => ({ backgroundImage: 'none' }) };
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
    // true: the page's own listeners kept this key from the game. browser: and from the browser
    const press = (code, { target = {}, ...held } = {}) => {
        let kept = false;
        press.browser = true;
        const event = Object.assign(new KeyboardEvent('keydown'), { code, repeat: false, target, ...held, preventDefault: () => (press.browser = false), stopImmediatePropagation: () => (kept = true) });
        for (const [type, action] of heard) if (type === 'keydown') action(event);
        return kept;
    };
    // runs the timers of this length that are set now
    const ring = (ms) => [...timers].filter(([, one]) => one?.[0] === ms).map(([id, [, action]]) => (timers.set(id, null), action())).length;
    // the mouse on the scene
    const mouse = (type) => touched.get(type)({ type, button: 0, clientX: 50, clientY: 50, pointerId: 1, currentTarget: null, preventDefault: nothing, stopPropagation: nothing });
    return { atOnce, box, calls, heard, mouse, ring, link: stand.link, marks, popUps, press, stand, models, planets, run, shown, status: () => stand.status(), views };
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

// Enter opened real containers the game's way: its OPEN is only hidden in 3D (owner 2027-01-01).
test("the game's own OPEN rests whenever the 3D hides it, and only then; no key is kept from the game for it", async (t) => {
    const rests = () => globalThis.__kaspContainerOpenRests();
    t.after(() => delete globalThis.__kaspContainerOpenRests);
    const { box, link, marks, models, planets, press, shown } = await open(t);
    assert.equal(rests(), true, 'while the containers load');
    models.resolve();
    planets.resolve([]);
    await shown;
    for (const kind of ['common', 'rare', 'epic', 'legendary']) {
        link.pick(kind);
        assert.equal(rests(), true, kind);
    }
    assert.deepEqual(['Enter', 'NumpadEnter', 'KeyZ', 'Escape', 'Space'].map(press), [false, false, false, false, false]);
    link.show(null);
    link.leave();
    assert.equal(rests(), true, 'from the first moment of the next visit');
    link.show(box);
    assert.equal(rests(), true);
    marks.delete('data-kasp-lobby-ui');
    assert.equal(rests(), false, 'without the glass look');

    await open(t, { on: false });
    assert.equal(rests(), false, 'with the 3D off');
    const failed = await open(t, { ready: Promise.reject(new Error('no luck')) });
    await assert.rejects(failed.shown, /no luck/);
    assert.equal(rests(), false, 'with the 3D failed');
});

test("a kind whose own 3D failed keeps the game's OPEN, the others do not", async (t) => {
    t.after(() => delete globalThis.__kaspContainerOpenRests);
    const errors = [];
    const ready = later();
    const { link, planets, shown, stand } = await open(t, { ready: ready.promise, errors });
    stand.scene.load = async (kind) => {
        if (kind === 'rare') throw new Error('no model');
    };
    ready.resolve();
    planets.resolve([]);
    await shown;
    assert.deepEqual(errors, ['no model']);
    const rests = Object.fromEntries(['common', 'rare', 'epic', 'legendary'].map((kind) => (link.pick(kind), [kind, globalThis.__kaspContainerOpenRests()])));
    assert.deepEqual(rests, { common: true, rare: false, epic: true, legendary: true });
});

// The keys of parts our look takes away, and the arrows, which move nothing one can see (owner 2027-01-01).
test('G, B and the arrows do nothing on the screen, the 3D on or off and during an opening, and every other key is the game\'s', async (t) => {
    t.after(() => delete globalThis.__kaspContainerOpenRests);
    const GONE = ['KeyG', 'KeyB', 'ArrowLeft', 'ArrowRight'];
    const KEPT = ['KeyZ', 'Escape', 'KeyQ', 'KeyE', 'KeyF', 'KeyT', 'F11'];
    const all = (press, keys, more) => [...new Set(keys.map((key) => press(key, more)))];
    for (const on of [true, false]) {
        const { box, link, marks, models, planets, popUps, press, shown, stand } = await open(t, { on });
        models.resolve();
        planets.resolve([]);
        await shown;
        assert.deepEqual([all(press, GONE), all(press, KEPT)], [[true], [false]], `3D ${on}`);
        press('ArrowLeft');
        assert.equal(press.browser, false, 'the page does not scroll by it');
        press('ArrowLeft', { altKey: true });
        assert.equal(press.browser, true, "the browser's own way back");
        const field = Object.assign(new HTMLElement(), { isContentEditable: false, tagName: 'INPUT' });
        assert.deepEqual(all(press, GONE, { target: field }), [false], 'typed in a text box');
        popUps.push('a window');
        assert.deepEqual(all(press, GONE), [false], "the keys of the game's window");
        popUps.length = 0;
        if (on) {
            stand.heard('common', 'in', 0.6);
            assert.deepEqual(all(press, GONE), [true], 'during an opening');
        }
        link.show(null);
        assert.deepEqual(all(press, GONE), [false], 'the possible rewards window, and every other screen');
        link.show(box);
        marks.delete('data-kasp-lobby-ui');
        assert.deepEqual(all(press, GONE), [false], "the game's own look");
    }
});

// An opened screen with everything loaded, and the game's side of an opening: answer() is what its store holds.
async function opened(t) {
    const all = await open(t);
    all.models.resolve();
    all.planets.resolve([]);
    await all.shown;
    all.box.closest = () => ({ querySelector: () => null, append() {} });
    const game = { asked: [], answer: { failed: false, rewards: [] }, back: [], knocks: 0 };
    all.stand.scene.returnKey = (more = false) => game.back.push(more);
    all.stand.scene.knock = () => game.knocks++;
    Object.assign(globalThis, { __kaspContainerOpen: (kind) => (game.asked.push(kind), 2), __kaspContainerOpened: () => game.answer });
    t.after(() => ['__kaspContainerOpen', '__kaspContainerOpened'].forEach((name) => delete globalThis[name]));
    // the mark that hides the rest of the screen, and whether Escape and T rest
    const alone = () => [all.marks.has('data-kasp-cn-show'), all.press('Escape'), all.press('KeyT')];
    return { ...all, alone, game };
}
const [ON, OFF] = [[true, true, true], [false, false, false]];
const REWARDS = { failed: false, rewards: [{}] };

// The game's own opening stands alone on the screen: no top bar, no Escape (owner 2026-12-26).
test('an opening hides the rest of the screen and rests Escape, from the key going in to the last Continue, Open more included', async (t) => {
    const { alone, game, stand } = await opened(t);
    game.answer = REWARDS;
    assert.deepEqual(alone(), OFF);
    stand.heard('common', 'in', 0.6);
    assert.deepEqual(alone(), ON, 'as soon as the key goes in, before the server answers');
    await rest();
    assert.notEqual(stand.show.ends, null);
    assert.deepEqual(alone(), ON);

    // Open more: the show stops, the lid shuts and the key goes in again
    const tab = { querySelector: () => ({ textContent: '3' }) }; // 3 keys left
    document.querySelector = () => ({ getElementsByClassName: () => [tab, tab, tab, tab] });
    const { more } = stand.show.ends;
    stand.show.stop();
    more()();
    assert.deepEqual(game.back, [true]);
    assert.deepEqual(alone(), ON, 'nothing comes back between two openings');
    stand.heard('common', 'glide', 0.8);
    stand.heard('common', 'press', 1.65);
    await rest();

    assert.deepEqual(game.asked, [0, 0]);
    stand.show.ends.over();
    assert.deepEqual(alone(), OFF);
    assert.equal(game.back.at(-1), false);
});

// A slow server left the lid open with nothing in it (owner 2026-12-26).
test('the server is asked as the key goes in, and the lid opens only with the rewards and all their pictures', async (t) => {
    const { calls, game, ring, stand, status } = await opened(t);
    const lids = () => calls.filter((call) => call.startsWith('lid')).length;
    const pictures = later();
    stand.loadRewards = (rewards) => ({ rewards, pictures: [null], ready: pictures.promise });
    stand.feature.sleep = (ms) => (ms === 5000 ? new Promise(() => {}) : rest(1));
    stand.heard('common', 'in', 0.6);
    assert.deepEqual(game.asked, [0]);
    assert.equal(ring(1000), 0, 'no knock before the key is in');
    stand.heard('common', 'seat', 0);
    await rest();
    assert.equal(ring(1000), 1);
    assert.equal(ring(1000), 1, 'again and again');
    assert.equal(game.knocks, 2);
    game.answer = REWARDS;
    await rest();
    assert.equal(lids(), 0, 'the pictures are still on their way');
    pictures.resolve();
    await rest();
    assert.deepEqual([lids(), stand.show.ends !== null], [1, true]);
    assert.equal(ring(1000), 0, 'no more knocks');
    assert.match(status(), /last opening: common: 2 opened, 1 rewards in \d+ ms, their pictures \d+ ms later/);
});

test('a picture that never comes holds the lid only so long', async (t) => {
    const { calls, game, stand, status } = await opened(t);
    game.answer = REWARDS;
    const long = later();
    stand.loadRewards = (rewards) => ({ rewards, pictures: [undefined], ready: new Promise(() => {}) });
    stand.feature.sleep = (ms) => (ms === 5000 ? long.promise : rest(1));
    stand.heard('common', 'in', 0.6);
    await rest();
    assert.ok(!calls.includes('lid common'));
    long.resolve();
    await rest();
    assert.ok(calls.includes('lid common'));
    assert.match(status(), /1 still missing/);
});

test('an opening that fails never opens the lid, and gives the screen and Escape back', async (t) => {
    const { alone, calls, game, ring, stand } = await opened(t);
    stand.heard('common', 'in', 0.6);
    stand.heard('common', 'seat', 0);
    game.answer = { failed: true, rewards: [] };
    await rest();
    assert.deepEqual(alone(), OFF);
    assert.deepEqual([ring(1000), ring(2500), game.back], [0, 1, [false]], 'no knocks, and the key comes back');
    // it cannot even be asked for: it failed before the key is in
    globalThis.__kaspContainerOpen = () => -1;
    stand.heard('common', 'in', 0.6);
    stand.heard('common', 'seat', 0);
    assert.deepEqual([...alone(), ring(1000)], [...OFF, 0]);
    assert.ok(!calls.includes('lid common'));
});

test('a screen that goes while its opening waits is not left hidden, and what comes later is dropped', async (t) => {
    const { alone, box, calls, game, link, ring, stand } = await opened(t);
    let reset = 0;
    stand.scene.resetKeys = () => reset++;
    link.show(null);
    assert.equal(reset, 0, 'outside an opening the keys are left alone');
    link.show(box);
    stand.heard('common', 'in', 0.6);
    stand.heard('common', 'seat', 0);
    link.show(null);
    assert.deepEqual([...alone(), reset, ring(1000)], [...OFF, 1, 0]);
    game.answer = REWARDS;
    await rest();
    assert.deepEqual([stand.show.ends, calls.includes('lid common')], [null, false]);
});

test('leaving with the mouse button down lets go of the view and of the key: at the next visit nothing follows the mouse', async (t) => {
    const { box, calls, link, mouse, stand } = await opened(t);
    box.closest = () => ({ querySelector: () => element(), append() {} }); // with the layer that takes the mouse, a new one each time
    let onKey = false;
    Object.assign(stand.scene, {
        overKey: () => onKey,
        takeKey: () => calls.push('key taken'),
        moveKey: () => calls.push('key moved'),
        under: () => null,
        view: { turned: () => false },
    });
    const visit = async (then) => {
        link.show(null);
        await link.show(box);
        mouse('pointerdown');
        mouse('pointermove');
        assert.ok(calls.includes(then), `the mouse was not on the scene: ${calls}`);
        link.show(null);
        link.leave();
        calls.length = 0;
        await link.show(box);
        await rest();
        mouse('pointermove');
        assert.ok(!calls.includes(then), 'it still follows the mouse');
    };
    await visit('turned');
    onKey = true;
    await visit('key moved');
});

// Audit F-125, 2026-12-27: they ran through every battle.
test("the listeners that only follow the mouse are on from the screen opening to leaving the containers, the keys' and tabs' always", async (t) => {
    const { box, heard, link } = await open(t);
    const MOUSE = ['blur', 'mousedown', 'mouseup', 'pointermove', 'resize'];
    const ALWAYS = ['click', 'keydown', 'keyup', 'load', 'mousedown', 'pointerdown', 'pointerdown'];
    const on = () => heard.map(([type]) => type).sort();
    const both = [...ALWAYS, ...MOUSE].sort();
    assert.deepEqual(on(), both);
    link.show(null);
    assert.deepEqual(on(), both, 'the possible rewards window and an opening are not leaving');
    link.show(box);
    assert.deepEqual(on(), both, 'never twice');
    link.show(null);
    link.leave();
    assert.deepEqual(on(), ALWAYS);
    link.show(box);
    assert.deepEqual(on(), both);
});
