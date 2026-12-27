// The marks of the game's screens on <html> (src/modules/core/page_marks.ts): what the features that follow a screen are told (audit
// F-125, 2026-12-27), and what happens when a check fails: every glass screen, the garage and the battle follow the marks, so an error
// must not stop them (audit F-111, 2026-12-27). The file is bundled here with esbuild (nothing written) and run on a small stand-in
// page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';

const BATTLE = 'BattleComponentStyle-canvasContainer';
const GARAGE = 'GarageCommonStyle-garageContainer';
const bundle = build({
    stdin: { contents: "export * from './src/modules/core/page_marks'; export { GAME_CLASS } from './src/game_classes';", resolveDir: ROOT, loader: 'ts' },
    bundle: true,
    format: 'esm',
    write: false,
});
let opened = 0;

// on: the class names on the page now, each with its element; marks: the names on <html>, values: what each was last set to; errors: what the file printed; frame(): one frame of the page; the rest is
// what the file exports
async function openPage(t) {
    const on = new Map();
    const marks = new Set();
    const values = new Map();
    const errors = [];
    let queue = [];
    const { error } = console;
    const page = {
        documentElement: { hasAttribute: (name) => marks.has(name), setAttribute: (name, value) => (marks.add(name), values.set(name, value)), removeAttribute: (name) => marks.delete(name) },
        // live, as the browser's lists are
        getElementsByClassName: (name) => new Proxy([], { get: (list, key) => (key === '0' ? on.get(name) : key === 'length' ? Number(on.has(name)) : list[key]) }),
    };
    const before = { document: globalThis.document, window: globalThis.window, requestAnimationFrame: globalThis.requestAnimationFrame };
    t.after(() => Object.assign(globalThis, before));
    Object.assign(globalThis, { document: page, window: globalThis, requestAnimationFrame: (action) => queue.push(action) });
    console.error = (...said) => errors.push(said);
    const code = (await bundle).outputFiles[0].text;
    const exported = await import(`data:text/javascript;base64,${Buffer.from(`${code}\n// ${++opened}`).toString('base64')}`);
    console.error = error;
    return {
        ...exported,
        errors,
        marks,
        values,
        on,
        frame() {
            const now = queue;
            queue = [];
            for (const action of now) action();
        },
    };
}
const element = (over = {}) => ({ isConnected: true, parentElement: null, children: [], classList: { contains: () => false }, getElementsByClassName: () => [], ...over });

test('a check that fails once stops nothing: the next frame sets every mark', async (t) => {
    const { errors, frame, marks, on } = await openPage(t);
    let failures = 1;
    on.set(GARAGE, element({ getElementsByClassName: () => { if (failures-- > 0) throw new Error('a changed screen'); return []; } }));
    frame();
    assert.equal(errors.length, 1);
    assert.ok(!marks.has('data-kasp-at-item'));
    on.set(BATTLE, element());
    frame();
    assert.ok(marks.has('data-kasp-at-battle') && marks.has('data-kasp-at-garage'));
});

test('a check that fails on every frame is said once, and the marks before it still follow the game', async (t) => {
    const { errors, frame, marks, on } = await openPage(t);
    on.set(GARAGE, element({ getElementsByClassName: () => { throw new Error('a changed screen'); } }));
    on.set(BATTLE, element());
    for (let i = 0; i < 5; i++) frame();
    assert.ok(marks.has('data-kasp-at-battle'));
    on.clear();
    frame();
    assert.ok(!marks.has('data-kasp-at-battle') && !marks.has('data-kasp-at-garage'));
    assert.equal(errors.length, 1);
});

// a bar of tabs with one lit, as the garage and the Containers screen have it
function tabBar(count, lit) {
    const bar = element();
    bar.children = Array.from({ length: count }, (_, i) =>
        element({ parentElement: bar, classList: { contains: (name) => name !== '-activeMenu' || i === lit }, hasAttribute: () => false, toggleAttribute() {}, querySelector: () => null, style: { setProperty() {} } }));
    bar.getElementsByClassName = () => bar.children;
    return bar;
}

test('a feature is told of its part once for each change, in the order of the check, through a whole tour of the screens', async (t) => {
    const { GAME_CLASS, frame, on, onScreen } = await openPage(t);
    const told = [];
    const note = (part) => onScreen(part, (...now) => told.push([part, ...now.map((value) => value?.name ?? value)].join(': ')));
    // asked in another order than they are told in
    ['floor-hidden', 'garage-main', 'garage-tab', 'lobby-gone', 'lobby-bar', 'called-away', 'containers-left', 'containers-box', 'containers-kind'].forEach(note);
    globalThis.__kaspRewardsForget = () => told.push('rewards forgotten');
    t.after(() => delete globalThis.__kaspRewardsForget);
    // what one change of the page tells, in the frame after it; the frames after that tell nothing
    const after = (change) => {
        change();
        frame();
        const now = told.splice(0);
        frame();
        frame();
        assert.deepEqual(told, []);
        return now;
    };
    assert.deepEqual(after(() => {}), ['lobby-gone', 'garage-tab: '], 'the first frame, with nothing there yet');
    assert.deepEqual(after(() => on.set(GAME_CLASS.playBox, element()).set(GAME_CLASS.footer, element({ name: 'bar' }))), ['lobby-bar: bar']);
    assert.deepEqual(after(() => on.set(GAME_CLASS.footer, element({ name: 'bar drawn anew' }))), ['lobby-bar: bar drawn anew']);
    assert.deepEqual(after(() => on.set(GAME_CLASS.playDisabled, element())), ['called-away'], 'an accepted invite');
    assert.deepEqual(after(() => on.set(GAME_CLASS.searchBox, element())), ['called-away'], "the leader's search");
    assert.deepEqual(after(() => (on.clear(), on.set(GAME_CLASS.battleCanvas, element()))), ['lobby-bar: ', 'lobby-gone', 'floor-hidden: true']);
    const garage = (name) => on.set(GAME_CLASS.garage, element({ name })).set(GAME_CLASS.garageMain, element());
    assert.deepEqual(after(() => garage('garage')), ['floor-hidden: false', 'garage-tab: main', 'garage-main: garage'], 'the garage over the battle');
    assert.deepEqual(after(() => garage('garage drawn anew')), ['garage-main: garage drawn anew']);
    assert.deepEqual(after(() => (on.delete(GAME_CLASS.garageMain), on.set(GAME_CLASS.garage, tabBar(7, 4)))), ['garage-tab: 4', 'garage-main: ']);
    const home = element();
    const pictures = element({ name: 'pictures', closest: () => ({ parentElement: home }) });
    const containers = (lit) => on.set(GAME_CLASS.containersPictures, pictures).set(GAME_CLASS.containersNav, tabBar(4, lit));
    assert.deepEqual(after(() => (on.clear(), containers(0))), ['containers-kind: common', 'containers-box: pictures', 'garage-tab: ']);
    assert.deepEqual(after(() => containers(2)), ['containers-kind: epic']);
    assert.deepEqual(after(() => on.clear()), ['containers-box: '], 'the possible rewards window');
    assert.deepEqual(after(() => (home.isConnected = false)), ['containers-left', 'rewards forgotten']);
});

test('two that follow one part are told in the order they asked', async (t) => {
    const { frame, onScreen } = await openPage(t);
    const told = [];
    for (const name of ['first', 'second']) onScreen('garage-tab', () => told.push(name));
    frame();
    assert.deepEqual(told, ['first', 'second']);
});

// a pass screen of the game: `columns` levels before the last one, the player on level `level` with `stars` of `need`
function passScreen({ GAME_CLASS }, { level, stars, need, value = '30', columns = 3, elite = false }) {
    const card = () => {
        const attributes = new Map();
        const style = new Map();
        return element({
            now: () => [attributes.get('data-kasp-now'), style.get('--kasp-ps-part')],
            getAttribute: (name) => attributes.get(name) ?? null,
            setAttribute: (name, text) => attributes.set(name, text),
            removeAttribute: (name) => attributes.delete(name),
            style: { getPropertyValue: (name) => style.get(name) ?? '', setProperty: (name, text) => style.set(name, text), removeProperty: (name) => style.delete(name) },
        });
    };
    const text = (said) => element({ textContent: said });
    const strip = element({ name: `the ${elite ? 'elite' : 'battle'} pass's levels, player on ${level}` });
    const levels = Array.from({ length: columns }, card);
    const last = card();
    const parts = {
        [GAME_CLASS.passLevel]: levels,
        [GAME_CLASS.scrollStrip]: [strip],
        [GAME_CLASS.passLevelNumber]: [text(String(level))],
        [GAME_CLASS.passStars]: [element({ children: [text(stars), text(`/ ${need}`)] })],
        [GAME_CLASS.passBar]: [element({ getAttribute: () => value })],
        ...(elite ? { [GAME_CLASS.passEliteTitle]: [element()], [GAME_CLASS.passEliteLastLayer]: [element({ parentElement: last })] } : { [GAME_CLASS.passLastLevel]: [last] }),
    };
    return { screen: element({ getElementsByClassName: (name) => parts[name] ?? [] }), cards: [...levels, last], now: () => [...levels, last].map((c) => c.now()[0] === undefined && c.now()[1] === undefined ? '-' : c.now().join(' at ')) };
}

test("a pass screen: which pass, the player's level with his stars, and a finished pass", async (t) => {
    const { GAME_CLASS, frame, marks, on, onScreen, values } = await openPage(t);
    const told = [];
    onScreen('battle-pass-levels', (strip) => told.push(strip?.name ?? 'none'));
    const show = (pass) => (on.set(GAME_CLASS.passScreen, pass.screen), frame(), pass.now());
    const battle = passScreen({ GAME_CLASS }, { level: 2, stars: '7', need: '10' });
    assert.deepEqual(show(battle), ['-', '7 / 10 at 30%', '-', '-']);
    assert.equal(values.get('data-kasp-at-pass'), 'battle');
    assert.ok(!marks.has('data-kasp-pass-done'));
    const elite = passScreen({ GAME_CLASS }, { level: 1, stars: '0', need: '50', value: '0', elite: true });
    assert.deepEqual(show(elite), ['0 / 50 at 0%', '-', '-', '-']);
    assert.deepEqual(battle.now(), ['-', '-', '-', '-'], 'the other pass is let go');
    assert.equal(values.get('data-kasp-at-pass'), 'elite');
    assert.deepEqual(show(passScreen({ GAME_CLASS }, { level: 4, stars: '960', need: '1 000', value: '20', elite: true })), ['-', '-', '-', '960 / 1 000 at 20%'], 'on the last level');
    const finished = passScreen({ GAME_CLASS }, { level: 4, stars: '1 004', need: '300', value: '100' });
    assert.deepEqual(show(finished), ['-', '-', '-', '-']);
    assert.ok(marks.has('data-kasp-pass-done'));
    show(battle);
    on.clear();
    frame();
    assert.ok(!marks.has('data-kasp-at-pass') && !marks.has('data-kasp-pass-done'));
    assert.deepEqual(battle.now(), ['-', '-', '-', '-'], 'off the page, nothing is left on it');
    assert.deepEqual(told, ["the battle pass's levels, player on 2", 'none', "the battle pass's levels, player on 4", "the battle pass's levels, player on 2", 'none'], 'the Battle pass\'s levels only');
});

test('the marks file imports no feature', () => {
    assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'src/modules/core/page_marks.ts'), 'utf8'), /from '\.\.\/(battle|garage|lobby|screens|sounds)\//);
});
