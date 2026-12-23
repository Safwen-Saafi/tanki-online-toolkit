// The game's loading screen kept over the lobby until the lobby is whole (owner 2026-12-23; src/modules/lobby/lobby_hold.ts and the
// injector's patchLobbyHold): when it is kept, when it goes, that nothing can keep it for ever, and that the game's root component
// draws the lobby under it with one and the same loading screen. lobby.ts's own part (what is still missing) is in
// lobby-first-picture.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { knownGood, runInjector } from '../scripts/game-update-check/lib.mjs';
import { INJECTOR, ROOT } from './page.mjs';

const code = (await build({ entryPoints: [path.join(ROOT, 'src/modules/lobby/lobby_hold.ts')], bundle: true, format: 'esm', write: false })).outputFiles[0].text;
let opened = 0;
// The page with the module on it. The clock is the test's own: wait(ms) moves it and runs the timers due.
async function openPage({ loader = true, running = true } = {}) {
    const marks = new Set();
    const timers = new Map();
    let clock = 0;
    let id = 0;
    const page = { loader, running, shown: 0, hidden: false, warnings: [] };
    const every = (repeat) => (action, ms) => {
        timers.set(++id, { action, at: clock + ms, every: repeat ? ms : null });
        return id;
    };
    const stand = {
        window: globalThis,
        document: {
            documentElement: { setAttribute: (name) => marks.add(name), removeAttribute: (name) => marks.delete(name) },
            getElementsByClassName: () => ({ get length() { return page.loader ? 1 : 0; } }),
            get hidden() { return page.hidden; },
        },
        performance: { now: () => clock },
        setTimeout: every(false),
        setInterval: every(true),
        clearTimeout: (n) => timers.delete(n),
        clearInterval: (n) => timers.delete(n),
        console: { ...console, warn: (line) => page.warnings.push(line), error: (...line) => page.warnings.push(line.join(' ')) },
    };
    const real = {};
    for (const name of Object.keys(stand)) real[name] = Object.getOwnPropertyDescriptor(globalThis, name);
    for (const [name, value] of Object.entries(stand)) Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
    try {
        page.hold = (await import(`data:text/javascript;base64,${Buffer.from(`${code}\n// page ${++opened}`).toString('base64')}`)).kaspLobbyHold;
        page.ask = globalThis.__kaspLobbyHold;
    } finally {
        page.end = () => {
            for (const name of Object.keys(stand)) real[name] === undefined ? delete globalThis[name] : Object.defineProperty(globalThis, name, real[name]);
        };
    }
    page.hold.link({ running: () => page.running, shown: () => void page.shown++ });
    // the game's root component: `drawn` is what its last draw held
    page.where = { main: true, scene: true };
    page.root = {
        forceUpdate(done) {
            page.drawn = page.ask(page.root, page.where.main, page.where.scene);
            done?.();
        },
    };
    page.go = (main, scene) => {
        page.where = { main, scene };
        page.root.forceUpdate();
        return page.drawn;
    };
    page.marked = () => marks.has('data-kasp-lobby-hold');
    page.timers = () => timers.size;
    page.wait = (ms) => {
        for (const end = clock + ms; ; ) {
            const next = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
            if (next === undefined) return void (clock = end);
            const [n, t] = next;
            clock = t.at;
            if (t.every === null) timers.delete(n);
            else t.at += t.every;
            t.action();
        }
    };
    page.whole = (count) => {
        for (let i = 0; i < count; i++) page.hold.picture(null);
    };
    return page;
}
const tried = (name, options, run) =>
    test(name, async () => {
        const page = await openPage(options);
        try {
            run(page);
        } finally {
            page.end();
        }
    });

tried('at the start it stays until three whole pictures in a row, then goes at once', {}, (page) => {
    assert.deepEqual([page.go(true, true), page.marked(), page.hold.on()], [true, true, true]);
    page.hold.picture('the night pictures');
    page.whole(2);
    page.hold.picture('the tank');
    page.whole(2);
    assert.equal(page.hold.on(), true, 'not three in a row yet');
    page.whole(1);
    assert.deepEqual([page.drawn, page.marked(), page.hold.on(), page.shown, page.timers()], [false, false, false, 1, 0]);
    assert.equal(page.hold.last().why, 'whole');
});
tried('a lobby whole already is shown with no loading screen', {}, (page) => {
    page.go(false, true);
    page.whole(3);
    assert.deepEqual([page.go(true, true), page.marked(), page.shown], [false, false, 0]);
});
tried('never again for the garage or the shop and back', {}, (page) => {
    page.go(true, true);
    page.whole(3);
    assert.deepEqual([page.go(false, true), page.go(true, true), page.go(false, true), page.go(true, true)], [false, false, false, false]);
});
tried('back from a battle it is asked for again, and stays half a second at least', { loader: false }, (page) => {
    page.go(true, true);
    page.wait(600);
    page.whole(3);
    assert.equal(page.go(false, false), false, 'in the battle');
    assert.equal(page.go(true, true), true, 'back in the lobby');
    page.wait(40);
    page.whole(3);
    assert.equal(page.hold.on(), true, 'whole after 40 ms');
    page.wait(459);
    assert.equal(page.hold.on(), true);
    page.wait(1);
    assert.deepEqual([page.hold.on(), page.drawn, page.timers()], [false, false, 0]);
});
tried('off with the lobby: nothing is kept, and a lobby that breaks lets go at once', { running: false }, (page) => {
    assert.deepEqual([page.go(true, true), page.marked()], [false, false]);
    page.go(false, false);
    page.running = true;
    assert.equal(page.go(true, true), true);
    page.hold.letGo('the look broke');
    assert.deepEqual([page.drawn, page.marked(), page.hold.last().why], [false, false, 'the look broke']);
});
tried('a battle found under it takes it away with no draw asked for', {}, (page) => {
    page.go(true, true);
    assert.deepEqual([page.go(false, false), page.marked(), page.hold.on(), page.timers()], [false, false, false, 0]);
});
tried('30 seconds on the screen are the most, a hidden tab not counted, and the log names what was missing', {}, (page) => {
    page.go(true, true);
    page.hold.picture('the outside');
    page.hidden = true;
    page.wait(120_000);
    page.hidden = false;
    page.wait(29_000);
    assert.equal(page.hold.on(), true);
    page.wait(1_000);
    assert.deepEqual([page.hold.on(), page.drawn, page.marked(), page.timers()], [false, false, false, 0]);
    assert.match(page.warnings.join('\n'), /still missing: the outside/);
});

// ---- the game's own root component, with the edit in it ----
const saved = knownGood(path.join(ROOT, 'scripts', 'game-update-check', 'bundles'));
const skip = saved === null ? 'no saved game file: save one with the game update check (scripts/game-update-check/start.cmd)' : false;

test("the game's root draws the lobby and, last, the same loading screen while it is kept", { skip }, async () => {
    const { patchedCode, hooked } = await runInjector(INJECTOR, fs.readFileSync(saved.file, 'utf8'), saved.name);
    assert.ok(hooked.includes('lobby-hold'), 'lobby-hold did not go in');
    // the drawing function with the edit, cut out of the file: from its head to the call that runs it
    const at = patchedCode.indexOf('window.__kaspLobbyHold(');
    const from = patchedCode.lastIndexOf('!function(', patchedCode.lastIndexOf('!0!==', at));
    const to = patchedCode.indexOf('}(', at) + 1;
    const text = patchedCode.slice(from + 1, to);
    // every name the function reads from its module: the drawn parts, the screens' classes, the calls around them
    const loader = /=([\w$]+)\(([\w$]+)\);return [\w$]+\.[\w$]+\([\w$]+,function\(t\)\{([\w$]+)\(t\);t\.([\w$]+)\(\)\.key="kasp-lobby-hold"\}\)/.exec(text);
    assert.notEqual(loader, null, 'the loading screen has its key');
    const [, make, loaderName, , propsOf] = loader;
    const main = /instanceof ([\w$]+)\)\{if\(null==/.exec(text)[1];
    const [, state, data, quality, ready] = /\.([\w$]+)\.([\w$]+);if\(!0!==[\w$]+\.[\w$]+\.([\w$]+)\|\|![\w$]+\.[\w$]+\.([\w$]+)\)/.exec(text);
    const battle = /return!!\([\w$]+\.[\w$]+\.([\w$]+)\|\|/.exec(text)[1];
    class Main {}
    const world = new Proxy(
        { [make]: (part) => part, [main]: Main },
        {
            has: (_own, name) => typeof name === 'string' && name !== 'window' && name !== 'kaspRoot',
            // any other name: a class no screen is of, callable, and every field of it the same again
            get: (own, name) => (name in own ? own[name] : name === Symbol.unscopables ? undefined : other(name)),
        },
    );
    const others = new Map();
    function other(name) {
        if (!others.has(name)) {
            const it = new Proxy(class {}, { get: (own, key) => (key === 'part' ? name : key in own ? own[key] : it), apply: () => it });
            others.set(name, it);
        }
        return others.get(name);
    }
    const draw = new Function('world', 'window', `with (world) { return (${text}); }`)(world, {
        __kaspLobbyHold: (_root, atMain, scene) => {
            asked.push([atMain, scene]);
            return kept;
        },
    });
    let asked = [];
    let kept = true;
    // which of the function's own fields says the loading screen is drawn in the lobby's place (the second draw of it)
    const entrance = new RegExp(`else if\\([\\w$]+\\.[\\w$]+\\.([\\w$]+)\\)\\{var [\\w$]+=[\\w$]+\\(${loaderName.replaceAll('$', '\\$')}\\)`).exec(text)[1];
    const drawn = (screen, more) => {
        asked = [];
        const parts = [];
        const list = new Proxy({}, {
            get: () => (part, given) => {
                const props = {};
                if (part === world[loaderName]) given({ [propsOf]: () => props });
                parts.push(props.key ?? 'part');
            },
        });
        draw({ [state]: { [data]: screen, [quality]: true, [ready]: true, [battle]: false, ...more } }, list);
        return parts;
    };
    assert.deepEqual(drawn(new Main(), { [ready]: false }), ['kasp-lobby-hold'], 'loading: the loading screen alone');
    assert.deepEqual(asked, []);
    const held = drawn(new Main());
    assert.deepEqual(asked, [[true, true]], 'the main lobby, with its 3D');
    assert.deepEqual([held.length, held.at(-1), held.slice(0, -1).includes('kasp-lobby-hold')], [4, 'kasp-lobby-hold', false], 'the lobby whole, then the loading screen, last');
    kept = false;
    assert.deepEqual(drawn({}, { [entrance]: true }).at(-1), 'kasp-lobby-hold', 'the moment between the two: the same loading screen, by its key');
    assert.equal(drawn(new Main()).length, 3, 'let go: the lobby alone, its parts at the same places');
    drawn({}, { [battle]: true });
    assert.deepEqual(asked, [[false, false]], 'a battle: no main lobby and no 3D');
});
