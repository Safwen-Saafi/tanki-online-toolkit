// The faces on PLAY (src/modules/lobby/play_faces.ts): which there are for each state of the game, one notch one face with a stop at both
// ends, the last choice kept and dropped, what a click starts and when it starts nothing. The script itself runs here on a few made-up
// elements: no browser, no layout, so the places and the look of play_faces.css are checked by eye. The game's side is
// test/play-wheel.test.mjs's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import { ROOT } from './page.mjs';

const { outputFiles } = await esbuild.build({
    entryPoints: [fileURLToPath(new URL('../src/modules/lobby/play_faces.ts', import.meta.url))],
    bundle: true,
    format: 'iife',
    write: false,
    // the mode tiles' file is the whole lobby: here only what it hands over
    plugins: [{
        name: 'tiles',
        setup(build) {
            build.onResolve({ filter: /\/lobby_ui$/ }, () => ({ path: 'tiles', namespace: 'tiles' }));
            build.onLoad({ filter: /.*/, namespace: 'tiles' }, () => ({ contents: 'export const kaspModes = () => window.__tiles;' }));
        },
    }],
});
const CODE = outputFiles[0].text;
const MARK = 'data-kasp-play-faces';
const DAY = 86_400_000;

class Element {
    constructor(tag) {
        this.tag = tag;
        this.className = '';
        this.dataset = {};
        this.style = {};
        this.marks = new Map();
        this.children = [];
        this.heard = new Map();
        this.hidden = false;
        this.innerHTML = '';
    }
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = nodes; }
    remove() { this.removed = true; }
    set textContent(text) { this.children = text === '' ? [] : [text]; }
    get textContent() { return this.children.map((child) => (typeof child === 'string' ? child : child.textContent)).join(''); }
    setAttribute(name, value) { this.marks.set(name, value); }
    removeAttribute(name) { this.marks.delete(name); }
    toggleAttribute(name, on) { if (on) this.marks.set(name, ''); else this.marks.delete(name); }
    addEventListener(name, action) { this.heard.set(name, action); }
    removeEventListener() {}
    find(name) {
        if (this.className === name) return this;
        for (const child of this.children) {
            const found = typeof child === 'string' ? null : child.find(name);
            if (found) return found;
        }
        return null;
    }
}

const PRO = { rank: 8, rankPicture: 'https://s/rank8.webp', picture: 'https://s/pro.webp', crystals: 105000, xp: 70000 };
const EVENT = { name: 'Winter Festival', picture: 'https://s/fest.webp', end: null };
const ALL = { rank: 30, inGroup: false, pro: PRO, festive: EVENT, modesOff: ['DM_ONLY', 'JGR_ONLY'], deathmatchIcon: 'https://s/dm.svg' };

function openLobby({ state = ALL, ready = true, language = 'EN', switchOn = true } = {}) {
    const started = [];
    const root = new Element('html');
    const body = new Element('body');
    let clock = 1000;
    const play = {
        ready, changed: null, now: state, will: true,
        state() { return this.now; },
        openPro() { started.push('pro'); return this.will; },
        startFestive() { throw new Error('through the tiles only'); },
    };
    const window = {
        Element, console, queueMicrotask,
        performance: { now: () => clock },
        document: { documentElement: root, body, createElement: (tag) => new Element(tag) },
        __kaspPage: { isOn: () => switchOn, language: () => language },
        __kaspPlay: play,
        // (without the "Lobby buttons" switch the tiles hand over nothing)
        __tiles: switchOn ? { quick: () => started.push('quick'), festive: (name) => { started.push(`festive ${name}`); return play.will; }, extra: (icon, solo) => { window.extra = [icon, solo]; } } : undefined,
    };
    window.window = window;
    vm.runInNewContext(CODE, window);
    const layer = body.children[0];
    const fire = (element, name, event = {}) => element.heard.get(name)({ preventDefault() {}, stopPropagation() {}, ...event });
    const lobby = {
        window, root, layer, play, started,
        // the lobby comes on the screen
        show() { fire(layer, 'animationstart', { animationName: 'kasp-play-seen' }); return lobby; },
        enter() { fire(layer, 'pointerenter'); },
        notch(way, after = 300) { clock += after; fire(layer, 'wheel', { deltaX: 0, deltaY: way * 100, ctrlKey: false, timeStamp: clock }); },
        click() { fire(layer.find('kasp-play-press'), 'click'); },
        dots: () => layer.find('kasp-play-dots').children,
        dot(index) { fire(lobby.dots()[index], 'click'); },
        shown: () => [layer.dataset.face, root.marks.get(MARK)],
        text: (face) => layer.find('kasp-play-strip').children[face === 'pro' ? 0 : 1].find('kasp-play-text').children.map((part) => part.textContent),
    };
    return lobby;
}

test('without the hook in the game, or with "Lobby buttons" off, PLAY stays the game\'s own', () => {
    const noHook = openLobby({ ready: false }).show();
    assert.equal(noHook.root.marks.has(MARK), false);
    const off = openLobby({ switchOn: false });
    assert.equal(off.layer, undefined);
    assert.equal(off.root.marks.has(MARK), false);
    // the hook goes in as the game's code starts, after this script
    noHook.play.ready = true;
    noHook.play.changed();
    assert.equal(noHook.root.marks.get(MARK), '0');
});

test('the faces there are, for each state of the game', () => {
    const faces = (state) => {
        const lobby = openLobby({ state }).show();
        const there = lobby.dots().map((dot, index) => (dot.hidden ? '' : ['quick', 'pro', 'festive'][index])).filter(Boolean);
        assert.equal(lobby.layer.find('kasp-play-dots').hidden, there.length === 1, 'no dots for one face');
        return there;
    };
    assert.deepEqual(faces(ALL), ['quick', 'pro', 'festive']);
    assert.deepEqual(faces({ ...ALL, festive: null }), ['quick', 'pro']);
    assert.deepEqual(faces({ ...ALL, pro: null }), ['quick', 'festive']);
    assert.deepEqual(faces({ ...ALL, inGroup: true }), ['quick', 'festive']);
    assert.deepEqual(faces({ ...ALL, inGroup: true, festive: null }), ['quick']);
    assert.deepEqual(faces({ ...ALL, rank: 3 }), ['quick', 'pro', 'festive']);
    assert.deepEqual(faces(null), ['quick']);
});

test('one notch is one face, it stops at both ends, and one turn of the wheel counts once', () => {
    const lobby = openLobby().show();
    lobby.notch(-1);
    assert.deepEqual(lobby.shown(), ['quick', '0']);
    lobby.notch(1);
    assert.deepEqual(lobby.shown(), ['pro', '1']);
    lobby.notch(1, 50);
    assert.deepEqual(lobby.shown(), ['pro', '1'], 'too soon after the last');
    lobby.notch(1);
    lobby.notch(1);
    assert.deepEqual(lobby.shown(), ['festive', '2']);
    lobby.notch(-1);
    assert.deepEqual(lobby.shown(), ['pro', '1']);
    assert.deepEqual(lobby.started, [], 'the wheel starts nothing');
});

test('a click starts the face that shows; a dot goes straight to its own', () => {
    const lobby = openLobby().show();
    lobby.click();
    lobby.dot(2);
    assert.deepEqual(lobby.shown(), ['festive', '2']);
    lobby.click();
    lobby.dot(1);
    lobby.click();
    lobby.dot(0);
    lobby.click();
    assert.deepEqual(lobby.started, ['quick', 'festive Winter Festival', 'pro', 'quick']);
});

test('the last choice stays when the lobby comes back, and is given up once it is gone', () => {
    const lobby = openLobby().show();
    lobby.dot(2);
    lobby.show();
    assert.deepEqual(lobby.shown(), ['festive', '2']);
    // no Pro battles: the event is the second place
    lobby.play.now = { ...ALL, pro: null };
    lobby.show();
    assert.deepEqual(lobby.shown(), ['festive', '1']);
    lobby.play.now = { ...ALL, festive: null };
    lobby.show();
    assert.deepEqual(lobby.shown(), ['quick', '0']);
    lobby.play.now = ALL;
    lobby.show();
    assert.deepEqual(lobby.shown(), ['quick', '0'], 'Quick battle until the player picks again');
});

test('a click on a face that has just gone starts nothing, and PLAY is Quick battle again', () => {
    const lobby = openLobby().show();
    lobby.dot(1);
    lobby.play.now = { ...ALL, inGroup: true };
    lobby.click();
    assert.deepEqual([lobby.started, lobby.shown()], [[], ['quick', '0']]);
    lobby.click();
    assert.deepEqual(lobby.started, ['quick']);
});

test('too low a rank: the face says the rank it needs, and a click does nothing', () => {
    const lobby = openLobby({ state: { ...ALL, rank: 3 } }).show();
    lobby.notch(1);
    assert.deepEqual(lobby.shown(), ['pro', '1']);
    assert.equal(lobby.layer.marks.has('data-locked'), true);
    assert.equal(lobby.text('pro')[1], 'Opens at rank ');
    assert.equal(lobby.layer.find('kasp-play-line').children[2].src, PRO.rankPicture);
    lobby.click();
    assert.deepEqual(lobby.started, []);
    lobby.notch(1);
    assert.equal(lobby.layer.marks.has('data-locked'), false, 'only that face is grey');
});

test('the numbers of Pro battles, grey but open when both are used up, none before the server has sent them', () => {
    const line = (pro) => {
        const lobby = openLobby({ state: { ...ALL, pro: { ...PRO, ...pro } } }).show();
        lobby.dot(1);
        lobby.click();
        assert.deepEqual(lobby.started, ['pro']);
        const made = lobby.layer.find('kasp-play-line');
        return [made.textContent, made.marks.has('data-used')];
    };
    assert.deepEqual(line({}), ['105\u00a000070\u00a0000', false]);
    assert.deepEqual(line({ crystals: 0, xp: 950 }), ['0950', false]);
    assert.deepEqual(line({ crystals: 0, xp: 0 }), ['00', true]);
    assert.deepEqual(line({ crystals: null, xp: null }), ['', false]);
});

test('the event has its own name and picture, and the time left only when the game gives its end', () => {
    const event = (festive, language) => openLobby({ state: { ...ALL, festive: { ...EVENT, ...festive } }, language }).show();
    assert.deepEqual(event({}).text('festive'), ['Winter Festival', '']);
    assert.equal(event({}).layer.find('kasp-play-strip').children[1].find('kasp-play-picture').style.backgroundImage, 'url("https://s/fest.webp")');
    assert.deepEqual(event({ end: Date.now() + 5 * DAY + 3.5 * 3_600_000 }).text('festive'), ['Winter Festival', '5 d 3 h']);
    assert.deepEqual(event({ end: Date.now() + 2.51 * 3_600_000 }, 'RU').text('festive'), ['Winter Festival', '2 ч 30 мин']);
    assert.deepEqual(event({ end: Date.now() - 1000 }).text('festive'), ['Winter Festival', '']);
    const bare = event({ name: '', picture: null }, 'RU');
    assert.deepEqual(bare.text('festive'), ['Праздничный режим', '']);
    assert.equal(bare.layer.find('kasp-play-strip').children[1].find('kasp-play-picture').style.backgroundImage, '');
});

test('deathmatch and solo juggernaut get a tile only while the game has them on, outside a group', () => {
    const extra = (state) => [...openLobby({ state }).show().window.extra];
    assert.deepEqual(extra(ALL), [null, false]);
    assert.deepEqual(extra({ ...ALL, modesOff: ['JGR_ONLY'] }), ['https://s/dm.svg', false]);
    assert.deepEqual(extra({ ...ALL, modesOff: [] }), ['https://s/dm.svg', true]);
    assert.deepEqual(extra({ ...ALL, modesOff: [], inGroup: true }), [null, false]);
    assert.deepEqual(extra({ ...ALL, modesOff: null }), [null, false], 'not before the server has sent its modes');
    assert.deepEqual(extra(null), [null, false]);
});

test('the stylesheet has a place for each face and greys nothing of ours: it takes the layer away', () => {
    const styles = fs.readFileSync(path.join(ROOT, 'extension', 'styles', 'play_faces.css'), 'utf8');
    for (const place of ['1', '2']) {
        assert.ok(styles.includes(`[${MARK}="${place}"]:not([data-kasp-play-off]) .MainScreenComponentStyle-playButtonContainer`), place);
        assert.ok(styles.includes(`[${MARK}="${place}"] .kasp-play-strip`), place);
    }
    assert.ok(styles.includes(':not([data-kasp-at-search], [data-kasp-play-off]) .kasp-play {'));
    assert.ok(styles.includes('@keyframes kasp-play-seen'));
});

test('every mode icon the search card and the tiles name is in the extension, Festive mode\'s too', () => {
    const styles = fs.readFileSync(path.join(ROOT, 'extension', 'styles', 'lobby_ui.css'), 'utf8');
    const icons = [...styles.matchAll(/__MSG_@@extension_id__\/(lobby\/\w+_mode\.svg)/g)].map(([, file]) => file);
    assert.match(styles, /\[data-kasp-search-mode="festive"\] \{ --kasp-search-icon: url\("[^"]*\/lobby\/festive_mode\.svg"\)/);
    // the event's name stands only where the game has written none
    assert.match(styles, /\[data-kasp-search-mode="festive"\] \.MatchmakingWaitComponentStyle-battleModeLabel > :empty::before \{\s+content: var\(--kasp-search-name, none\);/);
    for (const icon of new Set(icons)) assert.ok(fs.existsSync(path.join(ROOT, 'extension', icon)), icon);
});
