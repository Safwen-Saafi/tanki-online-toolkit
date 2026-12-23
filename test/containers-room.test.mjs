// The 3D containers in the universe (build-plan 47e): src/containers_3d_room.ts run in Node with a stand-in for the drawing library's renderer,
// which only notes what it is asked to draw. How it looks is the owner's live check; here is where the camera goes and what is drawn.
import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';

const bundle = await build({
    stdin: { contents: "export * from './src/containers_3d_room.ts'; export * from './src/containers_3d_camera.ts'; export * from './src/container_view.ts'; export { CONTAINER_KINDS } from './src/container_kinds.ts'; export { Mesh, MeshStandardMaterial, PerspectiveCamera, Vector3 } from 'three';", resolveDir: ROOT },
    bundle: true,
    format: 'esm',
    write: false,
});
globalThis.document = { createElement: () => ({ getContext: () => null }), createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
const { buildFlyer, buildRoom, CONTAINER_KINDS, holdToOpen, LENS, Mesh, MeshStandardMaterial, PerspectiveCamera, SPOTS, Vector3, viewHand } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].contents).toString('base64')}`);
// the sky's ready pictures: which sides were read, and which are still in RAM
const read = [];
const inRam = new Set();
globalThis.fetch = async (address) => {
    read.push(address);
    return { ok: true, blob: async () => address };
};
globalThis.createImageBitmap = async (address, how) => {
    const picture = { address, how, close: () => inRam.delete(picture) };
    inRam.add(picture);
    return picture;
};
const FRAME = 1 / 60;
const rad = (degrees) => (degrees * Math.PI) / 180;

// built: what compileAsync gives back. broken: a material whose program the graphics card refused.
// first: the kind the screen opens on.
function room(look, { built = async () => {}, broken = () => false, first = 'common' } = {}) {
    const drawn = [];
    const given = [];
    let target = null;
    const renderer = {
        capabilities: { getMaxAnisotropy: () => 1 },
        shadowMap: { autoUpdate: true },
        getDrawingBufferSize: (size) => size.set(1920, 1080),
        setRenderTarget: (to) => (target = to),
        getRenderTarget: () => null,
        getActiveCubeFace: () => 0,
        getActiveMipmapLevel: () => 0,
        xr: {},
        coordinateSystem: 2000, // WebGL's
        clear() {},
        compile() {},
        compileAsync: (scene) => built(scene),
        initTexture: (texture) => given.push(texture),
        getContext: () => ({ LINK_STATUS: 'linked', getProgramParameter: (program, name) => name === 'linked' && !program.broken }),
        properties: { get: (material) => ({ currentProgram: { program: { broken: broken(material) } } }) },
        render: (scene, camera) => drawn.push({ scene, shadows: renderer.shadowMap.autoUpdate, at: camera.position.clone(), onScreen: target === null }),
    };
    const stage = buildRoom(renderer, 'base/', { hue: null, look, first });
    stage.size(1920, 1080);
    const nameOf = (scene) => CONTAINER_KINDS.find((kind) => stage.scene(kind) === scene) ?? (scene === stage.scenes[0] ? 'sky' : scene === stage.scenes[1] ? 'floor' : 'other');
    return { stage, drawn, given, nameOf };
}

test('at rest each container is seen the same way, and its key floats at its place on the screen', () => {
    const { stage } = room();
    for (const kind of CONTAINER_KINDS) {
        stage.arrive(kind);
        stage.move(0, kind);
        const camera = stage.camera(kind);
        const up = rad(14 + SPOTS[kind].tilt);
        const wanted = new Vector3(Math.cos(up) * Math.sin(rad(32)), Math.sin(up), Math.cos(up) * Math.cos(rad(32))).multiplyScalar(4.1).add(new Vector3(0, 0.42, 0));
        assert.ok(camera.position.distanceTo(wanted) < 1e-6, `${kind}: the camera is ${camera.position.distanceTo(wanted)} m off`);
        const key = stage.home(kind).project(camera);
        assert.ok(Math.abs((key.x + 1) / 2 - 0.785) < 1e-6 && Math.abs((1 - key.y) / 2 - 0.36) < 1e-6, `${kind}: its key is at ${(key.x + 1) / 2}, ${(1 - key.y) / 2}`);
        assert.ok(stage.here(kind));
    }
});

test('every flight moves without a jump and ends in front', () => {
    for (const from of CONTAINER_KINDS) {
        for (const to of CONTAINER_KINDS.filter((kind) => kind !== from)) {
            const flyer = buildFlyer(from);
            flyer.go(to);
            const eye = () => {
                const { x, y, z, way, up, far } = flyer.pose;
                return [x - Math.sin(way) * Math.cos(up) * far, y + Math.sin(up) * far, z - Math.cos(way) * Math.cos(up) * far];
            };
            let before = eye();
            let frames = 0;
            while (flyer.done() < 1) {
                flyer.move(FRAME);
                const at = eye();
                assert.ok(Math.hypot(...at.map((x, i) => x - before[i])) < 0.35, `${from} to ${to}: a jump`);
                before = at;
                assert.ok(++frames < 120, `${from} to ${to} takes too long`);
            }
            assert.deepEqual([flyer.pose.x, flyer.pose.z].map((x) => Number(x.toFixed(6))), [...SPOTS[to].at]);
        }
    }
});

test('only the container in front is drawn, once it fell, over the sky and the floor, and mirrored in the floor first', () => {
    const { stage, drawn, nameOf } = room();
    const seen = () => drawn.splice(0).map(({ scene, onScreen }) => (onScreen ? '' : 'mirror ') + nameOf(scene));
    const fallen = new Map(CONTAINER_KINDS.map((kind) => [kind, 5]));
    stage.arrive('rare');
    stage.move(FRAME, 'rare');
    stage.render(FRAME, new Map(), () => false);
    assert.deepEqual(seen(), ['sky', 'floor'], 'nothing fell yet');
    stage.render(FRAME, fallen, () => false);
    assert.deepEqual(seen(), ['mirror rare', 'sky', 'floor', 'rare']);
    // on the way to another one the one left behind stays, whole, until the camera is there
    const shown = (kind) => stage.slots[kind].visible;
    const solid = new Mesh(undefined, new MeshStandardMaterial());
    stage.slots.rare.add(solid);
    for (let i = 0; i < 90; i++) {
        stage.move(FRAME, 'epic');
        stage.render(FRAME, fallen, () => false);
        const now = seen().filter((name) => CONTAINER_KINDS.includes(name));
        assert.ok(!now.includes('common') && !now.includes('legendary'), `${now} at once`);
        if (i < 50) assert.ok(shown('rare') && shown('epic'));
        assert.ok(!solid.material.alphaHash && solid.material.opacity === 1, 'it does not fade');
    }
    assert.deepEqual(CONTAINER_KINDS.filter((kind) => stage.slots[kind].visible), ['epic']);
});

test('on a usual screen the container left behind is out of sight before it is put away', () => {
    const camera = new PerspectiveCamera(LENS, 16 / 9, 0.1, 80);
    for (const from of CONTAINER_KINDS) {
        for (const to of CONTAINER_KINDS.filter((kind) => kind !== from)) {
            const flyer = buildFlyer(from);
            flyer.go(to);
            while (flyer.done() < 1) flyer.move(FRAME);
            const { x, y, z, way, up, far } = flyer.pose;
            camera.position.set(x - Math.sin(way) * Math.cos(up) * far, y + Math.sin(up) * far, z - Math.cos(way) * Math.cos(up) * far);
            camera.lookAt(x, y, z);
            camera.setViewOffset(1920, 1080, -0.02 * 1920, 0, 1920, 1080);
            camera.updateMatrixWorld();
            for (let i = 0; i < 125; i++) {
                const point = new Vector3(SPOTS[from].at[0] - 0.5 + (i % 5) / 4, (Math.floor(i / 5) % 5) * 0.19, SPOTS[from].at[1] - 0.5 + Math.floor(i / 25) / 4).applyMatrix4(camera.matrixWorldInverse);
                if (point.z > -0.1) continue;
                point.applyMatrix4(camera.projectionMatrix);
                assert.ok(Math.abs(point.x) > 1 || Math.abs(point.y) > 1, `${from} is still seen from ${to}`);
            }
        }
    }
});

for (const [look, names] of [['eclipse', ['clouds']], ['space', ['milky', 'nebulae']]]) {
    test(`the ${look} look's painted sky is a ready picture, out of RAM once the graphics card has it, and nothing is painted for it`, async () => {
        read.length = 0;
        const { stage, drawn, given } = room(look);
        await stage.ready;
        assert.deepEqual(read.filter((address) => address.includes('/sky-')).toSorted(), names.flatMap((name) => [0, 1, 2, 3, 4, 5].map((i) => `base/sky-${name}-${i}.webp`)));
        const skies = given.filter((one) => one.isCubeTexture);
        assert.equal(skies.length, names.length);
        for (const { images } of skies) {
            assert.deepEqual(images.map(({ address }) => Number(/(\d)\.webp$/.exec(address)[1])), [0, 1, 2, 3, 4, 5], 'the sides are in their order');
            for (const { how } of images) assert.deepEqual(how, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        }
        assert.equal(inRam.size, 0);
        assert.equal(drawn.length, 0);
    });
}

test('the background is shown only once every ready picture of it is there', async () => {
    const { fetch } = globalThis;
    try {
        for (const [look, late] of [['eclipse', 'sky-clouds-2'], ['space', 'sky-milky-0'], ['space', 'sky-nebulae-5'], ['space', 'planet-common']]) {
            let come = null;
            globalThis.fetch = (address) => (address.includes(late) ? new Promise((resolve) => (come = () => resolve(fetch(address)))) : fetch(address));
            const { stage } = room(look, { first: 'common' });
            let there = false;
            const ready = stage.ready.then(() => (there = true));
            await new Promise((resolve) => setTimeout(resolve, 10));
            assert.equal(there, false, `${late} is not there yet`);
            come();
            await ready;
        }
    } finally {
        globalThis.fetch = fetch;
    }
});

test('a side of the sky that cannot be read is a failure, and the others leave RAM', async () => {
    const { fetch } = globalThis;
    globalThis.fetch = async (address) => (address.endsWith('-3.webp') ? { ok: false, status: 404 } : fetch(address));
    try {
        await assert.rejects(room('space').stage.ready, /could not be read .*3: 404/);
        await new Promise((resolve) => setTimeout(resolve, 5));
        assert.equal(inRam.size, 0);
    } finally {
        globalThis.fetch = fetch;
    }
});

// The planets' programs take Windows seconds on a first open, and the screen was black for that long (owner 2026-12-23).
const PLANETS = { common: 'vec4 gasGiant(', rare: 'vec4 blueStar(', epic: 'vec4 sunPlanet(', legendary: 'vec4 blackHole(' };
const codeOf = (mesh) => mesh.material.fragmentShader;
const stillsOf = (stage) => stage.scenes[1].children.filter((one) => one.material.uniforms.still !== undefined);
const planetsIn = (code) => CONTAINER_KINDS.filter((kind) => code.includes(PLANETS[kind]));

test('the space look: the background is ready without any planet, and each planet is a program of its own', async () => {
    let done = null;
    const asked = [];
    const { stage, drawn } = room('space', {
        built(scene) {
            const planets = scene.children.filter((one) => planetsIn(codeOf(one)).length > 0);
            asked.push(planets.length);
            return planets.length === 0 ? Promise.resolve() : new Promise((resolve) => (done = resolve));
        },
    });
    await stage.ready;
    const [sky, floor] = stage.scenes;
    for (const mesh of [...sky.children, ...floor.children]) assert.deepEqual(planetsIn(codeOf(mesh)), [], 'the background waits for no planet');
    assert.deepEqual(asked, [0, 0]);
    assert.doesNotMatch(codeOf(floor.children[0]), /eclipses\(/, 'the floor mirrors no eclipse in this look');
    assert.match(codeOf(room('eclipse').stage.scenes[1].children[0]), /eclipses\(/);

    const planets = stage.planets();
    let there = false;
    planets.then(() => (there = true));
    await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal(there, false);
    stage.arrive('common');
    stage.move(FRAME, 'common');
    drawn.length = 0;
    stage.render(FRAME, new Map(), () => false);
    assert.equal(drawn.length, 2, 'the sky and the floor are drawn while the planets are being built');
    assert.deepEqual(stillsOf(stage).map((one) => one.visible), [true], 'with the ready picture of the planet in front');
    const ones = floor.children.filter((one) => planetsIn(codeOf(one)).length > 0);
    assert.deepEqual(ones.map((one) => planetsIn(codeOf(one))), CONTAINER_KINDS.map((kind) => [kind]));
    assert.ok(ones.every((one) => !one.visible));

    done();
    assert.deepEqual(await planets, [], 'none failed');
    const [top, mirror] = floor.children;
    assert.ok(ones.every((one) => one.renderOrder > top.renderOrder && one.renderOrder < mirror.renderOrder), 'over the floor, under the mirror of the containers');
});

test('the space look: the planet the screen opens on is there from the first picture, and the real one takes over in the same pose', async () => {
    for (const kind of ['common']) {
        read.length = 0;
        const { stage, given } = room('space', { first: kind });
        const [still, ...more] = stillsOf(stage);
        assert.equal(more.length, 0);
        await stage.ready;
        assert.deepEqual(read.filter((address) => address.includes('planet')), [`base/planet-${kind}.webp`], 'only the one in front is read');
        const { still: picture, spot, state, tune } = still.material.uniforms;
        assert.ok(given.includes(picture.value) && picture.value.image.address === `base/planet-${kind}.webp`);
        assert.equal(picture.value.flipY, false);
        assert.equal(inRam.size, 0);
        const step = (seconds) => {
            stage.move(seconds, kind);
            stage.render(seconds, new Map(), () => false);
        };
        stage.arrive(kind);
        step(0);
        assert.ok(still.visible && state.value.x === 1, `${kind}: it is not fully lit in the first picture`);
        step(2);
        let freed = 0;
        picture.value.addEventListener('dispose', () => freed++);
        await stage.planets();
        const real = stage.scenes[1].children.find((one) => planetsIn(codeOf(one)).includes(kind));
        assert.deepEqual([stillsOf(stage).length, freed], [0, 1], 'its picture is gone');
        assert.equal(real.material.uniforms.time.value, 0, 'the pose of its picture');
        for (const [name, uniform] of Object.entries({ spot, state, tune })) assert.deepEqual(real.material.uniforms[name].value, uniform.value, name);
        step(FRAME);
        assert.ok(real.visible && real.material.uniforms.time.value === FRAME, 'it turns on from there');
    }
});

test('the space look: opened on another container, no planet has a picture and the background waits for none', async () => {
    for (const kind of CONTAINER_KINDS.filter((one) => one !== 'common')) {
        read.length = 0;
        const { stage } = room('space', { first: kind });
        await stage.ready;
        assert.deepEqual([stillsOf(stage).length, read.filter((address) => address.includes('planet'))], [0, []], kind);
    }
});

test('the space look: the ready picture goes dark with the flight to another container', async () => {
    const { stage } = room('space', { first: 'common' });
    await stage.ready;
    const [still] = stillsOf(stage);
    stage.arrive('common');
    for (let t = 0; t < 2.5; t += FRAME) {
        stage.move(FRAME, 'rare');
        stage.render(FRAME, new Map(), () => false);
    }
    assert.equal(still.visible, false);
});

test('in every look what is behind the container in front is fully lit in the first picture', () => {
    for (const look of ['eclipse', 'fluid', 'space']) {
        for (const kind of look === 'space' ? ['common'] : CONTAINER_KINDS) {
            const { stage } = room(look, { first: kind });
            const lit = (look === 'eclipse' ? stage.scenes[0].children[2] : look === 'fluid' ? stage.scenes[0].children[0] : stillsOf(stage)[0]).material.uniforms.state.value;
            stage.arrive(kind);
            stage.move(0, kind);
            stage.render(0, new Map(), () => false);
            assert.deepEqual(look === 'space' ? lit.x : lit.map((one) => one.x), look === 'space' ? 1 : CONTAINER_KINDS.map((one) => (one === kind ? 1 : 0)), look);
        }
    }
});

test('the space look: a planet is drawn once it is built, without waiting for the containers, the one in front alone', async () => {
    const { stage } = room('space', { first: 'epic' });
    await stage.ready;
    const lit = () => stage.scenes[1].children.filter((one) => one.visible).flatMap((one) => planetsIn(codeOf(one)));
    const go = (kind) => {
        for (let t = 0; t < 2.5; t += FRAME) {
            stage.move(FRAME, kind);
            stage.render(FRAME, new Map(), () => false);
        }
    };
    stage.arrive('epic');
    go('epic');
    assert.deepEqual(lit(), []);
    await stage.planets();
    go('epic');
    assert.deepEqual(lit(), ['epic']);
    go('rare');
    assert.deepEqual(lit(), ['rare']);
});

test('the space look: a planet the graphics card refuses is left out and named, the others stay', async () => {
    const { stage } = room('space', { broken: (material) => material.fragmentShader.includes(PLANETS.rare) });
    await stage.ready;
    assert.deepEqual(await stage.planets(), ['rare']);
    assert.deepEqual(stage.scenes[1].children.flatMap((one) => planetsIn(codeOf(one))), ['common', 'epic', 'legendary']);
});

test('the other looks have no planets to wait for', async () => {
    for (const look of ['eclipse', 'fluid']) {
        const { stage, drawn } = room(look);
        await stage.ready;
        assert.deepEqual(await stage.planets(), []);
        assert.equal(drawn.length, 0);
    }
});

test('a container may fall only when the camera is nearly there', () => {
    const { stage } = room();
    stage.arrive('common');
    stage.move(FRAME, 'epic');
    assert.equal(stage.here('epic'), false);
    assert.equal(stage.here('common'), false);
    for (let i = 0; i < 90; i++) stage.move(FRAME, 'epic');
    assert.equal(stage.here('epic'), true);
});

// ---------- turning and zooming ----------
const run = (flyer, seconds) => {
    for (let t = 0; t < seconds; t += FRAME) flyer.move(FRAME);
};
const turnedBy = (flyer) => (flyer.away().turn * 180) / Math.PI;

test('a drag turns the view all the way round, from near the floor to nearly straight above', () => {
    const flyer = buildFlyer('rare');
    flyer.hold();
    let all = 0;
    let before = flyer.pose.way;
    for (let i = 0; i < 100; i++) {
        flyer.turn(-10, 0, FRAME);
        flyer.move(FRAME);
        all += flyer.pose.way - before;
        before = flyer.pose.way;
    }
    assert.ok(all > 2 * Math.PI, `only ${all} radians`);
    for (const [down, end] of [[5000, 82], [-9000, 4]]) {
        flyer.turn(0, down, FRAME);
        run(flyer, 1);
        assert.ok(Math.abs((flyer.pose.up * 180) / Math.PI - end) < 0.5, `it is tilted ${(flyer.pose.up * 180) / Math.PI}`);
    }
});

test('let go, it runs on a little and stops; held still before, it stays', () => {
    for (const stopped of [false, true]) {
        const flyer = buildFlyer('common');
        flyer.hold();
        for (let i = 0; i < 12; i++) {
            flyer.turn(-12, 0, FRAME);
            flyer.move(FRAME);
        }
        flyer.hold(); // the spring may still be behind the mouse: only what comes after counts
        for (let i = 0; i < 3; i++) flyer.turn(-12, 0, FRAME);
        run(flyer, 0.4);
        const at = turnedBy(flyer);
        flyer.letGo(stopped);
        run(flyer, 3);
        const on = turnedBy(flyer) - at;
        assert.ok(stopped ? Math.abs(on) < 0.5 : on > 3 && on < 120, `it ran on ${on} degrees`);
    }
});

test('back goes the short way to the usual view, and a switch from a turned view is one flight without a jump', () => {
    for (const next of ['common', 'epic']) {
        const flyer = buildFlyer('common');
        flyer.turn(-400, 120, FRAME);
        flyer.closer();
        run(flyer, 1);
        assert.ok(flyer.turned() && flyer.zoomed());
        if (next === 'common') flyer.back();
        else flyer.go(next);
        assert.ok(!flyer.turned(), 'the round button goes at once');
        assert.equal(flyer.done() === 1, next === 'common', 'back is no flight to another container');
        let before = flyer.pose;
        for (let i = 0; i < 180; i++) {
            flyer.move(FRAME);
            const now = flyer.pose;
            assert.ok(Math.abs(now.way - before.way) < 0.14 && Math.abs(now.far - before.far) < 0.15, 'a jump');
            before = now;
        }
        assert.ok(Math.abs(turnedBy(flyer)) < 1e-6 && Math.abs(before.far - 4.1) < 1e-6 && Math.abs(before.x - SPOTS[next].at[0]) < 1e-6);
    }
});

test('however it is turned, the camera keeps its distance, and the key keeps its place on the screen', () => {
    const { stage } = room();
    for (const kind of CONTAINER_KINDS) {
        stage.arrive(kind);
        for (let i = 0; i < 60; i++) {
            stage.view.turn(-15, i % 20 < 10 ? 30 : -30, FRAME);
            for (let n = 0; n < 30; n++) stage.move(FRAME, kind);
            stage.view.letGo(true);
            const camera = stage.camera(kind);
            const key = stage.home(kind);
            const far = camera.position.distanceTo(new Vector3(0, 0.42, 0));
            assert.ok(Math.abs(far - 4.1) < 0.05, `${kind}: the camera is ${far} m away`);
            assert.ok(Math.abs(camera.position.distanceTo(key) - key.clone().sub(camera.position).length()) < 1e-9);
            const at = key.project(camera);
            assert.ok(Math.abs((at.x + 1) / 2 - 0.785) < 0.04 && Math.abs((1 - at.y) / 2 - 0.36) < 0.05, `${kind}: the key is at ${(at.x + 1) / 2}, ${(1 - at.y) / 2}`);
        }
    }
});

test('the mouse finds the container under it, the nearest one, and only one that stands', () => {
    const { stage } = room();
    stage.arrive('common');
    stage.move(0, 'common');
    assert.equal(stage.view.under(0.52, 0.5, () => true), 'common');
    assert.equal(stage.view.under(0.52, 0.5, (kind) => kind !== 'common'), null);
    assert.equal(stage.view.under(0.2, 0.97, () => true), null);
});

test('close up the fine shapes show and the key steps aside', () => {
    const { stage } = room();
    stage.arrive('epic');
    stage.move(FRAME, 'epic');
    assert.ok(!stage.close('epic') && !stage.fine('epic'));
    stage.view.closer();
    for (let i = 0; i < 90; i++) stage.move(FRAME, 'epic');
    assert.ok(stage.close('epic') && stage.fine('epic') && !stage.close('rare'));
    stage.view.back();
    for (let i = 0; i < 90; i++) stage.move(FRAME, 'epic');
    assert.ok(!stage.close('epic') && !stage.fine('epic'));
});

// the mouse and the wheel, src/container_view.ts
const at = (clientX, timeStamp) => ({ clientX, clientY: 300, timeStamp });

test('a press that hardly moves is a click, a longer one turns', () => {
    const flyer = buildFlyer('common');
    const hand = viewHand();
    hand.grab(at(100, 0), flyer, true);
    hand.drag(at(102, 10), flyer);
    assert.equal(hand.letGo(at(102, 20), flyer), true);
    assert.ok(!flyer.turned());
    hand.grab(at(100, 100), flyer, true);
    hand.drag(at(160, 116), flyer);
    assert.ok(hand.dragging() && flyer.turned());
    assert.equal(hand.letGo(at(160, 130), flyer), false);
    assert.ok(!hand.held());
});

test('a container that does not stand yet is not turned', () => {
    const flyer = buildFlyer('common');
    const hand = viewHand();
    hand.grab(at(100, 0), flyer, false);
    hand.drag(at(300, 16), flyer);
    assert.equal(hand.letGo(at(300, 30), flyer), false);
    assert.ok(!flyer.turned());
});

test('the wheel switches at the usual zoom, only zooms once close, and switches again after a rest', () => {
    const flyer = buildFlyer('common');
    const hand = viewHand();
    let time = 0;
    const wheel = (by, wait = 50) => hand.wheel(by, (time += wait), flyer);
    assert.equal(wheel(100), false, 'the usual zoom: it switches');
    flyer.closer();
    assert.equal(wheel(-100), true);
    let notches = 0;
    while (flyer.zoomed()) {
        assert.equal(wheel(100), true);
        assert.ok(++notches < 20, 'it never comes out');
    }
    assert.equal(wheel(100), true, 'the same long scroll must not switch');
    assert.equal(wheel(100, 400), false, 'after a rest it switches');
});

test('hold to open: only a whole hold opens, once', () => {
    let can = true;
    let opens = 0;
    const hold = holdToOpen(() => can, () => opens++);
    const run = (seconds) => {
        let last;
        for (let t = 0; t < seconds; t += FRAME) last = hold.move(FRAME);
        return last;
    };
    hold.press();
    run(0.1);
    hold.letGo();
    assert.deepEqual([opens, run(0.1).told], [0, true], 'a quick press opens nothing and says to keep holding');
    assert.deepEqual(run(2), { full: 0, told: false });
    hold.press();
    run(0.5);
    hold.letGo();
    run(1);
    assert.equal(opens, 0, 'let go just before the end');
    hold.press();
    run(0.7);
    run(2);
    assert.equal(opens, 1, 'still held, it does not open again');
    hold.letGo();
    assert.equal(run(0.1).told, false, 'it was held to the end');
    can = false;
    assert.equal(hold.press(), false);
    for (const stop of [() => (can = false), () => hold.cancel()]) {
        can = true;
        run(1);
        hold.press();
        run(0.3);
        stop();
        run(1);
        assert.ok(opens === 1 && !hold.busy());
    }
});

test('only the eclipse of the container in front is lit, it changes with the flight, and it blazes while the lid is open', () => {
    const { stage } = room();
    const { state, time } = stage.scenes[0].children[2].material.uniforms;
    const suns = () => Object.fromEntries(CONTAINER_KINDS.map((kind, i) => [kind, state.value[i]]));
    const go = (kind, open) => {
        for (let t = 0; t < 2.5; t += FRAME) {
            stage.move(FRAME, kind);
            stage.render(FRAME, new Map(), (one) => open && one === kind);
        }
    };
    stage.arrive('epic');
    go('epic', true);
    assert.ok(suns().epic.x > 0.99 && suns().epic.y > 0.99 && suns().rare.x < 0.01 && suns().rare.y === 0);
    go('rare', false);
    assert.ok(suns().rare.x > 0.99 && suns().epic.x < 0.01 && suns().epic.y < 0.01);
    assert.ok(Math.abs(time.value - 5) < 0.1);
});

test('the eclipse left behind stays fully lit for the first half of the flight, never lights up again, and is dark at the end', () => {
    const { stage } = room();
    const { state } = stage.scenes[0].children[2].material.uniforms;
    const [epic, rare] = ['epic', 'rare'].map((kind) => state.value[CONTAINER_KINDS.indexOf(kind)]);
    const step = (kind) => {
        stage.move(FRAME, kind);
        stage.render(FRAME, new Map(), () => false);
    };
    stage.arrive('epic');
    for (let i = 0; i < 150; i++) step('epic');
    const lit = epic.x;
    let before = lit;
    for (let i = 0; i < 70; i++) {
        step('rare');
        if (i < 25) assert.equal(epic.x, lit);
        assert.ok(epic.x <= before);
        before = epic.x;
    }
    assert.ok(epic.x < 0.001 && rare.x > 0.85);
});

test('at the opening the container faces the player in the middle of the screen, the reward in the middle of its lid, and it turns back after', () => {
    // the open lids on a 1920x1080 screen from the front, measured on the models opened by the extension's own rig (2026-12-20): top, bottom
    const LIDS = { common: [254, 558], rare: [238, 566], epic: [193, 495], legendary: [160, 506] };
    const { stage } = room();
    const move = (kind, opening, seconds) => {
        for (let t = 0; t < seconds; t += FRAME) stage.move(FRAME, kind, opening);
    };
    for (const kind of CONTAINER_KINDS) {
        stage.arrive(kind);
        stage.move(0, kind, false);
        const camera = stage.camera(kind);
        const rest = camera.position.clone();
        const at = (point) => {
            const { x, y } = point.project(camera);
            return { x: ((x + 1) / 2) * 1920, y: ((1 - y) / 2) * 1080 };
        };
        for (const mouse of [0, 0.5]) {
            stage.mouse(mouse, 0);
            move(kind, true, 2);
            const aside = Math.abs(Math.atan2(camera.position.x, camera.position.z));
            assert.ok(aside < rad(mouse === 0 ? 0.1 : 2.5) && camera.position.z > 0, `${kind}: seen ${aside} beside its front`);
            assert.ok(Math.abs(at(new Vector3(0, 0.42, 0)).x - 960) < 1, kind);
            const show = stage.show(kind);
            for (const rise of [0.2, 1]) {
                show.set({ picture: {}, rank: 'COMMON', charge: 1, rise, away: 0 }, kind, 0, camera);
                for (const part of show.group.children.filter((one) => one.renderOrder > 0 && one.renderOrder < 4)) {
                    const { x } = at(show.group.localToWorld(part.position.clone()));
                    assert.ok(Math.abs(x - 960) < 0.01, `${kind}: part ${part.renderOrder} is at ${x}`);
                }
            }
            const picture = show.group.children.find((part) => part.renderOrder === 3);
            const middle = at(show.group.localToWorld(picture.position.clone())).y;
            const foot = at(show.foot(kind, camera));
            const [top, bottom] = LIDS[kind];
            if (mouse === 0) assert.ok(Math.abs(middle - (top + bottom) / 2) < 20, `${kind}: the reward is at ${middle}, the lid's middle at ${(top + bottom) / 2}`);
            assert.ok(Math.abs(foot.x - 960) < 0.01 && foot.y > middle && foot.y < bottom + 30, `${kind}: its name is at ${foot.x}, ${foot.y}`);
        }
        stage.mouse(0, 0);
        move(kind, false, 4);
        assert.ok(camera.position.distanceTo(rest) < 0.01, `${kind}: not back, ${camera.position.distanceTo(rest)} m off`);
    }
});

test('the floor is there only round the container in front, and its soft shadow only once it came down', () => {
    const { stage } = room();
    const { pools, state } = stage.scenes[1].children[0].material.uniforms;
    assert.equal(state, stage.scenes[0].children[2].material.uniforms.state, 'the floor mirrors the same eclipses');
    const floor = () => Object.fromEntries(CONTAINER_KINDS.map((kind, i) => [kind, pools.value[i]]));
    stage.arrive('epic');
    stage.move(FRAME, 'epic');
    stage.render(FRAME, new Map(), () => false);
    assert.ok(floor().epic.z === 1 && floor().epic.w === 0 && floor().rare.z === 0);
    stage.render(FRAME, new Map([['epic', 3]]), () => false);
    assert.ok(floor().epic.w === 1);
    for (let t = 0; t < 2.5; t += FRAME) {
        stage.move(FRAME, 'rare');
        stage.render(FRAME, new Map([['epic', 3]]), () => false);
    }
    assert.ok(floor().rare.z > 0.99 && floor().epic.z < 0.01 && floor().epic.w < 0.01);
});

test('the fluid look draws its room with fluid in the doorway behind each container, each on a side of its own, swirling faster with the lid open, and no universe', () => {
    const { stage, drawn } = room('fluid');
    assert.equal(stage.scenes.length, 1 + CONTAINER_KINDS.length, 'the floor scene and one scene a container, no sky');
    const [walls] = stage.scenes[0].children;
    const { kinds, fluid, state, spot } = walls.material.uniforms;
    assert.ok(walls.geometry.getAttribute('way') !== undefined && kinds.value.length === 4 && fluid.value.length === 3);
    const ways = spot.value.map((one) => Math.round((Math.atan2(one.z, one.w) * 180) / Math.PI));
    assert.deepEqual(ways, [0, 90, 180, -90], 'each container looks at a side of the room of its own');
    stage.arrive('rare');
    stage.move(FRAME, 'rare');
    stage.render(FRAME, new Map(), () => false);
    assert.equal(drawn.filter((one) => one.onScreen)[0]?.scene, stage.scenes[0], 'the room is drawn first');
    assert.equal(fluid.value[0].x, 1.7, "the panel's numbers reach the room");
    const rare = state.value[CONTAINER_KINDS.indexOf('rare')];
    // the doorways are full from the first picture, but nothing in them moves until every container is there
    assert.equal(walls.material.uniforms.pour, undefined);
    const swirl = (open) => {
        const from = rare.w;
        for (let t = 0; t < 1; t += FRAME) {
            stage.move(FRAME, 'rare');
            stage.render(FRAME, new Map(), (kind) => open && kind === 'rare');
        }
        return rare.w - from;
    };
    assert.equal(swirl(false), 0);
    stage.loaded(false);
    assert.equal(swirl(false), 0);
    stage.loaded(true);
    const starting = swirl(false);
    const shut = swirl(false);
    assert.ok(starting > 0 && starting < shut, 'it comes to its speed softly');
    swirl(true);
    const opened = swirl(true);
    assert.ok(shut > 0.04 && opened > shut * 2.5 && rare.z > 0.95, `swirled ${shut} shut, ${opened} open`);
    for (let t = 0; t < 3; t += FRAME) {
        stage.move(FRAME, 'rare', true);
        stage.render(FRAME, new Map(), () => true);
    }
    const { swing } = walls.material.uniforms;
    assert.ok(Math.abs(Math.atan2(swing.value.y, swing.value.x) + (32 * Math.PI) / 180) < 0.02, 'the room goes round with the camera as the container comes to face the player');
});
