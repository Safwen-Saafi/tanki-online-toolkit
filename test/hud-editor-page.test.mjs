// The battle screen editor's page (src/modules/screens/hud_editor.ts, build-plan 52b) on a small stand-in page: its icon on the bar, the
// ways it closes and what becomes of the changes, the keys it leaves to the game, and a part dragged and sized. The sums are tested in
// hud-editor.test.mjs; how the page looks is checked by hand.
import { before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';

// as much of an element as the page uses
class Element {
    constructor(tag) {
        this.tagName = tag.toUpperCase();
        this.children = [];
        this.parentElement = null;
        this.attributes = new Map();
        this.dataset = {};
        this.heard = new Map();
        this.textContent = '';
        this.style = { setProperty: (name, value) => (this.style[name] = value), removeProperty: (name) => delete this.style[name] };
        const names = (this.names = new Set());
        this.classList = {
            add: (...added) => added.forEach((name) => names.add(name)),
            remove: (...gone) => gone.forEach((name) => names.delete(name)),
            contains: (name) => names.has(name),
            toggle: (name, on) => void (on ? names.add(name) : names.delete(name)),
        };
    }
    set className(text) {
        text.split(' ').filter(Boolean).forEach((name) => this.names.add(name));
    }
    get firstElementChild() {
        return this.children[0] ?? null;
    }
    append(...added) {
        for (const one of added) {
            one.remove();
            one.parentElement = this;
            this.children.push(one);
        }
    }
    appendChild(one) {
        this.append(one);
        return one;
    }
    remove() {
        this.parentElement?.children.splice(this.parentElement.children.indexOf(this), 1);
        this.parentElement = null;
    }
    hasChildNodes() {
        return this.children.length > 0;
    }
    contains(one) {
        return one === this || (one.parentElement !== null && this.contains(one.parentElement));
    }
    setAttribute(name, value) {
        this.attributes.set(name, value);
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
    matches(selector) {
        if (selector === 'ul > *') return this.parentElement?.tagName === 'UL';
        // (one in another)
        const cut = selector.lastIndexOf(' ');
        if (cut !== -1) return this.matches(selector.slice(cut + 1)) && this.parentElement !== null && this.parentElement.closest(selector.slice(0, cut)) !== null;
        return selector.startsWith('.') ? this.names.has(selector.slice(1)) : this.tagName === selector.toUpperCase();
    }
    closest(selector) {
        return this.matches(selector) ? this : (this.parentElement?.closest(selector) ?? null);
    }
    querySelector(selector) {
        for (const child of this.children) {
            const found = child.matches(selector) ? child : child.querySelector(selector);
            if (found !== null) return found;
        }
        return null;
    }
    addEventListener(type, action) {
        this.heard.set(type, new Set(this.heard.get(type)).add(action));
    }
    removeEventListener(type, action) {
        this.heard.get(type)?.delete(action);
    }
    replaceChildren(...added) {
        for (const child of [...this.children]) child.remove();
        this.append(...added);
    }
    get valueAsNumber() {
        return this.value === '' ? NaN : Number(this.value);
    }
    get offsetLeft() {
        return Number.parseFloat(this.style.left);
    }
    get offsetTop() {
        return Number.parseFloat(this.style.top);
    }
    // the bar, under the place of the battle messages; a text is 10 pixels a letter
    getBoundingClientRect() {
        const letters = (one) => (one.tagName === 'I' ? 0 : one.textContent.length + one.children.reduce((sum, child) => sum + letters(child), 0));
        return this.tagName === 'SPAN' ? { width: 10 * letters(this) } : { left: 448, top: 196, width: 1024, height: 118 };
    }
    // (the card)
    offsetWidth = 330;
    offsetHeight = 420;
    setPointerCapture() {}
    focus() {}
}
class InputElement extends Element {}
class ImageElement extends Element {}

const screens = {};
const failures = [];
const heard = new Map();
const store = new Map();
const root = new Element('html');
const body = new Element('body');
const modalRoot = new Element('div');
let list;
let clock = 0;
let full = false;
let blocked = false;
let reloads = 0;
let language = 'EN';
let off = '';
let startAgain;

// an event on an element, then on what holds it; `said`: what the page did with it
function send(target, type, more = {}) {
    const said = { stopped: false, prevented: false };
    const event = { type, target, button: 0, pointerId: 1, altKey: false, shiftKey: false, ctrlKey: false, repeat: false, timeStamp: (clock += 1000), code: '', ...more, stopPropagation: () => (said.stopped = true), stopImmediatePropagation: () => (said.stopped = true), preventDefault: () => (said.prevented = true) };
    if (['keydown', 'wheel'].includes(type)) for (const action of heard.get(type) ?? []) action(event);
    else for (let at = target; at !== null && !said.stopped; at = at.parentElement) for (const action of at.heard.get(type) ?? []) action(event);
    return said;
}
const key = (name, more) => send(body, 'keydown', { key: name, ...more });

before(async () => {
    const page = globalThis;
    page.window = page;
    Object.assign(page, { Element, HTMLElement: Element, HTMLInputElement: InputElement, HTMLImageElement: ImageElement, innerWidth: 1920, innerHeight: 1080, hudScreens: screens });
    page.document = {
        documentElement: root,
        body,
        createElement: (tag) => (tag === 'input' ? new InputElement(tag) : new Element(tag)),
        getElementById: (id) => (id === 'modal-root' ? modalRoot : null),
        querySelector: (selector) => body.querySelector(selector),
    };
    page.localStorage = { get length() { if (blocked) throw Error('blocked'); return store.size; }, key: (i) => [...store.keys()][i] ?? null, getItem: (name) => store.get(name) ?? null, setItem: (name, value) => { if (full) throw Error('full'); store.set(name, value); }, removeItem: (name) => store.delete(name) };
    page.location = { reload: () => (reloads += 1) };
    page.getComputedStyle = () => ({ fontSize: '16px' });
    page.addEventListener = (type, action) => heard.set(type, new Set(heard.get(type)).add(action));
    page.removeEventListener = (type, action) => heard.get(type)?.delete(action);
    page.__kaspPage = { language: () => language, isOn: (name) => name !== off, choice: (name) => store.get(name) ?? null };
    const made = await build({
        entryPoints: [path.join(ROOT, 'src/modules/screens/hud_editor.ts')], bundle: true, write: false, format: 'esm', logLevel: 'silent',
        plugins: [{ name: 'stand-ins', setup(b) {
            b.onResolve({ filter: /\/page_marks$/ }, () => ({ path: 'page_marks', namespace: 'stand' }));
            b.onLoad({ filter: /.*/, namespace: 'stand' }, () => ({ contents: 'export const onScreen = (part, action) => { hudScreens[part] = action; };' }));
        } }],
    });
    const choices = await build({ entryPoints: [path.join(ROOT, 'src/hud_choices.ts')], bundle: true, write: false, format: 'esm' });
    everyPart = (await import(`data:text/javascript;base64,${Buffer.from(choices.outputFiles[0].text).toString('base64')}`)).HUD_PART_NAMES;
    // the box keeps the console's error function when it starts
    const { error } = console;
    console.error = (...said) => failures.push(said.map(String).join(' '));
    // (a word of its own each time, or the second import would be the first one's)
    startAgain = () => import(`data:text/javascript;base64,${Buffer.from(`${made.outputFiles[0].text}\n// ${Math.random()}`).toString('base64')}`);
    await startAgain();
    console.error = error;
});

const veil = () => body.querySelector('.kasp-hud-page');
const part = (name) => body.querySelector(`.kasp-hud-${name}`);
const gold = () => part('gold');
const spot = (name) => ['left', 'top', 'width', 'height'].map((side) => Math.round(Number.parseFloat(part(name).style[side]) * 100) / 100 + 0);
const press = (button) => send(button, 'click');
const all = (from, selector) => from.children.flatMap((child) => [...(child.matches(selector) ? [child] : []), ...all(child, selector)]);
const bar = (words) => all(veil().querySelector('.kasp-hud-tools'), '.kasp-hud-small').find((button) => button.textContent.startsWith(words));
const closeButton = () => bar('Close');
const tab = (words) => all(veil().querySelector('.kasp-hud-tools'), '.kasp-hud-tab').find((button) => button.textContent === words);
const openTabs = () => all(veil(), '.kasp-hud-tab').filter((one) => one.attributes.get('aria-selected') === 'true').map((one) => one.textContent);
// the parts whose drawing is as asked
let everyPart;
const partNames = (wanted) => everyPart.filter((name) => wanted(part(name)));
const rowNames = () => all(veil().querySelector('.kasp-hud-list'), '.kasp-hud-row').map((one) => one.children[0].textContent);
const card = () => veil().querySelector('.kasp-hud-card');
// the card's own sliders and numbers, in their order: Size, Solid, X, Y, then the key sign's size and the number's; a colour by its name:
// its box, or how solid it is
const box = (place) => all(card(), 'input').filter((input) => all(card(), '.kasp-hud-colour').every((one) => !all(one, 'input').includes(input)))[place];
const tint = (name) => all(all(card(), '.kasp-hud-colour').find((one) => one.dataset.colour === name), 'input')[0];
const solidOf = (name) => all(all(card(), '.kasp-hud-colour').find((one) => one.dataset.colour === name), 'input')[1];
const setOn = (input, value, ...kinds) => {
    input.value = String(value);
    for (const kind of kinds) send(input, kind);
};
const set = (place, value, ...kinds) => {
    box(place).value = String(value);
    for (const kind of kinds) send(box(place), kind);
};
const backButton = () => all(card(), '.kasp-hud-small').find((one) => one.textContent === "Back to the game's");
const row = (name) => all(veil().querySelector('.kasp-hud-list'), '.kasp-hud-row').find((one) => one.children[0].textContent === name);
const icon = () => list.children.at(-1);
// a handle of the green frame, by the side of the window it looks to
const grip = (by) => all(veil(), '.kasp-hud-grip').find((one) => one.dataset.pull === by);
const drag = (target, dx, dy, more = {}) => {
    send(target, 'pointerdown', { clientX: 500, clientY: 500 });
    send(veil().querySelector('.kasp-hud-field'), 'pointermove', { clientX: 500 + dx, clientY: 500 + dy, ...more });
    send(veil().querySelector('.kasp-hud-field'), 'pointerup');
};

beforeEach(() => {
    failures.length = 0;
    if (veil() !== null) press(closeButton());
    store.clear();
    modalRoot.children.length = 0;
    root.removeAttribute('data-kasp-at-search');
    const bar = new Element('div');
    list = bar.appendChild(new Element('ul'));
    for (const name of ['newsButton', 'clanButton']) {
        const cell = new Element('li');
        cell.className = `FooterComponentStyle-containerMenu FooterComponentStyle-${name}`;
        list.append(cell);
    }
    screens['lobby-bar'](bar);
});

test('the icon is the last of the bar, comes back with a new bar, and opens nothing during a search', () => {
    assert.ok(icon().names.has('kasp-hud-item'));
    assert.equal(list.children.length, 3);
    screens['lobby-bar'](list.parentElement);
    assert.equal(list.children.length, 3);
    root.setAttribute('data-kasp-at-search', '');
    press(icon());
    assert.equal(veil(), null);
    root.removeAttribute('data-kasp-at-search');
    press(icon());
    assert.ok(veil() !== null && root.hasAttribute('data-kasp-hud-editor'));
    assert.deepEqual(failures, []);
});

test('with nothing saved each part stands where the game has it, and a saved layout shows', () => {
    press(icon());
    assert.deepEqual(spot('radar'), [24, 100, 150, 150]);
    assert.deepEqual(spot('health'), [809, 1004, 302, 8]);
    assert.deepEqual(spot('supply'), [1556, 978, 44, 44]);
    press(closeButton());
    store.set('kasp_hud', JSON.stringify({ v: 1, parts: { radar: { off: true }, health: { solid: 40, colours: { fill: '#ff4fd8' }, place: { at: 'top', x: 0, y: 50, size: 200 } } } }));
    store.set('17_settings.battle..battle_ui_scale', '100');
    press(icon());
    assert.equal(part('radar').hidden, true);
    assert.deepEqual(spot('health'), [507, 75, 906, 24]);
    assert.equal(part('health').style.opacity, '0.4');
    assert.equal(part('health').style['--kasp-hud-fill'], '#ff4fd8');
    assert.equal(part('health').style['--kasp-hud-px'], '3px');
    assert.deepEqual(failures, []);
});

test('a part is moved by the mouse and the arrows, sized by its corner and the wheel; a click moves nothing', () => {
    press(icon());
    drag(part('radar'), 2, 1);
    assert.deepEqual(spot('radar'), [24, 100, 150, 150]);
    // (Alt: its lower edge comes near the kill log's)
    drag(part('radar'), 300, 200, { altKey: true });
    assert.deepEqual(spot('radar'), [324, 300, 150, 150]);
    key('ArrowLeft');
    key('ArrowDown', { shiftKey: true });
    assert.deepEqual(spot('radar'), [323, 310, 150, 150]);
    drag(grip('se'), 75, 75);
    // (hung on the middle of the left edge now, so its whole numbers are half pixels at its top)
    assert.deepEqual(spot('radar'), [323, 310.5, 225, 225]);
    send(part('radar'), 'wheel', { deltaY: 100 });
    assert.equal(spot('radar')[2], 217.5);
    // the wheel sizes the picked part only when it is over it
    send(part('health'), 'wheel', { deltaY: 100 });
    assert.equal(spot('radar')[2], 217.5);
    assert.deepEqual(spot('health'), [809, 1004, 302, 8]);
    assert.deepEqual(failures, []);
});

test('the frame of a part has a handle on every corner and every side: what is across from it stays, and one pull is one Undo', () => {
    press(icon());
    drag(part('radar'), 600, 300, { altKey: true });
    assert.deepEqual(spot('radar'), [624, 400, 150, 150]);
    assert.deepEqual(all(veil(), '.kasp-hud-grip').map((one) => one.dataset.pull), ['n', 'e', 's', 'w', 'nw', 'ne', 'se', 'sw']);
    const field = veil().querySelector('.kasp-hud-field');
    // pulled 30 out: [the way out, where it is then]
    const pulls = {
        n: [[0, -30], [609, 370]], e: [[30, 0], [624, 385]], s: [[0, 30], [609, 400]], w: [[-30, 0], [594, 385]],
        nw: [[-30, -30], [594, 370]], ne: [[30, -30], [624, 370]], se: [[30, 30], [624, 400]], sw: [[-30, 30], [594, 400]],
    };
    for (const [by, [[dx, dy], at]] of Object.entries(pulls)) {
        send(grip(by), 'pointerdown', { clientX: 500, clientY: 500 });
        assert.equal(field.dataset.pull, by);
        send(field, 'pointermove', { clientX: 500 + dx, clientY: 500 + dy });
        send(field, 'pointerup');
        const [x, y, w, h] = spot('radar');
        assert.deepEqual([w, h, field.dataset.pull], [180, 180, undefined], by);
        assert.ok(Math.abs(x - at[0]) <= 0.5 && Math.abs(y - at[1]) <= 0.5, `${by} ${x} ${y}`);
        press(bar('Undo'));
        assert.deepEqual(spot('radar'), [624, 400, 150, 150], by);
        // pushed in, it gets smaller
        drag(grip(by), -dx, -dy);
        assert.equal(spot('radar')[2], 120, by);
        press(bar('Undo'));
    }
    // on a drag of the part itself the field has no arrows of a handle
    send(part('radar'), 'pointerdown', { clientX: 500, clientY: 500 });
    assert.equal(field.dataset.pull, undefined);
    send(field, 'pointerup');
    assert.deepEqual(failures, []);
});

test('a dragged part stops at the middle of the window with a gold line, and with Alt it does not', () => {
    press(icon());
    const line = body.querySelector('.kasp-hud-line-x');
    send(part('health'), 'pointerdown', { clientX: 500, clientY: 500 });
    const field = veil().querySelector('.kasp-hud-field');
    send(field, 'pointermove', { clientX: 504, clientY: 300 });
    assert.equal(spot('health')[0], 809);
    assert.deepEqual([line.hidden, line.style.left], [false, '960px']);
    send(field, 'pointermove', { clientX: 504, clientY: 300, altKey: true });
    assert.equal(spot('health')[0], 813);
    assert.equal(line.hidden, true);
    send(field, 'pointerup');
    assert.deepEqual(failures, []);
});

test('changes are kept when the lobby goes, and dropped by the button that says so', () => {
    press(icon());
    assert.equal(closeButton().textContent, 'Close');
    drag(part('radar'), 300, 200);
    assert.equal(closeButton().textContent, 'Close without saving');
    key('Escape');
    assert.ok(veil() !== null, 'Esc lost the changes');
    for (const gone of ['lobby-gone', 'called-away']) {
        screens[gone]();
        assert.equal(veil(), null, gone);
        assert.equal([...heard.values()].reduce((sum, actions) => sum + actions.size, 0), 0, 'a listener stayed');
        press(icon());
        assert.equal(spot('radar')[0], 324, gone);
    }
    press(closeButton());
    assert.equal(root.hasAttribute('data-kasp-hud-editor'), false);
    press(icon());
    assert.equal(spot('radar')[0], 24);
    key('Escape');
    assert.equal(veil(), null);
    assert.deepEqual(failures, []);
});

test("the game gets no key or wheel from the page, but its pop-up has them all and its answer box the page's others", () => {
    press(icon());
    assert.ok(key('g').stopped);
    assert.deepEqual(send(body, 'wheel', { deltaY: 100 }), { stopped: true, prevented: true });
    const answer = new Element('div');
    answer.className = 'NotificationViewStyle-commonBlockNotification';
    body.append(answer);
    assert.equal(key('y').stopped, false);
    assert.ok(key('ArrowLeft').stopped);
    answer.remove();
    modalRoot.append(new Element('div'));
    assert.equal(key('Escape').stopped, false);
    assert.equal(send(body, 'wheel', { deltaY: 100 }).stopped, false);
    assert.ok(veil() !== null);
    assert.deepEqual(failures, []);
});

test('the card shows the picked part and changes it at once', () => {
    press(icon());
    assert.equal(card().hidden, true);
    drag(part('health'), 0, 0);
    assert.equal(card().hidden, false);
    assert.equal(card().querySelector('b').textContent, 'Health bar');
    assert.deepEqual([...[0, 1, 2, 3].map(box), tint('fill'), solidOf('fill'), tint('rest'), solidOf('rest')].map((one) => one.value), ['100', '100', '809', '1004', '#33bbff', '100', '#303030', '100']);
    const back = backButton();
    assert.equal(back.disabled, true);
    set(0, 150, 'input', 'change');
    assert.deepEqual(spot('health').slice(2), [453, 12]);
    set(1, 40, 'input', 'change');
    assert.equal(part('health').style.opacity, '0.4');
    set(2, 100, 'change');
    set(3, 200, 'change');
    assert.deepEqual(spot('health').slice(0, 2).map(Math.round), [100, 200]);
    set(3, '', 'change');
    assert.equal(box(3).value, '200', 'an emptied number did not come back');
    setOn(tint('fill'), '#ff4fd8', 'input', 'change');
    assert.equal(part('health').style['--kasp-hud-fill'], '#ff4fd8');
    press(all(card(), '.kasp-hud-spots')[0].children[0]);
    assert.deepEqual(spot('health').slice(0, 2), [24, 24]);
    press(card().querySelector('.kasp-hud-switch'));
    assert.equal(part('health').hidden, true);
    assert.equal(card().hidden, false, 'the switch went with the part');
    press(card().querySelector('.kasp-hud-switch'));
    assert.equal(part('health').style['--kasp-hud-fill'], '#ff4fd8', 'on again, its colour is lost');
    press(back);
    assert.deepEqual(spot('health'), [809, 1004, 302, 8]);
    assert.equal(part('health').style['--kasp-hud-fill'], '#33bbff');
    assert.equal(closeButton().textContent, 'Close');
    // a part with no colours
    drag(part('radar'), 0, 0);
    assert.equal(all(card(), 'input').length, 4);
    assert.deepEqual(failures, []);
});

test('each new button stands on the photo, says what the battle does with it, and is moved, sized, faded and turned off as the supplies', () => {
    press(icon());
    const names = { nuclear: 'Nuclear charge', grenade: 'Grenade', turret: 'Turret device', hull: 'Hull device', emoji: 'Emoji button', overdrive: 'Overdrive' };
    for (const [name, words] of Object.entries(names)) {
        const home = spot(name);
        drag(part(name), 0, 0);
        assert.equal(card().querySelector('b').textContent, words);
        const note = card().querySelector('p');
        assert.equal(note.hidden, name === 'overdrive', name);
        if (name !== 'overdrive') assert.match(note.textContent, /this row closes up/);
        assert.equal(/the flag or the ball/.test(note.textContent), name === 'grenade');
        drag(part(name), 500, -400, { altKey: true });
        assert.deepEqual(spot(name).slice(0, 2), [home[0] + 500, home[1] - 400], name);
        set(0, 150, 'input', 'change');
        assert.equal(spot(name)[2], home[2] * 1.5, name);
        set(1, 40, 'input', 'change');
        assert.equal(part(name).style.opacity, '0.4', name);
        press(row(words).children[1]);
        assert.equal(part(name).hidden, true, name);
        press(backButton());
        assert.deepEqual([part(name).hidden, spot(name), part(name).style.opacity], [false, home, '1'], name);
    }
    assert.equal(closeButton().textContent, 'Close');
    assert.deepEqual(failures, []);
});

test('the score: five parts where the game has them, each changed alone, or all of them as one row', () => {
    press(icon());
    const names = { scoreBlue: 'Blue score', barBlue: 'Blue bar', clock: 'Clock', barRed: 'Red bar', scoreRed: 'Red score' };
    const homes = [[753, 19, 62, 24], [817, 19, 100, 24], [928, 16, 64, 30], [1003, 19, 100, 24], [1105, 19, 62, 24]];
    const spots = () => Object.keys(names).map(spot);
    assert.deepEqual(spots(), homes);
    assert.deepEqual(Object.keys(names).map((name) => part(name).querySelector('span')?.textContent), ['12', undefined, '12:04', undefined, '9']);
    assert.deepEqual(['scoreBlue', 'barBlue', 'barRed', 'scoreRed'].map((name) => part(name).names.has('kasp-hud-blue')), [true, true, false, false]);
    for (const [i, [name, words]] of Object.entries(names).entries()) {
        drag(part(name), 0, 0);
        assert.equal(title(), words);
        const said = card().querySelector('p');
        assert.deepEqual([/only in a battle with a score limit/.test(said.textContent), /beside the clock/.test(said.textContent), said.hidden], [name.startsWith('bar'), name.startsWith('score'), false], name);
        assert.equal(/Control Points/.test(said.textContent), !name.startsWith('bar'), name);
        // Size, Solid, X, Y, and its one colour with how solid that is
        assert.equal(all(card(), 'input').length, 6, name);
        drag(part(name), 40, 300, { altKey: true });
        set(0, 150, 'input', 'change');
        set(1, 40, 'input', 'change');
        assert.deepEqual([spot(name)[2], part(name).style.opacity, part(name).style['--kasp-hud-px']], [homes[i][2] * 1.5, '0.4', '1.5px'], name);
        press(row(words).children[1]);
        assert.deepEqual([part(name).hidden, spots().filter((_, other) => other !== i)], [true, homes.filter((_, other) => other !== i)], name);
        press(backButton());
        assert.deepEqual([part(name).hidden, spots()], [false, homes], name);
    }
    choose('Whole row');
    assert.deepEqual([title(), label(), box(2).value, box(3).value], ['Score and time', 'Score and time 100%', '753', '16']);
    assert.match(card().querySelector('p').textContent, /only in a battle with a score limit.*beside the clock/);
    drag(part('clock'), 0, 500, { altKey: true });
    assert.deepEqual(spots(), homes.map(([x, y, w, h]) => [x, y + 500, w, h]));
    set(0, 200, 'input', 'change');
    const grown = spots();
    // twice as big round its middle, the gaps too
    assert.deepEqual([label(), grown.map(([x]) => x - 960)], ['Score and time 200%', homes.map(([x]) => 2 * (x - 960))]);
    press(backButton());
    assert.deepEqual([spots(), closeButton().textContent], [homes, 'Close']);
    assert.deepEqual(failures, []);
});

// what the lobby's top bar shows of the player
function lobbyBar(name, xp, picture) {
    const made = (tag, look, ...on) => {
        const one = tag === 'img' ? new ImageElement(tag) : new Element(tag);
        one.className = look;
        one.append(...on);
        return one;
    };
    const rank = made('img', 'UserInfoContainerStyle-titleRankIcon');
    rank.src = picture;
    const theirs = made('div', '');
    theirs.textContent = name;
    const value = made('span', 'UserInfoContainerStyle-progressValue');
    value.textContent = xp;
    return made('div', '', rank, made('div', 'UserInfoContainerStyle-containerProgressMainScreen', theirs, made('div', 'UserInfoContainerStyle-containerParameterProgress', value)));
}

test("the rank block: the player's own rank, name and XP, each part changed alone, or all of them as one row", () => {
    // the lobby shows none of it: samples (a text is 10 pixels a letter here)
    press(icon());
    assert.deepEqual([part('rank').children[0].tagName, part('name').children[0].textContent], ['I', 'Your name']);
    assert.deepEqual(part('xpText').children[0].children.map((one) => one.textContent), ['', '180 500', ' / 200 000']);
    press(closeButton());

    const bar_ = lobbyBar(' Player ', '1 234 / 5 678', 'rank_30.png');
    body.append(bar_);
    // the interface size slider is not for these parts
    store.set('17_settings.battle..battle_ui_scale', '100');
    try {
        press(icon());
        assert.deepEqual([part('rank').children[0].src, part('name').children[0].textContent], ['rank_30.png', 'Player']);
        assert.deepEqual(part('xpText').children[0].children.map((one) => one.textContent), ['', '1 234', ' / 5 678']);
        const names = { rank: 'Rank', name: 'Your name', xpBar: 'XP bar', xpText: 'XP numbers' };
        const homes = [[12, 12, 70, 70], [95, 17, 60, 20], [95, 43, 200, 4], [95, 56, 130, 14]];
        const spots = () => Object.keys(names).map(spot);
        assert.deepEqual(spots(), homes);
        for (const [i, [name, words]] of Object.entries(names).entries()) {
            press(row(words).children[0]);
            assert.equal(title(), words);
            assert.equal(card().querySelector('p').hidden, name === 'xpText', name);
            // (the rank's picture starts 9 under its box's top, and the card speaks of what is seen)
            assert.deepEqual([box(2).value, box(3).value], [homes[i][0], homes[i][1] + (name === 'rank' ? 9 : 0)].map(String), name);
            for (const [n, more] of [[2, 40], [3, 100]]) set(n, Number(box(n).value) + more, 'change');
            assert.deepEqual(spot(name).slice(0, 2), [homes[i][0] + 40, homes[i][1] + 100], name);
            set(0, 150, 'input', 'change');
            set(1, 40, 'input', 'change');
            assert.deepEqual([spot(name)[2], part(name).style.opacity, part(name).style['--kasp-hud-px']], [homes[i][2] * 1.5, '0.4', '1.5px'], name);
            press(row(words).children[1]);
            assert.deepEqual([part(name).hidden, spots().filter((_, other) => other !== i)], [true, homes.filter((_, other) => other !== i)], name);
            press(backButton());
            assert.deepEqual([part(name).hidden, spots()], [false, homes], name);
        }
        // the row to the other corner: it hangs on that one in every window
        press(row('Rank').children[0]);
        choose('Whole row');
        assert.deepEqual([title(), label(), box(2).value], ['Rank and XP', 'Rank and XP 100%', '12']);
        drag(part('name'), 1600, 0, { altKey: true });
        assert.deepEqual(spots(), homes.map(([x, y, w, h]) => [x + 1600, y, w, h]));
        press(bar('Save'));
        assert.deepEqual(Object.values(saved()).map(({ place }) => [place.at, place.edge]), Array(4).fill(['top-right', true]));
        press(backButton());
        assert.deepEqual(spots(), homes);
    } finally {
        bar_.remove();
    }
    assert.deepEqual(failures, []);
});

test('the buttons in the top right corner, FPS and ping: each changed alone, or as their two rows', () => {
    // (the interface size slider is not for these parts)
    store.set('17_settings.battle..battle_ui_scale', '0');
    press(icon());
    const names = { fullscreen: 'Full screen button', pause: 'Menu button', table: 'Battle table button', fps: 'FPS', ping: 'Ping' };
    const homes = [[1815, 13, 92, 33], [1815, 52, 92, 33], [1815, 92, 92, 33], [1820, 147, 74, 19], [1820, 166, 74, 19]];
    const spots = () => Object.keys(names).map(spot);
    assert.deepEqual(spots(), homes);
    assert.deepEqual(Object.keys(names).map((name) => part(name).children.map((one) => one.textContent).join('|')), ['[F11]|', '[P]|', '[TAB]|', 'FPS: |120', 'Ping: |45']);
    for (const [i, [name, words]] of Object.entries(names).entries()) {
        press(row(words).children[0]);
        assert.equal(title(), words);
        assert.match(card().querySelector('p').textContent, i < 3 ? /its key goes on working/ : /so it has no colour here/, name);
        drag(part(name), -500, 300, { altKey: true });
        // (whole numbers from the middle of the right edge are half pixels at its top)
        assert.ok([-500, 300].every((by, n) => Math.abs(spot(name)[n] - homes[i][n] - by) <= 0.5), name);
        set(0, 150, 'input', 'change');
        set(1, 40, 'input', 'change');
        assert.deepEqual([spot(name)[2], part(name).style.opacity, part(name).style['--kasp-hud-px']], [homes[i][2] * 1.5, '0.4', '1.5px'], name);
        press(row(words).children[1]);
        assert.deepEqual([part(name).hidden, spots().filter((_, other) => other !== i)], [true, homes.filter((_, other) => other !== i)], name);
        press(backButton());
        assert.deepEqual([part(name).hidden, spots()], [false, homes], name);
    }
    for (const [first, words, from, to] of [['Menu button', 'Screen buttons', 0, 3], ['Ping', 'FPS and ping', 3, 5]]) {
        press(row(first).children[0]);
        choose('Whole row');
        assert.deepEqual([title(), label(), card().querySelector('p').hidden], [words, `${words} 100%`, false]);
        drag(part(Object.keys(names)[from]), -1700, 400, { altKey: true });
        for (const [i, [x, y]] of spots().entries()) {
            const [dx, dy] = i >= from && i < to ? [-1700, 400] : [0, 0];
            assert.ok(Math.abs(x - homes[i][0] - dx) <= 0.5 && Math.abs(y - homes[i][1] - dy) <= 0.5, `${words}: ${i}`);
        }
        press(backButton());
        assert.deepEqual(spots(), homes);
    }
    // the buttons' colours, for all of the row at once
    press(row('Full screen button').children[0]);
    choose('Whole row');
    const look = (name, ...colours) => colours.map((colour) => part(name).style[`--kasp-hud-${colour}`]);
    assert.deepEqual(look('pause', 'text', 'icon', 'ground'), ['#ffffff', '#ffffff', '#2c314380']);
    setOn(tint('icon'), '#ff4fd8', 'input', 'change');
    press(bar('Save'));
    const colours = { icon: '#ff4fd8' };
    assert.deepEqual(saved(), { fullscreen: { colours }, pause: { colours }, table: { colours } });
    assert.deepEqual(look('table', 'icon'), ['#ff4fd8']);
    assert.deepEqual(failures, []);
});

test('the name, the XP bar and the XP numbers take their colours, see-through too', () => {
    press(icon());
    const look = (name, ...colours) => colours.map((colour) => part(name).style[`--kasp-hud-${colour}`]);
    assert.deepEqual([look('name', 'text'), look('xpBar', 'fill', 'rest'), look('xpText', 'text', 'next', 'icon')], [['#ffffff'], ['#76ff33', '#76ff3380'], ['#76ff33cc', '#76ff337a', '#76ff33cc']]);
    press(row('XP numbers').children[0]);
    setOn(tint('icon'), '#ff4fd8', 'input', 'change');
    setOn(solidOf('icon'), 100, 'input', 'change');
    press(row('Your name').children[0]);
    setOn(tint('text'), '#00ffff', 'input', 'change');
    assert.deepEqual([look('name', 'text'), look('xpText', 'text', 'next', 'icon')], [['#00ffff'], ['#76ff33cc', '#76ff337a', '#ff4fd8']]);
    press(bar('Save'));
    assert.deepEqual(saved(), { name: { colours: { text: '#00ffff' } }, xpText: { colours: { icon: '#ff4fd8' } } });
    // the game's own again is no change
    press(backButton());
    press(row('XP numbers').children[0]);
    setOn(tint('icon'), '#76ff33', 'input', 'change');
    setOn(solidOf('icon'), 80, 'input', 'change');
    press(bar('Save'));
    assert.equal(store.has('kasp_hud'), false);
    assert.deepEqual(failures, []);
});

test('the effects and the two bars round the tank: each changed alone, or all of them as one row', () => {
    press(icon());
    const names = { effects: 'Active effects', health: 'Health bar', reload: 'Reload bar' };
    const homes = [[907, 967, 106, 32], [809, 1004, 302, 8], [809, 1013, 302, 8]];
    const spots = () => Object.keys(names).map(spot);
    assert.deepEqual(spots(), homes);
    // three samples, the last one harmful
    assert.deepEqual(part('effects').children.map((one) => one.names.has('kasp-hud-harm')), [false, false, true]);
    for (const [i, [name, words]] of Object.entries(names).entries()) {
        press(row(words).children[0]);
        assert.equal(title(), words);
        assert.match(card().querySelector('p').textContent, /centred layout .*follow(s)? your tank: (its|their) size works? there, (its|their) place does not/);
        assert.equal(/grows to the right/.test(card().querySelector('p').textContent), name === 'effects');
        // Size, Solid, X, Y, and the colours (the effects have what is behind them too) with how solid each is
        assert.equal(all(card(), 'input').length, name === 'effects' ? 10 : 8, name);
        for (const [n, value] of [[2, homes[i][0] + 40], [3, homes[i][1] - 300]]) set(n, value, 'change');
        assert.deepEqual(spot(name).slice(0, 2), [homes[i][0] + 40, homes[i][1] - 300], name);
        set(0, 150, 'input', 'change');
        set(1, 40, 'input', 'change');
        assert.deepEqual([spot(name)[2], part(name).style.opacity], [homes[i][2] * 1.5, '0.4'], name);
        press(row(words).children[1]);
        assert.deepEqual([part(name).hidden, spots().filter((_, other) => other !== i)], [true, homes.filter((_, other) => other !== i)], name);
        press(backButton());
        assert.deepEqual([part(name).hidden, spots()], [false, homes], name);
    }
    choose('Whole row');
    assert.deepEqual([title(), label()], ['Your tank', 'Your tank 100%']);
    assert.match(card().querySelector('p').textContent, /these three follow your tank/);
    drag(part('health'), 0, -500, { altKey: true });
    assert.deepEqual(spots(), homes.map(([x, y, w, h]) => [x, y - 500, w, h]));
    press(backButton());
    assert.deepEqual([spots(), closeButton().textContent], [homes, 'Close']);
    // the two bars have the same two colours, so the row changes both bars and leaves the effects
    const look = () => ['health', 'reload'].map((name) => ['fill', 'rest'].map((colour) => part(name).style[`--kasp-hud-${colour}`]));
    const rings = () => ['ring', 'harm', 'ground'].map((colour) => part('effects').style[`--kasp-hud-${colour}`]);
    assert.deepEqual([look(), rings()], [[['#33bbff', '#303030'], ['#ffff00', '#303030']], ['#ffffff', '#ff3350', '#1a1a1a']]);
    const boxes = all(card().querySelector('.kasp-hud-colours'), '.kasp-hud-colour');
    assert.deepEqual(boxes.map((one) => one.children[0].children[1].textContent), ['Bar', 'Empty part']);
    const [empty] = all(boxes[1], 'input');
    empty.value = '#2b1052';
    for (const kind of ['input', 'change']) send(empty, kind);
    assert.deepEqual([look(), rings()], [[['#33bbff', '#2b1052'], ['#ffff00', '#2b1052']], ['#ffffff', '#ff3350', '#1a1a1a']]);
    // a ring alone, see-through too
    press(row('Active effects').children[0]);
    const [, , harm, solid] = all(card().querySelector('.kasp-hud-colours'), 'input');
    harm.value = '#00ff00';
    for (const kind of ['input', 'change']) send(harm, kind);
    solid.value = '25';
    for (const kind of ['input', 'change']) send(solid, kind);
    assert.deepEqual(rings(), ['#ffffff', '#00ff0040', '#1a1a1a']);
    press(bar('Save'));
    assert.deepEqual(saved(), { effects: { colours: { harm: '#00ff0040' } }, health: { colours: { rest: '#2b1052' } }, reload: { colours: { rest: '#2b1052' } } });
    assert.deepEqual(failures, []);
});

test("the score's grounds and the clock's text take a colour each, see-through too, and nothing beside them changes", () => {
    press(icon());
    const names = { scoreBlue: ['Blue score', 'ground', '#1a1a1a80'], barBlue: ['Blue bar', 'ground', '#1a1a1a80'], clock: ['Clock', 'text', '#ffffff'], barRed: ['Red bar', 'ground', '#1a1a1a80'], scoreRed: ['Red score', 'ground', '#1a1a1a80'] };
    const seen = () => Object.entries(names).map(([name, [, colour]]) => part(name).style[`--kasp-hud-${colour}`]);
    const homes = Object.values(names).map(([, , game]) => game);
    assert.deepEqual(seen(), homes);
    for (const [i, [name, [words, colour]]] of Object.entries(names).entries()) {
        press(row(words).children[0]);
        const [pick, solid] = all(card().querySelector('.kasp-hud-colours'), 'input');
        assert.deepEqual([pick.value, solid.value], i === 2 ? ['#ffffff', '100'] : ['#1a1a1a', '50'], name);
        pick.value = '#ff4fd8';
        for (const kind of ['input', 'change']) send(pick, kind);
        solid.value = '25';
        for (const kind of ['input', 'change']) send(solid, kind);
        assert.deepEqual(seen(), homes.map((game, other) => (other === i ? '#ff4fd840' : game)), name);
        press(bar('Save'));
        assert.deepEqual(saved(), { [name]: { colours: { [colour]: '#ff4fd840' } } });
        press(backButton());
        assert.deepEqual(seen(), homes, name);
    }
    // the whole row: one background for the four that have one (the text is the clock's alone, so it is on its own card)
    press(row('Clock').children[0]);
    choose('Whole row');
    const boxes = all(card().querySelector('.kasp-hud-colours'), '.kasp-hud-colour');
    const words = boxes.map((one) => one.children[0].children[1].textContent);
    assert.deepEqual(words, ['Background']);
    const [ground] = all(boxes[0], 'input');
    ground.value = '#003a7a';
    for (const kind of ['input', 'change']) send(ground, kind);
    assert.deepEqual(seen(), homes.map((game, i) => (i === 2 ? game : '#003a7a80')));
    assert.deepEqual(failures, []);
});

test('the kill log: sample lines on the side it hangs on, moved, sized, faded and off as every part', () => {
    press(icon());
    const home = [1344, 216, 537.6, 232];
    assert.deepEqual([spot('log'), part('log').dataset.at, part('log').children.length], [home, 'top-right', 7]);
    // (made-up names, never a player's)
    for (const line of part('log').children) assert.match(line.children.map((one) => one.textContent).join('|'), /^(Blue|Red) player\|\|(Blue|Red) player$/);
    drag(part('log'), 0, 0);
    assert.deepEqual([title(), spot('log'), closeButton().textContent], ['Kill log', home, 'Close']);
    assert.match(card().querySelector('p').textContent, /start at the left when you put it on the left/);
    // Size, Solid, X, Y, and the colour of its weapon signs with how solid that is
    assert.equal(all(card(), 'input').length, 6);
    for (const [dx, at] of [[-560, 'top'], [-1300, 'top-left'], [0, 'top-right']]) {
        drag(part('log'), dx, 0, { altKey: true });
        assert.deepEqual([part('log').dataset.at, Math.abs(spot('log')[0] - home[0] - dx) <= 0.5], [at, true], at);
        if (dx !== 0) press(backButton());
    }
    assert.equal(closeButton().textContent, 'Close');
    set(0, 50, 'input', 'change');
    set(1, 40, 'input', 'change');
    assert.deepEqual([spot('log')[3], part('log').style.opacity], [116, '0.4']);
    press(row('Kill log').children[1]);
    assert.equal(part('log').hidden, true);
    press(bar('Save'));
    assert.deepEqual([saved().log.solid, saved().log.off, saved().log.place.size], [40, true, 50]);
    // a low window and bigger parts have room for fewer lines
    press(closeButton());
    store.clear();
    store.set('17_settings.battle..battle_ui_scale', '100');
    press(icon());
    assert.deepEqual(spot('log'), [1344, 216, 537.6, 295.5]);
    assert.deepEqual(failures, []);
});

test('each part has a box for every colour the battle draws, with its words, in its own place', () => {
    press(icon());
    const supply = [['Countdown', 'Picture', 'Background'], ['Key sign', 'Box', 'Letter'], ['Number', 'Colour']];
    const device = [['Picture', 'Background']];
    const wanted = {
        Rank: [[]], 'Your name': [['Text']], 'XP bar': [['Bar', 'Empty part']], 'XP numbers': [['Text', 'Next rank', 'Picture']],
        'Full screen button': [['Text', 'Picture', 'Background']], 'Menu button': [['Text', 'Picture', 'Background']], 'Battle table button': [['Text', 'Picture', 'Background']], FPS: [[]], Ping: [[]],
        'Chat box': [['Background']], 'Battle messages': [['Background']], 'Chat messages': [['Text', 'Game messages']], 'Battle fund': [['Text', 'Background']], 'Magnum angle and power': [['Angle', 'Power', 'Empty part', 'Text']], 'Lock mark': [['Mark', 'Ring', 'Empty part']], 'Target warning': [['Picture', 'Background']], 'Self-destruct stripes': [['Stripes', 'Shade']], Radar: [[]], 'Kill log': [['Weapon signs']], Clock: [['Text']], 'Blue score': [['Background']], 'Red bar': [['Background']], 'Health bar': [['Bar', 'Empty part']], 'Reload bar': [['Bar', 'Empty part']], 'Active effects': [['Ring', 'Harmful ring', 'Background']], 'Repair kit': supply, Mine: supply, 'Gold box': supply, Grenade: supply,
        'Nuclear charge': [['Countdown', 'Ring', 'Picture', 'Background'], ['Number', 'Colour']], 'Turret device': device, 'Hull device': device,
        'Emoji button': [['Countdown', 'Picture', 'Background'], ['Key sign', 'Box', 'Letter']], Overdrive: [['Ring', 'Empty part', 'Percent', 'Background'], ['Key sign', 'Box', 'Letter']],
    };
    const words = (from) => all(from, '.kasp-hud-colour').map((one) => one.children[0].children[1].textContent);
    for (const [name, [own, ...blocks]] of Object.entries(wanted)) {
        press(row(name).children[0]);
        assert.equal(card().querySelector('b').textContent, name);
        assert.deepEqual(words(card().children.find((one) => one.matches('.kasp-hud-colours'))), own, name);
        assert.deepEqual(all(card(), '.kasp-hud-block').map((one) => [one.querySelector('b').textContent, ...words(one)]), blocks, name);
        // a colour is its box and how solid it is; a block has a size and, first in its list here, its name
        assert.equal(all(card(), 'input').length, 4 + 2 * own.length + blocks.reduce((sum, block) => sum + 1 + 2 * (block.length - 1), 0), name);
    }
    for (const name of ['supply', 'nuclear', 'grenade', 'emoji']) assert.equal(part(name).querySelector('.kasp-hud-wait').textContent, '12', name);
    assert.deepEqual(failures, []);
});

test('the key sign and the number are sized, coloured and turned off on the card, each pull is one Undo', () => {
    press(icon());
    press(row('Mine').children[0]);
    const mine = part('mine');
    const [key, count] = all(card(), '.kasp-hud-block');
    const [turn, turnCount] = [key, count].map((block) => block.querySelector('.kasp-hud-switch'));
    const rest = key.querySelector('.kasp-hud-rest');
    const looks = () => [mine.style['--kasp-hud-key-size'], mine.style['--kasp-hud-count-size'], mine.names.has('kasp-hud-no-key'), mine.names.has('kasp-hud-no-count')];
    const colours = () => ['wait', 'key', 'letter', 'count'].map((name) => mine.style[`--kasp-hud-${name}`]);
    const frame = () => veil().querySelector('.kasp-hud-frame').style;
    assert.deepEqual([4, 5].map((place) => box(place).value), ['100', '100']);
    assert.deepEqual(looks(), ['1', '1', false, false]);
    assert.deepEqual(colours(), ['#bfd5ff', '#ffffff', '#000000', '#ffffff']);
    const home = spot('mine');
    const top = Number.parseFloat(frame().top);

    for (const value of [120, 170, 200]) set(4, value, 'input');
    send(box(4), 'change');
    assert.equal(Number.parseFloat(frame().top), top - 24);
    set(5, 50, 'input', 'change');
    assert.deepEqual(looks(), ['2', '0.5', false, false]);
    assert.deepEqual(spot('mine'), home);
    Object.entries({ wait: '#111111', key: '#222222', letter: '#333333', count: '#444444' }).forEach(([name, colour]) => setOn(tint(name), colour, 'input', 'change'));
    assert.deepEqual(colours(), ['#111111', '#222222', '#333333', '#444444']);

    assert.deepEqual([turn.attributes.get('aria-checked'), rest.inert], ['true', false]);
    press(turn);
    press(turnCount);
    assert.deepEqual([turn.attributes.get('aria-checked'), rest.inert], ['false', true]);
    assert.deepEqual(looks(), ['2', '0.5', true, true]);
    assert.equal(Number.parseFloat(frame().height), 44);
    press(turnCount);
    press(bar('Save'));
    const made = { signs: { key: { size: 200, off: true }, count: { size: 50 } }, colours: { wait: '#111111', key: '#222222', letter: '#333333', count: '#444444' } };
    assert.deepEqual(JSON.parse(store.get('kasp_hud')).parts, { mine: made });

    // another button has its own: nothing of this one is left on the card
    press(row('Repair kit').children[0]);
    assert.deepEqual([4, 5].map((place) => box(place).value), ['100', '100']);
    assert.equal(rest.inert, false);
    press(row('Mine').children[0]);
    assert.deepEqual([box(4).value, rest.inert], ['200', true]);

    for (let i = 0; i < 3; i++) press(bar('Undo'));
    assert.deepEqual(looks(), ['2', '0.5', false, false]);
    for (let i = 0; i < 4; i++) press(bar('Undo'));
    assert.deepEqual(colours(), ['#bfd5ff', '#ffffff', '#000000', '#ffffff']);
    press(bar('Undo'));
    assert.deepEqual(looks(), ['2', '1', false, false]);
    press(bar('Undo'));
    assert.deepEqual([looks(), bar('Undo').disabled], [['1', '1', false, false], true]);
    // pulled back to the game's own: no change
    set(4, 150, 'input');
    set(4, 100, 'input', 'change');
    setOn(tint('key'), '#ff4fd8', 'input', 'change');
    setOn(tint('key'), '#ffffff', 'input', 'change');
    press(bar('Save'));
    assert.equal(store.has('kasp_hud'), false);
    assert.deepEqual(failures, []);
});

test('every colour can be made see-through beside its box, one pull is one Undo, and the game\'s own is no change', () => {
    press(icon());
    press(row('Mine').children[0]);
    const mine = part('mine');
    const look = (name) => mine.style[`--kasp-hud-${name}`];
    // the game's own background is half see-through already
    assert.deepEqual([tint('ground').value, solidOf('ground').value, tint('icon').value, solidOf('icon').value], ['#1a1a1a', '50', '#36b24a', '100']);
    for (const value of [90, 60, 0]) setOn(solidOf('icon'), value, 'input');
    send(solidOf('icon'), 'change');
    assert.deepEqual([look('icon'), solidOf('icon').value, tint('icon').value], ['#36b24a00', '0', '#36b24a']);
    // another colour stays as solid as it was, also the game's own
    setOn(tint('icon'), '#ff4fd8', 'input', 'change');
    setOn(tint('ground'), '#0000ff', 'input', 'change');
    assert.deepEqual([look('icon'), look('ground')], ['#ff4fd800', '#0000ff80']);
    setOn(solidOf('icon'), 100, 'input', 'change');
    press(bar('Save'));
    assert.deepEqual(JSON.parse(store.get('kasp_hud')).parts, { mine: { colours: { icon: '#ff4fd8', ground: '#0000ff80' } } });
    for (let i = 0; i < 3; i++) press(bar('Undo'));
    assert.deepEqual([look('icon'), look('ground')], ['#36b24a00', '#1a1a1a80']);
    press(bar('Undo'));
    assert.deepEqual([look('icon'), bar('Undo').disabled], ['#36b24a', true]);
    // pulled away and back, on a whole colour and on a see-through one
    for (const [name, game] of [['icon', 100], ['ground', 50]]) for (const value of [20, game]) setOn(solidOf(name), value, 'input', 'change');
    press(bar('Save'));
    assert.equal(store.has('kasp_hud'), false);
    assert.deepEqual(failures, []);
});

test("the overdrive's ring has two colours, and one never touches the other", () => {
    press(icon());
    press(row('Overdrive').children[0]);
    const look = () => ['ring', 'rest'].map((name) => part('overdrive').style[`--kasp-hud-${name}`]);
    assert.deepEqual(look(), ['#ffee00', '#80770080']);
    setOn(tint('ring'), '#ff4fd8', 'input', 'change');
    assert.deepEqual(look(), ['#ff4fd8', '#80770080']);
    setOn(tint('rest'), '#0000ff', 'input', 'change');
    assert.deepEqual(look(), ['#ff4fd8', '#0000ff80']);
    assert.deepEqual(failures, []);
});

test('a sign that grows at the window\'s edge pushes its button in, and gives the place back in the same pull', () => {
    press(icon());
    press(row('Mine').children[0]);
    for (let i = 0; i < 6; i++) key('ArrowDown', { shiftKey: true });
    const low = spot('mine')[1];
    send(box(5), 'pointerdown');
    set(5, 200, 'input');
    assert.equal(spot('mine')[1], low - 20);
    set(5, 100, 'input', 'change');
    assert.equal(spot('mine')[1], low);
    assert.deepEqual(failures, []);
});

test('Back to the game puts the signs back too, and any other change keeps them', () => {
    const signs = { key: { off: true } };
    store.set('kasp_hud', JSON.stringify({ v: 1, parts: { mine: { signs } } }));
    press(icon());
    drag(part('mine'), 0, 0);
    set(1, 40, 'input', 'change');
    press(bar('Save'));
    assert.deepEqual(JSON.parse(store.get('kasp_hud')).parts.mine, { solid: 40, signs });
    press(backButton());
    press(bar('Save'));
    assert.equal(store.has('kasp_hud'), false);
    assert.deepEqual(failures, []);
});

test('the card stays in place while its slider is held, and goes beside the part after a drag', () => {
    press(icon());
    drag(part('radar'), 0, 0);
    const at = () => [card().offsetLeft, card().offsetTop];
    assert.deepEqual(at(), [198, 326]);
    set(0, 105, 'input', 'change');
    assert.deepEqual(at(), [198, 326]);
    // (its left edge is over the card's, but it ends above it)
    set(0, 160, 'input');
    assert.deepEqual(at(), [198, 326], 'it moved under the mouse');
    send(box(0), 'change');
    assert.deepEqual(at(), [288, 326]);
    // a pull past the edge and back gives the place back; one that ends where it began does not undo what came after it
    set(0, 100, 'input', 'change');
    const home = spot('radar');
    send(part('radar'), 'pointerdown', { clientX: 0, clientY: 0 });
    send(veil().querySelector('.kasp-hud-field'), 'pointermove', { clientX: 0, clientY: 830, altKey: true });
    send(veil().querySelector('.kasp-hud-field'), 'pointerup');
    const low = spot('radar');
    assert.notDeepEqual(low, home);
    send(box(0), 'pointerdown');
    set(0, 200, 'input');
    set(0, 100, 'input');
    assert.deepEqual(spot('radar'), low);
    drag(part('radar'), 400, -300, { altKey: true });
    const moved = spot('radar');
    send(box(0), 'pointerdown');
    set(0, 101, 'input', 'change');
    assert.ok(Math.abs(spot('radar')[0] - moved[0]) < 3, 'the slider undid the drag');
    assert.deepEqual(failures, []);
});

test('a drag, a pull of a slider, a run of the wheel and Reset all are one Undo each', () => {
    press(icon());
    assert.deepEqual(['Undo', 'Redo', 'Reset all'].map((words) => bar(words).disabled), [true, true, true]);
    send(part('radar'), 'pointerdown', { clientX: 0, clientY: 0 });
    for (const x of [50, 100, 300]) send(veil().querySelector('.kasp-hud-field'), 'pointermove', { clientX: x, clientY: 200, altKey: true });
    send(veil().querySelector('.kasp-hud-field'), 'pointerup');
    for (const value of [110, 120, 150]) set(0, value, 'input');
    send(box(0), 'change');
    for (const ms of [0, 100, 200]) send(part('radar'), 'wheel', { deltaY: 100, timeStamp: 1e6 + ms });
    send(part('radar'), 'wheel', { deltaY: 100, timeStamp: 1e6 + 5000 });
    key('ArrowRight');
    key('ArrowRight', { repeat: true });
    const sizes = [];
    for (let i = 0; i < 5; i++) {
        sizes.push(box(0).value, spot('radar')[0]);
        press(bar('Undo'));
    }
    assert.deepEqual(sizes.filter((_, i) => i % 2 === 0), ['130', '130', '135', '150', '100']);
    assert.equal(sizes[1] - sizes[3], 2, 'an arrow held down is two steps');
    assert.deepEqual(spot('radar'), [24, 100, 150, 150]);
    assert.equal(bar('Undo').disabled, true);
    // the keys, on a Russian keyboard too
    key('y', { ctrlKey: true });
    key('Z', { ctrlKey: true, shiftKey: true });
    assert.equal(box(0).value, '150');
    key('\u044f', { ctrlKey: true, code: 'KeyZ' });
    assert.equal(box(0).value, '100');
    drag(gold(), -400, -400);
    press(bar('Reset all'));
    assert.deepEqual(spot('radar'), [24, 100, 150, 150]);
    assert.equal(bar('Reset all').disabled, true);
    press(bar('Undo'));
    assert.equal(spot('radar')[0], 324);
    assert.deepEqual(failures, []);
});

// the card's two buttons, and what they say is picked
const choose = (words) => press(all(card(), '.kasp-hud-two')[0].children.find((one) => one.textContent === words));
const title = () => card().querySelector('b').textContent;
const label = () => veil().querySelector('.kasp-hud-frame').children[0].textContent;
const SUPPLY_ROW = ['repair', 'armour', 'damage', 'speed', 'mine', 'gold'];
const lefts = () => SUPPLY_ROW.map((name) => spot(name)[0]);
const saved = () => JSON.parse(store.get('kasp_hud') ?? '{"parts":{}}').parts;

test('Whole row takes all the buttons of a row along, by any of them; This one and another part end it', () => {
    press(icon());
    press(row('Mine').children[0]);
    const two = all(card(), '.kasp-hud-two')[0];
    const checked = () => two.children.map((one) => one.attributes.get('aria-checked'));
    assert.deepEqual([two.hidden, two.children.map((one) => one.textContent), checked(), title()], [false, ['This one', 'Whole row'], ['true', 'false'], 'Mine']);
    choose('Whole row');
    assert.deepEqual([checked(), title(), label()], [['false', 'true'], 'Supplies', 'Supplies 100%']);
    assert.deepEqual([box(2).value, box(3).value], ['1556', '948']);
    const frame = () => ['left', 'top', 'width', 'height'].map((side) => Math.round(Number.parseFloat(veil().querySelector('.kasp-hud-frame').style[side])));
    assert.deepEqual(frame(), [1556, 948, 294, 98]);
    assert.ok(SUPPLY_ROW.every((name) => part(name).names.has('kasp-hud-picked') && row({ repair: 'Repair kit', armour: 'Double armour', damage: 'Double damage', speed: 'Speed boost', mine: 'Mine', gold: 'Gold box' }[name]).names.has('kasp-hud-on')));

    // dragged by another of them, moved by the arrows, sized by the wheel over a third: one Undo each
    drag(part('repair'), -200, -300, { altKey: true });
    assert.deepEqual([lefts(), title()], [[1356, 1406, 1456, 1506, 1556, 1606], 'Supplies']);
    key('ArrowLeft', { shiftKey: true });
    assert.deepEqual(lefts(), [1346, 1396, 1446, 1496, 1546, 1596]);
    for (const ms of [0, 100]) send(part('speed'), 'wheel', { deltaY: -100, timeStamp: 3e6 + ms });
    assert.deepEqual([label(), box(0).value, spot('gold')[2]], ['Supplies 110%', '110', 48.4]);
    // up and down again in one run: exactly where it was
    for (const ms of [200, 300]) send(part('speed'), 'wheel', { deltaY: 100, timeStamp: 3e6 + ms });
    assert.deepEqual(lefts(), [1346, 1396, 1446, 1496, 1546, 1596]);
    // the wheel over a part that is not of it does nothing
    send(part('radar'), 'wheel', { deltaY: -100, timeStamp: 5e6 });
    assert.equal(label(), 'Supplies 100%');
    set(2, 1000, 'change');
    assert.deepEqual(lefts(), [1000, 1050, 1100, 1150, 1200, 1250]);
    for (let i = 0; i < 4; i++) press(bar('Undo'));
    assert.deepEqual([lefts(), bar('Undo').disabled], [[1556, 1606, 1656, 1706, 1756, 1806], true]);

    choose('This one');
    // (the one last clicked)
    assert.deepEqual([title(), label()], ['Repair kit', 'Repair kit 100%']);
    drag(part('mine'), 0, -100);
    assert.deepEqual([title(), spot('gold')[1]], ['Mine', 978]);
    choose('Whole row');
    drag(part('radar'), 0, 0);
    assert.deepEqual([title(), two.hidden], ['Radar', true]);
    drag(part('mine'), 0, 0);
    assert.equal(title(), 'Mine');
    assert.deepEqual(failures, []);
});

test('a dragged row snaps as one, never to its own buttons, and its corner sizes the gaps too', () => {
    press(icon());
    press(row('Mine').children[0]);
    choose('Whole row');
    const line = body.querySelector('.kasp-hud-line-x');
    // 813 to 1107: its middle is the window's
    drag(part('armour'), -742, -300);
    assert.deepEqual(lefts(), [813, 863, 913, 963, 1013, 1063]);
    send(part('armour'), 'pointerdown', { clientX: 0, clientY: 0 });
    send(veil().querySelector('.kasp-hud-field'), 'pointermove', { clientX: 67, clientY: 0 });
    assert.deepEqual([lefts()[0], line.hidden], [880, true]);
    send(veil().querySelector('.kasp-hud-field'), 'pointerup');
    drag(grip('se'), 294, 98);
    assert.deepEqual([label(), lefts()], ['Supplies 200%', [880, 980, 1080, 1180, 1280, 1380]]);
    assert.deepEqual(failures, []);
});

test('on a whole row every control goes on each button that has it, one Undo each, and Back puts them all back', () => {
    press(icon());
    press(row('Nuclear charge').children[0]);
    choose('Whole row');
    assert.equal(title(), 'Left buttons');
    const shown = () => [all(card(), '.kasp-hud-colour').map((one) => one.dataset.colour).sort(), all(card(), '.kasp-hud-block').map((one) => one.querySelector('b').textContent)];
    // the ring is the nuclear charge's alone: it stays on that one's card
    assert.deepEqual(shown(), [['count', 'ground', 'icon', 'key', 'letter', 'wait'], ['Key sign', 'Number']]);
    assert.match(all(card(), 'p')[0].textContent, /leaves an empty place/);

    set(1, 40, 'input', 'change');
    setOn(tint('ground'), '#0000ff', 'input', 'change');
    setOn(tint('key'), '#ff0000', 'input', 'change');
    set(4, 150, 'input', 'change');
    press(all(card(), '.kasp-hud-block')[1].querySelector('.kasp-hud-switch'));
    press(bar('Save'));
    const same = { solid: 40, colours: { ground: '#0000ff80' } };
    const key = { colours: { ...same.colours, key: '#ff0000' } };
    assert.deepEqual(saved(), {
        nuclear: { ...same, signs: { count: { off: true } } }, grenade: { ...same, ...key, signs: { key: { size: 150 }, count: { off: true } } },
        turret: same, hull: same, emoji: { ...same, ...key, signs: { key: { size: 150 } } },
    });
    for (let i = 0; i < 5; i++) press(bar('Undo'));
    assert.equal(bar('Undo').disabled, true);

    // off and on again, all of it; one that was off comes back too
    press(row('Hull device').children[1]);
    assert.equal(card().querySelector('.kasp-hud-switch').attributes.get('aria-checked'), 'true');
    press(card().querySelector('.kasp-hud-switch'));
    assert.deepEqual(['nuclear', 'grenade', 'turret', 'hull', 'emoji'].map((name) => part(name).hidden), [true, true, true, true, true]);
    assert.equal(card().querySelector('.kasp-hud-switch').attributes.get('aria-checked'), 'false');
    press(card().querySelector('.kasp-hud-switch'));
    assert.deepEqual(['nuclear', 'hull', 'overdrive'].map((name) => part(name).hidden), [false, false, false]);
    set(0, 150, 'input', 'change');
    const back = backButton();
    assert.equal(back.disabled, false);
    press(back);
    assert.equal(back.disabled, true);
    press(bar('Save'));
    assert.deepEqual([store.has('kasp_hud'), failures], [false, []]);
});

test("a whole row's see-through slider keeps each button's own colour, and what is a button's own again is no change", () => {
    press(icon());
    press(row('Mine').children[0]);
    choose('Whole row');
    // the first button's, the repair kit's
    assert.deepEqual([tint('icon').value, solidOf('icon').value], ['#bfe500', '100']);
    setOn(solidOf('icon'), 0, 'input', 'change');
    press(bar('Save'));
    assert.deepEqual(SUPPLY_ROW.map((name) => saved()[name].colours.icon), ['#bfe50000', '#eadc9900', '#ff333300', '#ffff0000', '#36b24a00', '#ffbd0000']);
    setOn(solidOf('icon'), 100, 'input', 'change');
    press(bar('Save'));
    assert.equal(store.has('kasp_hud'), false);
    // one colour for all: the mine has it already
    setOn(tint('icon'), '#36b24a', 'input', 'change');
    press(bar('Save'));
    assert.deepEqual(Object.keys(saved()).sort(), ['armour', 'damage', 'gold', 'repair', 'speed']);
    assert.deepEqual(failures, []);
});

test('the list of parts brings a hidden part back, and Esc closes the list first', () => {
    press(icon());
    const list_ = veil().querySelector('.kasp-hud-list');
    assert.equal(list_.hidden, true);
    press(bar('List of parts'));
    assert.equal(list_.hidden, false);
    assert.equal(all(list_, '.kasp-hud-row').length, 39);
    // two groups under one another in each column, so the list is no wider
    assert.deepEqual(list_.children.map((column) => all(column, 'h4').length), [2, 2, 2, 2, 2, 2]);
    const titles = all(list_, 'h4');
    assert.deepEqual(titles.map((one) => (one.children[0] ?? one).textContent), ['Score and time', 'Radar and kill log', 'Rank and XP', 'FPS and ping', 'Screen buttons', 'Your tank', 'Left buttons', 'Round button', 'Supplies', 'Warnings', 'Chat and messages', 'Aiming']);
    // the title of a row picks all of it; the overdrive is no button of the left one
    for (const [i, words] of [[0, 'Score and time'], [2, 'Rank and XP'], [3, 'FPS and ping'], [4, 'Screen buttons'], [5, 'Your tank'], [6, 'Left buttons'], [8, 'Supplies']]) {
        press(titles[i].children[0]);
        assert.deepEqual([title(), titles.map((one) => one.children[0]?.names.has('kasp-hud-on') ?? false), row('Overdrive').names.has('kasp-hud-on')], [words, titles.map((_, n) => n === i), false]);
    }
    press(row('Gold box').children[0]);
    assert.deepEqual([title(), titles[8].children[0].names.has('kasp-hud-on')], ['Gold box', false]);
    const [name, eye] = row('Mine').children;
    press(eye);
    assert.ok(row('Mine').names.has('kasp-hud-gone'));
    assert.equal(part('mine').hidden, true);
    press(name);
    assert.equal(card().querySelector('b').textContent, 'Mine');
    assert.ok(row('Mine').names.has('kasp-hud-on'));
    press(eye);
    assert.equal(part('mine').hidden, false);
    key('Escape');
    assert.equal(list_.hidden, true);
    assert.ok(veil() !== null);
    press(bar('List of parts'));
    drag(part('radar'), 0, 0);
    assert.equal(list_.hidden, true, 'a press on the photo left the list open');
    key('Escape');
    assert.equal(veil(), null);
    assert.deepEqual(failures, []);
});

test('Team colours: one colour for each side on every drawing that shows it, kept, undone and put back as every change', () => {
    press(icon());
    const teams = veil().querySelector('.kasp-hud-teams');
    const field = veil().querySelector('.kasp-hud-field');
    const seen = () => ['allies', 'enemies'].map((side) => field.style[`--kasp-hud-${side}`]);
    const game = ['#33bbff', '#ff6666'];
    const [allies, enemies] = all(teams, 'input');
    const back = all(teams, '.kasp-hud-small')[0];
    assert.deepEqual([seen(), allies.value, enemies.value, back.disabled, teams.hidden], [game, ...game, true, true]);
    press(tab('Team colours'));
    assert.deepEqual([teams.hidden, openTabs()], [false, ['Team colours']]);
    // a pull through many colours is one Undo
    setOn(allies, '#40e0d0', 'input');
    setOn(allies, '#40e0d1', 'input', 'change');
    assert.deepEqual([seen(), back.disabled], [['#40e0d1', '#ff6666'], false]);
    press(bar('Undo'));
    assert.deepEqual([seen(), allies.value], [game, '#33bbff']);
    press(bar('Redo'));
    setOn(enemies, '#ff00c8', 'input', 'change');
    press(bar('Save'));
    assert.deepEqual(saved(), { teams: { colours: { allies: '#40e0d1', enemies: '#ff00c8' } } });
    // (it is a tab: Save leaves it open)
    assert.equal(teams.hidden, false);
    press(closeButton());
    press(icon());
    const again = all(veil().querySelector('.kasp-hud-teams'), 'input').map((input) => input.value);
    assert.deepEqual([again, veil().querySelector('.kasp-hud-field').style['--kasp-hud-enemies']], [['#40e0d1', '#ff00c8'], '#ff00c8']);
    // the game's own colour is no change, and Back puts both back
    const [ours, theirs] = all(veil().querySelector('.kasp-hud-teams'), 'input');
    setOn(ours, '#33bbff', 'input', 'change');
    press(bar('Save'));
    assert.deepEqual(saved(), { teams: { colours: { enemies: '#ff00c8' } } });
    press(all(veil().querySelector('.kasp-hud-teams'), '.kasp-hud-small')[0]);
    assert.equal(theirs.value, '#ff6666');
    press(bar('Save'));
    assert.equal(store.has('kasp_hud'), false);
    assert.deepEqual(failures, []);
});

test('behind the parts the photo shows what else has the team colours: signs over the map and names over tanks, in the colours of now', () => {
    press(icon());
    const field = veil().querySelector('.kasp-hud-field');
    const scene = field.querySelector('.kasp-hud-scene');
    // under every part, and nothing of it is read out or pressed
    assert.deepEqual([field.firstElementChild === scene, scene.attributes.get('aria-hidden')], [true, 'true']);
    const has = (selector, side) => all(scene, selector).filter((one) => one.matches(side) || one.closest(side) !== null);
    for (const side of ['.kasp-hud-blue', '.kasp-hud-red']) {
        assert.deepEqual(has('.kasp-hud-sign', side).map((sign) => sign.style['--kasp-hud-cell'] ?? sign.textContent), ['0', '1', '2', side === '.kasp-hud-blue' ? 'A' : 'B']);
        assert.equal(has('.kasp-hud-who', side).length, 1);
    }
    // (the chat is a part)
    assert.deepEqual([scene.children.length, all(scene, '.kasp-hud-chat')], [10, []]);
    // what a white and a dark drawing are drawn in on each side's colour
    const drawn = () => ['allies', 'enemies'].map((side) => ['white', 'dark'].map((own) => field.style[`--kasp-hud-${side}-${own}`]));
    const [WHITE, DARK] = ['#ffffff', '#001926'];
    assert.deepEqual(drawn(), [[WHITE, DARK], [WHITE, DARK]]);
    const [allies, enemies] = all(veil().querySelector('.kasp-hud-teams'), 'input');
    setOn(allies, '#000000', 'input', 'change');
    setOn(enemies, '#ffffff', 'input', 'change');
    assert.deepEqual(drawn(), [[WHITE, WHITE], [DARK, DARK]]);
    press(bar('Undo'));
    assert.deepEqual(drawn(), [[WHITE, WHITE], [WHITE, DARK]]);
    // (left as it was found)
    press(bar('Undo'));
    press(closeButton());
    assert.deepEqual(failures, []);
});

test('the tab of the team colours opens from the card of each part that shows a side, too', () => {
    press(icon());
    const teams = veil().querySelector('.kasp-hud-teams');
    const list_ = veil().querySelector('.kasp-hud-list');
    const way = () => all(card(), '.kasp-hud-small').find((one) => one.textContent === 'Team colours');
    const showing = all(list_, '.kasp-hud-row').map((one) => one.children[0].textContent).filter((words) => {
        press(row(words).children[0]);
        return !way().hidden;
    });
    assert.deepEqual(showing.sort(), ['Battle messages', 'Blue bar', 'Blue score', 'Chat box', 'Chat messages', 'Kill log', 'Radar', 'Red bar', 'Red score']);
    press(row('Clock').children[0]);
    choose('Whole row');
    assert.equal(way().hidden, false);
    press(bar('List of parts'));
    press(way());
    // it has no parts, so nothing is picked and there is nothing to list; the parts that show a side stay clear
    assert.deepEqual([teams.hidden, list_.hidden, bar('List of parts').disabled, card().hidden, rowNames()], [false, true, true, true, []]);
    assert.deepEqual(partNames((one) => !one.names.has('kasp-hud-still')), []);
    assert.deepEqual(partNames((one) => !one.names.has('kasp-hud-faint')).sort(), ['barBlue', 'barRed', 'chat', 'chatBox', 'log', 'news', 'radar', 'scoreBlue', 'scoreRed']);
    assert.equal(veil().querySelector('.kasp-hud-scene').names.has('kasp-hud-faint'), false);
    drag(part('radar'), 100, 100);
    assert.deepEqual([teams.hidden, card().hidden, spot('radar'), closeButton().textContent], [false, true, [24, 100, 150, 150], 'Close']);
    press(tab('Everything'));
    assert.deepEqual([teams.hidden, bar('List of parts').disabled], [true, false]);
    press(tab('Team colours'));
    key('Escape');
    assert.equal(veil(), null);
    assert.deepEqual(failures, []);
});

const TABS = {
    'Score and radar': ['Blue score', 'Blue bar', 'Clock', 'Red bar', 'Red score', 'Radar', 'Kill log'],
    'Top corners': ['Rank', 'Your name', 'XP bar', 'XP numbers', 'Full screen button', 'Menu button', 'Battle table button', 'FPS', 'Ping'],
    'Your tank': ['Active effects', 'Health bar', 'Reload bar'],
    Buttons: ['Nuclear charge', 'Grenade', 'Turret device', 'Hull device', 'Emoji button', 'Overdrive', 'Repair kit', 'Double armour', 'Double damage', 'Speed boost', 'Mine', 'Gold box'],
    'Chat and messages': ['Chat messages', 'Chat box', 'Battle messages', 'Battle fund'],
    'Now and then': ['Magnum angle and power', 'Lock mark', 'Target warning', 'Self-destruct stripes'],
    'Team colours': [],
};
test('each tab has its own parts: only these can be picked, dragged and listed, the others are faint', () => {
    press(icon());
    assert.deepEqual([all(veil(), '.kasp-hud-tab').map((one) => one.textContent), openTabs()], [['Everything', ...Object.keys(TABS)], ['Everything']]);
    assert.deepEqual([everyPart.length, partNames((one) => one.names.has('kasp-hud-still')), partNames((one) => one.names.has('kasp-hud-faint'))], [39, [], ['destroy']]);
    // a part by its words, from the list of all
    const words = new Map(everyPart.map((name) => {
        drag(part(name), 0, 0);
        return [name, title()];
    }));
    assert.deepEqual([...words.values()].sort(), rowNames().sort());
    const homes = new Map(everyPart.map((name) => [name, spot(name)]));
    for (const [open, wanted] of Object.entries(TABS).slice(0, -1)) {
        press(tab(open));
        assert.deepEqual([openTabs(), rowNames()], [[open], wanted]);
        const mine = everyPart.filter((name) => wanted.includes(words.get(name)));
        assert.equal(mine.length, wanted.length, open);
        for (const look of ['kasp-hud-still', 'kasp-hud-faint']) assert.deepEqual(partNames((one) => !one.names.has(look)), mine, `${open} ${look}`);
        assert.equal(veil().querySelector('.kasp-hud-scene').names.has('kasp-hud-faint'), true, open);
        for (const name of everyPart) {
            const here = mine.includes(name);
            drag(part(name), 0, 0);
            assert.deepEqual([card().hidden, here ? title() : null], [!here, here ? words.get(name) : null], `${open} ${name}`);
            if (!here) {
                drag(part(name), 60, 60);
                assert.deepEqual(spot(name), homes.get(name), `${open} ${name}`);
            }
        }
    }
    assert.equal(closeButton().textContent, 'Close');
    assert.deepEqual(failures, []);
});

test('no look is shared by the drawings on the photo and the bar, the list or the card: each would get the other\'s', () => {
    press(icon());
    const looks = (from) => new Set([from, ...all(from, 'div'), ...['b', 'i', 'span', 'p', 'h4', 'label', 'button', 'input', 'img'].flatMap((tag) => all(from, tag))].flatMap((one) => [...one.names]));
    const [field, ...ours] = veil().children;
    assert.deepEqual([field.names.has('kasp-hud-field'), ours.length], [true, 2]);
    press(row('Mine').children[0]);
    const drawn = looks(field);
    assert.ok(drawn.has('kasp-hud-typing') && drawn.has('kasp-hud-sign'));
    assert.deepEqual(ours.flatMap((one) => [...looks(one)]).filter((name) => drawn.has(name)), []);
    assert.deepEqual(failures, []);
});

test('what is picked stays so in a tab that has it too, the list closes with the tab, and the open tab is kept only when the page closes by itself', () => {
    press(icon());
    press(row('Mine').children[0]);
    choose('Whole row');
    press(bar('List of parts'));
    press(tab('Buttons'));
    assert.deepEqual([title(), card().hidden, veil().querySelector('.kasp-hud-list').hidden], ['Supplies', false, true]);
    press(bar('List of parts'));
    assert.equal(all(veil(), '.kasp-hud-title').find((one) => one.textContent === 'Supplies').names.has('kasp-hud-on'), true);
    press(tab('Your tank'));
    assert.deepEqual([card().hidden, veil().querySelector('.kasp-hud-frame').hidden], [true, true]);
    screens['lobby-gone']();
    press(icon());
    assert.deepEqual([openTabs(), rowNames()], [['Your tank'], TABS['Your tank']]);
    press(closeButton());
    press(icon());
    assert.deepEqual([openTabs(), rowNames().length], [['Everything'], 39]);
    assert.deepEqual(failures, []);
});

test('Undo and Redo of what is in another tab open that tab, so the player sees what they did', () => {
    press(icon());
    press(tab('Score and radar'));
    drag(part('radar'), 300, 200, { altKey: true });
    press(tab('Team colours'));
    const [allies] = all(veil().querySelector('.kasp-hud-teams'), 'input');
    setOn(allies, '#40e0d0', 'input', 'change');
    press(tab('Buttons'));
    drag(part('mine'), 0, -100, { altKey: true });
    // its own tab stays, with the part still picked
    press(bar('Undo'));
    assert.deepEqual([openTabs(), title()], [['Buttons'], 'Mine']);
    press(bar('Undo'));
    assert.deepEqual([openTabs(), allies.value, veil().querySelector('.kasp-hud-teams').hidden], [['Team colours'], '#33bbff', false]);
    key('z', { ctrlKey: true });
    assert.deepEqual([openTabs(), spot('radar')], [['Score and radar'], [24, 100, 150, 150]]);
    press(bar('Redo'));
    press(bar('Redo'));
    assert.deepEqual(openTabs(), ['Team colours']);
    press(bar('Redo'));
    assert.deepEqual(openTabs(), ['Buttons']);
    // Everything has all of it; and what changes in many tabs at once leaves one of them open
    press(tab('Everything'));
    for (let i = 0; i < 3; i++) press(bar('Undo'));
    for (let i = 0; i < 3; i++) press(bar('Redo'));
    assert.deepEqual(openTabs(), ['Everything']);
    press(tab('Buttons'));
    press(bar('Reset all'));
    press(bar('Undo'));
    assert.deepEqual([openTabs(), spot('radar')[0]], [['Buttons'], 324]);
    assert.deepEqual(failures, []);
});

test("the chat box and the battle messages: where the game has them, moved, sized, faded, coloured, and only the messages turned off", () => {
    // (what a hand could write in the saved text turns the chat box off no more than the page can)
    store.set('kasp_hud', JSON.stringify({ v: 1, parts: { chatBox: { off: true } } }));
    // (the interface size slider is not for these parts)
    store.set('17_settings.battle..battle_ui_scale', '100');
    press(icon());
    press(tab('Chat and messages'));
    // the messages are as wide as they are, here 10 pixels a letter, one tenth down the window and in its middle
    const homes = { chatBox: [16, 702, 640, 80], news: [705, 108, 510, 78] };
    assert.deepEqual([spot('chatBox'), spot('news'), part('chatBox').hidden, part('news').dataset.at], [homes.chatBox, homes.news, false, 'top']);
    const turn = () => card().querySelector('.kasp-hud-switch');
    for (const [name, words, says, ground, solid] of [['chatBox', 'Chat box', /only while you type/, '#000a0f', '50'], ['news', 'Battle messages', /goes away by itself/, '#1a1a1a', '50']]) {
        press(row(words).children[0]);
        const never = name === 'chatBox';
        assert.deepEqual([title(), turn().hidden, row(words).children[1].hidden], [words, never, never]);
        assert.match(card().querySelector('p').textContent, says);
        assert.deepEqual([tint('ground').value, solidOf('ground').value, all(card(), 'input').length], [ground, solid, 6], name);
        const home = homes[name];
        drag(part(name), 200, 150, { altKey: true });
        assert.ok([200, 150].every((by, i) => Math.abs(spot(name)[i] - home[i] - by) <= 0.5), name);
        set(0, 150, 'input', 'change');
        set(1, 40, 'input', 'change');
        setOn(tint('ground'), '#ff4fd8', 'input', 'change');
        assert.deepEqual([spot(name)[2], part(name).style.opacity, part(name).style['--kasp-hud-px'], part(name).style['--kasp-hud-ground']], [home[2] * 1.5, '0.4', '1.5px', '#ff4fd880'], name);
        press(bar('Save'));
        const { place, ...rest } = saved()[name];
        assert.deepEqual([place.edge, place.size, rest], [true, 150, { solid: 40, colours: { ground: '#ff4fd880' } }], name);
        press(backButton());
        assert.deepEqual([spot(name), part(name).style.opacity], [home, '1'], name);
    }
    // to the right, and to the bottom: the side the messages stand on goes with them
    for (const [spotted, at] of [[2, 'top-right'], [6, 'bottom-left']]) {
        press(all(card(), '.kasp-hud-spots')[0].children[spotted]);
        assert.equal(part('news').dataset.at, at);
    }
    press(turn());
    assert.equal(part('news').hidden, true);
    press(row('Battle messages').children[1]);
    press(backButton());
    press(bar('Save'));
    assert.equal(store.has('kasp_hud'), false);
    assert.deepEqual(failures, []);
});

test("the chat's messages and the battle fund: where the game has them, moved, sized, faded, coloured and turned off", () => {
    press(icon());
    press(tab('Chat and messages'));
    const lines = part('chat').children.map((line) => [line.matches('.kasp-hud-blue'), line.matches('.kasp-hud-red'), ...(line.children.length === 0 ? [line.textContent] : line.children.map((words) => words.textContent))]);
    assert.deepEqual(lines, [
        [false, true, 'Enemy player: ', 'nice shot'],
        [true, false, 'Ally player: ', 'thanks!'],
        [false, false, 'A message from the game itself'],
        [false, true, 'Enemy player: ', 'that was close'],
        [true, false, 'Ally player: ', 'who takes the flag?'],
        [true, false, 'Ally player: cover me, I have the ball'],
        [true, false, 'Ally player: ', '\u{1F600}'],
        [false, true, 'Enemy player: ', 'good game'],
    ]);
    assert.deepEqual([part('chat').children[2].names.has('kasp-hud-system'), part('fund').children.map((one) => one.textContent)], [true, ['', ':', '', '25 000']]);
    const homes = { chat: [18, 518, 480, 184], fund: [1738, 898, 112, 28] };
    for (const [name, words, says, first, game, second, theirs] of [
        ['chat', 'Chat messages', /newest line is at the bottom/, 'text', '#ffffff', 'system', '#ffbc09'],
        ['fund', 'Battle fund', /only in a valuable pro battle/, 'text', '#00d4ff', 'ground', '#1a1a1abf'],
    ]) {
        const home = homes[name];
        press(row(words).children[0]);
        assert.deepEqual([title(), spot(name)], [words, home]);
        assert.match(card().querySelector('p').textContent, says);
        // Size, Solid, X, Y, two colours and how solid each of them is
        assert.equal(all(card(), 'input').length, 8);
        const shown = () => [first, second].map((colour) => part(name).style[`--kasp-hud-${colour}`]);
        assert.deepEqual(shown(), [game, theirs]);
        const [dx, dy] = name === 'chat' ? [300, -200] : [-300, -200];
        drag(part(name), dx, dy, { altKey: true });
        assert.ok([dx, dy].every((by, i) => Math.abs(spot(name)[i] - home[i] - by) <= 0.5), name);
        set(0, 150, 'input', 'change');
        set(1, 40, 'input', 'change');
        setOn(tint(first), '#ff4fd8', 'input', 'change');
        setOn(solidOf(first), '50', 'input', 'change');
        assert.deepEqual(shown(), ['#ff4fd880', theirs], name);
        setOn(tint(second), '#40e0d0', 'input', 'change');
        const own = theirs.length > 7 ? '#40e0d0bf' : '#40e0d0';
        assert.deepEqual([shown(), spot(name).slice(2), part(name).style.opacity, part(name).style['--kasp-hud-px']], [['#ff4fd880', own], [home[2] * 1.5, home[3] * 1.5], '0.4', '1.5px'], name);
        press(row(words).children[1]);
        assert.equal(part(name).hidden, true);
        press(bar('Save'));
        const { place, ...rest } = saved()[name];
        assert.deepEqual([place.size, rest], [150, { solid: 40, off: true, colours: { [first]: '#ff4fd880', [second]: own } }], name);
        press(backButton());
        assert.deepEqual([spot(name), part(name).style.opacity, part(name).hidden, shown()], [home, '1', false, [game, theirs]], name);
    }
    press(bar('Save'));
    assert.equal(store.has('kasp_hud'), false);
    assert.deepEqual(failures, []);
});

test("the lock mark and Magnum's angle and power: drawn in the middle, sized, faded, coloured and turned off, and only Magnum's moved", () => {
    press(icon());
    press(tab('Now and then'));
    const homes = { magnum: [755, 484, 410, 56], lock: [910, 490, 100, 100] };
    assert.deepEqual([part('magnum').children.map((one) => one.textContent), part('lock').children.length, part('lock').querySelector('.kasp-hud-ring').parentElement], [['', '', '', '', '45°', '70%'], 2, part('lock')]);
    for (const [name, words, says, colours] of [
        ['magnum', 'Magnum angle and power', /only when you play with Magnum/, { angle: '#a2ff6a', power: '#ffdd2c', rest: '#00000080', text: '#ffffff' }],
        ['lock', 'Lock mark', /Striker, Scorpion, Gauss or Juggernaut.*its size but not its place.*Striker and Scorpion have the same one/, { target: '#ff3131', ring: '#ffbc09', rest: '#00000080' }],
    ]) {
        const home = homes[name];
        press(row(words).children[0]);
        assert.deepEqual([title(), spot(name), card().querySelector('.kasp-hud-place').hidden], [words, home, name === 'lock']);
        assert.match(card().querySelector('p').textContent, says);
        const shown = () => Object.fromEntries(Object.keys(colours).map((colour) => [colour, part(name).style[`--kasp-hud-${colour}`]]));
        assert.deepEqual(shown(), colours);
        // each colour alone, and see-through
        const [first] = Object.keys(colours);
        setOn(tint(first), '#4060d0', 'input', 'change');
        setOn(solidOf(first), '50', 'input', 'change');
        assert.deepEqual(shown(), { ...colours, [first]: '#4060d080' });
        set(1, 40, 'input', 'change');
        press(row(words).children[1]);
        assert.deepEqual([part(name).style.opacity, part(name).hidden], ['0.4', true]);
        press(bar('Save'));
        assert.deepEqual(saved()[name], { solid: 40, off: true, colours: { [first]: '#4060d080' } });
        press(backButton());
        assert.deepEqual([shown(), part(name).hidden, spot(name)], [colours, false, home]);
    }
    press(bar('Save'));

    // the lock mark: no drag and no key moves it, not even as a change
    const { lock } = homes;
    drag(part('lock'), 200, 100);
    key('ArrowLeft');
    key('ArrowDown', { shiftKey: true });
    assert.deepEqual([title(), spot('lock'), closeButton().textContent, part('lock').style['--kasp-hud-px']], ['Lock mark', lock, 'Close', '1px']);
    // ... and while it is pulled no gold line shows and the bar stays
    send(part('lock'), 'pointerdown', { clientX: 500, clientY: 500 });
    send(veil().querySelector('.kasp-hud-field'), 'pointermove', { clientX: 560, clientY: 540 });
    assert.deepEqual([all(veil(), '.kasp-hud-line').map((one) => one.hidden), veil().names.has('kasp-hud-moving')], [[true, true], false]);
    send(veil().querySelector('.kasp-hud-field'), 'pointerup');
    // it grows from its middle, by its corner (which stays at the mouse), the wheel and the slider
    drag(grip('se'), 25, 25);
    assert.deepEqual(spot('lock'), [885, 465, 150, 150]);
    send(part('lock'), 'wheel', { deltaY: -100 });
    assert.deepEqual(spot('lock').slice(2), [155, 155]);
    press(bar('Undo'));
    press(bar('Undo'));
    for (const [by, dx, dy] of [['w', -25, 0], ['n', 0, -25], ['ne', 25, -25]]) {
        drag(grip(by), dx, dy);
        assert.deepEqual(spot('lock'), [885, 465, 150, 150], by);
        press(bar('Undo'));
    }
    set(0, 200, 'input', 'change');
    assert.deepEqual(spot('lock'), [860, 440, 200, 200]);
    press(bar('Save'));
    assert.deepEqual(saved(), { lock: { place: { at: 'middle', x: 0, y: 0, size: 200 } } });
    set(0, 100, 'input', 'change');
    assert.deepEqual(spot('lock'), lock);

    // Magnum's two go anywhere, as one
    drag(part('magnum').children[1], -300, 250, { altKey: true });
    assert.deepEqual([title(), spot('magnum')], ['Magnum angle and power', [455, 734, 410, 56]]);
    set(0, 50, 'input', 'change');
    assert.deepEqual(spot('magnum').slice(2), [205, 28]);
    press(bar('Save'));
    assert.deepEqual(Object.keys(saved()), ['magnum']);
    press(backButton());
    press(bar('Save'));
    assert.equal(store.has('kasp_hud'), false);
    assert.deepEqual(failures, []);
});

// the card's designs: their names in their order, the one that is on, and the button of one; the turrets above them
const DESIGNS = { lock: ['Corners', 'Round sight', 'Arrows', 'Diamond', 'Side brackets', 'Cross with ends', 'Three claws', 'Broken rings'], magnum: ['Round the aim', 'Straight bars', 'Lines under the aim', 'Cut corners', 'Round dials', 'Filled fans'] };
const samples = () => card().querySelector('.kasp-hud-samples').children;
const sample = (words) => samples().find((one) => one.title === words);
const isPicked = (one) => one.attributes.get('aria-checked') === 'true';
const design = () => samples().filter(isPicked).map((one) => one.title).join();
const turrets = () => card().querySelector('.kasp-hud-designs').children[0];
const turret = () => turrets().children.filter(isPicked).map((one) => one.textContent).join();
const turnTo = (words) => press(turrets().children.find((one) => one.textContent === words));
const forAll = () => card().querySelector('.kasp-hud-designs').children[2];
// the small drawing an element is a mask of
const maskOf = (one) => decodeURIComponent(one.style.mask.match(/^url\("data:image\/svg\+xml,([^"]+)"\) center \/ 100% 100% no-repeat$/)[1]);
// the mark on the photo: whose own picture it is, or the shape of ours
const markOn = (from) => all(from, '.kasp-hud-mark').map((one) => one.dataset.own || maskOf(one).match(/<path d="([^"]+)"/)[1]);

test('a lock mark is picked for each turret, one goes to all three by one button, and Undo shows the turret that changed', () => {
    press(icon());
    press(tab('Now and then'));
    press(row('Lock mark').children[0]);
    assert.deepEqual([turrets().children.map((one) => one.textContent), turret(), turrets().hidden], [['Str & Sco', 'Gauss', 'Juggernaut'], 'Str & Sco', false]);
    assert.deepEqual([samples().map((one) => one.title), design()], [["The game's own", ...DESIGNS.lock], "The game's own"]);
    assert.deepEqual([markOn(part('lock')), forAll().textContent, forAll().disabled], [['striker'], 'Use this one for all of them', true]);
    // each sample is a drawing of its own, the game's own is this turret's
    const drawings = () => samples().map((one) => markOn(one).join());
    assert.equal(new Set(drawings()).size, 9);
    assert.equal(drawings()[0], 'striker');
    for (const one of samples()) assert.equal(one.attributes.get('aria-label'), one.title);

    press(sample('Three claws'));
    const claws = markOn(part('lock'));
    assert.deepEqual([design(), claws, forAll().disabled, closeButton().textContent], ['Three claws', [markOn(sample('Three claws')).join()], false, 'Close without saving']);
    // another turret: its own mark, and looking is no change
    turnTo('Gauss');
    assert.deepEqual([turret(), design(), markOn(part('lock')), drawings()[0]], ['Gauss', "The game's own", ['gauss', 'line'], 'gauss,line']);
    press(sample('Arrows'));
    turnTo('Juggernaut');
    assert.deepEqual([design(), markOn(part('lock'))], ["The game's own", ['terminator']]);
    press(bar('Save'));
    assert.deepEqual(saved(), { lock: { designs: { striker: 'claws', gauss: 'arrows' } } });

    turnTo('Str & Sco');
    press(forAll());
    assert.deepEqual([forAll().disabled, turret()], [true, 'Str & Sco']);
    turnTo('Gauss');
    assert.deepEqual([design(), markOn(part('lock'))], ['Three claws', claws]);
    // one Undo each, on the turret it is about
    press(bar('Undo'));
    assert.deepEqual([turret(), design()], ['Gauss', 'Arrows']);
    turnTo('Str & Sco');
    press(bar('Undo'));
    assert.deepEqual([turret(), design()], ['Gauss', "The game's own"]);
    press(bar('Undo'));
    assert.deepEqual([turret(), design(), bar('Undo').disabled], ['Str & Sco', "The game's own", true]);
    for (let i = 0; i < 3; i++) press(bar('Redo'));
    assert.deepEqual([turret(), design(), closeButton().textContent], ['Gauss', 'Three claws', 'Close without saving']);

    // its size, its colour and its ring go with any mark; the samples are drawn in the colour too
    setOn(tint('target'), '#40e0d0', 'input', 'change');
    assert.deepEqual([part('lock').style['--kasp-hud-target'], card().querySelector('.kasp-hud-samples').style['--kasp-hud-target'], part('lock').children.length], ['#40e0d0', '#40e0d0', 2]);
    set(0, 200, 'input', 'change');
    assert.deepEqual(spot('lock').slice(2), [200, 200]);
    // the game's own for all three is no design at all
    press(sample("The game's own"));
    press(forAll());
    press(bar('Save'));
    assert.deepEqual(saved().lock, { place: { at: 'middle', x: 0, y: 0, size: 200 }, colours: { target: '#40e0d0' } });
    press(sample('Broken rings'));
    press(backButton());
    assert.deepEqual([design(), markOn(part('lock')), spot('lock')], ["The game's own", ['gauss', 'line'], [910, 490, 100, 100]]);
    turnTo('Str & Sco');
    assert.deepEqual(failures, []);
});

// every word on the page: what stands on it, what the mouse says over it and what is read out
const wordsOn = (from) => [from.textContent, from.title, from.attributes.get('aria-label'), ...from.children.flatMap(wordsOn)].filter((words) => (words ?? '') !== '');
// the English ones among them that are no key, no FPS and ping as the game writes them, no letter of a point or a side, no PRO battle, no name the Russian game leaves in English
const NOT_WORDS = new Set(['FPS', 'Ping', 'PRO', 'F11', 'P', 'TAB', 'L', 'Shift', 'X', 'Y', 'RetroFuture', 'XT', 'Dark', 'Steampunk', 'GT', 'VT', 'Legacy', 'Tanki', 'Kitty']);
const englishIn = (said) => [...new Set(said.flatMap((words) => words.match(/[A-Za-z][A-Za-z0-9]*/g) ?? []))].filter((word) => word.length > 1 && !NOT_WORDS.has(word));

test('in a Russian game there is no English word on the page, wherever he goes on it, and its icon has a Russian name', () => {
    language = 'RU';
    try {
        // (the icon is made again, as in a game that starts in Russian)
        icon().remove();
        screens['lobby-bar'](list.parentElement);
        assert.equal(icon().title, 'Боевой интерфейс');
        store.set('kasp_hudlook_1', JSON.stringify({ v: 1, parts: { radar: { off: true } } }));
        press(icon());
        const said = [];
        const hear = () => said.push(...wordsOn(veil()));
        hear();
        assert.deepEqual([veil().attributes.get('lang'), veil().attributes.get('aria-label')], ['ru', 'Боевой интерфейс']);
        // every part and every row, with its card and its marks
        const picks = all(veil().querySelector('.kasp-hud-list'), '.kasp-hud-row').map((one) => one.children[0].textContent);
        assert.equal(picks.length, everyPart.length);
        for (const name of picks) {
            press(row(name).children[0]);
            hear();
            const both = all(card(), '.kasp-hud-two').at(-1);
            if (both.children.some((one) => one.textContent === 'Весь ряд')) {
                press(both.children.find((one) => one.textContent === 'Весь ряд'));
                hear();
            }
        }
        assert.ok(said.includes('Стр и Ско') && said.includes('Джаггернаут') && said.includes('Разорванные кольца') && said.includes('Прямые шкалы'));
        // the looks with a kept one and both its questions, the two colours, what became of Save, and of one the browser refused
        press(bar('Темы и наборы'));
        hear();
        for (const words of ['Перезаписать', 'Удалить']) {
            press(all(veil().querySelector('.kasp-hud-looks'), '.kasp-hud-small').find((one) => one.textContent === words));
            hear();
            press(all(veil().querySelector('.kasp-hud-looks'), '.kasp-hud-small').find((one) => one.textContent === 'Нет'));
        }
        press(tab('Цвета команд'));
        hear();
        press(tab('Всё'));
        drag(part('radar'), 300, 200);
        hear();
        assert.equal(bar('Закрыть').textContent, 'Закрыть без сохранения');
        full = true;
        press(bar('Сохранить'));
        full = false;
        hear();
        press(bar('Сохранить'));
        hear();
        assert.ok(said.includes('Браузер не дал сохранить изменения. Они никуда не делись: попробуйте ещё раз.') && said.includes('Сохранено. В бою вы увидите это после следующей загрузки игры.'));
        assert.deepEqual([englishIn(said), failures], [[], []]);
    } finally {
        full = false;
        press(bar('Закрыть'));
        language = 'EN';
    }
});

test('each text is in both languages, no Russian line is left in English, and each says the same numbers', async () => {
    const made = await build({ entryPoints: [path.join(ROOT, 'src/modules/screens/hud_editor_texts.ts')], bundle: true, write: false, format: 'esm' });
    const { texts } = await import(`data:text/javascript;base64,${Buffer.from(made.outputFiles[0].text).toString('base64')}`);
    const lines = (from, name = '') => Object.entries(from).flatMap(([key, value]) => (typeof value === 'string' ? [[`${name}${key}`, value]] : lines(value, `${name}${key}.`)));
    const english = lines(texts());
    language = 'RU';
    const russian = lines(texts());
    language = 'EN';
    assert.deepEqual(russian.map(([name]) => name).sort(), english.map(([name]) => name).sort());
    const inRussian = new Map(russian);
    // the same in both: a name and a word the Russian game has too, and a picture
    assert.deepEqual(english.filter(([name, words]) => inRussian.get(name) === words).map(([name]) => name), ['themes.names.xt', 'themes.names.dark', 'themes.names.steampunk', 'themes.names.gt', 'themes.names.vt', 'themes.names.legacy', 'themes.names.kitty', 'chat.emoji', 'parts.fps']);
    const numbers = (words) => (words.match(/\d+/g) ?? []).join();
    assert.deepEqual(english.filter(([name, words]) => numbers(words) !== numbers(inRussian.get(name))).map(([name]) => name), []);
    assert.deepEqual(englishIn(russian.map(([, words]) => words)), []);
    // the letters of the two alphabets that look the same are never mixed in one word
    assert.deepEqual(russian.filter(([, words]) => /[A-Za-z][А-Яа-яЁё]|[А-Яа-яЁё][A-Za-z]/.test(words)), []);
});

test("a design of Magnum's angle and power: drawn whole in its own box, kept where the player moved it, saved and shown again", () => {
    press(icon());
    press(tab('Now and then'));
    // no design of a part without any
    press(row('Self-destruct stripes').children[0]);
    assert.equal(card().querySelector('.kasp-hud-designs').hidden, true);
    press(row('Magnum angle and power').children[0]);
    assert.deepEqual([card().querySelector('.kasp-hud-designs').hidden, turrets().hidden, forAll().hidden, samples().map((one) => one.title), design()], [false, true, true, ["The game's own", ...DESIGNS.magnum], "The game's own"]);
    // both gauges, each its filled piece and its empty one, all four other shapes in each design
    const drawing = (from) => all(from, 'i').map((one) => maskOf(one).match(/<path d="([^"]+)"/)[1]);
    assert.equal(new Set(samples().flatMap((one) => drawing(one))).size, 28);
    const boxes = { 'Round the aim': [760, 448, 400, 184], 'Straight bars': [806, 478, 308, 154], 'Lines under the aim': [825, 609, 270, 38], 'Cut corners': [845, 425, 230, 230], 'Round dials': [767, 497, 386, 74], 'Filled fans': [789, 505, 342, 84] };
    for (const words of DESIGNS.magnum) {
        press(sample(words));
        assert.deepEqual([design(), spot('magnum'), drawing(part('magnum'))], [words, boxes[words], drawing(sample(words))], words);
        assert.deepEqual(part('magnum').children.map((one) => one.textContent), ['', '', '', '', '45°', '70%'], words);
        // a gauge's filled piece goes on into its empty one: the angle from where it starts, the power back from its end, but for the two dials,
        // which go the same way round
        const [angle, noAngle, power, noPower] = drawing(part('magnum')).map((path) => path.slice(1, -1).split('L')).map((points) => ({ first: points[0], last: points[points.length / 2 - 1] }));
        const goesOn = [angle.last === noAngle.first, power.last === noPower.first, power.first === noPower.last];
        assert.deepEqual(goesOn, words === 'Round dials' ? [true, true, false] : [true, false, true], words);
        // every shape is inside the box it is a mask of
        for (const one of all(part('magnum'), 'i')) {
            const [, box, path] = maskOf(one).match(/viewBox="([^"]+)".*<path d="([^"]+)"/);
            const [left, top, wide, high] = box.split(' ').map(Number);
            path.match(/-?[\d.]+/g).map(Number).forEach((n, i) => assert.ok(i % 2 === 0 ? n >= left && n <= left + wide : n >= top && n <= top + high, `${words} ${n} in ${box}`));
        }
    }
    press(bar('Save'));
    assert.deepEqual(saved(), { magnum: { designs: { gauges: 'fans' } } });

    // moved: another design stays as far from its own place
    drag(part('magnum'), 100, -40, { altKey: true });
    assert.deepEqual(spot('magnum'), [889, 465, 342, 84]);
    press(sample('Round dials'));
    assert.deepEqual(spot('magnum'), [867, 457, 386, 74]);
    press(sample("The game's own"));
    assert.deepEqual(spot('magnum'), [855, 444, 410, 56]);
    press(sample('Cut corners'));
    press(bar('Save'));
    press(closeButton());
    press(icon());
    assert.deepEqual([spot('magnum'), drawing(part('magnum')).length], [[945, 385, 230, 230], 4]);
    press(tab('Now and then'));
    press(row('Magnum angle and power').children[0]);
    assert.equal(design(), 'Cut corners');
    press(backButton());
    assert.deepEqual([design(), spot('magnum')], ["The game's own", [755, 484, 410, 56]]);
    press(bar('Save'));
    assert.equal(store.has('kasp_hud'), false);
    assert.deepEqual(failures, []);
});

test('the points of Control Points stand on the score and under the clock, those of a side in its colour, with how much of each is taken', () => {
    press(icon());
    const points = (name) => all(part(name), 'b').map((one) => [one.textContent, one.style['--kasp-hud-left']]);
    assert.deepEqual(['scoreBlue', 'barBlue', 'clock', 'barRed', 'scoreRed'].map(points), [[['A', '100%'], ['B', '60%']], [], [['D', '0%']], [], [['C', '100%']]]);
    for (const name of ['scoreBlue', 'clock', 'scoreRed']) assert.equal(part(name).querySelector('.kasp-hud-points').parentElement, part(name));
    // the mouse takes the part by them too
    drag(part('scoreRed').querySelector('.kasp-hud-points').children[0], 0, 0);
    assert.equal(title(), 'Red score');
    assert.deepEqual(failures, []);
});

test("the messages' words, the chat box's frame and the points' rings have the game's own three pairs of colours, and the player's when he picks one", () => {
    press(icon());
    const field = veil().querySelector('.kasp-hud-field');
    const seen = () => ['allies', 'enemies'].flatMap((side) => ['words', 'frame', 'taken'].map((what) => field.style[`--kasp-hud-${side}-${what}`]));
    const game = ['#50b6ff', '#00d4ff', '#00d7ff', '#ff7c7c', '#fe6666', '#ff7c7c'];
    assert.deepEqual(seen(), game);
    assert.deepEqual(part('news').children[0].children.map((line) => [line.matches('.kasp-hud-blue'), line.textContent]), [[true, 'Ally player took the flag'], [false, 'Enemy player took the flag']]);
    assert.ok(part('chatBox').querySelector('.kasp-hud-typing').names.has('kasp-hud-blue'));
    const [allies] = all(veil().querySelector('.kasp-hud-teams'), 'input');
    setOn(allies, '#40e0d0', 'input', 'change');
    assert.deepEqual(seen(), ['#40e0d0', '#40e0d0', '#40e0d0', '#ff7c7c', '#fe6666', '#ff7c7c']);
    press(bar('Undo'));
    assert.deepEqual(seen(), game);
    assert.deepEqual(failures, []);
});

test('with a theme on, the chat box stands lower, is longer by the translation buttons while they are switched on, and has them in it', () => {
    const flags = () => all(part('chatBox'), '.kasp-hud-translate').flatMap((made) => all(made, 'i')).map((made) => /flags\/([\w-]+)\.webp/.exec(made.style['background-image'])[1]);
    root.setAttribute('data-kasp-hud-base', `chrome-extension://${'a'.repeat(32)}/hud_editor/`);
    const saveTheme = (theme) => store.set('kasp_hud', JSON.stringify({ v: 1, parts: theme === null ? {} : { theme: { designs: { screen: theme } } } }));
    for (const [theme, codes, top, width] of [[null, 'ru en pt', 702, 640], ['ice', 'zh-CN en pt', 714, 788], ['demonic', null, 714, 640]]) {
        saveTheme(theme);
        if (codes === null) root.removeAttribute('data-kasp-chat-buttons');
        else root.setAttribute('data-kasp-chat-buttons', codes);
        press(icon());
        assert.deepEqual([spot('chatBox'), flags()], [[16, top, width, 80], codes?.split(' ') ?? []], String(theme));
        // (what is beside the rank, clear of a theme's plate)
        assert.deepEqual(['rank', 'name', 'xpBar', 'xpText'].map((name) => spot(name)[0]), theme === null ? [12, 95, 95, 95] : [12, 102, 102, 102], String(theme));
        // a click on it changes nothing: it is still where the game has it
        drag(part('chatBox'), 0, 0);
        assert.equal(bar('Save').disabled, true, String(theme));
        press(closeButton());
    }
    assert.deepEqual(failures, []);
});

test('Reset all counts as a change when another version saved more, and Undo of it keeps that', () => {
    store.set('kasp_hud', JSON.stringify({ v: 1, parts: { later: { place: 1 } } }));
    press(icon());
    assert.equal(closeButton().textContent, 'Close');
    assert.equal(bar('Reset all').disabled, false);
    press(bar('Reset all'));
    assert.equal(closeButton().textContent, 'Close without saving');
    press(bar('Undo'));
    assert.equal(closeButton().textContent, 'Close');
    assert.deepEqual(failures, []);
});

test('a number being typed and a slider reached with Tab keep their own keys, a slider the mouse took does not', () => {
    press(icon());
    drag(part('radar'), 0, 0);
    const down = (target, name, more) => send(target, 'keydown', { key: name, ...more });
    assert.deepEqual(down(box(2), '5'), { stopped: true, prevented: false });
    assert.deepEqual(down(box(2), 'ArrowUp'), { stopped: true, prevented: false });
    assert.deepEqual(down(box(0), 'ArrowRight'), { stopped: true, prevented: false });
    assert.equal(spot('radar')[0], 24);
    send(box(0), 'pointerdown');
    assert.deepEqual(down(box(0), 'ArrowRight'), { stopped: true, prevented: true });
    assert.equal(spot('radar')[0], 25);
    // the list scrolls by itself when it is too long for the window
    const long = veil().querySelector('.kasp-hud-list');
    Object.assign(long, { scrollHeight: 900, clientHeight: 500 });
    assert.deepEqual(send(long, 'wheel', { deltaY: 100 }), { stopped: true, prevented: false });
    assert.deepEqual(failures, []);
});

test("what is pulled back to the game's own is no change, a size pushed off an edge gives its place back, a change after Undo is a new step", () => {
    press(icon());
    drag(part('health'), 0, 0);
    send(part('health'), 'wheel', { deltaY: -100, timeStamp: 2e6 });
    press(bar('Undo'));
    assert.equal(bar('Undo').disabled, true);
    send(part('health'), 'wheel', { deltaY: -100, timeStamp: 2e6 + 100 });
    assert.equal(bar('Undo').disabled, false, 'the second run had no step of its own');
    press(bar('Undo'));

    set(1, 40, 'input', 'change');
    setOn(tint('fill'), '#ff4fd8', 'input', 'change');
    assert.equal(closeButton().textContent, 'Close without saving');
    set(1, 100, 'input', 'change');
    setOn(tint('fill'), '#33bbff', 'input', 'change');
    assert.equal(closeButton().textContent, 'Close');

    // the Mine button on the window's bottom edge: twice as big, its number pushes it up
    press(row('Mine').children[0]);
    for (let i = 0; i < 6; i++) key('ArrowDown', { shiftKey: true });
    const mine = () => part('mine').style.top;
    const low = mine();
    set(0, 200, 'input');
    set(0, 100, 'input', 'change');
    assert.equal(mine(), low);
    // the same by the wheel, up and down in one run
    for (const [i, deltaY] of [-100, -100, 100, 100].entries()) {
        send(part('mine'), 'wheel', { deltaY, timeStamp: 6e6 + i });
        if (i === 1) assert.notEqual(mine(), low);
    }
    assert.equal(mine(), low);
    assert.deepEqual(failures, []);
});

test('Save writes what the player changed, says when he sees it, and is there again at the next opening', () => {
    press(icon());
    const said = veil().querySelector('.kasp-hud-said');
    const [words, restart] = said.children;
    assert.deepEqual([bar('Save').disabled, said.hidden], [true, true]);
    drag(part('radar'), 300, 200, { altKey: true });
    assert.equal(bar('Save').disabled, false);
    press(bar('Save'));
    const place = { at: 'left', x: 324, y: -165, size: 100 };
    assert.deepEqual(JSON.parse(store.get('kasp_hud')), { v: 1, parts: { radar: { place } } });
    assert.deepEqual([said.hidden, restart.hidden, bar('Save').disabled, closeButton().textContent], [false, false, true, 'Close']);
    assert.match(words.textContent, /next time the game loads/);
    assert.equal(reloads, 0);
    press(restart);
    assert.equal(reloads, 1);
    // the next change takes the words away; Undo goes back past Save, and that can be saved too
    press(bar('Undo'));
    assert.deepEqual([said.hidden, bar('Save').disabled, spot('radar')[0]], [true, false, 24]);
    press(closeButton());
    press(icon());
    assert.equal(spot('radar')[0], 324);
    press(bar('Reset all'));
    press(bar('Save'));
    drag(gold(), -300, -300);
    assert.equal(veil().querySelector('.kasp-hud-said').hidden, true, 'the words stayed over a moved part');
    press(bar('Undo'));
    press(bar('Save'));
    assert.equal(store.has('kasp_hud'), false, 'an empty layout was saved');
    press(bar('List of parts'));
    assert.equal(veil().querySelector('.kasp-hud-said').hidden, true);
    assert.deepEqual(failures, []);
});

test('Save keeps what another version saved, Reset all and Save let it go', () => {
    const later = { place: 1 };
    store.set('kasp_hud', JSON.stringify({ v: 1, parts: { later } }));
    press(icon());
    drag(part('radar'), 300, 200);
    press(bar('Save'));
    assert.deepEqual(JSON.parse(store.get('kasp_hud')).parts.later, later);
    press(bar('Reset all'));
    press(bar('Save'));
    assert.equal(store.has('kasp_hud'), false);
    assert.equal(bar('Reset all').disabled, true);
    assert.deepEqual(failures, []);
});

test("in a browser that does not let the page read what is saved, every part still stands in its place", () => {
    press(icon());
    const stand = () => everyPart.map(spot);
    const usual = stand();
    press(closeButton());
    blocked = true;
    press(icon());
    assert.deepEqual([stand(), failures], [usual, []]);
    press(closeButton());
    blocked = false;
});

test('a browser that refuses to save says so, and nothing is lost', () => {
    const before = JSON.stringify({ v: 1, parts: { mine: { off: true } } });
    store.set('kasp_hud', before);
    press(icon());
    drag(part('radar'), 300, 200);
    full = true;
    press(bar('Save'));
    full = false;
    const [words, restart] = veil().querySelector('.kasp-hud-said').children;
    assert.match(words.textContent, /did not let us save/);
    assert.equal(restart.hidden, true);
    assert.equal(store.get('kasp_hud'), before);
    assert.deepEqual([spot('radar')[0], bar('Save').disabled, closeButton().textContent], [324, false, 'Close without saving']);
    press(bar('Save'));
    assert.equal(JSON.parse(store.get('kasp_hud')).parts.radar.place.x, 324);
    assert.deepEqual(failures, []);
});

test("the target warning: one sign of each turret in the window's own pixels, moved, sized, faded, coloured and turned off", () => {
    // (the game's interface size slider changes nothing on it)
    store.set('17_settings.battle..battle_ui_scale', '100');
    press(icon());
    press(tab('Now and then'));
    assert.deepEqual([spot('alert'), part('alert').style['--kasp-hud-px'], part('lock').style['--kasp-hud-px'], part('alert').children.length], [[801, 844, 318, 72], '1px', '1.5px', 4]);
    press(row('Target warning').children[0]);
    assert.deepEqual([title(), card().querySelector('.kasp-hud-place').hidden, veil().querySelector('.kasp-hud-frame').names.has('kasp-hud-wide')], ['Target warning', false, false]);
    assert.match(card().querySelector('p').textContent, /Striker, Gauss, Juggernaut and Scorpion.*you still hear its sound/);
    assert.deepEqual(part('alert').children.map((one) => one.style['--kasp-hud-cell']), ['1', '2', '3', '4']);
    const shown = () => ['icon', 'ground'].map((colour) => part('alert').style[`--kasp-hud-${colour}`]);
    assert.deepEqual(shown(), ['#ffffff', '#ff3233']);
    setOn(tint('ground'), '#40e0d0', 'input', 'change');
    setOn(solidOf('icon'), '50', 'input', 'change');
    assert.deepEqual(shown(), ['#ffffff80', '#40e0d0']);
    drag(part('alert').children[1], -100, -300, { altKey: true });
    assert.deepEqual(spot('alert'), [701, 544, 318, 72]);
    set(0, 150, 'input', 'change');
    assert.deepEqual([spot('alert').slice(2), part('alert').style['--kasp-hud-px']], [[477, 108], '1.5px']);
    set(1, 40, 'input', 'change');
    press(row('Target warning').children[1]);
    assert.deepEqual([part('alert').style.opacity, part('alert').hidden], ['0.4', true]);
    press(bar('Save'));
    const { place, ...rest } = saved().alert;
    assert.deepEqual([place.size, rest], [150, { solid: 40, off: true, colours: { icon: '#ffffff80', ground: '#40e0d0' } }]);
    press(backButton());
    press(bar('Save'));
    assert.deepEqual([spot('alert'), part('alert').hidden, shown(), store.has('kasp_hud')], [[801, 844, 318, 72], false, ['#ffffff', '#ff3233'], false]);
    // on the right margin its box ends there, as the row does in battle
    press(all(card(), '.kasp-hud-place button').find((one) => one.title === 'Right' || one.attributes.get('aria-label') === 'Right') ?? assert.fail('no spot'));
    assert.deepEqual([spot('alert')[0] + 318, (press(bar('Save')), saved().alert.place.at)], [1896, 'right']);
    assert.deepEqual(failures, []);
});

test('the self-destruct stripes: behind all parts, as wide as the window, sized, faded and coloured, never moved, and quiet on the first tab', () => {
    const quiet = () => part('destroy').names.has('kasp-hud-faint');
    press(icon());
    assert.deepEqual([everyPart[0], quiet(), part('destroy').hidden], ['destroy', true, false]);
    press(row('Self-destruct stripes').children[0]);
    assert.deepEqual([title(), quiet(), card().querySelector('.kasp-hud-place').hidden, veil().querySelector('.kasp-hud-frame').names.has('kasp-hud-wide')], ['Self-destruct stripes', false, true, true]);
    drag(part('radar'), 0, 0);
    assert.deepEqual([title(), quiet(), veil().querySelector('.kasp-hud-frame').names.has('kasp-hud-wide')], ['Radar', true, false]);
    press(tab('Team colours'));
    assert.equal(quiet(), true);
    press(tab('Now and then'));
    assert.deepEqual([quiet(), spot('destroy')], [false, [0, 0, 1920, 54]]);
    // pulled, pushed by a key, turned by the wheel, sized: only higher
    drag(part('destroy').children[1], 90, 200);
    key('ArrowDown', { shiftKey: true });
    assert.deepEqual([title(), spot('destroy'), closeButton().textContent], ['Self-destruct stripes', [0, 0, 1920, 54], 'Close']);
    send(part('destroy'), 'wheel', { deltaY: -100 });
    assert.deepEqual(spot('destroy'), [0, 0, 1920, 56.7]);
    set(0, 200, 'input', 'change');
    assert.deepEqual(spot('destroy'), [0, 0, 1920, 108]);
    const shown = () => ['stripes', 'glow'].map((colour) => part('destroy').style[`--kasp-hud-${colour}`]);
    assert.deepEqual(shown(), ['#fe4546', '#62000066']);
    setOn(tint('stripes'), '#40e0d0', 'input', 'change');
    setOn(solidOf('glow'), '80', 'input', 'change');
    assert.deepEqual(shown(), ['#40e0d0', '#620000cc']);
    set(1, 40, 'input', 'change');
    press(bar('Save'));
    assert.deepEqual(saved().destroy, { place: { at: 'top', x: 0, y: 0, size: 200 }, solid: 40, colours: { stripes: '#40e0d0', glow: '#620000cc' } });
    press(backButton());
    assert.deepEqual([shown(), spot('destroy'), part('destroy').style.opacity], [['#fe4546', '#62000066'], [0, 0, 1920, 54], '1']);
    assert.deepEqual(failures, []);
});

test('a part that is dragged lines up with no part that only the game places', () => {
    // all others are off: what is off is no line either
    const off = everyPart.map((name) => (name === 'supply' ? 'repair' : name)).filter((name) => !['radar', 'destroy', 'lock'].includes(name));
    store.set('kasp_hud', JSON.stringify({ v: 1, parts: Object.fromEntries(off.map((name) => [name, { off: true }])) }));
    press(icon());
    press(tab('Score and radar'));
    // 3 pixels from the lower edge of the self-destruct stripes, at 54
    drag(part('radar'), 200, -43);
    assert.deepEqual(spot('radar'), [224, 57, 150, 150]);
    assert.deepEqual(failures, []);
});

// ---- the looks (52g) ----
const looksBox = () => veil().querySelector('.kasp-hud-looks');
const lookOf = (words) => all(looksBox(), '.kasp-hud-look').find((one) => one.children[1].textContent === words);
const wornNow = () => all(looksBox(), '.kasp-hud-look').filter((one) => one.attributes.get('aria-pressed') === 'true').map((one) => one.children[1].textContent);
const ownPlace = (place) => all(looksBox(), '.kasp-hud-own')[place];
const ownButtons = (place) => all(ownPlace(place), '.kasp-hud-small').map((one) => one.textContent);
const ownPress = (place, words) => press(all(ownPlace(place), '.kasp-hud-small').find((one) => one.textContent === words));

test('Looks opens on the tab with everything, one click puts a look on the photo, and one Undo takes it back', () => {
    press(icon());
    press(tab('Buttons'));
    drag(part('mine'), 0, -100, { altKey: true });
    const before = spot('mine');
    press(bar('Themes and looks'));
    assert.deepEqual([openTabs(), looksBox().hidden, card().hidden, bar('Themes and looks').attributes.get('aria-expanded')], [['Everything'], false, true, 'true']);
    assert.deepEqual(all(looksBox(), '.kasp-hud-look').map((one) => one.children[1].textContent), ['Default', 'Clean', 'Close to the tank', 'Big', 'My look 1 · empty', 'My look 2 · empty', 'My look 3 · empty']);
    assert.deepEqual(wornNow(), []);
    press(lookOf('Clean'));
    assert.deepEqual([part('rank').hidden, spot('radar').slice(0, 2), spot('mine'), wornNow(), looksBox().hidden], [true, [24, 24], [1756, 978, 44, 44], ['Clean'], false]);
    press(lookOf('Big'));
    assert.deepEqual([part('rank').hidden, spot('radar')[2], wornNow()], [false, 210, ['Big']]);
    // the same one again is no change
    press(lookOf('Big'));
    press(bar('Undo'));
    assert.deepEqual([wornNow(), looksBox().hidden], [['Clean'], false]);
    press(bar('Undo'));
    assert.deepEqual([spot('mine'), wornNow(), part('rank').hidden], [before, [], false]);
    assert.equal(store.has('kasp_hud'), false, 'it was saved before Save');
    press(bar('Redo'));
    press(bar('Save'));
    assert.deepEqual([JSON.parse(store.get('kasp_hud')).parts.rank, looksBox().hidden], [{ off: true }, true]);
    assert.deepEqual(failures, []);
});

test('the looks, the list and the tabs open one at a time; Esc and a press on the photo close the looks first', () => {
    press(icon());
    press(bar('List of parts'));
    press(bar('Themes and looks'));
    assert.deepEqual([veil().querySelector('.kasp-hud-list').hidden, looksBox().hidden], [true, false]);
    press(bar('List of parts'));
    assert.deepEqual([veil().querySelector('.kasp-hud-list').hidden, looksBox().hidden], [false, true]);
    press(bar('Themes and looks'));
    key('Escape');
    assert.deepEqual([veil() !== null, looksBox().hidden], [true, true]);
    press(bar('Themes and looks'));
    drag(part('radar'), 0, 0);
    assert.equal(looksBox().hidden, true);
    press(bar('Themes and looks'));
    press(tab('Team colours'));
    assert.deepEqual([looksBox().hidden, veil().querySelector('.kasp-hud-teams').hidden], [true, false]);
    press(bar('Themes and looks'));
    assert.deepEqual([looksBox().hidden, veil().querySelector('.kasp-hud-teams').hidden, openTabs()], [false, true, ['Everything']]);
    press(bar('Themes and looks'));
    assert.equal(looksBox().hidden, true);
    assert.deepEqual(failures, []);
});

test("a ready-made look keeps the team colours, one of the player's own brings its own back", () => {
    store.set('kasp_hud', JSON.stringify({ v: 1, parts: { teams: { colours: { allies: '#40e0d0' } } } }));
    press(icon());
    const allies = () => veil().querySelector('.kasp-hud-field').style['--kasp-hud-allies'];
    press(bar('Themes and looks'));
    press(lookOf('Big'));
    assert.deepEqual([allies(), spot('radar')[2], wornNow()], ['#40e0d0', 210, ['Big']]);
    // the small pictures have them too
    ownPress(1, 'Save here');
    assert.deepEqual(wornNow(), ['Big', 'My look 2']);
    assert.ok(all(lookOf('My look 2'), 'i').some((one) => one.style.background === '#40e0d0'));
    press(lookOf('Default'));
    assert.deepEqual([allies(), spot('radar')[2], wornNow()], ['#40e0d0', 150, ['Default']]);
    press(bar('Reset all'));
    assert.deepEqual([allies(), wornNow()], ['#33bbff', ['Default']]);
    press(lookOf('My look 2'));
    assert.deepEqual([allies(), spot('radar')[2], wornNow()], ['#40e0d0', 210, ['Big', 'My look 2']]);
    press(bar('Undo'));
    assert.equal(allies(), '#33bbff');
    assert.deepEqual(failures, []);
});

test("the player's three places: kept at once, asked once before one is lost, and Reset all, Save and Close leave them", () => {
    press(icon());
    press(bar('Themes and looks'));
    // the game's own screen is nothing to keep
    const saver = (place) => all(ownPlace(place), '.kasp-hud-small')[0];
    assert.deepEqual([ownButtons(0), saver(0).disabled, lookOf('My look 1 · empty').disabled], [['Save here'], true, true]);
    press(lookOf('Clean'));
    assert.equal(saver(0).disabled, false);
    ownPress(0, 'Save here');
    const clean = store.get('kasp_hudlook_1');
    assert.equal(JSON.parse(clean).parts.rank.off, true);
    assert.deepEqual([ownButtons(0), store.has('kasp_hud'), store.has('kasp_hudlook_2')], [['Overwrite', 'Remove'], false, false]);
    press(lookOf('Big'));
    ownPress(0, 'Overwrite');
    assert.deepEqual([ownButtons(0), store.get('kasp_hudlook_1')], [['Yes', 'No'], clean]);
    ownPress(0, 'No');
    assert.deepEqual([ownButtons(0), store.get('kasp_hudlook_1')], [['Overwrite', 'Remove'], clean]);
    ownPress(0, 'Overwrite');
    ownPress(0, 'Yes');
    assert.equal(JSON.parse(store.get('kasp_hudlook_1')).parts.radar.place.size, 140);
    assert.deepEqual(wornNow(), ['Big', 'My look 1']);
    press(bar('Reset all'));
    assert.equal(all(ownPlace(0), '.kasp-hud-small')[0].disabled, true);
    press(bar('Save'));
    press(closeButton());
    assert.ok(store.has('kasp_hudlook_1'));
    press(icon());
    press(bar('Themes and looks'));
    press(lookOf('My look 1'));
    assert.equal(spot('radar')[2], 210);
    ownPress(0, 'Remove');
    ownPress(0, 'No');
    assert.ok(store.has('kasp_hudlook_1'));
    ownPress(0, 'Remove');
    ownPress(0, 'Yes');
    assert.deepEqual([store.has('kasp_hudlook_1'), ownButtons(0), lookOf('My look 1 · empty').disabled], [false, ['Save here'], true]);
    // what is on the photo stays there
    assert.equal(spot('radar')[2], 210);
    assert.deepEqual(failures, []);
});

test('a look a hand has broken is an empty place, and a browser that refuses to keep one says so', () => {
    store.set('kasp_hudlook_1', '{ no');
    store.set('kasp_hudlook_2', JSON.stringify({ v: 1, parts: { radar: { place: { at: 'nowhere', x: 0, y: 0, size: 100 } } } }));
    store.set('kasp_hudlook_3', JSON.stringify({ v: 1, parts: { mine: { off: true, solid: 900 } } }));
    press(icon());
    press(bar('Themes and looks'));
    assert.deepEqual([0, 1, 2].map((place) => ownButtons(place).length), [1, 1, 2]);
    press(lookOf('My look 3'));
    assert.deepEqual([part('mine').hidden, part('mine').style.opacity], [true, '1']);
    full = true;
    ownPress(0, 'Save here');
    full = false;
    assert.match(veil().querySelector('.kasp-hud-said').children[0].textContent, /did not let us save/);
    assert.deepEqual([store.get('kasp_hudlook_1'), ownButtons(0), looksBox().hidden], ['{ no', ['Save here'], false]);
    ownPress(0, 'Save here');
    assert.deepEqual(JSON.parse(store.get('kasp_hudlook_1')).parts, { mine: { off: true } });
    assert.deepEqual(failures, []);
});

// ---- the themes (52h), first in the same box ----
const themeTile = (words) => all(looksBox(), '.kasp-hud-theme').find((one) => one.children[1].textContent === words);
const themeNow = () => all(looksBox(), '.kasp-hud-theme').filter((one) => one.attributes.get('aria-pressed') === 'true').map((one) => one.children[1].textContent);
const photo = () => veil().querySelector('.kasp-hud-field');
// the full themes, then the colour themes
const themeRow = (row) => all(all(looksBox(), '.kasp-hud-shelf')[row], '.kasp-hud-theme');

test('a theme is put on the photo with one click and saved with the rest; a look and Reset all do with it what they say', () => {
    store.set('kasp_hud', JSON.stringify({ v: 1, parts: { health: { colours: { fill: '#ff4fd8' } }, magnum: { designs: { gauges: 'round' } } } }));
    press(icon());
    const seen = () => [photo().dataset.hudTheme, part('health').style['--kasp-hud-fill']];
    press(bar('Themes and looks'));
    assert.deepEqual([themeRow(0).map((one) => one.children[1].textContent), themeNow(), seen()], [["The game's own", 'Demonic', 'Ice', 'Retrofuture', 'XT', 'Dark', 'Steampunk', 'GT', 'VT', 'Legacy', 'Tanki Kitty'], ["The game's own"], [undefined, '#ff4fd8']]);
    // each sample is of its own theme, with its colours
    assert.deepEqual(themeRow(0).map((one) => one.children[0]).map((one) => [one.dataset.hudTheme, one.children[1].style['--kasp-hud-count']]), [[undefined, '#ffffff'], ['demonic', '#f3e4c6'], ['ice', '#eaf3ff'], ['retrofuture', '#fff4dc'], ['xt', '#f6f1dd'], ['dark', '#eef1f3'], ['steampunk', '#f3ead2'], ['gt', '#f4f7f2'], ['vt', '#eeeadb'], ['legacy', '#eff3e2'], ['kitty', '#fff3f8']]);
    press(themeTile('Ice'));
    assert.deepEqual([seen(), themeNow(), looksBox().hidden, part('magnum').dataset.design], [['ice', '#2fe3ff'], ['Ice'], false, 'gauges facets']);
    // a look leaves the theme, and one of his own is kept without it
    press(lookOf('Big'));
    assert.deepEqual([seen(), spot('radar')[2], themeNow(), wornNow()], [['ice', '#2fe3ff'], 210, ['Ice'], ['Big']]);
    ownPress(0, 'Save here');
    assert.equal(JSON.parse(store.get('kasp_hudlook_1')).parts.theme, undefined);
    press(themeTile('Demonic'));
    assert.deepEqual([seen(), spot('radar')[2], wornNow()], [['demonic', '#ff3b12'], 210, ['Big', 'My look 1']]);
    press(lookOf('My look 1'));
    assert.deepEqual(seen(), ['demonic', '#ff3b12']);
    press(bar('Undo'));
    assert.deepEqual([seen()[0], themeNow()], ['ice', ['Ice']]);
    press(bar('Save'));
    assert.deepEqual(JSON.parse(store.get('kasp_hud')).parts.theme, { designs: { screen: 'ice' } });
    // the game's own again: his colours were only set aside
    press(bar('Undo'));
    press(bar('Undo'));
    assert.deepEqual([seen(), part('magnum').dataset.design], [[undefined, '#ff4fd8'], 'gauges round']);
    press(bar('Redo'));
    press(bar('Reset all'));
    assert.deepEqual(seen(), [undefined, '#33bbff']);
    assert.deepEqual(failures, []);
});

test('a colour theme has a row of its own and one theme is on at a time: it takes the place of a full one, a look leaves it', () => {
    store.set('kasp_hud', JSON.stringify({ v: 1, parts: { health: { colours: { fill: '#123456' } }, lock: { designs: { striker: 'corners' } } } }));
    press(icon());
    press(bar('Themes and looks'));
    const seen = () => [photo().dataset.hudTheme, part('health').style['--kasp-hud-fill'], part('reload').style['--kasp-hud-fill'], themeNow()];
    assert.deepEqual(themeRow(1).map((one) => one.children[1].textContent), ['Neon', 'Cyber', 'Acid', 'Emerald', 'Ocean', 'Amethyst', 'Rose', 'Ruby', 'Sunset', 'Gold', 'Silver']);
    // each sample shows its two colours, on the game's own drawings
    const bars = themeRow(1).map((one) => one.children[0]).map((one) => [one.dataset.hudTheme, one.children[3].style['--kasp-hud-fill'], one.children[4].style['--kasp-hud-fill']]);
    assert.deepEqual([bars[0], new Set(bars.map(String)).size], [[undefined, '#ff4fd8', '#8a5cff'], 11]);
    press(themeTile('Demonic'));
    press(themeTile('Neon'));
    assert.deepEqual([seen(), looksBox().hidden], [[undefined, '#ff4fd8', '#8a5cff', ['Neon']], false]);
    press(lookOf('Big'));
    assert.deepEqual([seen(), spot('radar')[2], wornNow()], [[undefined, '#ff4fd8', '#8a5cff', ['Neon']], 210, ['Big']]);
    press(themeTile('Demonic'));
    assert.deepEqual(seen(), ['demonic', '#ff3b12', '#ffbf4a', ['Demonic']]);
    press(themeTile('Ocean'));
    press(bar('Save'));
    assert.deepEqual(JSON.parse(store.get('kasp_hud')).parts.theme, { designs: { screen: 'ocean' } });
    press(bar('Undo'));
    // (Save closed the box)
    press(bar('Themes and looks'));
    assert.deepEqual(themeNow(), ['Demonic']);
    press(themeTile("The game's own"));
    assert.deepEqual(themeNow(), ["The game's own"]);
    assert.deepEqual(failures, []);
});

test('with a colour theme on, a card has no colours and says why, but keeps the designs, in the theme\'s colours', () => {
    store.set('kasp_hud', JSON.stringify({ v: 1, parts: { theme: { designs: { screen: 'neon' } }, mine: { colours: { key: '#123456' } } } }));
    press(icon());
    const says = () => all(card(), 'p').filter((one) => !one.hidden && one.textContent.startsWith('The theme has its own colours')).map((one) => one.textContent.includes('designs'));
    const shown = (look) => all(card(), look).some((one) => !one.hidden);
    assert.equal(part('mine').style['--kasp-hud-key'], '#ff4fd8');
    for (const [name, designs, why] of [['Mine', false, [false]], ['Lock mark', true, [false]], ['Radar', false, []]]) {
        press(row(name).children[0]);
        assert.deepEqual([shown('.kasp-hud-colours'), shown('.kasp-hud-designs'), says()], [false, designs, why], name);
    }
    press(bar('Themes and looks'));
    press(themeTile("The game's own"));
    assert.equal(part('mine').style['--kasp-hud-key'], '#123456');
    assert.deepEqual(failures, []);
});

test('with a theme on and a small interface size, the radar stands under the rank on the photo too', () => {
    store.set('17_settings.battle..battle_ui_scale', '0');
    press(icon());
    assert.deepEqual(spot('radar'), [18, 75, 112.5, 112.5]);
    press(bar('Themes and looks'));
    press(themeTile('Ice'));
    assert.deepEqual(spot('radar'), [18, 94.5, 112.5, 112.5]);
    // nothing of it is saved: a bigger interface has the game's own place again
    press(bar('Save'));
    assert.deepEqual(JSON.parse(store.get('kasp_hud')).parts, { theme: { designs: { screen: 'ice' } } });
    assert.deepEqual(failures, []);
});

test('with a theme on, a card has no colours and no designs but says why; places, sizes and signs stay his', () => {
    store.set('kasp_hud', JSON.stringify({ v: 1, parts: { theme: { designs: { screen: 'demonic' } }, mine: { colours: { key: '#ff4fd8' } } } }));
    press(icon());
    assert.equal(photo().dataset.hudTheme, 'demonic');
    const says = () => all(card(), 'p').some((one) => !one.hidden && one.textContent.startsWith('The theme has its own colours'));
    const shown = (look) => all(card(), look).some((one) => !one.hidden);
    for (const [name, themed] of [['Mine', true], ['Lock mark', true], ['Radar', false]]) {
        press(row(name).children[0]);
        assert.deepEqual([shown('.kasp-hud-colours'), shown('.kasp-hud-designs'), says()], [false, false, themed], name);
    }
    drag(part('mine'), 0, -100, { altKey: true });
    press(bar('Themes and looks'));
    press(themeTile("The game's own"));
    assert.equal(part('mine').style['--kasp-hud-key'], '#ff4fd8');
    press(row('Mine').children[0]);
    assert.deepEqual([shown('.kasp-hud-colours'), says()], [true, false]);
    press(row('Lock mark').children[0]);
    assert.deepEqual([shown('.kasp-hud-designs'), says()], [true, false]);
    assert.deepEqual(failures, []);
});

test('the photo gets every picture of a theme that a part of it shows, from each theme\'s own folder', () => {
    const style = fs.readFileSync(path.join(ROOT, 'extension', 'styles', 'hud_editor_themes.css'), 'utf8');
    const used = new Set([...style.matchAll(/var\((--kasp-ht-[\w-]+)\)/g)].map(([, name]) => name));
    for (const theme of ['demonic', 'ice', 'retrofuture', 'xt', 'dark', 'steampunk', 'gt', 'vt', 'legacy', 'kitty']) {
        const [, block] = new RegExp(`\\[data-hud-theme="${theme}"\\] \\{([^}]+)\\}`).exec(style);
        const given = new Map([...block.matchAll(/(--kasp-ht-[\w-]+): ([^;]+);/g)].map(([, name, value]) => [name, value]));
        for (const [name, value] of given) {
            if (value.startsWith('#') || name === '--kasp-ht-warning') continue;
            const file = name.slice('--kasp-ht-'.length);
            assert.equal(value, `url("chrome-extension://__MSG_@@extension_id__/hud_editor/${theme}/${file}.png")`);
            assert.ok(fs.existsSync(path.join(ROOT, 'extension', 'hud_editor', theme, `${file}.png`)), `${theme} ${file}`);
        }
        // (the fund's two are sums of its own, and where the middle of a turret's sign is goes for all)
        assert.deepEqual([...used].filter((name) => !given.has(name)).sort(), ['--kasp-ht-high', '--kasp-ht-sign', '--kasp-ht-wide'], theme);
        assert.deepEqual([...given.keys()].filter((name) => !used.has(name)), [], theme);
    }
});

// ---- the switch in our settings tab (52g) ----
test('with its switch off, or with the lobby buttons off, the editor does not start and touches nothing that is saved', async () => {
    const saved = JSON.stringify({ v: 1, parts: { mine: { off: true } } });
    store.set('kasp_hud', saved);
    store.set('kasp_hudlook_1', saved);
    const before = { ...screens };
    for (const name of ['kasp_hudedit', 'kasp_lobbyui']) {
        for (const part of Object.keys(screens)) delete screens[part];
        off = name;
        await startAgain();
        assert.deepEqual(Object.keys(screens), [], name);
    }
    off = 'kasp_aimmark';
    await startAgain();
    assert.deepEqual(Object.keys(screens).sort(), Object.keys(before).sort());
    off = '';
    Object.assign(screens, before);
    assert.deepEqual([store.get('kasp_hud'), store.get('kasp_hudlook_1')], [saved, saved]);
    assert.deepEqual(failures, []);
});

test('its switch stands under Interface, is asked for a reload, needs no other one, and says in both languages where the icon is', async () => {
    const made = await build({ entryPoints: [path.join(ROOT, 'src/modules/screens/settings_lists.ts')], bundle: true, write: false, format: 'esm' });
    const { SWITCHES } = await import(`data:text/javascript;base64,${Buffer.from(made.outputFiles[0].text).toString('base64')}`);
    const [entry, ...more] = SWITCHES.filter((one) => one.key === 'kasp_hudedit');
    assert.equal(more.length, 0);
    assert.deepEqual([entry.group, entry.live, entry.needs], ['interface', false, undefined]);
    // (the name of the other switch is as the list has it)
    const lobby = SWITCHES.find((one) => one.key === 'kasp_lobbyui');
    for (const words of ['EN', 'RU']) assert.ok(entry.hint[words].includes(lobby.label[words]), words);
    assert.ok(/colour theme/.test(entry.hint.EN) && /цветовая тема/.test(entry.hint.RU));
});
