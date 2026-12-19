// The Containers screen's 3D (build-plan 47b): the owner's 3D containers, drawn with three.js. Built on its own as
// js/containers_3d.js, an ES module the page imports only when the Containers screen first opens
// (src/modules/screens/containers_3d_loader.ts), so the library costs nothing until then. It starts nothing by itself: the loader
// calls it. Every number of the light, the room, the shadow, the lens, the camera and each lid is the owner's approved test page's
// (containers-row.html, 2026-12-19).
import {
    DirectionalLight,
    DoubleSide,
    Group,
    HemisphereLight,
    MathUtils,
    Mesh,
    MeshStandardMaterial,
    NeutralToneMapping,
    PCFSoftShadowMap,
    PerspectiveCamera,
    PlaneGeometry,
    PMREMGenerator,
    Scene,
    ShadowMaterial,
    Texture,
    Vector3,
    WebGLRenderer,
} from 'three';
import type { BufferGeometry, Material, Object3D } from 'three';
import { CONTAINER_KINDS, kindAt, placeNear } from './container_kinds';
import type { ContainerKind } from './container_kinds';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

// One kind of container. aim: the point the camera looks at. pin: the lid's own hinge barrel. shut: the lid as its page has it: the
// angle in degrees that closes it from the model's own half-open pose, about the pin moved by dy and dz, and dx sideways (mm).
// moving: the model's parts that turn with the lid. leaves: the hinge leaves that fold between the lid and the box. latches: the front
// latches, each turned up about its own pin to lock the shut lid; the named patch behind each one shows while it is up. glow: the
// parts whose lamps are dark while the lid is shut.
interface Kind {
    readonly aim: readonly [number, number, number];
    readonly pin: { readonly y: number; readonly z: number };
    readonly shut: { readonly angle: number; readonly dx: number; readonly dy: number; readonly dz: number };
    readonly moving: readonly string[];
    readonly leaves?: string;
    readonly latches?: { readonly parts: readonly string[]; readonly pin: { readonly y: number; readonly z: number }; readonly up: number };
    readonly glow?: readonly string[];
}

const KINDS: Readonly<Record<ContainerKind, Kind>> = {
    common: {
        aim: [0, 0.44, 0.04],
        pin: { y: 0.3743, z: 0.2224 },
        shut: { angle: 28.15, dx: -0.5, dy: -2.5, dz: 34.5 },
        moving: ['lid'],
        leaves: 'leaves',
    },
    rare: {
        aim: [0, 0.42, 0.02],
        pin: { y: 0.2938, z: 0.27 },
        shut: { angle: 37.18, dx: 0, dy: 0, dz: 0 },
        moving: ['lid', 'recess', 'lidPatch', 'handleR', 'handleL'],
    },
    epic: {
        aim: [0, 0.42, 0.02],
        pin: { y: 0.449, z: 0.318 },
        shut: { angle: 22.25, dx: 0, dy: 0, dz: 0 },
        moving: ['lid', 'interior_lid', 'strip_lid', 'hingeL_lid', 'hingeR_lid'],
        latches: { parts: ['latchR', 'latchL'], pin: { y: 0.4335, z: -0.3241 }, up: 155 },
        glow: ['lamps', 'interior'],
    },
    legendary: {
        aim: [0, 0.42, 0.02],
        pin: { y: 0.431, z: 0.326 },
        shut: { angle: 21, dx: 0, dy: 0, dz: 0 },
        moving: ['lid'],
    },
};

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

// The hinge leaves' top and bottom lines (m): the top one follows the lid, the bottom one stays on the box.
const LEAF_TOP = { y: 0.362, z: 0.2694 };
const LEAF_BOTTOM = { y: 0.3421, z: 0.2572 };
const LEAF_LENGTH = Math.hypot(LEAF_TOP.y - LEAF_BOTTOM.y, LEAF_TOP.z - LEAF_BOTTOM.z);

// How far the leaves fold when the lid has turned by this angle about this pin.
function leafFold(angle: number, pinY: number, pinZ: number): number {
    const ry = LEAF_TOP.y - pinY;
    const rz = LEAF_TOP.z - pinZ;
    const topY = pinY + ry * Math.cos(angle) - rz * Math.sin(angle);
    const topZ = pinZ + ry * Math.sin(angle) + rz * Math.cos(angle);
    const dz = topZ - LEAF_BOTTOM.z;
    const bottomY = topY - Math.sqrt(Math.max(0, LEAF_LENGTH * LEAF_LENGTH - dz * dz));
    return Math.atan2(dz, topY - bottomY) - Math.atan2(LEAF_TOP.z - LEAF_BOTTOM.z, LEAF_TOP.y - LEAF_BOTTOM.y) - angle;
}

// A group that turns about a point: what is put in "inside" keeps its place while the group's angle is 0.
function turner(y: number, z: number): { turn: Group; inside: Group } {
    const turn = new Group();
    const inside = new Group();
    turn.position.set(0, y, z);
    inside.position.set(0, -y, -z);
    turn.add(inside);
    return { turn, inside };
}

function part(model: Object3D, name: string): Object3D {
    const found = model.getObjectByName(name);
    if (found === undefined) throw new Error(`the model has no part "${name}"`);
    return found;
}

// The container with its lid shut. The model is only moved, never changed.
function shutContainer(kind: Kind, model: Object3D, sharpness: number): Group {
    model.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.castShadow = true;
        o.receiveShadow = true;
        const material: unknown = o.material;
        if (!(material instanceof MeshStandardMaterial)) return;
        material.side = DoubleSide;
        for (const picture of [material.map, material.normalMap, material.roughnessMap, material.metalnessMap, material.emissiveMap]) {
            if (picture !== null) picture.anisotropy = sharpness;
        }
    });
    const root = new Group();
    root.rotation.y = Math.PI;
    const pinY = kind.pin.y + kind.shut.dy * 0.001;
    const pinZ = kind.pin.z + kind.shut.dz * 0.001;
    const lid = turner(pinY, pinZ);
    const moving = kind.moving.map((name) => part(model, name));
    const leaves = kind.leaves === undefined ? null : part(model, kind.leaves);
    const latchParts = kind.latches?.parts.map((name) => part(model, name)) ?? [];
    for (const name of kind.glow ?? []) {
        const lamp = part(model, name);
        if (lamp instanceof Mesh && lamp.material instanceof MeshStandardMaterial) lamp.material.emissiveIntensity = 0;
    }
    for (const o of [...model.children]) if (!moving.includes(o) && !latchParts.includes(o) && o !== leaves) root.add(o);
    if (kind.latches !== undefined) {
        const latches = turner(kind.latches.pin.y, kind.latches.pin.z);
        latches.inside.add(...latchParts);
        latches.turn.rotation.x = rad(kind.latches.up);
        root.add(latches.turn);
    }
    lid.inside.add(...moving);
    lid.turn.rotation.x = -rad(kind.shut.angle);
    lid.turn.position.x = -kind.shut.dx * 0.001;
    if (leaves !== null) {
        const fold = turner(LEAF_TOP.y, LEAF_TOP.z);
        fold.inside.add(leaves);
        fold.turn.rotation.x = leafFold(lid.turn.rotation.x, pinY, pinZ);
        lid.inside.add(fold.turn);
    }
    root.add(lid.turn);
    return root;
}

export interface Containers3d {
    readonly canvas: HTMLCanvasElement;
    // loads one kind and puts it in the row; a file or a picture that fails throws, and the row stays as it was
    readonly load: (kind: ContainerKind) => Promise<void>;
    // puts the camera at this place in the row: 1 is in front of Rare, 1.5 halfway from Rare to Epic
    readonly look: (at: number) => void;
    // takes the canvas's size on the page
    readonly fit: () => void;
    // draws the row; called only when something changed
    readonly draw: () => void;
    // takes everything off the graphics card: the shapes, the pictures, the shadow, the room and the drawing context
    readonly free: () => void;
}

// The empty row with its light. base: the address of the extension's containers/ folder. Throws when the browser gives no drawing
// context.
export function openContainers(base: string): Containers3d {
    const canvas = document.createElement('canvas');
    // the injector notes the game's own drawing context as the game makes it, and leaves a canvas with this mark out
    canvas.setAttribute('data-kasp-our-canvas', '');
    const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.toneMapping = NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true;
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
    const ground = new Mesh(new PlaneGeometry(60, 60), new ShadowMaterial({ opacity: 0.42 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(key, key.target, rim, rim.target, new HemisphereLight(0xdfe6ff, 0x2a1f35, 0.1), ground);

    // the page's 13 degree half lens is for a 1000 px high picture of a 1080 px high screen; the height sets the containers' size, as
    // the game's own sizes do
    const camera = new PerspectiveCamera(2 * MathUtils.radToDeg(Math.atan((Math.tan(rad(HALF_LENS)) * 1080) / 1000)), 1, 0.02, 40);

    const inRow = new Map<ContainerKind, Group>();
    // parts not drawn yet: drawn once even off the screen, so their shapes and pictures are on the graphics card before a glide shows them
    let fresh: Mesh[] = [];
    let width = 0;
    let height = 0;

    function look(at: number): void {
        for (const [other, container] of inRow) container.position.copy(ROW).multiplyScalar(placeNear(CONTAINER_KINDS.indexOf(other), at) * GAP);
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

    let freed = false;
    // the last load, so freeing waits for it: the library still asks the graphics card about a model it is getting ready
    let busy: Promise<void> = Promise.resolve();

    async function add(kind: ContainerKind): Promise<void> {
        const gltf = await loader.loadAsync(`${base}${kind}.glb`);
        // the loader goes on without a picture it could not unpack (the part would be grey): that is a failure here
        const unpacked: unknown[] = await gltf.parser.getDependencies('texture');
        if (unpacked.some((picture) => picture === null)) throw new Error('a picture of the model could not be unpacked');
        if (freed) return;
        const container = shutContainer(KINDS[kind], gltf.scene, renderer.capabilities.getMaxAnisotropy());
        // its graphics programs are built beside the page's work, before the first drawing needs them
        await renderer.compileAsync(container, camera, scene);
        if (freed) return;
        container.traverse((o) => {
            if (!(o instanceof Mesh)) return;
            o.frustumCulled = false;
            fresh.push(o);
        });
        inRow.set(kind, container);
        scene.add(container);
    }

    function freeAll(): void {
        pictures.dispose();
        scene.traverse((o) => {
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
        load(kind) {
            const loading = add(kind);
            busy = loading.catch(() => {});
            return loading;
        },
        look,
        fit() {
            width = canvas.clientWidth;
            height = canvas.clientHeight;
            if (width === 0 || height === 0) return;
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
            renderer.setSize(width, height, false);
            camera.aspect = width / height;
            camera.setViewOffset(width, height, -(MIDDLE - 0.5) * width, 0, width, height);
        },
        draw() {
            if (width === 0 || height === 0) return;
            renderer.render(scene, camera);
            for (const o of fresh) o.frustumCulled = true;
            fresh = [];
        },
        free() {
            freed = true;
            void busy.then(freeAll);
        },
    };
}
