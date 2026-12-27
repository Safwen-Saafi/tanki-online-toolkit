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
function room(look, { light = false, built = async () => {}, broken = () => false } = {}) {
    const drawn = [];
    const given = [];
    let target = null;
    let cut = null;
    let cutting = false;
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
        setScissor: (...box) => (cut = box),
        setScissorTest: (on) => (cutting = on),
        compile() {},
        compileAsync: (scene) => built(scene),
        initTexture: (texture) => given.push(texture),
        getContext: () => ({ LINK_STATUS: 'linked', getProgramParameter: (program, name) => name === 'linked' && !program.broken }),
        properties: { get: (material) => ({ currentProgram: { program: { broken: broken(material) } } }) },
        render: (scene, camera) => drawn.push({ scene, shadows: renderer.shadowMap.autoUpdate, at: camera.position.clone(), onScreen: target === null, seen: !cutting || cut[2] * cut[3] > 0 }),
    };
    const stage = buildRoom(renderer, 'base/', { hue: null, look, light });
    stage.size(1920, 1080);
    const nameOf = (scene) => CONTAINER_KINDS.find((kind) => stage.scene(kind) === scene) ?? (scene === stage.scenes.at(-5) ? 'floor' : scene === stage.scenes.at(-6) ? 'sky' : 'other');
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

// The switch for slow PCs (build-plan 50), which goes with every look: both rooms of a look, with the light containers and without.
const LOOKS = ['eclipse', 'fluid', 'space'];
const SKIES = { eclipse: ['clouds'], fluid: [], space: ['milky', 'nebulae'] };
const both = (look) => [room(look, { light: true }).stage, room(look).stage];
for (const look of LOOKS) test(`a frame of the ${look} look with the light containers is what is behind them and the one in front, with no mirror and no shadow`, async () => {
    read.length = 0;
    let built = 0;
    const { stage, drawn, given, nameOf } = room(look, { light: true, built: async () => built++ });
    await stage.ready;
    const [skies, behind] = [SKIES[look], look === 'fluid' ? ['floor'] : ['sky', 'floor']];
    assert.deepEqual([read, given.length, drawn, built, inRam.size], [skies.flatMap((name) => [0, 1, 2, 3, 4, 5].map((side) => `base/sky-${name}-${side}.webp`)), skies.length, [], behind.length + 1, 0], "the look's own sky, out of RAM; the programs of what is behind and of the painted shadow");
    assert.deepEqual(await stage.planets(), []);
    built = drawn.length = 0;
    assert.deepEqual(stage.scenes.map(nameOf), [...behind, ...CONTAINER_KINDS]);
    for (const scene of stage.scenes) {
        scene.traverse((part) => assert.ok(!(part.isLight && part.castShadow) && !part.material?.isShadowMaterial, `${part.type} has to do with a shadow`));
    }
    stage.arrive('rare');
    stage.move(FRAME, 'rare');
    await stage.warm('rare', stage.slots.rare, false);
    assert.ok(drawn.splice(0).every(({ scene }) => scene.children.length === 0), 'only an empty drawing ahead of it');
    assert.equal(built, 1, 'one program a material, as there is no mirror');
    stage.first('rare');
    assert.deepEqual(drawn.splice(0).map(({ scene, seen }) => [nameOf(scene), seen]), [['rare', false]], 'handed to the graphics card without a pixel of it');
    const seen = () => drawn.splice(0).map(({ scene, onScreen, seen: there }) => `${onScreen && there ? '' : 'not on the screen '}${nameOf(scene)}`);
    stage.render(FRAME, new Map(), () => false);
    assert.deepEqual(seen(), behind, 'nothing fell yet');
    stage.render(FRAME, new Map(CONTAINER_KINDS.map((kind) => [kind, 5])), () => false);
    assert.deepEqual(seen(), [...behind, 'rare']);
    let gone = 0;
    for (const texture of given) texture.addEventListener('dispose', () => gone++);
    stage.free();
    assert.equal(gone, skies.length, 'the sky leaves the graphics card');
});

for (const look of LOOKS) test(`behind the light containers the ${look} look shows what it does behind the full ones, moving too, but for their mirror in the floor`, async () => {
    const [light, full] = both(look);
    for (const stage of [light, full]) await stage.planets();
    const parts = (stage) => stage.scenes.slice(0, -4).flatMap((scene) => scene.children);
    const mirrors = parts(full).filter(({ material }) => material.uniforms.strength !== undefined && material.uniforms.seen !== undefined);
    assert.equal(mirrors.length, 1);
    const [here, there] = [parts(light), parts(full).filter((part) => !mirrors.includes(part))];
    const drawing = (all) => all.map(({ material, geometry, renderOrder }) => [material.vertexShader + material.fragmentShader, geometry.type, renderOrder]);
    assert.deepEqual(drawing(here), drawing(there));
    assert.equal(here.length, { eclipse: 4, fluid: 1, space: here.length }[look]);
    assert.equal(here.filter((part) => planetsIn(codeOf(part)).length > 0).length, look === 'space' ? 4 : 0);
    // the numbers the shaders get, but the pictures
    const numbers = (all) => all.map(({ visible, material: { uniforms } }) => Object.fromEntries([['visible', visible], ...Object.entries(uniforms).filter(([, { value }]) => value?.isTexture !== true).map(([name, { value }]) => [name, JSON.stringify(value)])]));
    const since = new Map(CONTAINER_KINDS.map((kind) => [kind, 5]));
    const moments = [];
    for (const stage of [light, full]) {
        stage.arrive('common');
        stage.loaded(true);
    }
    for (let i = 0; i < 240; i++) {
        for (const stage of [light, full]) {
            stage.move(FRAME, i < 60 ? 'common' : 'epic', i > 200);
            stage.render(FRAME, since, (kind) => i > 180 && kind === 'epic');
        }
        // at4: where the mirror is, which only the full ones have
        const [mine, theirs] = [numbers(here), numbers(there)].map((all) => all.map(({ at4, ...rest }) => rest));
        assert.deepEqual(mine, theirs, `frame ${i}`);
        moments.push(JSON.stringify(mine));
    }
    assert.equal(new Set(moments.slice(120, 180)).size, 60, 'it moves, at rest too');
});

// the dark spot under a container
const spotOf = (stage, kind) => {
    const spots = stage.scene(kind).children.filter((part) => part.isMesh);
    assert.equal(spots.length, 1);
    return spots[0];
};
for (const look of LOOKS) test(`the ${look} look: the painted shadow of a light container comes as it comes down, with the soft shadow of the floor, and goes with it`, () => {
    const [light, full] = both(look);
    const shadow = (stage, kind) => spotOf(stage, kind).material.uniforms.much.value;
    // of all four, as the floor has them (pools: x, z, floor, shadow; the room's state: lit, shadow)
    const { pools, state } = full.scenes.at(-5).children[0].material.uniforms;
    const floorsOwn = () => (look === 'fluid' ? state.value.map((one) => one.y) : pools.value.map((pool) => pool.w));
    const since = new Map();
    const frame = (kind) => {
        for (const stage of [light, full]) {
            stage.move(FRAME, kind);
            stage.render(FRAME, since, () => false);
        }
        const now = CONTAINER_KINDS.map((one) => shadow(light, one));
        assert.deepEqual(now, floorsOwn());
        return Object.fromEntries(CONTAINER_KINDS.map((one, i) => [one, now[i]]));
    };
    for (const stage of [light, full]) stage.arrive('common');
    assert.equal(frame('common').common, 0, 'nothing fell yet');
    since.set('common', 0.1);
    assert.equal(frame('common').common, 0, 'still high above the floor');
    since.set('common', 0.3);
    const falling = frame('common').common;
    assert.ok(falling > 0 && falling < 1, `${falling}`);
    since.set('common', 5);
    assert.equal(frame('common').common, 1);
    since.set('rare', 0);
    assert.equal(frame('rare').common, 1, 'it stays with the container the camera leaves');
    for (let i = 0; i < 90; i++) frame('rare');
    since.set('rare', 5);
    assert.deepEqual(frame('rare'), { common: 0, rare: 1, epic: 0, legendary: 0 });
});

test('the painted shadow of a light container lies flat on the floor under the lights that are added, and holds nothing up', () => {
    const { stage } = room('eclipse', { light: true });
    for (const kind of CONTAINER_KINDS) {
        const spot = spotOf(stage, kind);
        const { array } = spot.geometry.getAttribute('position');
        assert.ok(array.every((value, i) => i % 3 !== 1 || Math.abs(value) < 1e-9), 'at the height of the floor');
        assert.ok(spot.position.length() === 0 && spot.material.transparent && spot.material.depthTest && !spot.material.depthWrite);
        const others = [];
        stage.scene(kind).traverse((part) => part.material !== undefined && part !== spot && others.push(part.renderOrder));
        assert.ok(others.every((order) => order > spot.renderOrder));
    }
});

for (const look of LOOKS) test(`the ${look} look with the light containers: the camera does not drift with the mouse, and says when it moves`, () => {
    const [light, full] = both(look);
    const seen = [light, full].map((stage) => {
        stage.arrive('common');
        stage.move(FRAME, 'common', false);
        const before = stage.camera('common').position.clone();
        stage.mouse(0.5, 0.5);
        for (let i = 0; i < 60; i++) stage.move(FRAME, 'common', false);
        return stage.camera('common').position.distanceTo(before);
    });
    assert.ok(seen[0] === 0 && seen[1] > 0.1, `${seen}`);
    assert.equal(light.moving(), false);
    const until = (what, kind = 'common', opening = false) => {
        assert.equal(light.moving(), true, `${what}: at once`);
        let frames = 0;
        for (; light.moving() && frames < 300; frames++) light.move(FRAME, kind, opening);
        const before = light.camera(kind).position.clone();
        light.move(FRAME, kind, opening);
        assert.ok(frames < 300 && light.camera(kind).position.distanceTo(before) < 0.002, `${what}: ${frames} frames, then ${light.camera(kind).position.distanceTo(before)} m`);
    };
    light.move(FRAME, 'epic', false);
    until('a flight', 'epic');
    light.view.zoom(-300);
    until('the wheel', 'epic');
    light.view.hold();
    assert.equal(light.moving(), true, 'a hand on it');
    light.view.turn(300, 0, FRAME);
    light.view.letGo(false);
    until('let go, it runs on', 'epic');
    light.view.back();
    until('back', 'epic');
    for (let i = 0; i < 120; i++) light.move(FRAME, 'epic', true);
    assert.equal(light.moving(), true, 'the container faces the player');
    until('and turns back', 'epic');
});

for (const look of LOOKS) test(`the ${look} look has the same camera with the light containers, at rest, on a flight, turned and as the container faces the player`, () => {
    const [light, full] = both(look);
    const same = (what) => {
        for (const kind of CONTAINER_KINDS) assert.deepEqual(light.camera(kind).matrixWorld.toArray(), full.camera(kind).matrixWorld.toArray(), `${what}: ${kind}`);
    };
    const each = (work) => [light, full].forEach(work);
    each((stage) => stage.arrive('common'));
    for (const [what, kind, opening] of [['at rest', 'common', false], ['on a flight', 'epic', false], ['facing', 'epic', true]]) {
        for (let i = 0; i < 40; i++) each((stage) => stage.move(FRAME, kind, opening));
        same(what);
    }
    each((stage) => stage.view.turn(-200, 60, FRAME));
    for (let i = 0; i < 40; i++) each((stage) => stage.move(FRAME, 'epic', false));
    same('turned');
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
        for (const [look, late] of [['eclipse', 'sky-clouds-2'], ['space', 'sky-milky-0'], ['space', 'sky-nebulae-5']]) {
            let come = null;
            globalThis.fetch = (address) => (address.includes(late) ? new Promise((resolve) => (come = () => resolve(fetch(address)))) : fetch(address));
            const { stage } = room(look);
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
    const ones = floor.children.filter((one) => planetsIn(codeOf(one)).length > 0);
    assert.deepEqual(ones.map((one) => planetsIn(codeOf(one))), CONTAINER_KINDS.map((kind) => [kind]));
    assert.ok(ones.every((one) => !one.visible));

    done();
    assert.deepEqual(await planets, [], 'none failed');
    const [top, mirror] = floor.children;
    assert.ok(ones.every((one) => one.renderOrder > top.renderOrder && one.renderOrder < mirror.renderOrder), 'over the floor, under the mirror of the containers');
});

// The owner, 2026-12-23: nothing behind the containers moves while they load, and no planet is there before them.
test('in every look nothing behind the containers moves or changes until everything is loaded, then it comes to its speed softly', async () => {
    for (const look of ['eclipse', 'fluid', 'space']) {
        for (const kind of CONTAINER_KINDS) {
            const { stage } = room(look);
            await stage.ready;
            const behind = stage.scenes.slice(0, look === 'fluid' ? 1 : 2);
            const seen = () => JSON.stringify([stage.camera(kind).matrixWorld, behind.flatMap((scene) => scene.children.filter((one) => one.visible)).map(({ material, geometry }) => [
                Object.entries(material.uniforms).map(([name, { value }]) => [name, value?.isTexture ? null : value]), geometry.drawRange])]);
            const run = (seconds) => {
                for (let t = 0; t < seconds; t += FRAME) {
                    stage.move(FRAME, kind);
                    stage.render(FRAME, new Map(), () => false);
                }
            };
            stage.arrive(kind);
            stage.move(0, kind);
            stage.render(0, new Map(), () => false);
            const first = seen();
            run(2);
            await stage.planets();
            stage.loaded(false);
            run(8); // long enough for a comet or a nova
            assert.equal(seen(), first, `${look}, ${kind}: something moved`);
            stage.loaded(true);
            if (look === 'fluid') continue; // its doorways have a test of their own
            const { time } = behind[0].children[0].material.uniforms;
            run(FRAME);
            assert.ok(time.value > 0 && time.value < FRAME / 2, `${look}: it starts softly (${time.value})`);
            run(2);
            const from = time.value;
            stage.render(FRAME, new Map(), () => false);
            assert.ok(Math.abs(time.value - from - FRAME) < 1e-6);
        }
    }
});

test('the eclipse and the fluid behind the container in front are fully lit in the first picture', () => {
    for (const look of ['eclipse', 'fluid']) {
        for (const kind of CONTAINER_KINDS) {
            const { stage } = room(look);
            const lit = stage.scenes[0].children[look === 'eclipse' ? 2 : 0].material.uniforms.state.value;
            stage.arrive(kind);
            stage.move(0, kind);
            stage.render(0, new Map(), () => false);
            assert.deepEqual(lit.map((one) => one.x), CONTAINER_KINDS.map((one) => (one === kind ? 1 : 0)), look);
        }
    }
});

test('the space look: no planet is there until everything is loaded, then the one in front lights up, alone', async () => {
    for (const kind of CONTAINER_KINDS) {
        read.length = 0;
        const { stage } = room('space');
        await stage.ready;
        assert.ok(read.every((address) => address.includes('/sky-')), 'no picture of a planet either');
        const lit = () => stage.scenes[1].children.filter((one) => one.visible).flatMap((one) => planetsIn(codeOf(one)));
        const go = (to, seconds = 2.5) => {
            for (let t = 0; t < seconds; t += FRAME) {
                stage.move(FRAME, to);
                stage.render(FRAME, new Map(), () => false);
            }
        };
        stage.arrive(kind);
        go(kind);
        await stage.planets();
        go(kind);
        assert.deepEqual(lit(), [], `${kind}: built, but the containers are still loading`);
        stage.loaded(true);
        go(kind, 0.1);
        const real = stage.scenes[1].children.find((one) => planetsIn(codeOf(one)).includes(kind));
        assert.deepEqual(lit(), [kind]);
        assert.ok(real.material.uniforms.state.value.x < 0.6, 'it lights up softly');
        go(kind);
        assert.ok(real.material.uniforms.state.value.x > 0.99);
        const next = CONTAINER_KINDS[(CONTAINER_KINDS.indexOf(kind) + 1) % 4];
        go(next);
        assert.deepEqual(lit(), [next]);
    }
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

test('a screen that goes with the button down lets go of the container', () => {
    const flyer = buildFlyer('common');
    const hand = viewHand();
    hand.grab(at(100, 0), flyer, true);
    hand.cancel();
    hand.drag(at(300, 16), flyer);
    assert.ok(!hand.held() && !hand.dragging() && !flyer.turned());
    assert.equal(hand.letGo(at(300, 30), flyer), false);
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
    stage.loaded(true);
    stage.arrive('epic');
    go('epic', true);
    assert.ok(suns().epic.x > 0.99 && suns().epic.y > 0.99 && suns().rare.x < 0.01 && suns().rare.y === 0);
    go('rare', false);
    assert.ok(suns().rare.x > 0.99 && suns().epic.x < 0.01 && suns().epic.y < 0.01);
    assert.ok(Math.abs(time.value - 4.5) < 0.1, 'its time runs, after a soft start of a second');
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
