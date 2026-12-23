// F11's full screen (owner 2026-12-23): the page's own full screen put on top of it and back on after an Esc, the Esc the browser keeps
// handed to the game (src/modules/screens/full_screen.ts), and the injector's F11 edit that gives the key back to the browser. What
// the browser itself draws (its message, its bars) is only seen live.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { knownGood } from '../scripts/game-update-check/lib.mjs';
import { ROOT, openPage } from './page.mjs';

const code = (await build({ entryPoints: [path.join(ROOT, 'src/modules/screens/full_screen.ts')], bundle: true, format: 'esm', write: false })).outputFiles[0].text;
let opened = 0;

// A page with the file on it: F11 on, in a battle, the mouse free, a key pressed just before. The clock is the test's own.
async function openScreen(state = {}) {
    const page = { f11: true, battle: true, held: false, layer: false, hidden: false, focus: true, pressed: true, refuse: false, asked: 0, warnings: [], keys: [], ...state };
    let clock = 10_000;
    let timers = [];
    let lastTimer = 0;
    const media = Object.assign(new EventTarget(), {});
    Object.defineProperty(media, 'matches', { get: () => page.f11 || page.layer });
    const focused = new EventTarget();
    for (const type of ['keydown', 'keyup']) focused.addEventListener(type, (event) => page.keys.push(`${type} ${event.code} ${event.keyCode}`));
    const document = new EventTarget();
    Object.defineProperties(document, {
        documentElement: {
            value: {
                hasAttribute: (name) => name === 'data-kasp-at-battle' && page.battle,
                requestFullscreen: async () => {
                    page.asked++;
                    // the browser uses the key press up, given or refused
                    page.pressed = false;
                    if (page.refuse) throw new TypeError('Permissions check failed');
                    page.layer = true;
                    document.dispatchEvent(new Event('fullscreenchange'));
                },
            },
        },
        fullscreenElement: { get: () => (page.layer ? document.documentElement : null) },
        pointerLockElement: { get: () => (page.held ? focused : null) },
        activeElement: { value: focused },
        hidden: { get: () => page.hidden },
        hasFocus: { value: () => page.focus },
    });
    const window = Object.assign(new EventTarget(), { matchMedia: () => media });
    const stand = {
        window,
        document,
        navigator: { userActivation: { get isActive() { return page.pressed; } } },
        performance: { now: () => clock },
        setTimeout: (action, ms) => {
            timers.push({ id: ++lastTimer, action, at: clock + ms });
            return lastTimer;
        },
        clearTimeout: (id) => {
            timers = timers.filter((timer) => timer.id !== id);
        },
        KeyboardEvent: class extends Event {
            constructor(type, init) {
                super(type, init);
                this.code = init.code;
                this.keyCode = init.keyCode;
            }
        },
        console: { ...console, warn: (...line) => page.warnings.push(line.join(' ')), error: (...line) => page.warnings.push(line.join(' ')) },
    };
    const real = {};
    for (const name of Object.keys(stand)) real[name] = Object.getOwnPropertyDescriptor(globalThis, name);
    for (const [name, value] of Object.entries(stand)) Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
    page.end = () => {
        for (const name of Object.keys(stand)) real[name] === undefined ? delete globalThis[name] : Object.defineProperty(globalThis, name, real[name]);
    };
    await import(`data:text/javascript;base64,${Buffer.from(`${code}\n// page ${++opened}`).toString('base64')}`);
    page.wait = async (ms) => {
        const end = clock + ms;
        for (;;) {
            const next = timers.filter((timer) => timer.at <= end).sort((a, b) => a.at - b.at)[0];
            if (next === undefined) break;
            timers = timers.filter((timer) => timer !== next);
            clock = next.at;
            next.action();
            await null;
            await null;
        }
        clock = end;
    };
    page.mouse = (held) => {
        page.held = held;
        document.dispatchEvent(new Event('pointerlockchange'));
    };
    page.f11Key = (on) => {
        page.f11 = on;
        if (!on) page.drop();
        media.dispatchEvent(new Event('change'));
    };
    page.drop = () => {
        if (!page.layer) return;
        page.layer = false;
        document.dispatchEvent(new Event('fullscreenchange'));
    };
    page.click = () => window.dispatchEvent(new Event('click'));
    page.showTab = (shown) => {
        page.hidden = !shown;
        document.dispatchEvent(new Event('visibilitychange'));
    };
    return page;
}
const tried = (name, state, run) =>
    test(name, async () => {
        const page = await openScreen(state);
        try {
            await run(page);
        } finally {
            page.end();
        }
    });
const ESC = ['keydown Escape 27', 'keyup Escape 27'];

tried("F11 in the lobby puts the layer on, and a battle's start and its Tabs ask for nothing more", { f11: false, battle: false }, async (page) => {
    await page.wait(5000);
    assert.equal(page.asked, 0, 'no F11, no full screen');
    page.f11Key(true);
    await page.wait(100);
    assert.deepEqual([page.asked, page.layer], [1, true]);
    page.battle = true;
    page.pressed = true;
    for (const held of [true, false, true, false, true]) {
        page.mouse(held);
        await page.wait(2000);
    }
    assert.deepEqual([page.asked, page.keys, page.warnings], [1, [], []]);
});
tried('without F11 nothing is asked', { f11: false }, async (page) => {
    page.mouse(true);
    page.click();
    await page.wait(5000);
    assert.equal(page.asked, 0);
});
tried('an Esc while driving: the layer is back once the key is up, and the way back to the battle asks for nothing more', { layer: true, held: true }, async (page) => {
    await page.wait(1000);
    page.drop();
    page.mouse(false);
    await page.wait(599);
    assert.equal(page.asked, 0, 'a tapped Esc may still be down');
    await page.wait(1);
    assert.deepEqual([page.asked, page.layer], [1, true]);
    page.pressed = true;
    page.click();
    page.mouse(true);
    await page.wait(5000);
    assert.deepEqual([page.asked, page.keys], [1, []], 'the game opens its menu by itself: no Esc is handed over');
});
tried('an Esc while driving, the mouse told first', { layer: true, held: true }, async (page) => {
    await page.wait(1000);
    page.mouse(false);
    page.drop();
    await page.wait(5000);
    assert.deepEqual([page.asked, page.keys], [1, []]);
});
tried('with no fresh press the browser is not asked: in a battle the mouse taken tries again, not the click before it', { layer: true, held: true, pressed: false }, async (page) => {
    await page.wait(1000);
    page.drop();
    page.mouse(false);
    await page.wait(5000);
    assert.deepEqual([page.asked, page.warnings], [0, []]);
    page.pressed = true;
    page.click();
    await page.wait(1000);
    assert.equal(page.asked, 0, 'the game needs that click to take the mouse');
    page.mouse(true);
    await page.wait(100);
    assert.deepEqual([page.asked, page.layer], [1, true]);
});
tried('in the lobby the next click tries again, once the game has had time to use it', { battle: false, pressed: false }, async (page) => {
    page.pressed = true;
    page.click();
    await page.wait(1999);
    assert.equal(page.asked, 0);
    await page.wait(1);
    assert.deepEqual([page.asked, page.layer], [1, true]);
});
tried('a lobby click that opens a payment page is left to it', { battle: false }, async (page) => {
    page.click();
    await page.wait(1000);
    page.focus = false;
    await page.wait(5000);
    assert.equal(page.asked, 0);
});
tried('a refused request warns and is tried again later', { refuse: true }, async (page) => {
    page.mouse(true);
    await page.wait(5000);
    assert.deepEqual([page.asked, page.warnings.length], [1, 1]);
    page.refuse = false;
    page.pressed = true;
    page.mouse(false);
    page.mouse(true);
    await page.wait(100);
    assert.deepEqual([page.asked, page.layer, page.warnings.length], [2, true, 1]);
});
tried('nothing is asked for a page the player is not on', { focus: false }, async (page) => {
    page.mouse(true);
    await page.wait(5000);
    page.focus = true;
    page.showTab(false);
    page.mouse(true);
    await page.wait(5000);
    assert.equal(page.asked, 0);
});
tried('an Esc that only ended the layer is handed to the game, once', { layer: true }, async (page) => {
    await page.wait(1000);
    page.drop();
    assert.deepEqual(page.keys, [], 'not before the short wait');
    await page.wait(100);
    assert.deepEqual(page.keys, ESC);
    await page.wait(5000);
    assert.deepEqual([page.keys, page.layer], [ESC, true]);
});
tried('an Esc held longer than the wait ends the layer again on its release: still handed over once', { layer: true }, async (page) => {
    await page.wait(1000);
    page.drop();
    await page.wait(700);
    assert.equal(page.layer, true);
    page.drop();
    await page.wait(5000);
    assert.deepEqual(page.keys, ESC);
});
tried("F11, the game's button and another browser tab give no Esc, and F11 off stays off", { layer: true }, async (page) => {
    await page.wait(1000);
    page.click();
    page.drop();
    await page.wait(100);
    assert.deepEqual(page.keys, [], "a click on the game's button");
    await page.wait(5000);
    page.layer = true;
    page.showTab(false);
    page.drop();
    await page.wait(5000);
    assert.deepEqual(page.keys, [], 'another tab, told at once');
    page.layer = true;
    page.showTab(true);
    page.drop();
    await page.wait(100);
    assert.deepEqual(page.keys, [], 'another tab, told on coming back');
    await page.wait(5000);
    page.layer = true;
    page.pressed = true;
    const asked = page.asked;
    page.f11Key(false);
    await page.wait(5000);
    assert.deepEqual([page.keys, page.asked, page.layer], [[], asked, false], 'F11 off');
});

// ---------- the injector's F11 edit ----------
const saved = knownGood(path.join(ROOT, 'scripts', 'game-update-check', 'bundles'));
const skip = saved === null ? 'no saved game file: save one with the game update check (scripts/game-update-check/start.cmd)' : false;

test("the F11 edit: both of the game's shortcuts out, and F11 no longer blocked in the battle's controls", { skip }, async () => {
    const before = fs.readFileSync(saved.file, 'utf8');
    const result = await (await openPage()).giveBundle(saved.name, before);
    assert.equal(result.failed, null, `the stand-in run went wrong: ${result.failed}`);
    assert.ok(result.hooked.includes('browser-fullscreen-key'), result.hooked.join(', '));
    const N = '[\\w$]+';
    const count = (text, pattern) => [...text.matchAll(new RegExp(pattern, 'g'))].length;
    // the field each shortcut's handler is kept in, read from the game's own code
    const field = new RegExp(`this\\.(${N})=function\\(${N}\\)\\{var ${N}=function\\(${N}\\)\\{[^{}]*\\};return ${N}\\.callableName="onFullscreenKey"`).exec(before)?.[1].replace(/\$/g, '\\$&');
    const places = {
        lobby: [`0&&${N}\\.${N}\\(this\\.${N},(?:${N},){5}\\(${N}=this,function\\((${N})\\)\\{return \\1\\.preventDefault\\(\\),${N}\\(${N}\\),${N}\\}\\)\\)`],
        battle: [`0&&${N}\\(${N}\\)\\.${N}\\(${N}\\.${N},${N}\\(\\),(?:${N},){4}${N}\\.${field}\\)`],
        controls: [`null==${N}\\|\\|\\("F11"!==(${N})\\.code&&\\1\\.preventDefault\\(\\),`],
    };
    for (const [name, [pattern]] of Object.entries(places)) {
        assert.equal(count(before, pattern), 0, `${name}: not in the game's own code`);
        assert.equal(count(result.patchedCode, pattern), 1, `${name}: changed once`);
    }
});

test('a game file without the F11 shortcuts: a warning, and no edit', async () => {
    const result = await (await openPage()).giveBundle('main.0000test.js', 'window.x=1;');
    assert.ok(!result.hooked.includes('browser-fullscreen-key'));
    assert.ok(result.warnings.some((line) => line.includes("could not find the game's F11 shortcuts")), result.warnings.join('; '));
});
