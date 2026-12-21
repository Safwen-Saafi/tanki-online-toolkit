// The rewards out of the 3D container (build-plan 47d): the order and the waits of the show, the pretend opening's list, and the
// reader of the game's own list of possible rewards, on classes that write themselves as the game's do (main.3c2ed6ee.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { openPage, ROOT } from './page.mjs';

const bundle = await build({ stdin: { contents: "export * from './src/container_show.ts'; export { CARD_EFFECT_IDS, cardEffectOf } from './src/card_effects.ts';", resolveDir: ROOT }, bundle: true, format: 'esm', write: false });
const { CARD_EFFECT_IDS, cardDelays, drawnBox, cardEffectOf, cardRows, openAmount, pretendRewards, RANKS, showClock } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].contents).toString('base64')}`);

const FRAME = 1 / 60;
const reward = (rank, name = rank, chance = 1) => ({ name, count: 1, rank, picture: `https://s.eu.tankionline.com/${name}/image.webp`, chance, type: 'paint' });

// when each reward starts to rise, and when the summary comes (s)
function play(ranks, ready = () => true, most = 60) {
    const clock = showClock(ranks);
    const rises = [];
    for (let t = 0; t < most; t += FRAME) {
        const at = clock.step(FRAME, ready);
        if (at === 'summary') return { rises, end: t };
        if (at !== 'lid' && at.rise > 0 && rises.length === at.index) rises.push(t);
    }
    return { rises, end: null };
}

test("each reward comes after its rarity's own wait, then the summary", () => {
    const { rises, end } = play(['COMMON', 'RARE', 'EXOTIC']);
    const close = (a, b, what) => assert.ok(Math.abs(a - b) < 0.08, `${what}: ${a.toFixed(2)} s, not ${b.toFixed(2)} s`);
    const shown = 0.55 + 1 + 0.3; // it rises, stands and leaves
    close(rises[0], 0.7 + 0.3, 'common');
    close(rises[1], rises[0] + shown + 0.3 + 0.5, 'rare');
    close(rises[2], rises[1] + shown + 0.3 + 4, 'exotic');
    close(end, rises[2] + shown + 0.6, 'summary');
});

test('a picture still loading holds the glow, and no rewards go straight to the summary', () => {
    assert.deepEqual(play(['COMMON'], () => false, 8), { rises: [], end: null });
    assert.equal(play([]).end, 0);
});

test('the pretend opening gives as many rewards as asked, drawn with the odds of the game', () => {
    const names = (possible) => {
        let n = 0;
        return pretendRewards(possible, () => (n++ + 0.5) / 15, 15).map(({ name }) => name).join('');
    };
    assert.equal(names([reward('COMMON', 'a', 80), reward('EPIC', 'b', 20)]), 'aaaaaaaaaaaabbb');
    // odds that cannot be read: each one the same
    assert.equal(names([reward('COMMON', 'a', 0), reward('EPIC', 'b', 0), reward('RARE', 'c', 0)]), 'aaaaabbbbbccccc');
    assert.equal(pretendRewards([reward('RARE')], () => 1, 40).length, 40);
    assert.deepEqual(pretendRewards([], Math.random, 15), []);
    assert.equal(RANKS.length, 6);
});

test("one opening takes as many containers as the game's own sum", () => {
    assert.equal(openAmount('common', 40), 15);
    assert.equal(openAmount('epic', 7), 7);
    assert.equal(openAmount('rare', 100), 100);
    assert.equal(openAmount('legendary', 5), 1);
    for (const kind of ['common', 'rare', 'epic', 'legendary']) assert.equal(openAmount(kind, 0), 0);
});

test("the cards at the end stand in the game's own rows", () => {
    const rows = (count) => cardRows(Array.from({ length: count })).map((row) => row.length);
    assert.deepEqual(rows(0), []);
    assert.deepEqual(rows(1), [1]);
    assert.deepEqual(rows(4), [4]);
    assert.deepEqual(rows(5), [3, 2]);
    assert.deepEqual(rows(15), [8, 7]);
    assert.deepEqual(rows(20), [11, 9]);
    assert.deepEqual(rows(40), [11, 10, 9, 8, 2]);
});

test('the Legendary and Exotic cards come last, one by one, and a whole screen of them does not take long', () => {
    assert.deepEqual(cardDelays(['COMMON', 'RARE', 'LEGENDARY', 'EXOTIC']), [0, 60, 370, 790]);
    assert.deepEqual(cardDelays(['EXOTIC']), [0]);
    const many = cardDelays(Array(40).fill('COMMON'));
    assert.ok(many.at(-1) <= 500);
    assert.ok(cardDelays(Array(15).fill('LEGENDARY')).at(-1) <= 1700);
    assert.deepEqual(cardDelays([]), []);
});

test("the card effect is the saved one, and Lightning for anything else", () => {
    for (const id of CARD_EFFECT_IDS) assert.equal(cardEffectOf(id), id);
    for (const other of [null, '', 'toString']) assert.equal(cardEffectOf(other), 'lightning');
});

test("the possible rewards are read from the game's own list, from a tile on the Containers screen", async () => {
    class Rank { constructor(word) { this.k3_1 = 3; this.word = word; } toString() { return this.word; } }
    class Picture { constructor(address) { this.x_1 = { address }; } r95() { return this.x_1.address; } toString() { return 'ResourceImage@1'; } }
    class Description {
        constructor(rank, count, description, name, address) {
            Object.assign(this, { oce_1: new Rank(rank), pce_1: count, qce_1: description, rce_1: name, sce_1: new Picture(address), tce_1: 1.5, uce_1: 'PAINT' });
        }
        m() { return this.rce_1; }
        toString() {
            var t = 'DescriptionRewards [';
            return (t = (t = (t = (t = (t = (t = (t = (t = t + 'category = ' + this.oce_1.toString() + ' ') + 'count = ' + this.pce_1 + ' ') + 'description = ' + this.qce_1 + ' ') + 'name = ' + this.m() + ' ') + 'preview = ' + this.sce_1 + ' ') + 'probability = ' + this.tce_1 + ' ') + 'rewardType = ' + this.uce_1 + ' ') + ']');
        }
    }
    const address = (n) => `https://s.eu.tankionline.com/537/${n}/image.webp`;
    const all = [new Description('COMMON', 250, 'Some\ntext', 'Double damage', address(1)), new Description('EXOTIC', 1, null, 'A name [x]', address(2))];
    // the screen's component: a short random list, and the full one
    const component = { xau_1: { i1nl_1: { a1_1: [all[1]] }, h1nl_1: { a1_1: all } } };
    const { page } = await openPage();
    const tile = { __reactFiber$abc: { stateNode: null, return: { stateNode: component, return: null } } };
    const find = page.document.querySelector;
    page.document.querySelector = (selector) => (selector.includes('RewardCardComponentStyle') ? tile : find.call(page.document, selector));
    const read = JSON.parse(JSON.stringify(page.__kaspPossibleRewards()));
    assert.deepEqual(read, [
        { name: 'Double damage', count: 250, rank: 'COMMON', picture: address(1), chance: 1.5, type: 'PAINT' },
        { name: 'A name [x]', count: 1, rank: 'EXOTIC', picture: address(2), chance: 1.5, type: 'PAINT' },
    ]);
    page.document.querySelector = () => null;
    assert.equal(page.__kaspPossibleRewards().length, 0);
});

test("a reward's picture is cut to what is drawn of it, so every reward fills the same box", () => {
    // 6 x 4 pixels, see-through but for a 2 x 2 block at x 3, y 1 and one faint pixel that counts as empty
    const width = 6;
    const pixels = new Uint8ClampedArray(width * 4 * 4);
    for (const [x, y] of [[3, 1], [4, 1], [3, 2], [4, 2]]) pixels[(y * width + x) * 4 + 3] = 255;
    pixels[(3 * width + 0) * 4 + 3] = 10;
    assert.deepEqual({ ...drawnBox(pixels, width, 4) }, { x: 3, y: 1, width: 2, height: 2 });
    assert.equal(drawnBox(new Uint8ClampedArray(16), 2, 2), null);
});
