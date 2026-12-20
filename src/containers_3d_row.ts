// The row of the 3D containers (build-plan 47b), part of js/containers_3d.js: they stand side by side over the screen's own background and
// the camera glides along them. Every number of the light, the shadow, the lens and the camera is the owner's approved test page's
// (containers-row.html, 2026-12-19).
import { DirectionalLight, Group, HemisphereLight, MathUtils, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, Vector3 } from 'three';
import type { WebGLRenderer } from 'three';
import { CONTAINER_KINDS, kindAt, placeNear } from './container_kinds';
import type { ContainerKind } from './container_kinds';
import { KINDS } from './containers_3d_rig';
import { buildShow } from './containers_3d_show';
import { atScreen, buildFacing, CAM_YAW, facing, KEY_AT, KEY_DOWN, KEY_RIGHT, MIDDLE, RIM_AT } from './containers_3d_stage';
import type { Stage } from './containers_3d_stage';

const rad = MathUtils.degToRad;
const HALF_LENS = 13;
const CAM_UP = rad(17);
const CAM_DISTANCE = 3.7;
// the containers stand this far apart (m), along the camera's right, so each one faces the camera as its own page shows it
const GAP = 1.85;
const ROW = new Vector3(Math.cos(CAM_YAW), 0, -Math.sin(CAM_YAW));
const CAM_OFFSET = new Vector3(Math.cos(CAM_UP) * Math.sin(CAM_YAW), Math.sin(CAM_UP), Math.cos(CAM_UP) * Math.cos(CAM_YAW)).multiplyScalar(CAM_DISTANCE);
const UPWARDS = new Vector3(0, 1, 0);
const SHADOW_REACH = 2.2;
const SHADOW_DETAIL = 4096;

export function buildRow(renderer: WebGLRenderer): Stage {
    const scene = new Scene();
    scene.environmentIntensity = 1;

    // the lights go with the place of the container in front, so that one is lit exactly as on its own page
    const key = new DirectionalLight(0xfff1dc, 1.2);
    key.castShadow = true;
    key.shadow.bias = -0.0004;
    key.shadow.radius = 6;
    key.shadow.mapSize.set(SHADOW_DETAIL, SHADOW_DETAIL);
    Object.assign(key.shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 0.5, far: 9 });
    const rim = new DirectionalLight(0xb9d4ff, 0.6);
    // it does not cut the dust that lies on it
    const ground = new Mesh(new PlaneGeometry(60, 60), new ShadowMaterial({ opacity: 0.42, depthWrite: false }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(key, key.target, rim, rim.target, new HemisphereLight(0xdfe6ff, 0x2a1f35, 0.1), ground);

    // the page's 13 degree half lens is for a 1000 px high picture of a 1080 px high screen; the height sets the containers' size, as
    // the game's own sizes do
    const camera = new PerspectiveCamera(2 * MathUtils.radToDeg(Math.atan((Math.tan(rad(HALF_LENS)) * 1080) / 1000)), 1, 0.02, 40);

    const slots: Readonly<Record<ContainerKind, Group>> = { common: new Group(), rare: new Group(), epic: new Group(), legendary: new Group() };
    const rewards = buildShow();
    scene.add(...Object.values(slots), rewards.group);
    let lookingAt = 0;
    const along = ROW.clone();
    let inFront: ContainerKind = 'common';
    let width = 1;
    let height = 1;
    // how far a kind is from the camera's place, with its side: the one in front 0, its neighbours -1 and 1
    const aside = (kind: ContainerKind): number => placeNear(CONTAINER_KINDS.indexOf(kind), lookingAt) - lookingAt;

    function look(at: number): void {
        lookingAt = at;
        const front = new Vector3().copy(ROW).multiplyScalar(at * GAP);
        // the row turns with the camera at the opening, so the others keep their places on the screen
        along.copy(ROW).applyAxisAngle(UPWARDS, straight.turn());
        for (const kind of CONTAINER_KINDS) slots[kind].position.copy(front).addScaledVector(along, aside(kind) * GAP);
        // between two kinds, between the points their own pages look at
        const before = Math.floor(at);
        const aim = new Vector3(...KINDS[kindAt(before)].aim).lerp(new Vector3(...KINDS[kindAt(before + 1)].aim), at - before).add(front);
        camera.position.copy(CAM_OFFSET).applyAxisAngle(UPWARDS, straight.turn()).add(aim);
        camera.lookAt(aim);
        key.position.copy(front).add(KEY_AT);
        key.target.position.copy(front);
        rim.position.copy(front).add(RIM_AT);
        rim.target.position.copy(front);
        ground.position.copy(front);
    }

    const face = facing(CAM_UP);
    const straight = buildFacing();
    let lower = 0;

    function shift(down: number): void {
        lower = down;
        camera.setViewOffset(width, height, (straight.left() + 0.5 - MIDDLE) * width, -down * height, width, height);
    }

    return {
        slots,
        scene: () => scene,
        camera: () => camera,
        // one show for the whole row, at the container in front
        show: () => rewards,
        scenes: [scene],
        face,
        keyFace: () => facing(CAM_UP, CAM_YAW + straight.turn()),
        view: null,
        close: () => false,
        fine: () => false,
        ready: Promise.resolve(),
        surround(light) {
            scene.environment = light;
        },
        look,
        arrive() {
            straight.reset();
        },
        size(w, h) {
            width = w;
            height = h;
            camera.aspect = w / h;
            shift(0);
        },
        mouse() {},
        shift,
        move(dt, front, opening) {
            inFront = front;
            straight.move(dt, opening);
            look(lookingAt);
            shift(lower);
            rewards.group.position.copy(slots[front].position);
        },
        away: (kind) => Math.abs(aside(kind)),
        here: (kind) => kind === inFront && Math.abs(aside(kind)) < 0.35,
        // each key beside its own container, so a glide carries it along
        home: (kind) => atScreen(camera, KEY_RIGHT, KEY_DOWN).addScaledVector(along, aside(kind) * GAP),
        warm: (_kind, model) => renderer.compileAsync(model, camera, scene),
        first() {}, // the next drawing takes it along, on the screen or off it
        render: () => renderer.render(scene, camera),
        free: () => key.dispose(),
    };
}
