// The 3D containers' lid and key (build-plan 47c): src/containers_3d_rig.ts and src/containers_3d_key.ts, run in Node on models made of
// empty parts with the real parts' names. How it looks is the owner's live check; here is only where the key goes and when the lid moves.
import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';

// one bundle with three.js in it, so the test and the code share the same three.js
const bundle = await build({
    stdin: {
        contents: "export * from './src/containers_3d_key.ts'; export * from './src/containers_3d_rig.ts'; export { CONTAINER_FALL_S, KEY_MAGIC_S, LID_MOVES, lidOpenS } from './src/container_kinds.ts'; export * from './src/containers_3d_magic.ts'; export * from './src/containers_3d_fall.ts'; export * from './src/containers_3d_levels.ts'; export { BufferGeometry, Group, Mesh, Object3D, Quaternion, ShaderLib, Vector3 } from 'three';",
        resolveDir: ROOT,
    },
    bundle: true,
    format: 'esm',
    write: false,
});
globalThis.document = { createElement: () => ({ getContext: () => null }) };
const { BufferGeometry, buildFall, buildKey, buildRig, CONTAINER_FALL_S, fallAt, FORGE_FRAGMENT, FORGE_VERTEX, Group, KEY_MAGIC_S, KINDS, LID_MOVES, LID_WAYS, lidOpenS, Mesh, Object3D, Quaternion, ShaderLib, swapLines, takeLevels, Vector3 } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].contents).toString('base64')}`);

const HOLES = { common: [-0.0017, 0.483, 0.218], rare: [0.0937, 0.1729, 0.3563], epic: [0.0004, 0.5602, 0.2088], legendary: [0, 0.379, 0.3522] };
const FRAME = 1 / 60;

function stage(kind) {
    const model = new Object3D();
    const setup = KINDS[kind];
    const names = [...setup.moving, ...(setup.latches?.parts ?? []), ...(setup.glow?.parts ?? []), ...(setup.handles ? ['handleR', 'handleL'] : []), ...(setup.leaves ? [setup.leaves] : [])];
    for (const name of names) {
        const part = new Object3D();
        part.name = name;
        model.add(part);
    }
    const slot = new Group();
    slot.position.set(3, 0, -2);
    const rig = buildRig(setup, model, 1, LID_WAYS[kind]);
    slot.add(rig.root);
    let opened = 0;
    const heard = [];
    const key = buildKey(kind, new Object3D(), slot, rig, 1, () => opened++, null, (moment, inS) => heard.push([moment, inS]));
    slot.add(key.holder);
    const mouse = new Vector3(4, 0.5, -1);
    const home = new Vector3(4, 0.5, -1);
    // 300 px a metre, seen from the front
    const pixels = (point) => ({ x: point.x * 300, y: -point.y * 300 });
    let time = 0;
    const run = (seconds) => {
        for (let t = 0; t < seconds; t += FRAME) {
            time += FRAME;
            rig.move(FRAME);
            key.move({ time, dt: FRAME, here: true, home, face: new Quaternion(), mouse, pixels });
        }
    };
    run(1);
    return { key, rig, slot, mouse, home, run, heard, opened: () => opened };
}

const near = (a, b, far, what) => assert.ok(a.distanceTo(b) < far, `${what}: ${a.distanceTo(b).toFixed(3)} m away`);

for (const kind of Object.keys(HOLES)) {
    test(`${kind}: let go over the keyhole, the key goes in, the lid opens, and both come back`, () => {
        const s = stage(kind);
        const hole = new Vector3(...HOLES[kind]).add(s.slot.position);
        assert.ok(s.key.ready() && s.rig.isShut());
        s.key.take(s.mouse);
        s.mouse.copy(hole);
        s.run(2);
        // over the hole it waits: only letting go puts it in
        assert.equal(s.key.state(), 'held');
        s.key.letGo(true);
        s.run(3);
        assert.equal(s.key.state(), 'seated');
        assert.ok(s.rig.isShut(), 'the lid waits');
        assert.equal(s.opened(), 0);
        s.key.openLid();
        s.key.openLid();
        assert.equal(s.opened(), 1);
        s.run(2);
        assert.ok(!s.rig.isShut(), 'the lid is open');
        s.key.takeBack();
        assert.equal(s.key.state(), 'shutting');
        s.run(6);
        assert.equal(s.key.state(), 'home');
        assert.ok(s.rig.isShut());
        near(s.key.middle(), s.home, 0.05, 'the key from its place');
        assert.equal(s.opened(), 1);
        assert.deepEqual(s.heard.map(([moment]) => moment), ['in', 'seat', 'lid', 'shut']);
    });
}

test('the seated key stands at the hole of the shut container, also in the lid', () => {
    for (const kind of Object.keys(HOLES)) {
        const s = stage(kind);
        s.key.take(s.mouse);
        s.mouse.copy(new Vector3(...HOLES[kind]).add(s.slot.position));
        s.run(2);
        s.key.letGo(true);
        while (s.key.state() === 'in') s.run(FRAME / 2);
        s.slot.updateWorldMatrix(true, true);
        near(s.key.holder.getWorldPosition(new Vector3()), new Vector3(...HOLES[kind]).add(s.slot.position), 0.002, kind);
    }
});

// The server's rewards may come before the key is in, or long after (owner 2026-12-26).
const putIn = (s, kind) => {
    s.key.take(s.mouse);
    s.mouse.copy(new Vector3(...HOLES[kind]).add(s.slot.position));
    s.run(2);
    s.key.letGo(true);
};

test('a lid that may open before the key is in opens as soon as it is, and only that time', () => {
    const s = stage('rare');
    putIn(s, 'rare');
    s.key.openLid();
    assert.equal(s.opened(), 0);
    s.run(1.2);
    assert.equal(s.opened(), 1);
    s.run(1);
    s.key.takeBack(true); // Open more: the key goes in again by itself
    s.run(8);
    assert.equal(s.key.state(), 'seated');
    assert.equal(s.opened(), 1, 'the second time it waits again');
    // the key flew by itself: its own two sounds, the press ending as it is in
    const again = s.heard.slice(-4);
    assert.deepEqual(again.map(([moment]) => moment), ['back', 'glide', 'press', 'seat']);
    assert.ok(Math.abs(again[2][1] - 1.65) < 1e-9 && again[1][1] < again[2][1]);
    assert.ok(s.rig.isShut());
    s.key.openLid();
    assert.equal(s.opened(), 2);
});

test('while it waits the container knocks softly, comes to rest, and the key comes out of the lid that never opened without its sound', () => {
    for (const kind of Object.keys(HOLES)) {
        const s = stage(kind);
        s.key.knock();
        putIn(s, kind);
        s.key.knock();
        s.run(1.5);
        assert.deepEqual(s.heard.map(([moment]) => moment), ['in', 'seat'], `${kind}: only a seated key`);
        s.key.knock();
        s.run(FRAME);
        assert.ok(!s.rig.resting(), `${kind}: something moves`);
        const [moment, down] = s.heard.at(-1);
        assert.equal(moment, 'knock');
        assert.ok(down < 0.5, `${kind}: ${down}`);
        s.run(0.9);
        assert.ok(s.rig.isShut(), `${kind}: shut again before the next one`);
        s.key.takeBack(false);
        s.run(4);
        assert.equal(s.key.state(), 'home');
        assert.equal(s.opened(), 0);
        assert.ok(!s.heard.some(([m]) => m === 'shut' || m === 'lid'), kind);
    }
});

// The lid was open before its sound came (owner 2026-12-26): it moves as long as the game's.
const degrees = (s, kind) => {
    const { angle, more } = { ...KINDS[kind].shut, more: KINDS[kind].more };
    const turned = -s.rig.root.children.at(-1).rotation.x * (180 / Math.PI);
    const second = s.rig.lid.parent.rotation.x * (180 / Math.PI);
    return (angle - turned + second) / (angle + more);
};
for (const kind of Object.keys(HOLES)) {
    test(`${kind}: the lid jumps loose, hangs, and swings open as long as the game's, and four times faster with Skip`, () => {
        const { pop, high, hang, swing } = LID_MOVES[kind];
        const whole = KINDS[kind].shut.angle + KINDS[kind].more;
        for (const times of [1, 4]) {
            const s = stage(kind);
            s.rig.openWide();
            s.rig.hurry(times);
            const at = [];
            for (let t = FRAME; t < lidOpenS(kind) / times + 0.2; t += FRAME) {
                s.run(FRAME / 2);
                at.push([t * times, degrees(s, kind)]);
            }
            const open = (time) => at.findLast(([t]) => t <= time)[1];
            assert.ok(open(pop - 0.02) < 1e-6, 'still shut');
            assert.ok(Math.abs(open(pop + hang) * whole - high) < 1.5, `${open(pop + hang) * whole} degrees while it hangs`);
            assert.ok(open(pop + hang + swing / 2) < 0.7, 'half its swing is not open yet');
            assert.ok(open(pop + hang + swing + 0.1) > 0.94);
            assert.equal(at.at(-1)[1].toFixed(6), '1.000000');
            s.run(3);
            assert.ok(s.rig.resting());
            s.rig.shut();
            s.run(3);
            assert.ok(s.rig.isShut());
        }
    });
}

test('to look inside, the lid still opens at once', () => {
    const s = stage('rare');
    s.rig.open();
    s.run(0.35);
    assert.ok(degrees(s, 'rare') > 0.9);
});

test('let go anywhere else, or broken off over the keyhole, the key flies back and the lid stays shut', () => {
    for (const [overHole, place] of [[true, new Vector3(4.2, 0.9, -1)], [false, new Vector3(...HOLES.rare).add(new Vector3(3, 0, -2))]]) {
        const s = stage('rare');
        s.key.take(s.mouse);
        s.mouse.copy(place);
        s.run(2);
        s.key.letGo(overHole);
        assert.equal(s.key.state(), 'home');
        s.run(3);
        near(s.key.middle(), s.home, 0.05, 'the key from its place');
        assert.ok(s.rig.isShut());
        assert.equal(s.opened(), 0);
    }
});

test('another container picked while the lid is open: the key is home again and the lid shuts', () => {
    const s = stage('epic');
    s.key.take(s.mouse);
    s.mouse.copy(new Vector3(...HOLES.epic).add(s.slot.position));
    s.run(2);
    s.key.letGo(true);
    s.key.openLid();
    s.run(3);
    assert.ok(!s.rig.isShut());
    s.key.reset();
    assert.equal(s.key.state(), 'home');
    assert.equal(s.key.holder.parent, s.slot);
    s.run(5);
    assert.ok(s.rig.isShut());
});

test('the magic entrance: the key is made once, and only counts when it was seen whole', () => {
    const slot = new Group();
    const rig = buildRig(KINDS.rare, stage('rare').rig.root, 1, LID_WAYS.rare);
    let entered = 0;
    const key = buildKey('rare', new Object3D(), slot, rig, 1, () => {}, () => entered++);
    slot.add(key.holder);
    const parts = slot.children.length;
    const home = new Vector3(4, 0.5, -1);
    const pixels = (point) => ({ x: point.x * 300, y: -point.y * 300 });
    let time = 0;
    const run = (seconds, here) => {
        for (let t = 0; t < seconds; t += FRAME) {
            time += FRAME;
            key.move({ time, dt: FRAME, here, home, face: new Quaternion(), mouse: home, pixels });
        }
    };
    run(3, false);
    run(0.8, true);
    assert.equal(entered, 0, 'the sparks still fly in');
    assert.ok(!key.ready());
    // left before the flash: it starts anew
    run(0.5, false);
    run(0.8, true);
    assert.equal(entered, 0);
    run(1, true);
    assert.equal(entered, 1);
    assert.ok(key.ready(), 'it stands at its full size and can be taken');
    run(KEY_MAGIC_S, true);
    assert.equal(slot.children.length, parts - 1, 'the sparks are gone');
    near(key.middle(), home, 0.05, 'the key from its place');
    run(1, false);
    run(2, true);
    assert.equal(entered, 1);
});

test("the key's own glow finds its lines in three.js's material", () => {
    const { vertexShader, fragmentShader } = ShaderLib.physical;
    assert.match(swapLines(vertexShader, FORGE_VERTEX), /vForge = /);
    assert.match(swapLines(fragmentShader, FORGE_FRAGMENT), /forgeBehind < 0\.0 \) discard[\s\S]*totalEmissiveRadiance \+= forgeTint/);
});

test('a container falls from over the screen, is never in the floor, and stands flat and still in time', () => {
    const model = new Object3D();
    const fall = buildFall(model, 1);
    const body = model.parent;
    for (let t = 0; t < 3; t += FRAME) assert.equal(fall.move(FRAME), null);
    assert.ok(body.position.y > 10, 'it waits out of sight until it is let go');
    fall.drop();
    const knocks = [];
    let last = Infinity;
    for (let t = 0; t < CONTAINER_FALL_S; t += FRAME) {
        const knock = fall.move(FRAME);
        if (knock !== null) knocks.push(knock);
        // its lower edge: half its foot (0.45 m) from its middle
        const edge = body.position.y - 0.45 * Math.abs(Math.sin(body.rotation.z));
        assert.ok(edge > -1e-9, `${edge} m in the floor`);
        assert.ok(edge <= last + 1e-9, 'it only goes down');
        last = edge;
    }
    assert.deepEqual(knocks, ['hit', 'flat']);
    assert.ok(fallAt(CONTAINER_FALL_S).still);
    assert.ok(Math.abs(body.position.y) < 1e-9 && Math.abs(body.rotation.z) < 1e-9);
});

test('a landing shakes the lid and the handles, and they come to rest; latches hold the lid', () => {
    for (const kind of ['common', 'rare', 'epic']) {
        const s = stage(kind);
        s.rig.jolt(1);
        s.run(0.05);
        assert.equal(s.rig.isShut(), kind === 'epic', kind);
        s.run(4);
        assert.ok(s.rig.isShut(), kind);
    }
});

test('a container shows its lighter shapes, and the fine ones when asked', () => {
    // as the loader gives them: a part of one material is drawn itself, one of two materials holds a piece for each
    const shape = (name) => Object.assign(new BufferGeometry(), { name });
    const drawn = (name) => new Mesh(shape(name));
    const model = new Group();
    const lid = drawn('lid');
    const lidLight = drawn('lid light');
    lidLight.userData.lod = 1;
    lid.add(lidLight);
    const latch = new Group();
    const latchPieces = [drawn('steel'), drawn('rubber')];
    const latchLight = new Group();
    latchLight.userData.lod = 1;
    latchLight.add(drawn('steel light'), drawn('rubber light'));
    latch.add(...latchPieces, latchLight);
    const badge = drawn('badge');
    model.add(lid, latch, badge);
    const names = () => [lid, ...latchPieces, badge].map((part) => part.geometry.name);
    const levels = takeLevels(model);
    assert.deepEqual(names(), ['lid light', 'steel light', 'rubber light', 'badge']);
    let drawings = 0;
    model.traverse((o) => (drawings += o instanceof Mesh ? 1 : 0));
    assert.equal(drawings, 4, 'a lighter shape is drawn beside its part');
    levels.show(true);
    assert.deepEqual(names(), ['lid', 'steel', 'rubber', 'badge']);
});

test('the view turned round the container takes the key along, in the hand too', () => {
    const { key, slot } = stage('rare');
    const centre = new Vector3(0, 0.42, 0);
    const start = new Vector3(0.7, 0.5, 1.3);
    let angle = 0;
    let time = 0;
    const step = () => {
        const face = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), angle);
        const there = start.clone().applyQuaternion(face).add(centre).add(slot.position);
        time += FRAME;
        key.move({ time, dt: FRAME, here: true, home: there, face, mouse: there, pixels: (point) => ({ x: point.x * 300, y: -point.y * 300 }) });
        return there;
    };
    for (let i = 0; i < 300; i++) step();
    for (const held of [false, true]) {
        if (held) key.take(step());
        for (let i = 0; i < 60; i++) {
            angle += 0.1; // a whole turn in about a second
            const there = step();
            const far = key.middle().distanceTo(there);
            assert.ok(far < 0.08, `${held ? 'held' : 'floating'}: ${far} m from its place`);
        }
        assert.equal(key.state(), held ? 'held' : 'home');
    }
});
