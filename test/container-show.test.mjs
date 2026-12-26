// The rewards out of the 3D container (build-plan 47d): the order and the waits of the show, the opening's amount, and the
// reader of the rewards the server gave, on classes that write themselves as the game's do (main.3c2ed6ee.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { openPage, ROOT } from './page.mjs';

const bundle = await build({ stdin: { contents: "export * from './src/container_show.ts'; export { CARD_EFFECT_IDS, cardEffectOf } from './src/card_effects.ts'; export { containerSounds, pieceStart, piecesOf } from './src/container_sounds.ts'; export { LID_MOVES, lidOpenS } from './src/container_kinds.ts';", resolveDir: ROOT }, bundle: true, format: 'esm', write: false });
const { CARD_EFFECT_IDS, cardDelays, drawnBox, cardEffectOf, cardRows, containerSounds, joinRewards, LID_MOVES, lidOpenS, loadRewards, openAmount, pieceStart, piecesOf, RANKS, showClock } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].contents).toString('base64')}`);

const FRAME = 1 / 60;
const reward = (rank, name = rank, chance = 1) => ({ name, count: 1, rank, picture: `https://s.eu.tankionline.com/${name}/image.webp`, chance, type: 'paint' });

const LID = lidOpenS('epic');
// when each reward starts to rise, and when the summary comes (s)
function play(ranks, ready = () => true, most = 60) {
    const clock = showClock(ranks, LID);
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
    close(rises[0], LID + 0.3, 'common');
    close(rises[1], rises[0] + shown + 0.3 + 0.5, 'rare');
    close(rises[2], rises[1] + shown + 0.3 + 4, 'exotic');
    close(end, rises[2] + shown + 0.6, 'summary');
});

test('a picture still loading holds the glow, and no rewards go straight to the summary', () => {
    assert.deepEqual(play(['COMMON'], () => false, 8), { rises: [], end: null });
    assert.equal(play([]).end, 0);
    // the lid has swung open before the first glow
    for (const kind of ['common', 'rare', 'epic', 'legendary']) {
        const { pop, hang, swing } = LID_MOVES[kind];
        assert.ok(lidOpenS(kind) > pop + hang + swing, kind);
    }
});

test("one opening takes as many containers as the game's own sum", () => {
    assert.equal(openAmount('common', 40), 15);
    assert.equal(openAmount('epic', 7), 7);
    assert.equal(openAmount('rare', 100), 100);
    assert.equal(openAmount('legendary', 5), 1);
    for (const kind of ['common', 'rare', 'epic', 'legendary']) assert.equal(openAmount(kind, 0), 0);
    assert.equal(RANKS.length, 6);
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

test('the same rewards stand on one card with their total, where the first of them stood', () => {
    const card = (rank, name, count, type, n = 1) => ({ reward: { name, count, rank, picture: `https://s.eu.tankionline.com/${n}/image.webp`, chance: 0, type }, rank });
    const cards = [
        card('COMMON', 'Crystals', 1000, 'crystals', 1),
        card('COMMON', 'Nitro', 3, 'nitro'),
        card('COMMON', 'Crystals', 500, 'crystals', 2),
        card('COMMON', 'A paint', 1, ''),
        card('COMMON', 'Another paint', 1, ''),
        card('COMMON', 'A paint', 1, ''),
        card('RARE', 'Crystals', 5000, 'crystals'),
        card('COMMON', 'Crystals', 1000, 'crystals', 3),
    ];
    const joined = joinRewards(cards).map(({ reward, rank }) => `${rank} ${reward.name} ${reward.count} ${reward.picture.split('/')[3]}`);
    assert.deepEqual(joined, ['COMMON Crystals 2500 1', 'COMMON Nitro 3 1', 'COMMON A paint 2 1', 'COMMON Another paint 1 1', 'RARE Crystals 5000 1']);
    // the show's own list is left as it was
    assert.equal(cards[0].reward.count, 1000);
    assert.deepEqual(joinRewards([]), []);
});

test("the game's opening sound is cut so each piece's hit falls on the key's own moment", () => {
    const cut = { from: 1, hit: 1.25, to: 2 };
    // a hit due later than the piece's lead: the piece waits, from its start
    assert.deepEqual(pieceStart(cut, 0.5), { wait: 0.25, offset: 1 });
    // due sooner: it starts at once, further in, so the hit still lands on time
    const soon = pieceStart(cut, 0.1);
    assert.equal(soon.wait, 0);
    assert.ok(Math.abs(soon.offset - 1.15) < 1e-9);
    for (const kind of ['common', 'rare', 'epic', 'legendary']) {
        const pieces = [...piecesOf(kind, 'back', 0.3), ...piecesOf(kind, 'in', 0.63), ...piecesOf(kind, 'seat', 0), ...piecesOf(kind, 'lid', 0)];
        for (const { cut: c } of pieces) assert.ok(c.from < c.to && c.hit < c.to, `${kind}: ${JSON.stringify(c)}`);
        // the key comes back, goes in, clicks, and the lid swings: in the file's own order
        const hits = pieces.map(({ cut: c }) => c.hit);
        assert.deepEqual(hits, [...hits].sort((a, b) => a - b), kind);
        // the lid's two sounds fall on its jump and on its swing
        const { pop, hang } = LID_MOVES[kind];
        assert.deepEqual(piecesOf(kind, 'lid', 0).map(({ hitIn }) => hitIn), [pop + 0.04, pop + hang], kind);
        // Open more: the press ends as the lock's click begins, the flight comes before it
        const [[press], [click], [glide]] = ['press', 'seat', 'glide'].map((moment) => piecesOf(kind, moment, 0));
        assert.equal(press.cut.to, click.cut.from, kind);
        assert.equal(press.cut.hit, press.cut.to, kind);
        assert.ok(glide.cut.hit < press.cut.to, kind);
    }
    // the lid lands: its knock on the landing, the lock a moment later, for every kind
    for (const kind of ['common', 'rare', 'epic', 'legendary']) {
        const shut = piecesOf(kind, 'shut', 0.22);
        assert.deepEqual(shut.map(({ hitIn }) => Math.round(hitIn * 100) / 100), [0.22, 0.38], kind);
        for (const { cut: c } of shut) assert.ok(c.from <= c.hit && c.hit < c.to, `${kind}: ${JSON.stringify(c)}`);
        // the knock of a container that waits: the lid's own, alone
        assert.deepEqual(piecesOf(kind, 'knock', 0.33), [{ cut: shut[0].cut, hitIn: 0.33 }], kind);
    }
});

test("Skip: what plays goes faster, and the lid's sounds still to come come sooner", async (t) => {
    const made = [];
    const param = () => ({ value: 1, setValueAtTime() {}, linearRampToValueAtTime() {} });
    const context = {
        currentTime: 0, state: 'running', destination: {}, close: async () => {}, decodeAudioData: async () => ({ duration: 9 }),
        createGain: () => ({ gain: param(), connect: (to) => to }),
        createBufferSource() {
            const source = { playbackRate: param(), stopped: false, connect: (to) => to, start: (at, offset) => Object.assign(source, { at, offset }), stop: () => (source.stopped = true) };
            made.push(source);
            return source;
        },
    };
    const before = { AudioContext: globalThis.AudioContext, fetch: globalThis.fetch, window: globalThis.window };
    t.after(() => Object.assign(globalThis, before));
    Object.assign(globalThis, { AudioContext: class { constructor() { return context; } }, fetch: async () => ({ arrayBuffer: async () => null }), window: { __kaspContainerVolume: () => 1 } });
    const sounds = containerSounds();
    await sounds.load('');
    sounds.key('legendary', 'lid', 0);
    const [loose, swing] = made;
    context.currentTime = 0.48;
    sounds.speed(4);
    assert.deepEqual([loose.playbackRate.value, loose.stopped, swing.stopped], [4, false, true]);
    assert.equal(made.length, 3);
    assert.ok(Math.abs(made[2].at - (0.48 + 0.4 / 4)) < 1e-9, `${made[2].at}`);
    assert.deepEqual([made[2].offset, made[2].playbackRate.value], [4.3, 4]);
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

test("the opened rewards are read from the game's store, and a failed opening says so", async () => {
    class Rank { constructor(word) { this.k3_1 = 3; this.word = word; } toString() { return this.word; } }
    class Picture { constructor(address) { this.x_1 = { address }; } r95() { return this.x_1.address; } toString() { return 'ResourceImage@1'; } }
    // ContainerGivenItem, as main.3c2ed6ee.js writes it of itself
    class Given {
        constructor(rank, count, name, address, type) {
            Object.assign(this, { cce_1: new Rank(rank), dce_1: count, ece_1: null, fce_1: 7, gce_1: new Picture(address), hce_1: name, ice_1: type });
        }
        toString() {
            return `ContainerGivenItem [category = ${this.cce_1} count = ${this.dce_1} garageItemCategory = null garageItemId = ${this.fce_1} image = ${this.gce_1} name = ${this.hce_1} rewardType = ${this.ice_1} ]`;
        }
    }
    const address = (n) => `https://s.eu.tankionline.com/537/${n}/image.webp`;
    const { page } = await openPage();
    let state = null;
    page.__kaspContainerState = () => state;
    assert.equal(page.__kaspContainerOpened(), null);
    state = { rewards: { array_1: [new Given('RARE', 500, 'Crystals', address(1), 'crystals'), new Given('EPIC', 1, 'A [name]', address(2), '')] }, text: 'LootBoxes(openingFailed=false, isOpening=true)' };
    assert.deepEqual(JSON.parse(JSON.stringify(page.__kaspContainerOpened())), {
        failed: false,
        rewards: [
            { name: 'Crystals', count: 500, rank: 'RARE', picture: address(1), chance: 0, type: 'crystals' },
            { name: 'A [name]', count: 1, rank: 'EPIC', picture: address(2), chance: 0, type: '' },
        ],
    });
    // the test server's addresses come from the page
    Object.defineProperty(page.document, 'baseURI', { value: 'https://test.tankionline.com/play/', configurable: true });
    state = { rewards: { array_1: [new Given('COMMON', 3, 'Nitro', '../resources/537/1/image.webp', 'nitro')] }, text: 'LootBoxes(openingFailed=false)' };
    const [read] = page.__kaspContainerOpened().rewards;
    assert.equal(read.picture, 'https://test.tankionline.com/resources/537/1/image.webp');
    state = { rewards: { array_1: [] }, text: 'LootBoxes(openingFailed=true)' };
    assert.deepEqual(JSON.parse(JSON.stringify(page.__kaspContainerOpened())), { failed: true, rewards: [] });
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

test("the rewards are ready once every picture is there or has failed, and the same picture is loaded once", async (t) => {
    const images = [];
    globalThis.Image = class { constructor() { images.push(this); } };
    t.after(() => delete globalThis.Image);
    const loaded = loadRewards([reward('EPIC', 'b'), reward('COMMON', 'a'), reward('COMMON', 'a'), reward('NONE', 'c')]);
    assert.deepEqual(loaded.rewards.map(({ rank }) => rank), ['COMMON', 'COMMON', 'EPIC'], 'in the order of the show');
    assert.equal(images.length, 2);
    let ready = false;
    loaded.ready.then(() => (ready = true));
    const rest = () => new Promise((resolve) => setTimeout(resolve, 1));
    images[0].onerror();
    await rest();
    assert.deepEqual([loaded.pictures, ready], [[null, null, undefined], false]);
    images[1].onerror();
    await rest();
    assert.deepEqual([loaded.pictures, ready], [[null, null, null], true]);
});
