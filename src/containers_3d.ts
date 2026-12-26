// The Containers screen's 3D (build-plan 47b, 47c and 47e): the owner's 3D containers and their keys, drawn with three.js. Built on its own
// as js/containers_3d.js, an ES module the page imports only when the Containers screen first opens
// (src/modules/screens/containers_3d_loader.ts), so the library costs nothing until then. It starts nothing by itself: the loader
// calls it. Here are the files, the falls, the keys and the rewards; what the containers stand in is a stage of its own, the room
// (containers_3d_room.ts). The keys' numbers are those of the owner's report on
// containers-keys.html (2026-12-19).
import { Box3, Mesh, NeutralToneMapping, PCFSoftShadowMap, PMREMGenerator, Points, Ray, Sprite, Texture, Vector3, WebGLRenderer } from 'three';
import type { BufferGeometry, Material, Object3D, WebGLRenderTarget } from 'three';
import { CONTAINER_FALL_S, CONTAINER_KINDS } from './container_kinds';
import type { ContainerKind, KeyMoment } from './container_kinds';
import type { ShowStep } from './container_show';
import { buildFall } from './containers_3d_fall';
import type { Fall } from './containers_3d_fall';
import { buildKey } from './containers_3d_key';
import type { ContainerKey } from './containers_3d_key';
import { takeLevels } from './containers_3d_levels';
import type { Levels } from './containers_3d_levels';
import { buildPace } from './containers_3d_pace';
import { keepOnCardOnly, release } from './containers_3d_release';
import { buildRig, KINDS, LID_WAYS } from './containers_3d_rig';
import type { Rig } from './containers_3d_rig';
import { buildRoom } from './containers_3d_room';
import type { RoomPick } from './containers_3d_room';
import { atScreen } from './containers_3d_stage';
import type { View } from './containers_3d_stage';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

// the picture's jolt when a container lands in front: of its height, how fast it swings (1/s) and dies away (1/s); a neighbour's is
// weaker, and so is the second knock as the container comes down flat
const JOLT = { far: 0.011, beat: 62, fade: 15, neighbour: 0.3, flat: 0.4 };
// with the light containers the picture is drawn at this much of the page's width and height, and the browser makes it bigger
const LIGHT_SIZE = 0.75;

export interface Containers3d {
    readonly canvas: HTMLCanvasElement;
    // done once the empty room can be drawn; a failure throws
    readonly ready: Promise<unknown>;
    // builds the planets behind the containers, once, after ready (Stage.planets); gives back the kinds that stay without one
    readonly planets: () => Promise<readonly ContainerKind[]>;
    // loads one kind and puts it in its place, high over the screen; a file or a picture that fails throws, and nothing is added
    readonly load: (kind: ContainerKind) => Promise<void>;
    // lets a loaded one fall into its place (once; nothing after that), as soon as the camera comes to it
    readonly drop: (kind: ContainerKind) => void;
    // it has fallen and stands still
    readonly standing: (kind: ContainerKind) => boolean;
    // loads the key of one kind; a failure throws, and the container stays without a key. It comes with its magic
    // entrance, the first time its container stands in front; entered: called once it is whole
    readonly loadKey: (kind: ContainerKind, entered: () => void) => Promise<void>;
    // no key comes before this
    readonly showKeys: () => void;
    // the kinds without keys: their key shrinks away once it is back in its floating place, and comes again when they have keys
    readonly keyless: (kinds: readonly ContainerKind[]) => void;
    // the camera is at once in front of this kind; otherwise it flies by itself to the kind in front (draw)
    readonly arrive: (kind: ContainerKind) => void;
    // the mouse anywhere on the page: the camera drifts a little with it
    readonly mouse: (x: number, y: number) => void;
    // turning and zooming the container in front
    readonly view: Omit<View, 'under'>;
    // the nearest standing container under this place on the page, null for none
    readonly under: (x: number, y: number) => ContainerKind | null;
    // takes the canvas's size on the page
    readonly fit: () => void;
    // Is the browser's frame at this time (ms) drawn: every one, but with the light containers (containers_3d_pace.ts). front: the kind the drawing
    // would have in front, busy: something moves that the scene does not know of
    readonly due: (time: number, front: ContainerKind, busy: boolean) => boolean;
    // draws the containers and the key of the kind in front, at this time (s), dt seconds after the last drawing
    readonly draw: (time: number, dt: number, front: ContainerKind) => void;
    // the rewards rising out of the container in front: what the next drawing shows of them, null for nothing
    readonly showReward: (step: ShowStep | null) => void;
    // the opening is on, from the lid's first move to the end of the summary: the container faces the player
    readonly opening: (on: boolean) => void;
    // every container and key is loaded (see Stage.loaded)
    readonly loaded: (done: boolean) => void;
    // how far down the page (px) the reward of the container in front ends, as the last drawing had it
    readonly underReward: () => number;
    // the key of the kind in front, with the mouse at this place on the page. overKey: the mouse is on it and it can be taken
    readonly overKey: (x: number, y: number) => boolean;
    readonly takeKey: (x: number, y: number) => void;
    readonly moveKey: (x: number, y: number) => void;
    // lets the key go: over its keyhole it goes in, anywhere else it flies back; false: it flies back wherever it is
    readonly letGoKey: (overHole: boolean) => void;
    // Looking inside, without a key: this kind stands in front and its lid may be moved; it is open; opens or shuts it. It stays as it is
    // until it is moved again, and while it is open its key steps aside.
    readonly canPeek: (kind: ContainerKind) => boolean;
    readonly peeked: (kind: ContainerKind) => boolean;
    readonly peek: (kind: ContainerKind) => void;
    // this kind's lid may open: as soon as its key is in the keyhole
    readonly openLid: (kind: ContainerKind) => void;
    // Skip: this kind's lid opens this many times faster, until its next opening
    readonly hurryLid: (kind: ContainerKind, times: number) => void;
    // a soft knock from inside this kind, while its seated key waits for that
    readonly knock: (kind: ContainerKind) => void;
    // the seated key comes out again, after the lid has shut; more: then it goes in again by itself and the lid opens anew (Open more)
    readonly returnKey: (more?: boolean) => void;
    // a key is in use: in the hand, on its way in or out, or in its keyhole
    readonly keyBusy: () => boolean;
    // every key at once back to floating, every lid shut
    readonly resetKeys: () => void;
    // takes everything off the graphics card: the shapes, the pictures, the shadow, the room and the drawing context
    readonly free: () => void;
}

// The empty room. base: the address of the extension's containers/ folder. Throws when the browser gives no drawing
// context. opens: called when a lid starts to open for its key. landed: called as a falling container hits the floor or is caught,
// with true for the one in front. pick: how the room looks. heard: a key's moments the opening sounds follow (container_sounds.ts).
export function openContainers(
    base: string,
    opens: (kind: ContainerKind) => void,
    landed: (inFront: boolean) => void,
    pick: RoomPick,
    heard: (kind: ContainerKind, moment: KeyMoment, inS: number) => void,
): Containers3d {
    const canvas = document.createElement('canvas');
    // the injector notes the game's own drawing context as the game makes it, and leaves a canvas with this mark out
    canvas.setAttribute('data-kasp-our-canvas', '');
    // the light containers, for slow PCs: smaller files, no shadow maps, no smoothed edges
    const { light } = pick;
    const renderer = new WebGLRenderer({ canvas, antialias: !light, alpha: true });
    renderer.toneMapping = NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = !light;
    renderer.localClippingEnabled = true; // the part of a key inside the box is not drawn
    renderer.shadowMap.type = PCFSoftShadowMap;
    const pictures = new KTX2Loader().setTranscoderPath(`${base}basis/`).detectSupport(renderer);
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(pictures);
    const fileOf = (name: string): string => (light ? `light-${name}` : name);
    // how sharp a slanted picture stays
    const sharpness = light ? 1 : renderer.capabilities.getMaxAnisotropy();

    const stage = buildRoom(renderer, base, pick);
    // what shines in the metal parts, made with the first container: the empty room stands there before
    let roomLight: WebGLRenderTarget | null = null;
    function lightRoom(): void {
        if (roomLight !== null) return;
        const roomMaker = new PMREMGenerator(renderer);
        const surroundings = new RoomEnvironment();
        roomLight = roomMaker.fromScene(surroundings, 0.04);
        surroundings.dispose();
        roomMaker.dispose();
        stage.surround(roomLight.texture);
    }
    const { slots } = stage;

    const rigs = new Map<ContainerKind, Rig>();
    const falls = new Map<ContainerKind, Fall>();
    // the lighter shapes are the ones that show, but for a container seen from close up
    const levels = new Map<ContainerKind, Levels>();
    // let fall, but the camera is not there yet; and how long ago each one fell (s)
    const waiting = new Set<ContainerKind>();
    const since = new Map<ContainerKind, number>();
    // opened to look inside
    const peeks = new Set<ContainerKind>();
    const jolt = { strength: 0, since: 0 };
    let rewardStep: ShowStep | null = null;
    let openingOn = false;
    let keysOn = false;
    const keys = new Map<ContainerKind, ContainerKey>();
    let keyless: readonly ContainerKind[] = [];
    let inFront: ContainerKind = 'common';
    const mouse = { right: 0, down: 0 };
    // parts not drawn yet: drawn once even off the screen, so their shapes and pictures are on the graphics card before the camera comes to them
    let fresh: Mesh[] = [];
    let width = 0;
    let height = 0;

    // A point's place on the screen, as if the screen were 1080 px high.
    function pixels(point: Vector3): { readonly x: number; readonly y: number } {
        const camera = stage.camera(inFront);
        const { x, y } = point.clone().project(camera);
        return { x: ((x + 1) / 2) * 1080 * camera.aspect, y: ((1 - y) / 2) * 1080 };
    }

    const standing = (kind: ContainerKind): boolean => (since.get(kind) ?? 0) > CONTAINER_FALL_S;

    // Only the key of the container in front is there, the others shrink away; it waits until its container stands. A kind without keys
    // has none, but a key in use (the last one opening) first comes back to its floating place.
    function moveKeys(time: number, dt: number): void {
        const mouseIn = atScreen(stage.camera(inFront), mouse.right, mouse.down);
        for (const [kind, key] of keys) {
            const used = keyless.includes(kind) && key.state() === 'home';
            const here = keysOn && stage.here(kind) && !stage.close(kind) && !peeks.has(kind) && standing(kind) && !used;
            key.move({ time, dt, here, home: stage.home(kind), face: stage.keyFace(kind), mouse: mouseIn, pixels });
        }
    }

    // The containers on their way down; one out of sight just stands there.
    function moveFalls(dt: number): void {
        for (const kind of waiting) {
            const fall = falls.get(kind);
            if (fall === undefined || !stage.here(kind)) continue;
            waiting.delete(kind);
            since.set(kind, 0);
            fall.drop();
        }
        for (const [kind, time] of since) since.set(kind, time + dt);
        for (const [kind, fall] of falls) {
            const away = stage.away(kind);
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
        stage.shift(jolt.strength === 0 ? 0 : left * JOLT.far * Math.cos(JOLT.beat * jolt.since));
        jolt.since += dt;
    }

    function mouseAt(x: number, y: number): void {
        const box = canvas.getBoundingClientRect();
        mouse.right = (x - box.left) / box.width;
        mouse.down = (y - box.top) / box.height;
    }

    function overKey(x: number, y: number): boolean {
        const key = keys.get(inFront);
        if (key?.ready() !== true || peeks.has(inFront)) return false;
        mouseAt(x, y);
        const camera = stage.camera(inFront);
        const way = atScreen(camera, mouse.right, mouse.down).sub(camera.position).normalize();
        return new Ray(camera.position, way).intersectsBox(new Box3().setFromObject(key.holder).expandByScalar(0.02));
    }

    // Something moves but a key that turns in its place. front: the kind the next drawing has in front
    const moving = (front: ContainerKind): boolean =>
        front !== inFront ||
        stage.moving() ||
        rewardStep !== null ||
        waiting.has(front) ||
        [...since.values()].some((time) => time < CONTAINER_FALL_S) ||
        jolt.strength !== 0 ||
        [...rigs.values()].some((rig) => !rig.resting()) ||
        [...keys.values()].some((key) => !key.resting());
    const pace = buildPace();
    // Something was drawn on the canvas between two frames: the browser has emptied it by then, so the very next frame must be a whole one
    let emptied = false;
    function firstDrawing(kind: ContainerKind): void {
        stage.first(kind);
        emptied = true;
    }
    async function planets(): Promise<readonly ContainerKind[]> {
        const failed = await stage.planets();
        emptied = true;
        return failed;
    }

    let freed = false;
    // the loads on their way, so freeing waits for them: the library still asks the graphics card about a model it is getting ready
    let busy: Promise<void> = Promise.resolve();

    // for each model read: frees what never came to the graphics card (left while it loaded)
    const letGo: (() => void)[] = [];

    async function read(file: string): Promise<Object3D> {
        const answer = await fetch(`${base}${file}.glb`);
        if (!answer.ok) throw new Error(`the file could not be read (${answer.status})`);
        const packed = await answer.arrayBuffer();
        const parsing = loader.parseAsync(packed, base);
        release(packed); // the loader has made its own copy by now
        const { parser, scene } = await parsing;
        letGo.push(keepOnCardOnly(scene));
        // the loader goes on without a picture it could not unpack (the part would be grey): that is a failure here
        const unpacked: unknown[] = await parser.getDependencies('texture');
        if (unpacked.some((picture) => picture === null)) throw new Error('a picture of the model could not be unpacked');
        // the loader's copy of the file and its packed pictures are read: out of RAM too (with the file itself about 220 MB for all eight)
        const { images = [] } = parser.json as { images?: { bufferView?: number }[] };
        const views = images.flatMap(({ bufferView }) => (bufferView === undefined ? [] : [parser.getDependency('bufferView', bufferView) as Promise<ArrayBuffer>]));
        const { body } = (parser.extensions as Record<string, { body?: ArrayBuffer | null }>)['KHR_binary_glTF'] ?? {};
        for (const block of [body, ...(await Promise.all(views))]) if (block instanceof ArrayBuffer) release(block);
        return scene;
    }

    // The workers that unpack the pictures, stopped once everything is loaded: their memory is not kept for the visit.
    let unpacking = true;
    function stopUnpacking(): void {
        if (!unpacking) return;
        unpacking = false;
        pictures.dispose();
    }

    // Puts a model in its place; false when everything was freed meanwhile. cut: it is a key, cut by a plane in its keyhole
    async function put(model: Object3D, kind: ContainerKind, cut: boolean): Promise<boolean> {
        // its graphics programs are built beside the page's work, before the first drawing needs them
        await stage.warm(kind, model, cut);
        if (freed) return false;
        model.traverse((o) => {
            if (!(o instanceof Mesh)) return;
            o.frustumCulled = false;
            fresh.push(o);
        });
        slots[kind].add(model);
        firstDrawing(kind);
        return true;
    }

    async function add(kind: ContainerKind): Promise<void> {
        const model = await read(fileOf(kind));
        if (freed) return;
        lightRoom();
        const shapes = takeLevels(model);
        levels.set(kind, shapes);
        const rig = buildRig(KINDS[kind], model, sharpness, LID_WAYS[kind]);
        const fall = buildFall(rig.root, CONTAINER_KINDS.indexOf(kind) % 2 === 0 ? 1 : -1);
        if (!(await put(fall.group, kind, false))) return;
        // the fine shapes go to the graphics card too, before the first look from close up
        shapes.show(true);
        firstDrawing(kind);
        shapes.show(false);
        rigs.set(kind, rig);
        falls.set(kind, fall);
    }

    async function addKey(kind: ContainerKind, entered: () => void): Promise<void> {
        const rig = rigs.get(kind);
        if (rig === undefined) throw new Error('its container is not there');
        const model = await read(fileOf(`${kind}-key`));
        if (freed) return;
        const key = buildKey(kind, model, slots[kind], rig, sharpness, () => opens(kind), entered, (moment, inS) => heard(kind, moment, inS));
        // the entrance's own programs too, so its first frames do not wait for them, and those of its see-through fade (Open more)
        await stage.warm(kind, slots[kind], false);
        key.ghosts(true);
        try {
            await stage.warm(kind, key.holder, true);
        } finally {
            key.ghosts(false);
        }
        if (freed) {
            key.free();
            return;
        }
        if (await put(key.holder, kind, true)) keys.set(kind, key);
    }

    // freeing waits for every load still on its way
    function waited<T>(loading: Promise<T>): Promise<T> {
        busy = Promise.allSettled([busy, loading]).then(() => {});
        return loading;
    }

    function freeAll(): void {
        stopUnpacking();
        for (const kind of CONTAINER_KINDS) stage.show(kind).set(null, kind, 0, stage.camera(kind));
        const dispose = (o: Object3D): void => {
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
        };
        for (const scene of stage.scenes) scene.traverse(dispose);
        for (const key of keys.values()) key.free();
        for (const level of levels.values()) level.free();
        stage.free();
        roomLight?.dispose();
        // three.js draws every Sprite with one shape that lives as long as the page, and each renderer leaves a listener on it: without
        // this the listener keeps the drawing context, the canvas and through it the whole left scene (about 550 MB a visit, 2026-12-22)
        new Sprite().geometry.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        for (const free of letGo) free();
    }

    return {
        canvas,
        ready: stage.ready,
        planets: () => waited(planets()),
        load: (kind) => waited(add(kind)),
        drop(kind) {
            if (falls.has(kind) && !since.has(kind)) waiting.add(kind);
        },
        standing,
        loadKey: (kind, entered) => waited(addKey(kind, entered)),
        showKeys() {
            keysOn = true;
        },
        keyless(kinds) {
            keyless = kinds;
        },
        arrive: stage.arrive,
        mouse: (x, y) => stage.mouse(x / window.innerWidth - 0.5, y / window.innerHeight - 0.5),
        view: stage.view,
        under(x, y) {
            mouseAt(x, y);
            return stage.view.under(mouse.right, mouse.down, standing);
        },
        fit() {
            width = canvas.clientWidth;
            height = canvas.clientHeight;
            if (width === 0 || height === 0) return;
            renderer.setPixelRatio(light ? Math.min(window.devicePixelRatio, 1) * LIGHT_SIZE : Math.min(window.devicePixelRatio, 2));
            renderer.setSize(width, height, false);
            stage.size(width, height);
        },
        due: (time, front, busy) => !light || pace(time, busy || moving(front)) || emptied,
        draw(time, dt, front) {
            if (width === 0 || height === 0) return;
            emptied = false;
            inFront = front;
            moveFalls(dt);
            for (const rig of rigs.values()) rig.move(dt);
            stage.move(dt, front, openingOn);
            moveKeys(time, dt);
            const rewards = stage.show(front);
            rewards.set(rewardStep, front, time, stage.camera(front));
            if (rewardStep === null) rewards.lend(keys.get(front)?.light() ?? null);
            // the place the camera has left goes dark
            for (const show of CONTAINER_KINDS.map(stage.show)) {
                if (show === rewards) continue;
                show.set(null, front, time, stage.camera(front));
                show.lend(null);
            }
            for (const [kind, shapes] of levels) shapes.show(stage.fine(kind));
            stage.render(dt, since, (kind) => peeks.has(kind) || (kind === front && rewardStep !== null));
            for (const o of fresh) o.frustumCulled = true;
            fresh = [];
        },
        showReward(step) {
            rewardStep = step;
        },
        opening(on) {
            openingOn = on;
        },
        loaded(done) {
            if (done) stopUnpacking();
            stage.loaded(done);
        },
        underReward() {
            const { foot, group } = stage.show(inFront);
            const camera = stage.camera(inFront);
            return ((1 - group.localToWorld(foot(inFront, camera)).project(camera).y) / 2) * height;
        },
        overKey,
        takeKey(x, y) {
            mouseAt(x, y);
            keys.get(inFront)?.take(atScreen(stage.camera(inFront), mouse.right, mouse.down));
        },
        moveKey: mouseAt,
        letGoKey(overHole) {
            for (const key of keys.values()) key.letGo(overHole);
        },
        canPeek: (kind) => stage.here(kind) && standing(kind) && (keys.get(kind)?.state() ?? 'home') === 'home',
        peeked: (kind) => peeks.has(kind),
        peek(kind) {
            if (peeks.delete(kind)) rigs.get(kind)?.shut();
            else {
                peeks.add(kind);
                rigs.get(kind)?.open();
            }
        },
        openLid: (kind) => keys.get(kind)?.openLid(),
        hurryLid: (kind, times) => rigs.get(kind)?.hurry(times),
        knock: (kind) => keys.get(kind)?.knock(),
        returnKey(more = false) {
            for (const key of keys.values()) key.takeBack(more);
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
