// The lobby's Combos window (src/modules/lobby/lobby_combos.ts) going away in the middle of an equip, as when the player accepts an invite
// (audit F-95): the combo is still put on, once. The file is bundled here with esbuild (nothing written) and run with a small page and
// stand-ins for the combo service, the dock and the screen marks. That the lobby's equip show sends the equip when the lobby is no
// longer drawn is tested in lobby-first-picture.test.mjs, what an equip sends in combos.test.mjs; how the window looks is checked by hand.
import { before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';

// as much of an element as the window uses
class HTMLElement {
    constructor(tag) {
        this.tagName = tag.toUpperCase();
        this.children = [];
        this.parentElement = null;
        this.attributes = new Map();
        this.dataset = {};
        this.style = { setProperty() {}, removeProperty() {} };
        this.heard = new Map();
        const names = (this.names = new Set());
        this.classList = {
            add: (...added) => added.forEach((name) => names.add(name)),
            remove: (...gone) => gone.forEach((name) => names.delete(name)),
            contains: (name) => names.has(name),
            toggle: (name, on = !names.has(name)) => void (on ? names.add(name) : names.delete(name)),
        };
    }
    set className(text) {
        this.names.clear();
        text.split(' ').filter(Boolean).forEach((name) => this.names.add(name));
    }
    append(...added) {
        for (const one of added) {
            if (!(one instanceof HTMLElement)) continue;
            one.remove();
            one.parentElement = this;
            this.children.push(one);
        }
    }
    replaceChildren(...added) {
        for (const child of [...this.children]) child.remove();
        this.append(...added);
    }
    remove() {
        const at = this.parentElement?.children.indexOf(this) ?? -1;
        if (at >= 0) this.parentElement.children.splice(at, 1);
        this.parentElement = null;
    }
    setAttribute(name, value) {
        this.attributes.set(name, String(value));
    }
    getAttribute(name) {
        return this.attributes.get(name) ?? null;
    }
    hasAttribute(name) {
        return this.attributes.has(name);
    }
    removeAttribute(name) {
        this.attributes.delete(name);
    }
    // (by one class only, which is all the window asks for)
    querySelectorAll(selector) {
        const name = /^\.([\w-]+)/.exec(selector)?.[1];
        const not = /:not\(\.([\w-]+)\)/.exec(selector)?.[1];
        const found = [];
        const look = (one) => one.children.forEach((child) => {
            if (name !== undefined && child.names.has(name) && !(not !== undefined && child.names.has(not))) found.push(child);
            look(child);
        });
        look(this);
        return found;
    }
    querySelector(selector) {
        return this.querySelectorAll(selector)[0] ?? null;
    }
    addEventListener(type, action) {
        this.heard.set(type, [...(this.heard.get(type) ?? []), action]);
    }
    removeEventListener() {}
    press() {
        for (const action of this.heard.get('click') ?? []) action({ target: this, preventDefault() {}, stopPropagation() {} });
    }
}

const stand = {};
const failures = [];
before(async () => {
    const page = globalThis;
    page.window = page;
    Object.assign(page, { HTMLElement, HTMLButtonElement: HTMLElement, HTMLImageElement: HTMLElement, HTMLDivElement: HTMLElement });
    page.document = {
        documentElement: new HTMLElement('html'),
        body: new HTMLElement('body'),
        createElement: (tag) => new HTMLElement(tag),
        createTextNode: () => null,
        addEventListener() {},
        removeEventListener() {},
    };
    page.requestAnimationFrame = (action) => setTimeout(action, 1);
    page.cancelAnimationFrame = clearTimeout;
    page.__kaspPage = { isOn: () => true, language: () => 'EN' };
    page.comboStand = stand;
    Object.assign(stand, { screens: {}, link: (combos) => (stand.window = combos), service: {} });
    const stands = {
        page_marks: 'export const onScreen = (part, action) => { comboStand.screens[part] = action; };',
        lobby_ui: 'export const chatBox = () => null; export const typeInto = () => {}; export const kaspDock = { close: () => comboStand.window.closer.press() }; export const linkLobbyCombos = comboStand.link;',
        combos: 'export const kaspComboService = comboStand.service;',
    };
    const made = await build({
        entryPoints: [path.join(ROOT, 'src/modules/lobby/lobby_combos.ts')], bundle: true, write: false, format: 'esm', logLevel: 'silent',
        plugins: [{ name: 'stand-ins', setup(b) {
            b.onResolve({ filter: /\/(page_marks|lobby_ui|combos)$/ }, ({ path: name }) => ({ path: name.split('/').at(-1), namespace: 'stand' }));
            b.onLoad({ filter: /.*/, namespace: 'stand' }, ({ path: name }) => ({ contents: stands[name] }));
        } }],
    });
    // the box keeps the console's error function when it starts
    const { error } = console;
    console.error = (...said) => failures.push(said);
    await import(`data:text/javascript;base64,${Buffer.from(made.outputFiles[0].text).toString('base64')}`);
    console.error = error;
});

// a promise ended from outside
const later = () => {
    const made = {};
    made.promise = new Promise((done) => (made.done = done));
    return made;
};
const quiet = () => new Promise((done) => setTimeout(done, 30));

let sent;
let loading;
let showing;
beforeEach(() => {
    sent = [];
    failures.length = 0;
    loading = null;
    showing = null;
    const combo = { id: 'one', name: 'Mine', order: 0, turret: null, hull: null, grenade: null, drone: null, paint: null, turretAugment: null, hullAugment: null, turretSkin: null, hullSkin: null, turretShot: null };
    Object.assign(stand.service, {
        list: () => [combo],
        ready: () => loading === null,
        snapshot: () => (loading === null ? { worn: null, views: new Map() } : null),
        worn: () => null,
        cooldownMs: () => 0,
        loadGarage: () => loading.promise,
        codeStates: () => new Map(),
        equip: async (id) => {
            sent.push(id);
            return { ok: true, garage: 'loaded', cooldownMs: 0, parts: [] };
        },
    });
    // the lobby's show: the equip goes out when the test says so
    globalThis.__kaspLobby = {
        equipWindow() {},
        equipShow: (equip) => {
            showing = later();
            return showing.promise.then(equip);
        },
    };
    document.documentElement.removeAttribute('data-kasp-at-search');
});

const equipButton = () => document.body.querySelector('.kasp-lc-equip');

test('the invite accepted in the middle of the show: the window goes, the combo is put on once', async () => {
    stand.window.open();
    equipButton().press();
    await quiet();
    assert.ok(showing !== null, 'the show did not start');
    stand.screens['called-away']();
    assert.equal(stand.window.isOpen(), false, 'the window stayed');
    assert.equal(document.body.querySelector('.kasp-lc-equip'), null);
    assert.deepEqual(sent, []);
    showing.done();
    await quiet();
    assert.deepEqual(sent, ['one']);
    assert.deepEqual(failures, []);
    // opened again, its button is ready for the next one
    stand.window.open();
    assert.equal(equipButton().disabled, false, 'the button still says it is equipping');
    stand.window.close();
});

test('the invite accepted while the garage still loads: the combo is put on once it has come', async () => {
    loading = later();
    stand.window.open();
    equipButton().press();
    await quiet();
    stand.screens['called-away']();
    assert.equal(stand.window.isOpen(), false);
    const { done } = loading;
    loading = null;
    done(true);
    await quiet();
    showing.done();
    await quiet();
    assert.deepEqual(sent, ['one']);
    assert.deepEqual(failures, []);
});
