// The garage panel's big picture of a hidden skin or colour (src/panel_picture.ts): found by looking through what the panel's components
// hold, and given again without looking while nothing it was read from has changed (audit F-93). The trap is that every turret's XT skin
// has the same badge, so an old answer must never be given for another item. The file is bundled here with esbuild (nothing written).
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';

let panelPicture;
before(async () => {
    globalThis.Node = class {};
    globalThis.Window = class {};
    const built = await build({ entryPoints: [path.join(ROOT, 'src/panel_picture.ts')], bundle: true, format: 'esm', write: false });
    ({ panelPicture } = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`));
});

const BADGE = 'https://s.eu.tankionline.com/xt/image.svg';
const big = (name) => `https://s.eu.tankionline.com/${name}/image.webp`;
class Picture {
    constructor(address) {
        this.address = address;
    }
}
const item = (name) => ({ name, badge: new Picture(BADGE), more: { big: 1 }, preview: new Picture(big(name)) });
// a panel's component, as React keeps one: a change makes a new state object
const component = (state) => ({ props: { open: true }, state });

// how many objects the last ask looked at
let looked = 0;
function ask(card, components) {
    looked = 0;
    return panelPicture(card, BADGE, components, (value) => {
        looked++;
        return value instanceof Picture ? value.address : null;
    });
}

test('the big picture is found, and given again without looking while nothing changed', () => {
    const card = {};
    const panel = [component({}), component({ list: { chosen: item('viking') } })];
    assert.equal(ask(card, panel), big('viking'));
    assert.ok(looked > 0);
    assert.equal(ask(card, panel), big('viking'));
    assert.equal(looked, 0, 'the second ask looked again');
});

test('another item with the same badge gets its own picture, whatever changed to show it', () => {
    const freeze = item('freeze');
    const vulcan = item('vulcan');
    // the panel draws the next item: a new state
    const card = {};
    const panel = [component({ chosen: freeze })];
    assert.equal(ask(card, panel), big('freeze'));
    panel[0].state = { chosen: vulcan };
    assert.equal(ask(card, panel), big('vulcan'));
    // the next item in the same state object
    panel[0].state.chosen = freeze;
    assert.equal(ask(card, panel), big('freeze'));
    // the same item with another big picture
    freeze.preview = new Picture(big('freeze-2'));
    assert.equal(ask(card, panel), big('freeze-2'));
    // another component in the panel's place
    assert.equal(ask(card, [component({ chosen: vulcan })]), big('vulcan'));
    // a component nearer to the panel now holds an item
    const two = [component({}), component({ chosen: freeze })];
    assert.equal(ask(card, two), big('freeze-2'));
    two[0].state = { chosen: vulcan };
    assert.equal(ask(card, two), big('vulcan'));
    two[0].props = { chosen: freeze };
    assert.equal(ask(card, two), big('freeze-2'));
    // another card, or the card drawn anew
    ask({}, two);
    assert.ok(looked > 0, 'another card got an answer it did not ask for');
});

test('nothing found is asked again: the panel may not be drawn yet', () => {
    const card = {};
    const panel = [component({})];
    assert.equal(ask(card, []), null);
    assert.equal(ask(card, panel), null);
    panel[0].state.chosen = item('hornet');
    assert.equal(ask(card, panel), big('hornet'));
    // two bigger pictures on one item: not known which, so none
    assert.equal(ask({}, [component({ chosen: { ...item('hornet'), other: new Picture(big('other')) } })]), null);
});

test('over random changes the answer is always the one a fresh look gives', () => {
    let seed = 7;
    const random = (n) => Math.floor(((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x80000000) * n);
    const items = ['a', 'b', 'c', 'd'].map(item);
    const pick = () => (random(4) === 0 ? null : items[random(4)]);
    const cards = [{}, {}];
    const panel = [component({ chosen: null }), component({ list: [null, null], chosen: null }), component({ deep: { er: { chosen: null } } })];
    let kept = 0;
    for (let i = 0; i < 3000; i++) {
        const to = random(12);
        if (to === 0) panel[0].state = { chosen: pick() };
        else if (to === 1) panel[1].state = { list: [pick(), pick()], chosen: pick() };
        else if (to === 2) panel[2].state = { deep: { er: { chosen: pick() } } };
        else if (to === 3) panel[1].props = { chosen: pick() };
        else if (to === 4) cards[random(2)] = {};
        const answer = ask(cards[random(2)], panel);
        if (looked === 0) kept++;
        assert.equal(answer, ask({}, panel), `change ${i}`);
    }
    assert.ok(kept > 500, `only ${kept} answers were kept`);
});
