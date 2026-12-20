// The Containers screen's 3D (build-plan 47b and 47c): the owner's 3D containers and their keys, drawn with three.js. Built on its own as
// js/containers_3d.js, an ES module the page imports only when the Containers screen first opens
// (src/modules/screens/containers_3d_loader.ts), so the library costs nothing until then. It starts nothing by itself: the loader
// calls it. Every number of the light, the room, the shadow, the lens, the camera and each lid is the owner's approved test page's
// (containers-row.html, 2026-12-19); the keys' numbers are those of his report on containers-keys.html (2026-12-19).
import {
    Box3,
    DirectionalLight,
    Group,
    HemisphereLight,
    MathUtils,
    Mesh,
    NeutralToneMapping,
    PCFSoftShadowMap,
    PerspectiveCamera,
    PlaneGeometry,
    PMREMGenerator,
    Points,
    Quaternion,
    Ray,
    Scene,
    ShadowMaterial,
    Sprite,
    Texture,
    TextureLoader,
    Vector3,
    WebGLRenderer,
} from 'three';
import type { BufferGeometry, Material, Object3D } from 'three';
import { CONTAINER_KINDS, kindAt, placeNear } from './container_kinds';
import type { ContainerKind } from './container_kinds';
import type { ShowStep } from './container_show';
import { buildFall } from './containers_3d_fall';
import type { Fall } from './containers_3d_fall';
import { buildKey } from './containers_3d_key';
import type { ContainerKey } from './containers_3d_key';
import { buildRig, KINDS } from './containers_3d_rig';
import type { Rig } from './containers_3d_rig';
import { buildShow } from './containers_3d_show';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

const rad = MathUtils.degToRad;
const HALF_LENS = 13;
const MIDDLE = 0.52; // the container in front stands at 52% of the screen's width
const CAM_YAW = rad(32);
const CAM_UP = rad(17);
const CAM_DISTANCE = 3.7;
// the row: the containers stand this far apart (m), along the camera's right, so each one faces the camera as its own page shows it
const GAP = 1.85;
const ROW = new Vector3(Math.cos(CAM_YAW), 0, -Math.sin(CAM_YAW));
const CAM_OFFSET = new Vector3(Math.cos(CAM_UP) * Math.sin(CAM_YAW), Math.sin(CAM_UP), Math.cos(CAM_UP) * Math.cos(CAM_YAW)).multiplyScalar(CAM_DISTANCE);
// the lights, from the place of the container in front, so that one is lit exactly as on its own page
const KEY_AT = new Vector3(-1.6, 3.2, 2.2);
const RIM_AT = new Vector3(2, 1.6, -2.4);
const SHADOW_REACH = 2.2;
const SHADOW_DETAIL = 4096;

// The key of the container in front floats on its right: its place on the screen (of the width and the height), and how far from the
// camera it is (m, so it passes in front of every part of the container). The rest of its numbers are in containers_3d_key.ts.
const KEY_RIGHT = 0.785;
const KEY_DOWN = 0.36;
const KEY_DEPTH = 2.75;
// the picture's jolt when a container lands in front: of its height, how fast it swings (1/s) and dies away (1/s); a neighbour's is
// weaker, and so is the second knock as the container comes down flat
const JOLT = { far: 0.011, beat: 62, fade: 15, neighbour: 0.3, flat: 0.4 };
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
// the key turned to the camera
const FACE = new Quaternion().setFromAxisAngle(Y, CAM_YAW).multiply(new Quaternion().setFromAxisAngle(X, -CAM_UP));

export interface Containers3d {
    readonly canvas: HTMLCanvasElement;
    // loads one kind and puts it in the row, high over its place; a file or a picture that fails throws, and the row stays as it was
    readonly load: (kind: ContainerKind) => Promise<void>;
    // lets a loaded one fall into its place (once; nothing after that)
    readonly drop: (kind: ContainerKind) => void;
    // loads the key of one kind; a failure throws, and the container stays without a key. It comes with its magic
    // entrance, the first time its container stands in front; entered: called once it is whole
    readonly loadKey: (kind: ContainerKind, entered: () => void) => Promise<void>;
    // puts the camera at this place in the row: 1 is in front of Rare, 1.5 halfway from Rare to Epic
    readonly look: (at: number) => void;
    // takes the canvas's size on the page
    readonly fit: () => void;
    // draws the row and the key of the kind in front, at this time (s), dt seconds after the last drawing
    readonly draw: (time: number, dt: number, front: ContainerKind) => void;
    // the rewards rising out of the container in front: what the next drawing shows of them, null for nothing
    readonly showReward: (step: ShowStep | null) => void;
    // the key of the kind in front, with the mouse at this place on the page. overKey: the mouse is on it and it can be taken
    readonly overKey: (x: number, y: number) => boolean;
    readonly takeKey: (x: number, y: number) => void;
    readonly moveKey: (x: number, y: number) => void;
    // lets the key go: over its keyhole it goes in, anywhere else it flies back; false: it flies back wherever it is
    readonly letGoKey: (overHole: boolean) => void;
    // the seated key comes out again, after the lid has shut
    readonly returnKey: () => void;
    // a key is in use: in the hand, on its way in or out, or in its keyhole
    readonly keyBusy: () => boolean;
    // every key at once back to floating, every lid shut
    readonly resetKeys: () => void;
    // takes everything off the graphics card: the shapes, the pictures, the shadow, the room and the drawing context
    readonly free: () => void;
}

// The empty row with its light. base: the address of the extension's containers/ folder. Throws when the browser gives no drawing
// context. seated: called when a key is in its keyhole and the lid starts to open. landed: called as a falling container hits the floor,
// with true for the one in front.
export function openContainers(base: string, seated: (kind: ContainerKind) => void, landed: (inFront: boolean) => void): Containers3d {
    const canvas = document.createElement('canvas');
    // the injector notes the game's own drawing context as the game makes it, and leaves a canvas with this mark out
    canvas.setAttribute('data-kasp-our-canvas', '');
    const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.toneMapping = NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true;
    renderer.localClippingEnabled = true; // the part of a key inside the box is not drawn
    renderer.shadowMap.type = PCFSoftShadowMap;
    const pictures = new KTX2Loader().setTranscoderPath(`${base}basis/`).detectSupport(renderer);
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(pictures);

    const scene = new Scene();
    const roomMaker = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const roomLight = roomMaker.fromScene(room, 0.04);
    scene.environment = roomLight.texture;
    scene.environmentIntensity = 1;
    room.dispose();
    roomMaker.dispose();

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

    // each kind's place in the row: the container stands in it, and its key and keyhole light with it
    const slots: Readonly<Record<ContainerKind, Group>> = { common: new Group(), rare: new Group(), epic: new Group(), legendary: new Group() };
    scene.add(...Object.values(slots));
    const rigs = new Map<ContainerKind, Rig>();
    const falls = new Map<ContainerKind, Fall>();
    const jolt = { strength: 0, since: 0 };
    // the combo show's dust; without it a container lands without dust
    const dust = new TextureLoader().loadAsync(`${base}../showroom/ufo-dust.png`).catch(() => null);
    const rewards = buildShow();
    let rewardStep: ShowStep | null = null;
    scene.add(rewards.group);
    const keys = new Map<ContainerKind, ContainerKey>();
    let lookingAt = 0;
    let inFront: ContainerKind = 'common';
    const mouse = { right: 0, down: 0 };
    // parts not drawn yet: drawn once even off the screen, so their shapes and pictures are on the graphics card before a glide shows them
    let fresh: Mesh[] = [];
    let width = 0;
    let height = 0;

    function look(at: number): void {
        lookingAt = at;
        CONTAINER_KINDS.forEach((kind, i) => slots[kind].position.copy(ROW).multiplyScalar(placeNear(i, at) * GAP));
        const front = new Vector3().copy(ROW).multiplyScalar(at * GAP);
        // between two kinds, between the points their own pages look at
        const before = Math.floor(at);
        const aim = new Vector3(...KINDS[kindAt(before)].aim).lerp(new Vector3(...KINDS[kindAt(before + 1)].aim), at - before).add(front);
        camera.position.copy(aim).add(CAM_OFFSET);
        camera.lookAt(aim);
        key.position.copy(front).add(KEY_AT);
        key.target.position.copy(front);
        rim.position.copy(front).add(RIM_AT);
        rim.target.position.copy(front);
        ground.position.copy(front);
    }

    // The point KEY_DEPTH in front of the camera at this place on the screen (0 to 1 of its width and height).
    function atScreen(right: number, down: number): Vector3 {
        camera.updateMatrixWorld();
        const way = new Vector3(right * 2 - 1, 1 - down * 2, 0.5).unproject(camera).sub(camera.position);
        return way.multiplyScalar(KEY_DEPTH / way.dot(camera.getWorldDirection(new Vector3()))).add(camera.position);
    }

    // A point's place on the screen, as if the screen were 1080 px high.
    function pixels(point: Vector3): { readonly x: number; readonly y: number } {
        const { x, y } = point.clone().project(camera);
        return { x: ((x + 1) / 2) * 1080 * camera.aspect, y: ((1 - y) / 2) * 1080 };
    }

    // Each key beside its own container, so a glide carries it along; only the one in front is there, the others shrink away.
    function moveKeys(time: number, dt: number): void {
        const home = atScreen(KEY_RIGHT, KEY_DOWN);
        const held = atScreen(mouse.right, mouse.down);
        for (const [kind, key] of keys) {
            const away = placeNear(CONTAINER_KINDS.indexOf(kind), lookingAt) - lookingAt;
            const here = kind === inFront && Math.abs(away) < 0.35;
            key.move({ time, dt, here, home: home.clone().addScaledVector(ROW, away * GAP), face: FACE, mouse: held, pixels });
        }
    }

    // The containers on their way down; one out of sight just stands there.
    function moveFalls(dt: number): void {
        for (const [kind, fall] of falls) {
            const away = Math.abs(placeNear(CONTAINER_KINDS.indexOf(kind), lookingAt) - lookingAt);
            if (away > 1.5) {
                fall.skip();
                continue;
            }
            const knock = fall.move(dt);
            if (knock === null) continue;
            const strength = knock === 'hit' ? 1 : JOLT.flat;
            rigs.get(kind)?.jolt(strength);
            if (knock === 'hit') landed(away < 0.5);
            jolt.strength = strength * (away < 0.5 ? 1 : JOLT.neighbour);
            jolt.since = 0;
        }
        if (jolt.strength === 0) return;
        const left = jolt.strength * Math.exp(-JOLT.fade * jolt.since);
        if (left < 0.02) jolt.strength = 0;
        shift(jolt.strength === 0 ? 0 : left * JOLT.far * Math.cos(JOLT.beat * jolt.since));
        jolt.since += dt;
    }

    // the picture's place on the canvas: lower by this much of its height
    function shift(down: number): void {
        camera.setViewOffset(width, height, -(MIDDLE - 0.5) * width, -down * height, width, height);
    }

    function mouseAt(x: number, y: number): void {
        const box = canvas.getBoundingClientRect();
        mouse.right = (x - box.left) / box.width;
        mouse.down = (y - box.top) / box.height;
    }

    function overKey(x: number, y: number): boolean {
        const key = keys.get(inFront);
        if (key?.ready() !== true) return false;
        mouseAt(x, y);
        const way = atScreen(mouse.right, mouse.down).sub(camera.position).normalize();
        return new Ray(camera.position, way).intersectsBox(new Box3().setFromObject(key.holder).expandByScalar(0.02));
    }

    let freed = false;
    // the last load, so freeing waits for it: the library still asks the graphics card about a model it is getting ready
    let busy: Promise<void> = Promise.resolve();

    async function read(file: string): Promise<Object3D> {
        const gltf = await loader.loadAsync(`${base}${file}.glb`);
        // the loader goes on without a picture it could not unpack (the part would be grey): that is a failure here
        const unpacked: unknown[] = await gltf.parser.getDependencies('texture');
        if (unpacked.some((picture) => picture === null)) throw new Error('a picture of the model could not be unpacked');
        return gltf.scene;
    }

    // Puts a model in the scene; false when everything was freed meanwhile.
    async function put(model: Object3D, place: Object3D): Promise<boolean> {
        // its graphics programs are built beside the page's work, before the first drawing needs them
        await renderer.compileAsync(model, camera, scene);
        if (freed) return false;
        model.traverse((o) => {
            if (!(o instanceof Mesh)) return;
            o.frustumCulled = false;
            fresh.push(o);
        });
        place.add(model);
        return true;
    }

    async function add(kind: ContainerKind): Promise<void> {
        const model = await read(kind);
        if (freed) return;
        const rig = buildRig(KINDS[kind], model, renderer.capabilities.getMaxAnisotropy());
        const fall = buildFall(rig.root, CONTAINER_KINDS.indexOf(kind) % 2 === 0 ? 1 : -1, FACE, await dust);
        if (!(await put(fall.group, slots[kind]))) return;
        rigs.set(kind, rig);
        falls.set(kind, fall);
    }

    async function addKey(kind: ContainerKind, entered: () => void): Promise<void> {
        const rig = rigs.get(kind);
        if (rig === undefined) throw new Error('its container is not there');
        const model = await read(`${kind}-key`);
        if (freed) return;
        const key = buildKey(kind, model, slots[kind], rig, renderer.capabilities.getMaxAnisotropy(), () => seated(kind), entered);
        // the entrance's own programs too, so its first frames do not wait for them
        await renderer.compileAsync(slots[kind], camera, scene);
        if (freed) return;
        if (await put(key.holder, slots[kind])) keys.set(kind, key);
    }

    // freeing waits for this load
    function waited(loading: Promise<void>): Promise<void> {
        busy = loading.catch(() => {});
        return loading;
    }

    function freeAll(): void {
        pictures.dispose();
        rewards.set(null, 0, camera, 0);
        scene.traverse((o) => {
            if (o instanceof Points) {
                o.geometry.dispose();
                o.material.map?.dispose();
                o.material.dispose();
            }
            if (o instanceof Sprite) {
                o.material.map?.dispose();
                o.material.dispose();
            }
            if (!(o instanceof Mesh)) return;
            (o.geometry as BufferGeometry).dispose();
            const material = o.material as Material;
            for (const value of Object.values(material)) if (value instanceof Texture) value.dispose();
            material.dispose();
        });
        key.dispose();
        roomLight.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
    }

    return {
        canvas,
        load: (kind) => waited(add(kind)),
        drop: (kind) => falls.get(kind)?.drop(),
        loadKey: (kind, entered) => waited(addKey(kind, entered)),
        look,
        fit() {
            width = canvas.clientWidth;
            height = canvas.clientHeight;
            if (width === 0 || height === 0) return;
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
            renderer.setSize(width, height, false);
            camera.aspect = width / height;
            shift(0);
        },
        draw(time, dt, front) {
            if (width === 0 || height === 0) return;
            inFront = front;
            moveFalls(dt);
            for (const rig of rigs.values()) rig.move(dt);
            moveKeys(time, dt);
            rewards.group.position.copy(slots[front].position);
            rewards.set(rewardStep, time, camera, CAM_YAW);
            if (rewardStep === null) rewards.lend(keys.get(front)?.light() ?? null);
            renderer.render(scene, camera);
            for (const o of fresh) o.frustumCulled = true;
            fresh = [];
        },
        showReward(step) {
            rewardStep = step;
        },
        overKey,
        takeKey(x, y) {
            mouseAt(x, y);
            keys.get(inFront)?.take(atScreen(mouse.right, mouse.down));
        },
        moveKey: mouseAt,
        letGoKey(overHole) {
            for (const key of keys.values()) key.letGo(overHole);
        },
        returnKey() {
            for (const key of keys.values()) key.takeBack();
        },
        keyBusy: () => [...keys.values()].some((key) => key.state() !== 'home'),
        resetKeys() {
            for (const key of keys.values()) key.reset();
        },
        free() {
            freed = true;
            void busy.then(freeAll);
        },
    };
}
