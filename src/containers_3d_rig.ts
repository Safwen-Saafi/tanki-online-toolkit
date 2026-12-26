// One 3D container that opens and shuts (build-plan 47b and 47c), part of js/containers_3d.js: which parts of each model move, about
// which pins and how far. Every number is the owner's approved test page's (containers-row.html, 2026-12-19). The models are only
// moved, never changed.
import { DoubleSide, Group, MathUtils, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import type { Object3D } from 'three';
import { CONTAINER_KINDS, LID_MOVES, LID_SETTLE_S } from './container_kinds';
import type { ContainerKind } from './container_kinds';

type Point = readonly [number, number, number];

// aim: the point the camera looks at. pin: the lid's own hinge barrel. shut: the lid as its page has it: the angle in degrees that
// closes it from the model's own half-open pose, about the pin moved by dy and dz, and dx sideways (mm). more: how far it opens past
// that pose. moving: the parts that turn with the lid. leaves: the hinge leaves that fold between the lid and the box. handles: the two
// side handles, each hanging on two rivets (the right one's places), on the lid or on the box; they rattle as the lid moves, up to max
// degrees. latches: the front latches, each turned up about its own pin to lock the shut lid; the patch behind each one shows while it
// is up. glow: the parts whose lamps light up as the lid opens, to this many times their own light.
interface Kind {
    readonly aim: Point;
    readonly pin: { readonly y: number; readonly z: number };
    readonly shut: { readonly angle: number; readonly dx: number; readonly dy: number; readonly dz: number };
    readonly more: number;
    readonly moving: readonly string[];
    readonly leaves?: string;
    readonly handles?: { readonly rivets: readonly [Point, Point]; readonly onLid: boolean; readonly rattle: number; readonly max: number };
    readonly latches?: { readonly parts: readonly string[]; readonly pin: { readonly y: number; readonly z: number }; readonly up: number };
    readonly glow?: { readonly parts: readonly string[]; readonly times: number };
}

export const KINDS: Readonly<Record<ContainerKind, Kind>> = {
    common: {
        aim: [0, 0.44, 0.04],
        pin: { y: 0.3743, z: 0.2224 },
        shut: { angle: 28.15, dx: -0.5, dy: -2.5, dz: 34.5 },
        more: 45,
        moving: ['lid'],
        leaves: 'leaves',
    },
    rare: {
        aim: [0, 0.42, 0.02],
        pin: { y: 0.2938, z: 0.27 },
        shut: { angle: 37.18, dx: 0, dy: 0, dz: 0 },
        more: 36,
        moving: ['lid', 'recess', 'lidPatch'],
        handles: {
            rivets: [
                [0.4388, 0.5752, 0.16062],
                [0.4407, 0.66306, 0.04214],
            ],
            onLid: true,
            rattle: 1,
            max: 50,
        },
    },
    epic: {
        aim: [0, 0.42, 0.02],
        pin: { y: 0.449, z: 0.318 },
        shut: { angle: 22.25, dx: 0, dy: 0, dz: 0 },
        more: 45,
        moving: ['lid', 'interior_lid', 'strip_lid', 'hingeL_lid', 'hingeR_lid'],
        handles: {
            rivets: [
                [0.4758, 0.311, 0.104],
                [0.4758, 0.311, -0.113],
            ],
            onLid: false,
            rattle: 0.25,
            max: 32,
        },
        latches: { parts: ['latchR', 'latchL'], pin: { y: 0.4335, z: -0.3241 }, up: 155 },
        glow: { parts: ['lamps', 'interior'], times: 2 },
    },
    legendary: {
        aim: [0, 0.42, 0.02],
        pin: { y: 0.431, z: 0.326 },
        shut: { angle: 21, dx: 0, dy: 0, dz: 0 },
        more: 79,
        moving: ['lid'],
    },
};

const rad = MathUtils.degToRad;

// The hinge leaves' top and bottom lines (m): the top one follows the lid, the bottom one stays on the box.
const LEAF_TOP = { y: 0.362, z: 0.2694 };
const LEAF_BOTTOM = { y: 0.3421, z: 0.2572 };
const LEAF_LENGTH = Math.hypot(LEAF_TOP.y - LEAF_BOTTOM.y, LEAF_TOP.z - LEAF_BOTTOM.z);

// How far the leaves fold when the lid has turned by this angle about this pin.
function leafFold(angle: number, pinY: number, pinZ: number): number {
    if (angle === 0) return 0;
    const ry = LEAF_TOP.y - pinY;
    const rz = LEAF_TOP.z - pinZ;
    const topY = pinY + ry * Math.cos(angle) - rz * Math.sin(angle);
    const topZ = pinZ + ry * Math.sin(angle) + rz * Math.cos(angle);
    const dz = topZ - LEAF_BOTTOM.z;
    const bottomY = topY - Math.sqrt(Math.max(0, LEAF_LENGTH * LEAF_LENGTH - dz * dz));
    return Math.atan2(dz, topY - bottomY) - Math.atan2(LEAF_TOP.z - LEAF_BOTTOM.z, LEAF_TOP.y - LEAF_BOTTOM.y) - angle;
}

// A group that turns about a point: what is put in "inside" keeps its place while the group's angle is 0.
function turner(x: number, y: number, z: number): { turn: Group; inside: Group } {
    const turn = new Group();
    const inside = new Group();
    turn.position.set(x, y, z);
    inside.position.set(-x, -y, -z);
    turn.add(inside);
    return { turn, inside };
}

function part(model: Object3D, name: string): Object3D {
    const found = model.getObjectByName(name);
    if (found === undefined) throw new Error(`the model has no part "${name}"`);
    return found;
}

// Shadows on, and the pictures as sharp at a slant as the graphics card can.
export function dress(model: Object3D, sharpness: number, bothSides: boolean): void {
    model.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.castShadow = true;
        o.receiveShadow = true;
        const material: unknown = o.material;
        if (!(material instanceof MeshStandardMaterial)) return;
        if (bothSides) material.side = DoubleSide;
        for (const picture of [material.map, material.normalMap, material.roughnessMap, material.metalnessMap, material.emissiveMap]) {
            if (picture !== null) picture.anisotropy = sharpness;
        }
    });
}

// How the lid opens for its key: how far it is open (1 the whole way of so many degrees) this long after it began (LID_MOVES). It jumps loose
// on a stiff spring, hangs, swings open slowly at first and then faster (Legendary softly at both ends), as in the game's videos, and
// knocks back a little off its stop.
type LidWay = (time: number, whole: number) => number;
const JUMP = { fast: 22, damp: 0.35 };
const OFF_STOP = 0.05;
const SWINGS: Readonly<Record<ContainerKind, (x: number) => number>> = {
    common: (x) => x ** 1.3,
    rare: (x) => x ** 1.5,
    epic: (x) => x ** 1.6,
    legendary: (x) => x * x * (3 - 2 * x),
};
function lidWay(kind: ContainerKind): LidWay {
    const { pop, high, hang, swing } = LID_MOVES[kind];
    const slow = JUMP.fast * JUMP.damp;
    const turns = JUMP.fast * Math.sqrt(1 - JUMP.damp * JUMP.damp);
    return (time, whole) => {
        const t = time - pop;
        if (t <= 0) return 0;
        const jump = (high / whole) * (1 - Math.exp(-slow * t) * (Math.cos(turns * t) + (slow / turns) * Math.sin(turns * t)));
        const x = (t - hang) / swing;
        if (x <= 0) return Math.max(0, jump);
        if (x < 1) return jump + (1 - jump) * SWINGS[kind](x);
        const y = (t - hang - swing) / LID_SETTLE_S;
        return y < 1 ? 1 - OFF_STOP * Math.sin(Math.PI * y) : 1;
    };
}
export const LID_WAYS = Object.fromEntries(CONTAINER_KINDS.map((kind) => [kind, lidWay(kind)])) as Readonly<Record<ContainerKind, LidWay>>;

// The lid's spring, opening (only to look inside) and shutting, and the part of its speed it keeps when it stops hard.
const OPENING = { pull: 70, drag: 9 };
const SHUTTING = { pull: 120, drag: 11 };
const LID_BOUNCE = 0.25;
// The handles: what pulls them down, what slows them, how hard the lid's jerks kick them, and what is left of a knock.
const HANDLE = { fall: 30, drag: 0.8, kick: 4.2, bounce: 0.5 };
// What a hard landing gives the lid (its whole way a second) and the handles (radians a second).
const LID_JUMP = 0.55;
const HANDLE_JUMP = 2.6;
// A soft knock from inside, a part of a hard landing: on the lid, or on the handles alone where latches hold the lid. My numbers.
const KNOCK = { lid: 0.5, latched: 1 };
// A latch takes this long to turn (s), and the second one starts this much later.
const LATCH_S = 0.3;
const LATCH_DELAY_S = 0.07;

export interface Rig {
    readonly root: Group;
    // turns with the lid: what is attached to it rides the lid
    readonly lid: Group;
    // to look inside: at once, on its spring
    readonly open: () => void;
    // for the key: the game's way (LID_MOVES)
    readonly openWide: () => void;
    // Skip: the way of openWide this many times faster, until the next one
    readonly hurry: (times: number) => void;
    // the lid starts to shut: how long until it lands (s), for its sound
    readonly shut: () => number;
    // a knock from below (a landing, 1 a hard one): the handles jump, and the lid too unless latches hold it
    readonly jolt: (strength: number) => void;
    // a soft knock from inside the shut container: how long until the lid is down again (s), for its sound; null while the last one still moves it
    readonly knock: () => number | null;
    // the lid is down, at rest and locked
    readonly isShut: () => boolean;
    // the lid, open or shut, its latches and its handles are still
    readonly resting: () => boolean;
    // one step of dt seconds
    readonly move: (dt: number) => void;
}

// The container with its lid shut. way: how its lid opens for the key.
export function buildRig(kind: Kind, model: Object3D, sharpness: number, way: LidWay): Rig {
    dress(model, sharpness, true);
    const root = new Group();
    root.rotation.y = Math.PI;
    // from shut to the model's own pose the lid turns about the moved pin, from there on about the pin itself
    const pinY = kind.pin.y + kind.shut.dy * 0.001;
    const pinZ = kind.pin.z + kind.shut.dz * 0.001;
    const first = turner(0, pinY, pinZ);
    const second = turner(0, kind.pin.y, kind.pin.z);
    first.inside.add(second.turn);
    const lid = second.inside;

    const moving = kind.moving.map((name) => part(model, name));
    const leaves = kind.leaves === undefined ? null : part(model, kind.leaves);

    const handles = (kind.handles === undefined ? [] : [1, -1]).map((side) => {
        const at = ([x, y, z]: Point): Vector3 => new Vector3(side * x, y, z);
        const [a, b] = kind.handles?.rivets ?? [[0, 0, 0] as const, [0, 0, 1] as const];
        const { turn, inside } = turner(...at(a).toArray());
        // the left one is a little lazier, so the two do not move as one
        return { mesh: part(model, side === 1 ? 'handleR' : 'handleL'), turn, inside, axis: at(b).sub(at(a)).normalize(), side, feel: side === 1 ? 1 : 0.86, angle: 0, speed: 0 };
    });

    const latches = (kind.latches?.parts ?? []).map((name, i) => {
        const { turn, inside } = turner(0, kind.latches?.pin.y ?? 0, kind.latches?.pin.z ?? 0);
        return { mesh: part(model, name), turn, inside, patch: model.getObjectByName(name.replace('latch', 'latchFix')), delay: i * LATCH_DELAY_S, open: 0, way: 0, wait: 0 };
    });

    const lamps: { material: MeshStandardMaterial; own: number }[] = [];
    for (const name of kind.glow?.parts ?? []) {
        const lamp = part(model, name);
        if (lamp instanceof Mesh && lamp.material instanceof MeshStandardMaterial) lamps.push({ material: lamp.material, own: lamp.material.emissiveIntensity });
    }

    const apart = [...moving, ...handles.map((h) => h.mesh), ...latches.map((l) => l.mesh)];
    for (const o of [...model.children]) if (!apart.includes(o) && o !== leaves) root.add(o);
    lid.add(...moving);
    let fold: Group | null = null;
    if (leaves !== null) {
        const { turn, inside } = turner(0, LEAF_TOP.y, LEAF_TOP.z);
        inside.add(leaves);
        lid.add(turn);
        fold = turn;
    }
    for (const h of handles) {
        h.inside.add(h.mesh);
        (kind.handles?.onLid === true ? lid : root).add(h.turn);
    }
    for (const l of latches) {
        l.inside.add(l.mesh);
        root.add(l.turn);
    }
    root.add(first.turn);

    const whole = kind.shut.angle + kind.more;
    let wanted = 0; // 1 open, 0 shut
    let opened = 0;
    let speed = 0;
    let lastTurn = 0;
    let onWay: number | null = null; // s since openWide(), null: the lid is on its springs
    let hurried = 1;

    function pose(): void {
        const angle = opened * whole;
        const toModel = Math.max(0, kind.shut.angle - angle);
        first.turn.rotation.x = -rad(toModel);
        second.turn.rotation.x = rad(Math.max(0, angle - kind.shut.angle));
        first.turn.position.x = -kind.shut.dx * 0.001 * (toModel / kind.shut.angle);
        if (fold !== null) fold.rotation.x = leafFold(first.turn.rotation.x, pinY, pinZ);
        for (const l of latches) {
            const turned = l.open * l.open * (3 - 2 * l.open);
            l.turn.rotation.x = rad(kind.latches?.up ?? 0) * (1 - turned);
            if (l.patch !== undefined) l.patch.visible = l.turn.rotation.x > 0.02;
        }
        const light = MathUtils.smoothstep(opened, 0.05, 0.6) * (kind.glow?.times ?? 1);
        for (const lamp of lamps) lamp.material.emissiveIntensity = lamp.own * light;
    }

    const lidDown = (): boolean => opened < 0.002 && Math.abs(speed) < 0.05;

    function moveLid(dt: number): void {
        if (onWay !== null) {
            onWay += dt * hurried;
            const next = way(onWay, whole);
            // until it jumps loose the shutting spring still holds it: a knock may not be over
            if (next > 0) {
                speed = (next - opened) / dt;
                opened = next;
                return;
            }
        }
        // the latches let go first
        const goal = onWay === null && wanted === 1 && latches.every((l) => l.open === 1) ? 1 : 0;
        const spring = goal === 1 ? OPENING : SHUTTING;
        speed += (goal - opened) * spring.pull * dt - speed * spring.drag * dt;
        opened += speed * dt;
        if (opened < 0 || opened > 1) {
            opened = MathUtils.clamp(opened, 0, 1);
            speed = -speed * LID_BOUNCE;
        }
    }

    function moveLatches(dt: number): void {
        const goal = wanted === 1 ? 1 : lidDown() ? 0 : null;
        if (goal === null) return;
        for (const l of latches) {
            const way = Math.sign(goal - l.open);
            if (way !== 0 && way !== l.way) l.wait = l.delay;
            l.way = way;
            if (l.wait > 0) l.wait -= dt;
            else l.open = MathUtils.clamp(l.open + (way * dt) / LATCH_S, 0, 1);
        }
    }

    function rattle(dt: number): void {
        const turning = speed * rad(whole);
        const jerk = Math.abs(turning - lastTurn);
        lastTurn = turning;
        const most = rad(kind.handles?.max ?? 0);
        for (const h of handles) {
            h.speed += HANDLE.kick * (kind.handles?.rattle ?? 0) * h.feel * jerk;
            h.speed += (-HANDLE.fall - HANDLE.drag * h.speed) * dt;
            h.angle += h.speed * dt;
            if (h.angle < 0) {
                h.angle = 0;
                h.speed = Math.abs(h.speed) > 0.4 ? -h.speed * HANDLE.bounce : 0;
            }
            if (h.angle > most) {
                h.angle = most;
                h.speed = -Math.abs(h.speed) * 0.3;
            }
            h.turn.quaternion.setFromAxisAngle(h.axis, -h.side * h.angle);
        }
    }

    // how long until the shutting lid lands (s): its spring played ahead, in fine steps, from where the lid is now
    function landsIn(): number {
        const step = 1 / 240;
        let at = opened;
        let fast = speed;
        for (let t = 0; t < 3; t += step) {
            fast += -at * SHUTTING.pull * step - fast * SHUTTING.drag * step;
            at += fast * step;
            if (at <= 0) return t + step;
        }
        return 0;
    }

    function jolt(strength: number): void {
        if (wanted === 0 && latches.length === 0) speed += LID_JUMP * strength;
        for (const h of handles) h.speed += HANDLE_JUMP * strength * h.feel;
    }

    pose();
    return {
        root,
        lid,
        open() {
            wanted = 1;
        },
        openWide() {
            wanted = 1;
            onWay = 0;
            hurried = 1;
        },
        hurry(times) {
            hurried = times;
        },
        shut() {
            wanted = 0;
            onWay = null;
            return landsIn();
        },
        jolt,
        knock() {
            if (wanted !== 0 || !lidDown()) return null;
            jolt(latches.length === 0 ? KNOCK.lid : KNOCK.latched);
            return landsIn();
        },
        resting: () => Math.abs(opened - wanted) < 0.002 && Math.abs(speed) < 0.02 && latches.every((l) => l.open === wanted) && handles.every((h) => h.angle < 0.01),
        isShut: () => wanted === 0 && lidDown() && latches.every((l) => l.open === 0),
        move(dt) {
            if (dt === 0) return;
            moveLid(dt);
            moveLatches(onWay === null ? dt : dt * hurried);
            rattle(dt);
            pose();
        },
    };
}
