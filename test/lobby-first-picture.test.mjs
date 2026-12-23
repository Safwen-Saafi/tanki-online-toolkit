// The lobby's first pictures (src/modules/lobby/lobby.ts): the game opens the lobby whether or not its hangar is loaded, and draws plain
// black until it is. Whatever the look: nothing of ours is drawn over the game's picture before the hangar is in the scene (a dark blue
// background on the 2027 looks until 2026-12-18, on all the others until 2026-12-23), our look is there in the very picture the hangar
// first shows in, and with a seasonal outside the game's own town stands outside the door until the season's can be drawn.
// lobby.ts is bundled here with esbuild (nothing written) and run in Node with a made-up scene whose names are the names' own keys, a
// graphics card that only counts, and the season's real files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HANGARS = path.join(ROOT, 'extension', 'hangars');
const BASE = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/hangars/';
const bundle = async (file) =>
    (await build({ entryPoints: [path.join(ROOT, 'src/modules/lobby', file)], bundle: true, format: 'esm', write: false })).outputFiles[0].text;
const code = bundle('lobby.ts');
const load = (text) => import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`);
// (the looks' file also writes its list on <html>, for the settings)
globalThis.document = { documentElement: { setAttribute() {} } };
const { kaspLobbyLooks } = await load(await bundle('lobby_looks.ts'));
const LOOKS = kaspLobbyLooks.map((look) => look.value);
const SEASONAL = ['halloween', 'christmas'];
const isSquare = (look) => look.startsWith('new-year-2027');

class Card {}
// a graphics context that takes every call: `drawn` counts the draws, `linked` the programs; done = whether the card has finished them
function card() {
    const seen = { drawn: 0, linked: 0, done: true };
    const answers = {
        drawingBufferWidth: 100,
        drawingBufferHeight: 100,
        isContextLost: () => false,
        getExtension: () => ({}),
        getProgramParameter: (_program, name) => (name === 0x91b1 ? seen.done : true),
        getParameter: (name) => (/BINDING|PROGRAM/.test(name) ? null : name === 'VIEWPORT' ? new Int32Array([0, 0, 100, 100]) : name === 'COLOR_WRITEMASK' ? [true, true, true, true] : 16),
        checkFramebufferStatus: () => 'FRAMEBUFFER_COMPLETE',
        getError: () => 0,
        linkProgram: () => void seen.linked++,
        drawArrays: () => {
            if (seen.fail) throw new Error('the card gave up');
            seen.drawn++;
        },
        drawArraysInstanced: () => void seen.drawn++,
        drawElements: () => void seen.drawn++,
    };
    const gl = new Proxy(new Card(), {
        get: (own, key) => (typeof key !== 'string' ? own[key] : key in answers ? answers[key] : /^TEXTURE\d$/.test(key) ? 0 : /^[A-Z0-9_]+$/.test(key) ? key : () => ({})),
    });
    return { gl, seen };
}

// the lobby's own timers must not keep Node running after the tests
const { setTimeout: later, setInterval: every } = globalThis;
const point = (x, y, z) => ({ x, y, z });
const colour = () => ({ red: 1, green: 1, blue: 1, alpha: 1, colourSet() {} });
const kids = (list) => ({ size: () => list.length, at: (i) => list[i] });
function piece(name, lo, hi) {
    const node = { nodeName: name, shown: true, setShown: (on) => (node.shown = on), children: kids([]), position: point(0, 0, 0) };
    node.bounds = () => ({ x0: lo[0], y0: lo[1], z0: lo[2], x1: hi[0], y1: hi[1], z1: hi[2] });
    return node;
}
const hangar = () => [
    piece('room0', [-1430, -1902, -23], [1220, 1163, 1478]),
    piece('floor0', [-1370, -1827, 0], [974, 1163, 0]),
    piece('bg0', [-4773, -11618, -1517], [2086, -1874, 2406]),
    piece('Sky0', [-7045, -15416, -1414], [2890, -9680, 6662]),
];
const square = () => [
    piece('wall', [-4000, -4000, 0], [4000, 4000, 2000]),
    piece('gsky', [-9000, -9000, 0], [9000, 9000, 6000]),
    piece('floor', [-4000, -4000, 0], [4000, 4000, 10]),
];
// every name the lobby asks for is its own key, so the scene below reads like the code
const NAMES = Object.fromEntries(
    ['cam', 'target', 'base', 'platform', 'cameraComponent', 'wobble', 'lightDir', 'lampSpeed', 'x', 'y', 'z', 'rotation', 'fov', 'world', 'renderer', 'lighting', 'ambient', 'key', 'keyColour', 'keyStrength', 'colourSet', 'red', 'green', 'blue', 'alpha', 'state', 'shadowsOn', 'sharpness', 'setSharpness', 'shadow', 'shadowCopy'].map((k) => [k, k]),
);
const PASS = {
    ...Object.fromEntries(['frame', 'glHolder', 'glContext', 'viewProjection', 'root', 'worldCamera', 'nodeName', 'setShown', 'children', 'size', 'at', 'bounds', 'position'].map((k) => [k, k])),
    boxMin: ['x0', 'y0', 'z0'],
    boxMax: ['x1', 'y1', 'z1'],
};

let opened = 0;
// The page with this look picked, and the lobby just opened, its hangar still loading. picture() is one lobby picture: the lobby's
// tick, the game adding what it has loaded (`between`), then the game's draw; it gives what the game drew with.
async function openLobby(look, { done = true, season = true } = {}) {
    const { gl, seen } = card();
    seen.done = done;
    const attributes = new Map([['data-kasp-hangar-base', BASE], ['data-kasp-hangar-folder', 'https://s.eu.tankionline.com/0/1']]);
    const asked = { season };
    const stand = {
        window: globalThis,
        WebGL2RenderingContext: Card,
        innerWidth: 1600,
        innerHeight: 900,
        addEventListener() {},
        removeEventListener() {},
        MutationObserver: class {
            observe() {}
            disconnect() {}
        },
        document: {
            documentElement: {
                getAttribute: (name) => attributes.get(name) ?? null,
                setAttribute: (name, value) => attributes.set(name, String(value)),
                hasAttribute: (name) => attributes.has(name),
                removeAttribute: (name) => attributes.delete(name),
            },
            hasFocus: () => true,
            hidden: false,
            // (the game's loading screen is on the page: the lobby opens under it, lobby_hold.ts)
            getElementsByClassName: () => ({ length: 1 }),
            addEventListener() {},
            removeEventListener() {},
        },
        createImageBitmap: async () => ({ width: 1, height: 1, close() {} }),
        // the season's own files when they may come; everything else (the normal hangar's) stays on its way
        fetch: (address) => {
            const file = String(address).startsWith(BASE) ? path.join(HANGARS, decodeURIComponent(String(address).slice(BASE.length))) : null;
            return file !== null && asked.season && fs.existsSync(file) ? Promise.resolve(new Response(fs.readFileSync(file))) : new Promise(() => {});
        },
        setTimeout: (...given) => later(...given).unref(),
        setInterval: (...given) => every(...given).unref(),
        __kaspPage: { isOn: (key) => key === 'kasp_lobby', choice: (key) => (key === 'kasp_lobby_look' ? look : null), volume: () => 0, language: () => 'EN' },
        __kaspRequests: { fetch: () => new Promise(() => {}), hangar: null },
        __kaspGraphics: { gl, made: null },
    };
    for (const [name, value] of Object.entries(stand)) Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
    await load(`${await code}\n// lobby ${++opened}`);
    const lobby = globalThis.__kaspLobby;
    const scene = [];
    const camera = { viewProjection: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), position: point(0, 500, 200) };
    const drawnWith = [];
    const renderer = {
        lighting: { ambient: colour(), key: { keyColour: colour(), keyStrength: 1 } },
        state: { shadowsOn: false, sharpness: 1 },
        setSharpness() {},
        shadow: { shadowCopy: () => ({}) },
        glHolder: { glContext: gl },
        frame: () => drawnWith.push(scene.filter((node) => node.shown).map((node) => node.nodeName)),
    };
    const world = { renderer: () => renderer, root: { children: kids(scene) }, worldCamera: camera };
    const system = {
        cam: point(0, 600, 200), target: point(0, 0, 100), base: point(0, 0, 0), wobble: point(0, 0, 0), lightDir: point(0, 0, -1), lampSpeed: 1,
        platform: { rotation: point(0, 0, 0) }, cameraComponent: { fov: 1 }, world: () => world,
    };
    lobby.start({ ...NAMES, shadowFields: [], pass: PASS });
    return {
        lobby,
        seen,
        picture(between = () => {}) {
            const before = seen.drawn;
            lobby.frame(system);
            between();
            renderer.frame({}, camera);
            return { game: drawnWith.at(-1), ours: seen.drawn - before };
        },
        load: () => scene.push(...(isSquare(look) ? square() : hangar())),
        // the tank as the owner's recording of the live scene has it (lobby-restyle-research.md, diagnostic run 1): the hull right under
        // the scene's root, the turret inside the hull; whole = the turret is on it too
        tank: (whole) => {
            let hull = scene.find((one) => one.nodeName === 'hull');
            if (hull === undefined) scene.push((hull = piece('hull', [-100, -100, 0], [100, 100, 100])));
            hull.children = kids(whole ? [piece('turret', [-50, -50, 100], [50, 50, 150])] : []);
        },
        // the game's root component draws the main lobby: whether the loading screen stays over it, now and at its last draw
        open() {
            const root = { forceUpdate: (after) => ((root.held = globalThis.__kaspLobbyHold(root, true, true)), after?.()) };
            root.forceUpdate();
            return root;
        },
    };
}
const settle = () => new Promise((resolve) => later(resolve, 60));

test('every look of the list is tried here', () => assert.equal(LOOKS.length, 13));

for (const look of LOOKS) {
    test(`${look}: nothing of ours over the game's picture until the hangar is there, then the look at once`, async () => {
        const page = await openLobby(look);
        for (let i = 0; i < 5; i++) assert.equal(page.picture().ours, 0, `picture ${i + 1}, the hangar still loading`);
        // the game puts the hangar in after the lobby's tick and draws it in the same picture
        const first = page.picture(page.load);
        assert.ok(first.game.includes(isSquare(look) ? 'wall' : 'room0'), 'the game draws the hangar');
        assert.ok(first.ours > 0, 'the look is on that same picture');
        assert.equal(page.lobby.state.broken, false);
        assert.equal(page.lobby.state.passBroken, false);
    });
}

for (const look of SEASONAL) {
    test(`${look}: the game's own town stands outside the door until the season's outside can be drawn`, async () => {
        const page = await openLobby(look, { season: false });
        assert.ok(page.picture(page.load).game.includes('bg0'), 'the season is still loading: the town, not black');
        assert.ok(page.picture().game.includes('Sky0'), 'and the sky');
    });
    test(`${look}: with the season read, the town is never drawn once our outside is ready`, async () => {
        const page = await openLobby(look, { done: false });
        await settle();
        assert.ok(page.lobby.state.loading['season read'] > 0, 'the season is read');
        const waiting = page.picture(page.load);
        assert.deepEqual([waiting.game.includes('bg0'), waiting.ours], [true, 0], 'the graphics card still busy: the game\'s own picture');
        page.seen.done = true;
        const ready = page.picture();
        assert.deepEqual([ready.game.includes('bg0'), ready.game.includes('Sky0')], [false, false], 'hidden before the game draws');
        assert.ok(ready.ours > 0, 'our outside in the same picture');
    });
    test(`${look}: the sky and the town stay in the hangar's model`, async () => {
        const { lobby } = await openLobby(look);
        assert.deepEqual(['Sky0', 'bg0', 'light0', 'transp1'].map(lobby.removesPart), [false, false, true, true]);
    });
}

test("only the look's own kind of programs is built: the hangar's 31, or the 2027 square's 11", async () => {
    for (const [look, count] of [['day-normal', 31], ['halloween', 31], ['new-year-2027', 11]]) {
        const page = await openLobby(look);
        page.picture(page.load);
        assert.equal(page.seen.linked, count, look);
    }
});

// ---- the loading screen kept over the lobby (lobby_hold.ts) until it is whole ----
const pictures = (page, count) => {
    for (let i = 0; i < count; i++) page.picture();
};
for (const look of LOOKS.filter(isSquare)) {
    test(`${look}: the loading screen stays until the hangar, the look and the tank are there`, async () => {
        const page = await openLobby(look);
        const root = page.open();
        assert.equal(root.held, true, 'the lobby opens under the loading screen');
        await settle();
        pictures(page, 5);
        assert.equal(root.held, true, 'no hangar yet');
        page.load();
        page.tank(false);
        pictures(page, 5);
        assert.equal(root.held, true, 'the hull is there, its turret still loading');
        page.tank(true);
        pictures(page, 2);
        assert.equal(root.held, true, 'two whole pictures');
        pictures(page, 1);
        assert.equal(root.held, false, 'the third');
        assert.equal(page.lobby.state.loadingScreen.why, 'whole');
    });
}
for (const look of LOOKS.filter((one) => !isSquare(one))) {
    test(`${look}: the loading screen stays while the look's own files are read, however long the hangar is there`, async () => {
        const page = await openLobby(look);
        const root = page.open();
        page.load();
        page.tank(true);
        await settle();
        pictures(page, 10);
        assert.equal(root.held, true, "the look's hangar model is still on its way");
        assert.equal(page.lobby.state.loadingScreen, 'kept over the lobby');
    });
}
test('the graphics card still busy with our programs: the loading screen stays', async () => {
    const page = await openLobby('new-year-2027', { done: false });
    const root = page.open();
    await settle();
    page.load();
    page.tank(true);
    pictures(page, 10);
    assert.equal(root.held, true);
    page.seen.done = true;
    pictures(page, 3);
    assert.equal(root.held, false);
});
test('a lobby that breaks lets the loading screen go at once', async () => {
    const page = await openLobby('new-year-2027');
    const root = page.open();
    page.load();
    page.seen.fail = true;
    page.picture();
    assert.equal(page.lobby.state.passBroken, true);
    assert.equal(root.held, false);
});
