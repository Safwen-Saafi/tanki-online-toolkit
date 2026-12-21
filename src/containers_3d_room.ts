// The 3D containers in the universe (build-plan 47e, the owner's idea 2026-12-20), part of js/containers_3d.js: one container at a time
// stands on a dark polished floor before an eclipse in space (containers_3d_space.ts draws the sky and the eclipse). Each container has a
// fixed spot and is seen from another side; the camera (containers_3d_camera.ts) flies from spot to spot and is turned by the player. Only
// the container in front is ever seen: the one left behind stays where it is and is put away once the flight is over, when it is long out
// of sight (a fade was ugly to the owner).
// The owner's no's: the garage's floor picture, a wall with gates of light, any line between the floor and the sky (so the floor is only a
// round pool under the container that melts into the stars), the other containers in view, dust (all 2026-12-20).
// How it is drawn (owner's speed review 2026-12-20: the first page kept an RTX 5060 at 95%): the universe and the floor have scenes of their
// own, and so has each container, in its own place's frame, with only its own two lamps and its shadow on the floor. Only the containers in
// sight are drawn; the floor's faint mirror of them is a pass of its own; a container's shadow is drawn again only while something of it
// moves.
import {
    Box3,
    Color,
    Frustum,
    Group,
    HalfFloatType,
    HemisphereLight,
    MathUtils,
    Matrix4,
    Mesh,
    PerspectiveCamera,
    PlaneGeometry,
    Raycaster,
    Scene,
    ShaderMaterial,
    ShadowMaterial,
    Sphere,
    SpotLight,
    Vector2,
    Vector3,
    Vector4,
    WebGLRenderTarget,
} from 'three';
import type { WebGLRenderer } from 'three';
import { CONTAINER_KINDS } from './container_kinds';
import type { ContainerKind, ContainersLook } from './container_kinds';
import { buildFlyer, LENS, NEAR, shortWay, SPOTS, UP } from './containers_3d_camera';
import { buildShow } from './containers_3d_show';
import { buildSpace, ECLIPSES, NOISE } from './containers_3d_space';
import type { Sun } from './containers_3d_space';
import { AIM, atScreen, buildFacing, CAM_YAW, facing, KEY_AT, KEY_DOWN, KEY_RIGHT, MIDDLE, RIM_AT } from './containers_3d_stage';
import type { Stage } from './containers_3d_stage';

const rad = MathUtils.degToRad;

const FALL_FROM = 0.82; // a container falls, and a key comes, once this much of the flight to it is done
const MIRROR = 0.24;
const SHADOW = 0.42;
const SHADOW_DETAIL = 2048;
const FOLLOW = 0.7; // how much the lamps go round with a turned view, so a back is lit as well as a front
const FINE = 3; // m: nearer than this a container shows its fine shapes
// a container's box, round its spot (m), for the mouse
const BOX = { half: 0.55, high: 0.78 };

const FLOOR = 14; // m: the floor reaches this far across
// m: the floor round a container is whole this far from its spot, and gone into the stars this far
const POOL = { whole: 0.9, gone: 3.3 };

// The room's colour: the game colour's hue (degrees), null for the game's own blue. look: the eclipse or the space look.
export interface RoomPick {
    readonly hue: number | null;
    readonly look: ContainersLook;
}
const BLUE_HUE = 208;
// the fire of each container's sun, as the screen shows it
const FIRES: Readonly<Record<ContainerKind, readonly [number, number, number]>> = { common: [0.46, 1, 0.2], rare: [0, 0.83, 1], epic: [1, 0.42, 0.06], legendary: [1, 0.8, 0] };

const RIM = 1.5;
// the point of a container the camera looks at
const sunOf = (kind: ContainerKind): Sun => ({ fire: new Vector3(...FIRES[kind]), at: new Vector3(SPOTS[kind].at[0], AIM, SPOTS[kind].at[1]), up: 0, blaze: 0 });

// ---------- the floor ----------
// pools: each container's x and z, how much of its floor is there, how much of its soft shadow. ways: the sine and cosine of the way the
// camera looks at it. Away from a container the floor lets the stars through, a little more with each step, so it has no edge.
const FLOOR_VERTEX = 'uniform mat4 at4; varying vec4 at; varying vec3 wp; void main() { vec4 w = modelMatrix * vec4(position, 1.0); wp = w.xyz; at = at4 * w; gl_Position = projectionMatrix * viewMatrix * w; }';
const POOLS = `
    uniform vec4 pools[4];
    float pool(vec2 p) {
      float most = 0.;
      for (int i = 0; i < 4; i++) { float f = 1. - smoothstep(${POOL.whole.toFixed(2)}, ${POOL.gone.toFixed(2)}, length(p - pools[i].xy)); most = max(most, pools[i].z * f * f); }
      return most;
    }`;
// tone: the room's colour.
const FLOOR_FRAGMENT = `
    varying vec3 wp;
    uniform vec2 ways[4]; uniform vec3 tone; uniform vec3 eye;
    ${NOISE}
    ${ECLIPSES}
    ${POOLS}
    void main() {
      vec2 p = wp.xz; float much = pool(p);
      if (much < .002) discard;
      float dark = 1.; vec3 glow = vec3(0.);
      for (int i = 0; i < 4; i++) {
        vec2 rel = p - pools[i].xy, at = vec2(dot(rel, vec2(-ways[i].y, ways[i].x)), -dot(rel, ways[i])); float r2 = dot(rel, rel), here = pools[i].z;
        glow += (mix(tone, vec3(.8), .75) * .05 * exp(-r2 / 1.5) + fires[i] * .012 * exp(-r2 / 7.)) * (.4 + .6 * state[i].x) * here;
        vec2 hf = vec2(${Math.cos(CAM_YAW).toFixed(5)}, ${Math.sin(CAM_YAW).toFixed(5)}), hq = abs(vec2(dot(at, hf), dot(at, vec2(-hf.y, hf.x)))) - vec2(.45, .30); float hd = length(max(hq, 0.)) + min(max(hq.x, hq.y), 0.) - .04, ho = max(hd, 0.);
        dark *= 1. - pools[i].w * (.66 * (1. - smoothstep(-.1, .16, hd)) + .25 * exp(-ho * ho / .16));
      }
      float rough = noise(p * 3.) * .6 + noise(p * 9.) * .4;
      vec3 c = (vec3(.004) + glow * (.94 + .12 * rough)) * dark;
      vec4 sun = eclipses(normalize(wp - eye), eye);
      c = c * (1. - sun.a) + sun.rgb;
      gl_FragColor = vec4(c + (n2(gl_FragCoord.xy) - .5) / 255., much);
    }`;
// the floor's faint mirror of the containers (the game draws its garage tank mirrored at 0.2)
const MIRROR_FRAGMENT = `
    uniform sampler2D seen; uniform float strength; varying vec4 at; varying vec3 wp;
    ${POOLS}
    void main() {
      vec2 uv = at.xy / at.w; vec4 sum = vec4(0.);
      for (int i = 0; i < 9; i++) { vec2 o = vec2(float(i - (i / 3) * 3) - 1., float(i / 3) - 1.); sum += texture2D(seen, uv + o * vec2(.0007, .0016)); }
      sum /= 9.; if (sum.a < .003) discard;
      gl_FragColor = vec4(min(sum.rgb / sum.a, vec3(4.)), sum.a * strength * pool(wp.xz));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
// from the screen's -1 to 1 to a picture's 0 to 1
const HALVES = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

export function buildRoom(renderer: WebGLRenderer, pick: RoomPick): Stage {
    renderer.autoClear = false;
    const camera = new PerspectiveCamera(LENS, 1, 0.1, 80);

    const buffer = new Vector2(1, 1);
    const tone = new Color().setHSL((pick.hue ?? BLUE_HUE) / 360, 0.95, 0.62);
    const suns: Readonly<Record<ContainerKind, Sun>> = { common: sunOf('common'), rare: sunOf('rare'), epic: sunOf('epic'), legendary: sunOf('legendary') };
    const space = buildSpace(renderer, camera, tone, buffer, CONTAINER_KINDS.map((kind) => suns[kind]), pick.look);

    const pools = CONTAINER_KINDS.map((kind) => new Vector4(...SPOTS[kind].at, 0, 0));
    const ground = new PlaneGeometry(FLOOR, FLOOR).rotateX(-Math.PI / 2);
    const mirrored = new WebGLRenderTarget(1280, 720, { type: HalfFloatType, samples: 2 });
    const mirrorCamera = new PerspectiveCamera();
    const inMirror = new Matrix4();
    const onFloor = { at4: { value: inMirror }, pools: { value: pools } };
    const floorTop = new Mesh(
        ground,
        new ShaderMaterial({
            transparent: true,
            depthWrite: false,
            toneMapped: false,
            defines: space.defines,
            uniforms: {
                ...space.eclipses,
                ...onFloor,
                ways: { value: CONTAINER_KINDS.map((kind) => new Vector2(Math.sin(rad(SPOTS[kind].way)), Math.cos(rad(SPOTS[kind].way)))) },
                tone: { value: tone },
                eye: { value: camera.position },
            },
            vertexShader: FLOOR_VERTEX,
            fragmentShader: FLOOR_FRAGMENT,
        }),
    );
    const mirror = new Mesh(
        ground,
        new ShaderMaterial({
            transparent: true,
            depthWrite: false,
            uniforms: { ...onFloor, seen: { value: mirrored.texture }, strength: { value: MIRROR } },
            vertexShader: FLOOR_VERTEX,
            fragmentShader: MIRROR_FRAGMENT,
        }),
    );
    const floor = new Scene();
    [floorTop, mirror].forEach((part, i) => {
        part.renderOrder = i;
        part.frustumCulled = false;
        part.position.y = 0.001;
        floor.add(part);
    });

    // A container's own scene, in the frame of its own place, where the camera at rest stands the same way for each: so its key, its
    // keyhole and its rewards need to know nothing of the room. into: from the room into that frame.
    function place(kind: ContainerKind) {
        const spot = SPOTS[kind];
        const turn = rad(spot.way) + Math.PI - CAM_YAW;
        const own = new Scene();
        own.environmentRotation.y = -turn; // the surroundings stay with the room
        const slot = new Group();
        const key = new SpotLight(0xfff1dc, 1.2, 0, 0.5, 0.35, 0);
        const rim = new SpotLight(0xffffff, RIM, 0, 0.5, 0.35, 0);
        key.position.copy(KEY_AT);
        rim.position.copy(RIM_AT);
        // the eclipse behind it lights its edges in its colour
        rim.color.setRGB(...FIRES[kind]).lerp(new Color(0xffffff), 0.35);
        key.castShadow = true;
        key.shadow.bias = -0.0004;
        key.shadow.mapSize.set(SHADOW_DETAIL, SHADOW_DETAIL);
        Object.assign(key.shadow.camera, { near: 1, far: 9 });
        key.shadow.autoUpdate = false;
        key.shadow.needsUpdate = true;
        const ground = new Mesh(new PlaneGeometry(5, 5), new ShadowMaterial({ opacity: SHADOW, depthWrite: false }));
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        const show = buildShow();
        const lamps = new Group();
        lamps.add(key, key.target, rim, rim.target);
        own.add(new HemisphereLight(0xdfe6ff, 0x2a1f35, 0.1), lamps, ground, slot, show.group);
        return {
            kind,
            at: new Vector3(spot.at[0], 0, spot.at[1]),
            pool: pools[CONTAINER_KINDS.indexOf(kind)] ?? new Vector4(),
            sun: suns[kind],
            into: new Matrix4().makeRotationY(turn).setPosition(spot.at[0], 0, spot.at[1]).invert(),
            scene: own,
            slot,
            lamps,
            key,
            rim,
            ground,
            show,
            camera: new PerspectiveCamera(),
            box: new Box3(new Vector3(spot.at[0] - BOX.half, 0, spot.at[1] - BOX.half), new Vector3(spot.at[0] + BOX.half, BOX.high, spot.at[1] + BOX.half)),
            home: new Vector3(),
            keyFace: facing(rad(UP)),
            shown: true,
            lively: 0, // how much longer something of it may move (s)
        };
    }
    type Place = ReturnType<typeof place>;
    const places: Readonly<Record<ContainerKind, Place>> = { common: place('common'), rare: place('rare'), epic: place('epic'), legendary: place('legendary') };
    const all = Object.values(places);

    // sets a container's own camera to the universe's camera, or to the mirror's
    function seenFrom(place: Place, from: PerspectiveCamera): PerspectiveCamera {
        const to = place.camera;
        to.matrix.multiplyMatrices(place.into, from.matrixWorld).decompose(to.position, to.quaternion, to.scale);
        to.projectionMatrix.copy(from.projectionMatrix);
        to.projectionMatrixInverse.copy(from.projectionMatrixInverse);
        to.aspect = camera.aspect;
        to.updateMatrixWorld();
        return to;
    }

    const flyer = buildFlyer('common');
    const straight = buildFacing();
    let front: ContainerKind = 'common';
    let width = 1;
    let height = 1;
    let down = 0;
    const mouse = { x: 0, y: 0, atX: 0, atY: 0 };

    // the place this far from the point looked at, looking this way from this height (radians)
    const standAt = (x: number, y: number, z: number, way: number, up: number, d: number): [number, number, number] => [
        x - Math.sin(way) * Math.cos(up) * d,
        y + Math.sin(up) * d,
        z - Math.cos(way) * Math.cos(up) * d,
    ];
    // the camera at its pose, drifting a little with the mouse
    function aim(dt: number): void {
        const k = 1 - 0.95 ** (dt * 60); // the garage's drift: 5% of the way to the mouse each frame
        mouse.atX += (mouse.x - mouse.atX) * k;
        mouse.atY += (mouse.y - mouse.atY) * k;
        const { x, y, z, way, up, far, lens } = flyer.pose;
        const drift = Math.min(1, far / NEAR) * (1 - 0.75 * straight.done()); // less of it close up, and while the container faces the player
        const a = way + straight.turn() - mouse.atX * 0.3 * drift;
        const u = Math.min(rad(85), Math.max(rad(3), up + mouse.atY * 0.16 * drift));
        camera.fov = lens;
        camera.position.set(...standAt(x, y, z, a, u, far));
        camera.lookAt(x, y, z);
        camera.setViewOffset(width, height, (straight.left() + 0.5 - MIDDLE) * width, -down * height, width, height);
        camera.updateMatrixWorld();
        for (const one of all) seenFrom(one, camera);
    }

    // Where a key floats: at its place on the screen for the camera without its drift and its zoom, so it stands in the room while the
    // camera drifts and goes round with a turned view.
    const rest = new PerspectiveCamera(LENS, 1, 0.1, 80);
    function placeKey(one: Place, turn: number, tilt: number): void {
        const up = rad(UP + SPOTS[one.kind].tilt) + tilt;
        const yaw = CAM_YAW + turn;
        rest.position.set(Math.cos(up) * Math.sin(yaw), Math.sin(up), Math.cos(up) * Math.cos(yaw)).multiplyScalar(NEAR);
        rest.position.y += AIM;
        rest.lookAt(0, AIM, 0);
        rest.aspect = width / height;
        rest.setViewOffset(width, height, -(MIDDLE - 0.5) * width, 0, width, height);
        one.home.copy(atScreen(rest, KEY_RIGHT, KEY_DOWN));
        one.keyFace = facing(rad(UP) + tilt, yaw);
    }

    // Only the one in front is shown, and on the way to it the one left behind.
    function choose(one: Place): void {
        one.shown = one.kind === front || (one.shown && flyer.done() < 1);
        one.slot.visible = one.shown;
    }

    // the lamps of the one in front go round with a turned view, the others' back to their places
    function turnLamps(one: Place, dt: number): void {
        const turn = one.kind === front ? flyer.away().turn + straight.turn() : 0;
        one.lamps.rotation.y += shortWay(turn - (1 - FOLLOW) * Math.sin(turn) - one.lamps.rotation.y) * (1 - Math.exp(-dt * 9));
    }

    const mouseRay = new Raycaster();
    const sight = new Frustum();
    const ball = new Sphere();
    // the fallen containers the camera sees, or (below) sees in the floor
    function inSight(since: ReadonlyMap<ContainerKind, number>, below: boolean): Place[] {
        return all.filter((one) => {
            const time = since.get(one.kind);
            if (time === undefined || !one.shown) return false;
            const falling = time < 2;
            ball.center.copy(one.at).setY(below ? -0.4 : falling ? 1.4 : 0.45);
            ball.radius = falling ? 3 : 1.15;
            return sight.intersectsSphere(ball);
        });
    }

    function drawMirror(seen: readonly Place[]): void {
        mirror.visible = seen.length > 0;
        if (!mirror.visible) return;
        const at = camera.position;
        const way = new Vector3(0, 0, -1).transformDirection(camera.matrixWorld);
        const up = new Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
        mirrorCamera.position.set(at.x, -at.y, at.z);
        mirrorCamera.up.set(-up.x, up.y, -up.z); // the mirrored up, turned round, as a camera cannot be left-handed
        mirrorCamera.lookAt(at.x + way.x, -(at.y + way.y), at.z + way.z);
        mirrorCamera.updateMatrixWorld();
        mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
        mirrorCamera.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
        inMirror.copy(HALVES).multiply(mirrorCamera.projectionMatrix).multiply(mirrorCamera.matrixWorldInverse);
        renderer.shadowMap.autoUpdate = false; // the shadows are drawn once, with the main picture
        renderer.setRenderTarget(mirrored);
        renderer.clear();
        for (const one of seen) {
            one.ground.visible = false;
            renderer.render(one.scene, seenFrom(one, mirrorCamera));
            one.ground.visible = true;
            seenFrom(one, camera);
        }
        renderer.setRenderTarget(null);
        renderer.shadowMap.autoUpdate = true;
    }

    const here = (kind: ContainerKind): boolean => kind === front && flyer.done() >= FALL_FROM;

    return {
        slots: { common: places.common.slot, rare: places.rare.slot, epic: places.epic.slot, legendary: places.legendary.slot },
        scene: (kind) => places[kind].scene,
        camera: (kind) => places[kind].camera,
        show: (kind) => places[kind].show,
        scenes: [space.back, floor, ...all.map((one) => one.scene)],
        keyFace: (kind) => places[kind].keyFace,
        view: {
            hold: flyer.hold,
            turn: flyer.turn,
            letGo: flyer.letGo,
            zoom: flyer.zoom,
            closer: flyer.closer,
            back: flyer.back,
            zoomed: flyer.zoomed,
            turned: flyer.turned,
            under(right, below, standing) {
                mouseRay.setFromCamera(new Vector2(right * 2 - 1, 1 - below * 2), camera);
                const hit = new Vector3();
                const far = (one: Place): number => (mouseRay.ray.intersectBox(one.box, hit) === null ? Infinity : hit.distanceTo(camera.position));
                const [nearest] = all
                    .filter((one) => one.shown && standing(one.kind))
                    .map((one) => ({ kind: one.kind, far: far(one) }))
                    .sort((a, b) => a.far - b.far);
                return nearest === undefined || nearest.far === Infinity ? null : nearest.kind;
            },
        },
        close: (kind) => kind === front && (flyer.zoomed() || flyer.pose.far < 0.85 * NEAR),
        fine: (kind) => Math.hypot(places[kind].at.x - camera.position.x, AIM - camera.position.y, places[kind].at.z - camera.position.z) < FINE,
        // the universe's and the floor's own programs, built beside the page's work
        ready: Promise.all([space.ready, renderer.compileAsync(floor, camera)]),
        surround(light) {
            for (const one of all) one.scene.environment = light;
        },
        arrive(kind) {
            front = kind;
            flyer.arrive(kind);
            straight.reset();
            for (const one of all) {
                one.sun.up = 0; // its eclipse lights up as the screen opens
                one.shown = one.kind === kind;
                one.pool.z = one.shown ? 1 : 0;
            }
        },
        size(w, h) {
            width = w;
            height = h;
            camera.aspect = w / h;
            renderer.getDrawingBufferSize(buffer);
            for (const one of all) placeKey(one, 0, 0);
            aim(0);
        },
        mouse(right, below) {
            mouse.x = right;
            mouse.y = below;
        },
        shift(by) {
            down = by;
        },
        move(dt, to, opening) {
            if (to !== front) {
                front = to;
                flyer.go(to);
            }
            flyer.move(dt);
            straight.move(dt, opening);
            const { turn, tilt } = flyer.away();
            placeKey(places[front], turn + straight.turn(), tilt);
            aim(dt);
        },
        away: (kind) => (kind === front ? 0 : 1),
        here,
        home: (kind) => places[kind].home.clone(),
        // a material has one program for the screen and another for the mirror's picture
        async warm(kind, model) {
            const { scene: own, camera: from } = places[kind];
            renderer.setRenderTarget(mirrored);
            const reflected = renderer.compileAsync(model, from, own);
            renderer.setRenderTarget(null);
            await reflected;
            await renderer.compileAsync(model, from, own);
        },
        first(kind) {
            const one = places[kind];
            // drawn into the mirror's picture, which the next drawing clears
            one.slot.visible = true;
            renderer.setRenderTarget(mirrored);
            renderer.render(one.scene, one.camera);
            renderer.setRenderTarget(null);
            one.slot.visible = one.shown;
        },
        render(dt, since, open) {
            const near = (speed: number): number => 1 - Math.exp(-dt * speed);
            for (const one of all) {
                const fallen = since.get(one.kind);
                // an eclipse lights up as the camera comes to it; the one left behind stays lit until it is nearly out of sight, then goes dark
                if (one.kind !== front) one.sun.up = Math.min(one.sun.up, 1 - MathUtils.smoothstep(flyer.done(), 0.5, 0.95));
                else if (flyer.done() > 0.35) one.sun.up += (1 - one.sun.up) * near(3.5);
                one.sun.blaze += ((open(one.kind) ? 1 : 0) - one.sun.blaze) * near(4);
                one.rim.intensity = RIM * (1 + one.sun.blaze);
                choose(one);
                turnLamps(one, dt);
                // its floor softly comes and goes; its soft shadow closes as it comes down
                one.pool.z += ((one.shown ? 1 : 0) - one.pool.z) * near(5);
                one.pool.w = !one.shown ? 0 : Math.min(1, Math.max(0, ((fallen ?? 0) - 0.2) / 0.21)) ** 2;
                // its key and its lid come to rest a little after the camera has left
                one.lively = one.kind === front || (fallen !== undefined && fallen < 2) ? 2.5 : Math.max(0, one.lively - dt);
                if (one.lively > 0) one.key.shadow.needsUpdate = true;
            }
            sight.setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
            space.move(dt);
            drawMirror(inSight(since, true));
            renderer.clear();
            renderer.render(space.back, camera);
            renderer.render(floor, camera);
            const far = (one: Place): number => one.at.distanceTo(camera.position);
            for (const one of inSight(since, false).sort((a, b) => far(b) - far(a))) renderer.render(one.scene, one.camera);
        },
        free() {
            space.free();
            mirrored.dispose();
            for (const one of all) one.key.dispose();
        },
    };
}
