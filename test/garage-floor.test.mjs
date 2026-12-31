// The garage's floor in a battle (src/modules/garage/showroom.ts, battle performance 2026-12-26): a hidden canvas keeps all its video
// memory, so while a battle hides the floor its canvas is one pixel, and it is drawn again at the screen's size in the very frame the
// garage opens over the battle or the battle ends. And where its camera stands as the garage opens (2026-12-31) and on the Grenades screen (2027-01-01). The two files are bundled here with esbuild (nothing written) and run on a small
// stand-in page. How the floor looks, and the memory itself, are checked by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { knownGood, runInjector } from '../scripts/game-update-check/lib.mjs';
import { INJECTOR, ROOT } from './page.mjs';
import { fakeCanvas, standInBrowser } from './webgl.mjs';

const PICTURE = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/showroom/floor.png';
const BATTLE = 'BattleComponentStyle-canvasContainer';
const GARAGE = 'GarageCommonStyle-garageContainer';
const GRENADES = 'TanksPartComponentStyle-amountItems';
const bundle = build({
    stdin: { contents: "import './src/modules/core/page_marks'; import './src/modules/garage/showroom';", resolveDir: ROOT, loader: 'ts' },
    bundle: true,
    format: 'esm',
    write: false,
});
let opened = 0;

// The page with the showroom on. on: the screens' class names on the page now; frame(): one frame of the page; load(): the floor's
// picture comes in; drawn: the canvas size of each drawing; mouse(): a mouse event of the window at a place.
async function openGarage(t) {
    const drawn = [];
    const heard = new Map();
    const on = new Set();
    const attributes = new Map([['data-kasp-showroom-picture', PICTURE], ['data-kasp-showroom-floor', '']]);
    const box = { classList: { contains: () => false }, style: {}, children: [], parentElement: null, isConnected: true, getElementsByClassName: () => [], querySelector: () => null };
    const canvas = fakeCanvas({ drawElements: () => drawn.push([canvas.width, canvas.height]) });
    Object.assign(canvas, { isConnected: false, toDataURL: () => 'data:,', remove() {} });
    let queue = [];
    let picture;
    const documentElement = {
        style: { getPropertyValue: () => '', setProperty() {}, removeProperty() {} },
        getAttribute: (name) => attributes.get(name) ?? null,
        hasAttribute: (name) => attributes.has(name),
        setAttribute: (name, value) => void attributes.set(name, value),
        removeAttribute: (name) => void attributes.delete(name),
    };
    const page = Object.assign(new EventTarget(), {
        documentElement,
        readyState: 'complete',
        createElement: () => canvas,
        getElementById: (id) => (id === 'root' ? { firstChild: null, insertBefore: () => (canvas.isConnected = true) } : null),
        // live, as the browser's lists are
        getElementsByClassName: (name) => new Proxy([], { get: (list, key) => (key === '0' ? (on.has(name) ? box : undefined) : key === 'length' ? Number(on.has(name)) : list[key]) }),
        querySelector: () => null,
        querySelectorAll: () => [],
    });
    standInBrowser(t, {}, {
        document: page,
        innerWidth: 1920,
        innerHeight: 1080,
        getComputedStyle: () => ({ fontSize: '14px' }),
        requestAnimationFrame: (action) => queue.push(action),
        addEventListener: (type, action) => void heard.set(type, (heard.get(type) ?? new Set()).add(action)),
        removeEventListener: (type, action) => void heard.get(type)?.delete(action),
        Image: class {
            constructor() {
                picture = this;
            }
        },
    });
    const code = (await bundle).outputFiles[0].text;
    await import(`data:text/javascript;base64,${Buffer.from(`${code}\n// ${++opened}`).toString('base64')}`);
    assert.ok(picture !== undefined, 'the showroom made no floor');
    return {
        attributes,
        canvas,
        drawn,
        on,
        load: () => picture.onload(),
        mouse(type, clientX, clientY) {
            for (const action of [...(heard.get(type) ?? [])]) action({ type, clientX, clientY });
        },
        frame() {
            const now = queue;
            queue = [];
            for (const action of now) action(performance.now());
        },
    };
}
const size = (canvas) => [canvas.width, canvas.height];
const FULL = [1920, 1080];

test('a battle leaves the floor one pixel, and it is whole again in the frame it comes back', async (t) => {
    const page = await openGarage(t);
    page.load();
    page.frame();
    assert.deepEqual(size(page.canvas), FULL, 'whole in the lobby');

    page.on.add(BATTLE);
    page.frame();
    assert.ok(page.attributes.has('data-kasp-at-battle'), 'the mark the stylesheet hides it by is on in the same frame');
    assert.deepEqual(size(page.canvas), [1, 1], 'one pixel in the battle');
    const before = page.drawn.length;
    for (let i = 0; i < 5; i++) page.frame();
    window.__kaspShowroom.start();
    assert.equal(page.drawn.length, before, 'nothing is drawn in the battle');
    assert.deepEqual(size(page.canvas), [1, 1]);

    page.on.add(GARAGE);
    page.frame();
    assert.ok(page.attributes.has('data-kasp-at-garage'));
    assert.deepEqual(page.drawn.slice(before), [FULL], 'the garage over the battle: drawn whole in that very frame');

    page.on.delete(GARAGE);
    page.frame();
    assert.deepEqual(size(page.canvas), [1, 1], 'the garage closed, back in the battle');

    page.on.delete(BATTLE);
    page.frame();
    assert.ok(!page.attributes.has('data-kasp-at-battle'));
    assert.deepEqual(page.drawn.slice(before), [FULL, FULL], 'the battle over: drawn whole in that very frame');
    assert.deepEqual(size(page.canvas), FULL);
});

test('a page that loads straight into a battle keeps no floor either, whenever its picture comes', async (t) => {
    const page = await openGarage(t);
    page.on.add(BATTLE);
    page.frame();
    page.load();
    assert.deepEqual(size(page.canvas), [1, 1]);
    page.on.add(GARAGE);
    page.frame();
    assert.deepEqual(size(page.canvas), FULL);
    assert.deepEqual(page.drawn.at(-1), FULL);
});

test('the floor asks for no depth buffer, and draws without one', async (t) => {
    const page = await openGarage(t);
    assert.equal(page.canvas.asked.depth, false);
    const source = fs.readFileSync(path.join(ROOT, 'src/modules/garage/showroom.ts'), 'utf8');
    assert.match(source, /gl\.disable\(gl\.DEPTH_TEST\)/);
    assert.doesNotMatch(source, /gl\.enable\(gl\.DEPTH_TEST\)/);
});

// the camera's turn for a mouse at this place, in the main pose, once it has got there (showroom.ts's numbers)
const turnAt = (clientX) => (53.4 * Math.PI) / 180 + Math.atan2(((clientX / 1920 - 0.5) * 4) / 0.007079, 1307);
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a}, not ${b}`);

test('the garage opens with the camera at the mouse, and a move to the left never turns it right first', async (t) => {
    const page = await openGarage(t);
    page.mouse('mousemove', 1416, 628);
    page.on.add(GARAGE);
    page.frame();
    let turn = window.__kaspShowroom.camera(0, false).angle;
    near(turn, turnAt(1416), 'the first picture');
    for (let x = 1400; x >= 360; x -= 20) {
        page.mouse('mousemove', x, 628);
        const next = window.__kaspShowroom.camera(0, false).angle;
        assert.ok(next < turn, `the camera turned right with the mouse going left, at ${x}`);
        turn = next;
    }
    for (let i = 0; i < 1000; i++) turn = window.__kaspShowroom.camera(0, false).angle;
    near(turn, turnAt(360), 'the mouse at rest: the camera stays at it');
});

test('in a battle the aiming is not heard, and the click that opens the garage over it is', async (t) => {
    const page = await openGarage(t);
    page.mouse('mousemove', 1416, 628);
    page.on.add(BATTLE);
    page.frame();
    page.mouse('mousemove', 200, 200);
    page.mouse('pointerdown', 700, 500);
    page.mouse('mousemove', 300, 300);
    page.on.add(GARAGE);
    page.frame();
    near(window.__kaspShowroom.camera(0, false).angle, turnAt(700), 'at the click');
    page.mouse('mousemove', 360, 500);
    let turn = 0;
    for (let i = 0; i < 1000; i++) turn = window.__kaspShowroom.camera(0, false).angle;
    near(turn, turnAt(360), 'the moves are heard again with the garage open');
});

// a tank as the game keeps it, its turret turned a little; more: a grenade on it, or only its turret's point for one
const PARTS = { turret: 'gun', grenade: 'bomb', turn: 'turn', place: 'at', x: 'x', y: 'y', z: 'z', supplies: true, spot: 'spot' };
const tank = (more) => ({ at: { x: 0, y: 0, z: 0 }, gun: { at: { x: 0, y: -10, z: 60 }, turn: { x: 0, y: 0, z: 0.3 } }, ...more });

test('on the Grenades screen the camera goes to the same place with no grenade left as with one', async (t) => {
    const page = await openGarage(t);
    page.on.add(GARAGE);
    page.on.add(GRENADES);
    page.frame();
    const look = (model, parts = PARTS) => ({ ...window.__kaspShowroom.camera(0, false, model, parts) });
    const bare = look(tank());
    // Thunder's on the right, Tsunami's on the left; the game puts the grenade 15 above the turret's point
    for (const [x, y, z] of [[64.4, -164.5, 82.9], [-91.4, -75.3, 75.2]]) {
        const spot = { x, y, z: z - 15 };
        const full = look(tank({ bomb: { at: { x, y, z } }, spot }));
        const empty = look(tank({ bomb: null, spot }));
        for (const key of ['angle', 'distance', 'height', 'side', 'look']) near(empty[key], full[key], key);
        assert.notDeepEqual(empty, bare);
        assert.deepEqual(spot, { x, y, z: z - 15 }, "the game's own point is only read");
    }
    assert.deepEqual(look(tank({ bomb: null, spot: { x: 1, y: 1, z: 1 } }), { ...PARTS, spot: null }), bare, 'the point not found in the game: the camera stays');
});

const saved = knownGood(path.join(ROOT, 'scripts', 'game-update-check', 'bundles'));
const skip = saved === null ? 'no saved game file: save one with the game update check (scripts/game-update-check/start.cmd)' : false;

test("the saved game file gives the turret's point for the grenade, with or without a grenade", { skip }, async () => {
    const run = await runInjector(INJECTOR, fs.readFileSync(saved.file, 'utf8'), saved.name);
    assert.equal(run.failed, null, `the stand-in run went wrong: ${run.failed}`);
    const parts = JSON.parse(/window\.__kaspShowroomParts=(\{[^{}]*\})/.exec(run.patchedCode)[1]);
    assert.equal(typeof parts.spot, 'string');
    // our line in the game's code, run on a turret made of the names it reads
    const line = /t\.\$kaspSpot=function\(\)\{var ([\w$]+)=t\.([\w$]+);if\(\1=\1&&\1\.([\w$]+)\)for\(var ([\w$]+)=\1\.([\w$]+)\.([\w$]+)\.([\w$]+)\(\);\4\.([\w$]+)\(\);\)\{var ([\w$]+)=\4\.([\w$]+)\(\);if\(([\w$]+)\(\)\.([\w$]+)\.([\w$]+)\(\9\.([\w$]+)\)\)return \9\.([\w$]+)\}return null\}\(\);/.exec(run.patchedCode);
    assert.ok(line !== null, 'our line is not in the edited game code');
    const [text, , data, resource, , model, nodes, iterator, hasNext, , next, names, mount, matches, name, place] = line;
    const read = new Function(names, `return function(t){${text}return t.${parts.spot}}`)(() => ({ [mount]: { [matches]: (one) => one === 'fmnt' } }));
    const turret = (points) => ({
        [data]: { [resource]: { [model]: { [nodes]: { [iterator]: () => { let i = 0; return { [hasNext]: () => i < points.length, [next]: () => points[i++] }; } } } } },
    });
    const point = { x: 1, y: 2, z: 3 };
    assert.equal(read(turret([{ [name]: 'muzzle', [place]: {} }, { [name]: 'fmnt', [place]: point }])), point);
    assert.equal(read(turret([{ [name]: 'muzzle', [place]: {} }])), null, 'a turret with no such point');
    assert.equal(read({ [data]: null }), null, 'no turret yet');
    // it runs before the game stops for a tank with no grenade
    assert.match(run.patchedCode.slice(line.index + text.length, line.index + text.length + 80), new RegExp(`^var ([\\w$]+)=t\\.${parts.grenade.replace(/\$/g, '\\$')};if\\(null==\\1\\)return`));
});
