// The rewards out of the 3D container (build-plan 47d): the order and the waits of the show, the pretend opening's list, and the
// reader of the game's own list of possible rewards, on classes that write themselves as the game's do (main.3c2ed6ee.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { openPage, ROOT } from './page.mjs';

const bundle = await build({ stdin: { contents: "export * from './src/container_show.ts';", resolveDir: ROOT }, bundle: true, format: 'esm', write: false });
const { pretendRewards, RANKS, showClock } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].contents).toString('base64')}`);

const FRAME = 1 / 60;
const reward = (rank, name = rank) => ({ name, count: 1, rank, picture: `https://s.eu.tankionline.com/${name}/image.webp` });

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

test('the pretend opening takes one reward of every rarity the container has, lowest first', () => {
    const possible = [reward('EPIC', 'a'), reward('COMMON', 'b'), reward('EPIC', 'c'), reward('EXOTIC', 'd')];
    assert.deepEqual(pretendRewards(possible, () => 0.99).map(({ name }) => name), ['b', 'c', 'd']);
    assert.deepEqual(pretendRewards([], Math.random), []);
    assert.equal(RANKS.length, 6);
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
        { name: 'Double damage', count: 250, rank: 'COMMON', picture: address(1) },
        { name: 'A name [x]', count: 1, rank: 'EXOTIC', picture: address(2) },
    ]);
    page.document.querySelector = () => null;
    assert.equal(page.__kaspPossibleRewards().length, 0);
});
