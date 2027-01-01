// What the garage's Combos screen and the lobby's Combos window share (src/modules/garage/combo_parts.ts, audit F-112): one word list and
// one way to show an equip's, a file's and a code's result, each place with its own class prefix and the words it says differently. The
// file is bundled here with esbuild (nothing written) and run on a small stand-in page.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';

class Element {
    constructor(tag) {
        Object.assign(this, { tag, className: '', textContent: '', title: '', children: [], style: { setProperty: (name, value) => (this.style[name] = value) } });
        this.classList = { add: (name) => (this.className = `${this.className} ${name}`.trim()) };
    }
    get childElementCount() {
        return this.children.length;
    }
    append(...all) {
        this.children.push(...all);
    }
    // the words as a player reads them
    get words() {
        return this.children.length === 0 ? this.textContent : this.children.map((child) => child.words ?? child).join('');
    }
}
globalThis.window = globalThis;
globalThis.document = { documentElement: { getAttribute: () => null }, addEventListener() {}, createElement: (tag) => new Element(tag), createTextNode: (text) => text };
globalThis.addEventListener = () => {};
let language;
let listeners;
let copied;
globalThis.__kaspPage = { language: () => language, isOn: () => true };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async (text) => { if (copied === null) throw new Error('refused'); copied.push(text); } } } });

const built = await build({ entryPoints: [path.join(ROOT, 'src/modules/garage/combo_parts.ts')], bundle: true, format: 'esm', write: false });
const { comboParts } = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
const feature = { onElement: (on, type, action) => listeners.push({ on, type, action }), timeout() {} };
const garage = comboParts(feature, 'kasp-cb', { EN: { empty: 'No combos here' }, RU: {} });
const lobby = comboParts(feature, 'kasp-lc', { EN: {}, RU: {} });

beforeEach(() => {
    language = 'EN';
    listeners = [];
    copied = [];
});

test('both places say the same words in the game language, and a place keeps its own where it has one', () => {
    assert.equal(garage.say('copied'), lobby.say('copied'));
    assert.equal(garage.say('empty'), 'No combos here');
    assert.notEqual(lobby.say('empty'), 'No combos here');
    language = 'RU';
    assert.equal(garage.say('copied'), 'Код скопирован');
    assert.equal(garage.say('empty'), lobby.say('empty'));
});

test('an equip is counted by what it did to each part, with the names under the mouse only where asked', () => {
    const part = (name, status) => ({ slot: 'hull', name, status });
    const done = [part('Hornet', 'applied'), part('Railgun', 'applied'), part('Booster', 'failed')];
    assert.equal(garage.summary([], true), null);
    const [first, second, ...rest] = garage.summary(done, true).children;
    assert.deepEqual([first.words, first.title, second.words, rest.length], ['2 changed', 'Hornet, Railgun', '1 failed', 0]);
    assert.equal(first.children[0].className, 'kasp-cb-dot kasp-cb-st-applied');
    const other = lobby.summary(done, false);
    assert.deepEqual([other.className, other.children[0].words, other.children[0].title], ['kasp-lc-sum', '2 changed', '']);
});

test('with no combos the card says so; with the account not known it says they are safe, and nothing is called lost', () => {
    assert.match(lobby.emptyCard(true).words, /^No combos yet/);
    const unknown = lobby.emptyCard(false).words;
    assert.match(unknown, /still saved in this browser/);
    assert.doesNotMatch(unknown, /No combos/);
});

test('a refused save, file or code has its own words in both languages, whatever the reason', () => {
    for (language of ['EN', 'RU']) {
        for (const reason of ['storage', 'account']) {
            assert.notEqual(lobby.fileSummary({ ok: false, reason }).words, `file-${reason}`);
            assert.notEqual(lobby.codeWords({ ok: false, reason }).text, `code-${reason}`);
        }
    }
});

test('a file says what came of it: added and known combos, nothing in it, or why it was refused', () => {
    assert.equal(lobby.fileSummary({ ok: true, added: 2, known: 1, broken: 0 }).words, '2 added1 already saved');
    assert.equal(lobby.fileSummary({ ok: true, added: 0, known: 0, broken: 0 }).words, 'No combos in this file');
    const refused = garage.fileSummary({ ok: false, reason: 'too-big' });
    assert.deepEqual([refused.className, refused.words], ['kasp-cb-sum kasp-cb-filebad', 'This file is too big']);
});

test('a code says its combo and what was left out, or what is wrong with it', () => {
    assert.deepEqual(garage.codeWords({ ok: true, name: 'Rail', left: 0 }), { text: 'Added: Rail', ok: true });
    assert.deepEqual(garage.codeWords({ ok: true, name: 'Rail', left: 2 }), { text: 'Added: Rail · left out: 2 (not in your game)', ok: true });
    assert.deepEqual(garage.codeWords({ ok: false, reason: 'broken' }), { text: 'This code is broken', ok: false });
});

test('copying a code says whether it worked, the combo is gone, or the browser refused', async () => {
    const service = { shareLine: async (id) => (id === 'gone' ? null : `line of ${id}`) };
    assert.deepEqual(await garage.copyCode(service, 'one'), { text: 'Code copied', ok: true });
    assert.deepEqual(copied, ['line of one']);
    assert.deepEqual(await garage.copyCode(service, 'gone'), { text: 'This combo is gone', ok: false });
    copied = null;
    assert.deepEqual(await garage.copyCode(service, 'one'), { text: 'The browser refused to copy', ok: false });
});

test('in the paste line Enter adds what is typed, Escape closes, and the game sees no key', () => {
    const calls = [];
    const line = lobby.pasteLine((text) => calls.push(text), () => calls.push('closed'));
    const [input, add, cancel] = line.children;
    let stopped = 0;
    const press = (key) => listeners.filter(({ on }) => on === input).forEach(({ type, action }) => action({ type, key, stopPropagation: () => stopped++ }));
    input.value = 'KASP1';
    press('a');
    press('Enter');
    press('Escape');
    assert.deepEqual(calls, ['KASP1', 'closed']);
    assert.equal(stopped, 9);
    for (const button of [add, cancel]) listeners.find(({ on, type }) => on === button && type === 'click').action();
    assert.deepEqual(calls, ['KASP1', 'closed', 'KASP1', 'closed']);
});
