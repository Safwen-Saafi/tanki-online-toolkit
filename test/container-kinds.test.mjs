// The 3D containers' ring (src/container_kinds.ts, build-plan 47b): which copy of a container stands near the camera, the order
// the four are loaded in, and the glide from one to the next. The file is plain data and sums, so its types are stripped and it runs as it is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './page.mjs';

const { CONTAINER_KINDS, glideStep, goalFor, kindAt, nextFile, placeNear } = await import(pathToFileURL(path.join(ROOT, 'src', 'container_kinds.ts')).href);

const loadOrder = (picked) => {
    const [containers, keys, order] = [new Set(), new Set(), []];
    for (let file = nextFile(picked, containers, keys); file !== undefined; file = nextFile(picked, containers, keys)) {
        (file.key ? keys : containers).add(file.kind);
        order.push(file.key ? `${file.kind} key` : file.kind);
    }
    return order;
};

test('each container stands at the copy of its place nearest the camera, so both sides have a neighbour', () => {
    assert.deepEqual([0, 1, 2, 3].map((i) => placeNear(i, 0)), [0, 1, 2, -1], 'Common in front: Legendary on its left');
    assert.deepEqual([0, 1, 2, 3].map((i) => placeNear(i, 3)), [4, 5, 2, 3], 'Legendary in front: Common on its right, Epic on its left, Rare behind Common');
    assert.equal(placeNear(0, 8), 8, 'two rounds further');
    assert.equal(placeNear(3, -1), -1, 'one step back from the first');
});

test('the picked container is loaded first, then its two neighbours, then the keys, then the one across', () => {
    assert.deepEqual(loadOrder('common'), ['common', 'rare', 'legendary', 'common key', 'rare key', 'legendary key', 'epic', 'epic key']);
    assert.deepEqual(loadOrder('legendary').slice(0, 4), ['legendary', 'common', 'epic', 'legendary key']);
    for (const kind of CONTAINER_KINDS) assert.equal(new Set(loadOrder(kind)).size, 8);
});

test('a kind picked while the others load goes next', () => {
    assert.deepEqual(nextFile('epic', new Set(['common']), new Set()), { kind: 'epic', key: false });
    const three = new Set(['common', 'rare', 'legendary']);
    assert.deepEqual(nextFile('rare', three, new Set(['common'])), { kind: 'epic', key: false }, 'the one across has come beside it');
    assert.deepEqual(nextFile('common', three, new Set(['common'])), { kind: 'rare', key: true });
});

test('one wheel notch goes to the next or previous kind, round both ends', () => {
    assert.deepEqual([0, 1, 2, 3, 4, 5].map(kindAt), ['common', 'rare', 'epic', 'legendary', 'common', 'rare']);
    assert.deepEqual([0, -1, -2, -3, -4].map(kindAt), ['common', 'legendary', 'epic', 'rare', 'common']);
});

test('a picked kind is reached the shortest way round, from where the camera is heading', () => {
    assert.equal(goalFor('legendary', 0), -1, 'Common to Legendary: one step back, not three on');
    assert.equal(goalFor('common', 3), 4, 'Legendary to Common: one step on');
    assert.equal(goalFor('rare', 4), 5);
    for (const goal of [-5, 0, 2, 7]) assert.equal(goalFor(kindAt(goal), goal), goal, 'the kind it is heading to already changes nothing');
});

test('the glide settles on its goal in about its time, never passes it, and takes a new goal on the way', () => {
    const run = (glide, goal, seconds, rate) => {
        let now = { ...glide, done: false };
        let farthest = now.at;
        for (let t = 0; t < seconds && !now.done; t += 1 / rate) {
            now = glideStep(now, goal, 1 / rate);
            farthest = Math.max(farthest, now.at);
        }
        return { ...now, farthest };
    };
    for (const rate of [30, 60, 180]) {
        const near = run({ at: 0, speed: 0 }, 1, 0.7, rate);
        assert.ok(Math.abs(near.at - 1) < 0.05, `at ${rate} frames a second it is ${near.at} after 0.7 s`);
        assert.ok(near.farthest <= 1 + 1e-6, `at ${rate} frames a second it went to ${near.farthest}`);
        const end = run({ at: 0, speed: 0 }, 1, 3, rate);
        assert.deepEqual([end.at, end.speed, end.done], [1, 0, true]);
        const turned = run(run({ at: 0, speed: 0 }, 1, 0.2, rate), 2, 3, rate);
        assert.deepEqual([turned.at, turned.done], [2, true]);
    }
});

test('in the room the picked one and its key come before the neighbours', () => {
    const containers = new Set();
    const keys = new Set();
    const order = [];
    for (let file = nextFile('rare', containers, keys, true); file !== undefined; file = nextFile('rare', containers, keys, true)) {
        (file.key ? keys : containers).add(file.kind);
        order.push(`${file.kind}${file.key ? ' key' : ''}`);
    }
    assert.deepEqual(order.slice(0, 2), ['rare', 'rare key']);
    assert.deepEqual([...order].sort(), CONTAINER_KINDS.flatMap((kind) => [kind, `${kind} key`]).sort());
});
