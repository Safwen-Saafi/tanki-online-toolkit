// The key of a 3D container (build-plan 47c), part of js/containers_3d.js: it floats beside its container, follows the mouse while it
// is held, flies back when it is dropped elsewhere, and goes into the keyhole when it is dropped there, each kind the way the game's own
// opening video shows it. Every number is the owner's, from his report on the test page containers-keys.html (2026-12-19).
import { AdditiveBlending, CanvasTexture, Group, MathUtils, Matrix4, Mesh, MeshStandardMaterial, Plane, Quaternion, Sprite, SpriteMaterial, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { ContainerKind, KeyMoment } from './container_kinds';
import { buildMagic, magicAt } from './containers_3d_magic';
import { dress } from './containers_3d_rig';
import type { Rig } from './containers_3d_rig';
import { AIM } from './containers_3d_stage';

// Measured on the models with the lids shut, in the container's own place (m, its front toward +z).
// hole: the middle of the keyhole. lean: how the key goes in (degrees; 0 straight down, 90 level, into the front). end: its lean once
// in. turn: its turn in the hole once in. flip: its back goes to the player first, so its side tooth meets the hole's notch. size: how
// much smaller than its file it fits the hole. stop: the height on the key that stays at the hole. line: the key's own middle line (x
// and z in its file). yaw: the key's own turn in its file, taken back. tall: its height in its file. onLid: the hole is in the lid, so
// the key rides it. deep: nothing of the key is drawn deeper in the hole than this, so it does not stick out inside the open box (minus:
// that far out of the hole point).
interface Seat {
    readonly hole: readonly [number, number, number];
    readonly lean: number;
    readonly end: number;
    readonly turn: number;
    readonly flip: boolean;
    readonly size: number;
    readonly stop: number;
    readonly line: readonly [number, number];
    readonly yaw: number;
    readonly tall: number;
    readonly onLid: boolean;
    readonly deep: number;
    readonly colour: string;
}

const SEATS: Readonly<Record<ContainerKind, Seat>> = {
    common: {
        // 12 mm lower than measured (owner 2026-12-21): the key's head now fills the lock's opening down to its lower edge
        hole: [-0.0017, 0.483, 0.218],
        lean: 52,
        // it stays at its lean once in: no fold after it (owner 2026-12-21, the game's video has none)
        end: 52,
        turn: 0,
        flip: false,
        size: 0.235,
        // 6 mm deeper along its way in than measured (owner 2026-12-21: it stood a little too high)
        stop: 0.671,
        line: [0.018, 0.001],
        yaw: 0,
        tall: 1,
        onLid: true,
        // cut at the lock's top (owner 2026-12-21): the lock's pocket is about 17 mm tall and open at the front, the blade 28 mm thick, so
        // its glowing logo showed through the opening. Measured from the hole as first measured, the lock's top lies 25 to 34 mm out
        // across the whole key; the hole above is 12 mm lower, which puts the same cut 32.4 mm out of it
        deep: -0.0324,
        colour: '#76ff33',
    },
    rare: {
        hole: [0.0937, 0.1729, 0.3563],
        lean: 90,
        end: 90,
        turn: 0,
        flip: true,
        size: 0.195,
        stop: 0.74,
        line: [0, 0],
        yaw: 0,
        tall: 1,
        onLid: false,
        deep: 0.03,
        colour: '#00d4ff',
    },
    epic: {
        hole: [0.0004, 0.5602, 0.2088],
        lean: 0,
        end: 0,
        turn: 0,
        flip: false,
        size: 0.47,
        stop: 0.342,
        line: [-0.332, -0.124],
        yaw: 0,
        tall: 0.502,
        onLid: true,
        deep: 0.03,
        colour: '#ff8a1f',
    },
    legendary: {
        hole: [0, 0.379, 0.3522],
        lean: 90,
        end: 90,
        // no turn in the hole (owner 2026-12-21: in the game's video only the key's outer handle turns, and we leave it out)
        turn: 0,
        // upside down, so its logo faces up to the player and not the floor (owner 2026-12-21)
        flip: true,
        size: 0.404,
        stop: 0.272,
        line: [-0.3185, -0.1612],
        yaw: -11,
        tall: 0.515,
        onLid: false,
        deep: 0.045,
        colour: '#ffcc00',
    },
};

const rad = MathUtils.degToRad;
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

const SIZE = 0.18; // the floating key's height (m)
const TURN_S = 8;
const FLOAT = 0.014; // m up and down
const LEAN = new Quaternion().setFromAxisAngle(Z, rad(7));
const HOME_PULL = 6; // how fast it goes to its place, and how fast it follows the mouse (1/s)
const HAND_PULL = 9;
const MAGNET = 190; // the keyhole pulls from this far on the screen (px of a 1080 px high one)
const CATCH = 0.6; // dropped with this much of the pull, it goes in
const GLOW = 0.7;
const LEAVE = 0.03; // the tip stands this far out of the hole before it goes in (m)
const LINE_UP_S = 0.18;
const GO_IN_S = 0.45;
// Open more (owner 2026-12-21): the key comes back in its floating place with a soft fade-in, then glides on a gentle arc to the front of
// its keyhole and goes in as by hand. My numbers.
const FADE_S = 1;
// the game's sound of its key coming out of the container hits this far into the fade-in (s)
const BACK_HIT_S = 0.3;
const FADE_FROM = 0.55; // of its size
const GLIDE_S = 1.1;
// the glide slows down softly: from here on the key is nearly there, and the game's sound of its key arriving falls on it (s)
const ARRIVE_S = 0.8;
const GLIDE_LIFT = 0.06; // m over the straight way, in the middle of the glide
// Coming out (owner 2026-12-21: no more the going in played backwards): a key turned in its hole turns back first, then it is pulled
// out along the hole, slowly at first and faster as it frees itself, and it carries that speed on into one smooth arc to its floating
// place, slowing down to it, while it turns upright and takes its floating size.
const UNTURN_S = 0.4;
const PULL_S = 0.3;
const BACK_S = 0.75;
const FAR = 1000;

const angled = (axis: Vector3, angle: number): Quaternion => new Quaternion().setFromAxisAngle(axis, angle);
const between = (x: number, a: number, b: number): number => MathUtils.clamp((x - a) / (b - a), 0, 1);
const soft = (x: number): number => x * x * (3 - 2 * x);

// Where a key stands: the place of its "stop" height in its container's place, its turn and its size.
interface Pose {
    readonly at: Vector3;
    readonly turn: Quaternion;
    size: number;
}

// home: it floats beside its container. held: in the player's hand. in: it goes into the hole. seated: it is in, the lid opens once it may
// (openLid). shutting:
// the lid goes down on it. out: it comes out again.
type State = 'home' | 'held' | 'in' | 'seated' | 'shutting' | 'out';

// What a step needs from the scene. home: the floating key's place when its container stands in front. face: the turn that faces the
// camera. mouse: the key's place under the mouse. pixels: a point's place on the screen, as if the screen were 1080 px high.
export interface KeyStep {
    readonly time: number;
    readonly dt: number;
    readonly here: boolean; // its container stands in front
    readonly home: Vector3;
    readonly face: Quaternion;
    readonly mouse: Vector3;
    readonly pixels: (point: Vector3) => { readonly x: number; readonly y: number };
}

export interface ContainerKey {
    readonly holder: Group;
    readonly state: () => State;
    // it stands at its full size, so it can be taken
    readonly ready: () => boolean;
    // it only turns in its floating place, or is not there at all
    readonly resting: () => boolean;
    readonly middle: () => Vector3;
    // the light its entrance throws on the container: where it is, in the container's place; null with no entrance on
    readonly light: () => { readonly at: Vector3; readonly colour: string; readonly strength: number } | null;
    readonly take: (mouse: Vector3) => void;
    // true: let go over the keyhole, so it goes in
    readonly letGo: (overHole: boolean) => void;
    // wears its see-through twins (on) or its own materials (off): only to build their graphics programs while it loads
    readonly ghosts: (on: boolean) => void;
    readonly free: () => void;
    // the lid may open: at once when the key is in, else as soon as it is
    readonly openLid: () => void;
    // a soft knock from inside, while the seated key waits for that
    readonly knock: () => void;
    // shuts the lid, then the key comes out and flies home; more: and from there into its hole again by itself (Open more)
    readonly takeBack: (more: boolean) => void;
    // at once back to floating, wherever it is
    readonly reset: () => void;
    readonly move: (step: KeyStep) => void;
}

// The soft round light over the keyhole while the key is held.
function holeLight(colour: string): Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const g = canvas.getContext('2d');
    if (g !== null) {
        const light = g.createRadialGradient(64, 64, 4, 64, 64, 62);
        light.addColorStop(0, '#ffffffcc');
        light.addColorStop(0.35, '#ffffff55');
        light.addColorStop(1, '#ffffff00');
        g.fillStyle = light;
        g.fillRect(0, 0, 128, 128);
    }
    const sprite = new Sprite(
        new SpriteMaterial({ map: new CanvasTexture(canvas), color: colour, blending: AdditiveBlending, depthTest: false, depthWrite: false, transparent: true, opacity: 0 }),
    );
    sprite.scale.setScalar(0.34);
    sprite.visible = false;
    return sprite;
}

// The key in a holder that stands at its "stop" height, in its container's place (slot). opens: called once as the lid starts to open. entered:
// the key has its magic entrance (containers_3d_magic.ts) the first time its container stands in front, and this is called once it is
// whole; null: it is simply there. heard: the moments the opening sounds follow, with the seconds until each really happens.
export function buildKey(
    kind: ContainerKind,
    model: Object3D,
    slot: Group,
    rig: Rig,
    sharpness: number,
    opens: () => void,
    entered: (() => void) | null = null,
    heard: (moment: KeyMoment, inS: number) => void = () => undefined,
): ContainerKey {
    const seat = SEATS[kind];
    const hole = new Vector3(...seat.hole);
    const out = new Vector3(0, Math.cos(rad(seat.lean)), Math.sin(rad(seat.lean)));
    dress(model, sharpness, false);
    const cut = new Plane(Z.clone(), FAR);
    // Each part has a see-through twin, worn only while the key fades in (Open more). A see-through material is drawn by a graphics
    // program of its own, so the twins are made here and their programs built with the key's own (ghosts), never in the middle of the show.
    // The twin shares the part's pictures: no extra graphics memory.
    const parts: { readonly mesh: Mesh; readonly own: MeshStandardMaterial; readonly twin: MeshStandardMaterial }[] = [];
    model.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        const material: unknown = o.material;
        if (!(material instanceof MeshStandardMaterial)) return;
        material.clippingPlanes = [cut];
        material.clipShadows = true;
        const twin = material.clone();
        twin.clippingPlanes = [cut];
        twin.transparent = true;
        parts.push({ mesh: o, own: material, twin });
    });
    function seeThrough(opacity: number): void {
        for (const { mesh, own, twin } of parts) {
            mesh.material = opacity < 1 ? twin : own;
            twin.opacity = opacity;
            // nearly invisible, it hides nothing behind it
            twin.depthWrite = opacity > 0.5;
        }
    }
    const holder = new Group();
    const centre = new Group();
    const own = new Group();
    own.rotation.y = rad(seat.yaw);
    centre.position.set(-seat.line[0], -seat.stop, -seat.line[1]);
    own.add(model);
    centre.add(own);
    holder.add(centre);
    holder.scale.setScalar(0.001);
    const light = holeLight(seat.colour);
    light.position.copy(hole);
    slot.add(light);
    let magic = entered === null ? null : buildMagic(model, seat.colour, seat.stop, seat.tall, hole, out);
    let magicTime = 0;
    if (magic !== null) slot.add(magic.group);

    const floatSize = SIZE / seat.tall;
    let state: State = 'home';
    let placed = false;
    let first = true; // drawn once even while it is away, so it is on the graphics card before it shows
    let shown = 0; // 0 away to 1 at its full size
    const now: Pose = { at: new Vector3(), turn: new Quaternion(), size: floatSize };
    let from: Pose = now; // where it was when it was let go over the hole
    const grip = new Vector3(); // from the mouse to the key's middle
    const swing = { x: 0, y: 0 };
    let pulled = 0; // how much the hole pulls it, 0 to 1
    const faced = new Quaternion(); // the turn that faced the camera at the last step
    let facedOnce = false;
    let since = 0;
    let inHole = false;
    let mayOpen = false; // the lid, for this time in the hole
    let lifted = false; // and it does
    let lidWhenShut: Matrix4 | null = null;
    // Open more: the key is gone from the hole at once and the lid shuts empty; then it fades in in its floating place and goes in by
    // itself (owner 2026-12-21: never pulled out and flown home first)
    let again = false;
    let regrowing = false;
    let fading = 0; // s since it began to fade in
    let lineUp = LINE_UP_S; // how long it takes from where it was to the front of the hole
    let arc = 0; // m it rises over the straight way there

    // The entrance's clock. Its container left before the key is whole: it starts anew the next time; after that: it is over.
    function enter(step: KeyStep): void {
        if (magic === null) return;
        const before = magicAt(magicTime);
        if (step.here) magicTime += step.dt;
        const key = magicAt(magicTime);
        if (key.whole && !before.whole) entered?.();
        if (key.over || (key.whole && !step.here)) {
            magic.done();
            magic = null;
            return;
        }
        shown = step.here ? 1 : 0;
        magic.group.visible = step.here;
        if (!step.here) magicTime = 0;
    }

    const up = (size: number, turn: Quaternion): Vector3 => new Vector3(0, (seat.tall / 2 - seat.stop) * size, 0).applyQuaternion(turn);
    const middle = (): Vector3 => up(now.size, now.turn).add(now.at).add(slot.position);

    // in or at the hole: pull = how far out of it
    function atHole(pull: number, lean: number, turn: number): Pose {
        return { at: out.clone().multiplyScalar(pull).add(hole), turn: angled(X, rad(lean)).multiply(angled(Y, (seat.flip ? Math.PI : 0) + rad(turn))), size: seat.size };
    }
    const OUTSIDE = seat.stop * seat.size + LEAVE;
    const SETTLE_S = seat.end !== seat.lean ? 0.35 : seat.turn !== 0 ? 0.4 : 0.1;

    function put(): void {
        holder.position.copy(now.at);
        holder.quaternion.copy(now.turn);
        holder.scale.setScalar(now.size * Math.max(shown, 0.001));
    }

    function goIn(dt: number): void {
        since += dt;
        const going = lineUp + GO_IN_S;
        const all = going + SETTLE_S;
        const go = between(since, lineUp, going);
        const last = soft(between(since, going, all));
        const to = atHole(OUTSIDE * (1 - go * go * (2 - go)), MathUtils.lerp(seat.lean, seat.end, last), seat.turn * last);
        const t = between(since, 0, lineUp);
        // the glide eases in and out more softly than the hand's short line-up
        const line = arc > 0 ? t * t * t * (t * (6 * t - 15) + 10) : soft(t);
        now.at.lerpVectors(from.at, to.at, line);
        now.at.y += arc * Math.sin(Math.PI * line);
        now.turn.slerpQuaternions(from.turn, to.turn, line);
        now.size = MathUtils.lerp(from.size, to.size, line);
        inHole = go > 0;
        put();
        if (since < all) return;
        state = 'seated';
        if (seat.onLid) rig.lid.attach(holder);
        heard('seat', 0);
        if (mayOpen) lift();
    }

    function lift(): void {
        lifted = true;
        rig.openWide();
        heard('lid', 0);
        opens();
    }

    // where it floats beside its container at this step
    function homePose(step: KeyStep): Pose {
        const to = step.home.clone();
        to.y += Math.sin(step.time * 1.7) * FLOAT;
        const extra = magic === null ? 0 : magicAt(magicTime).turn;
        const turn = step.face.clone().multiply(angled(Y, (step.time / TURN_S) * Math.PI * 2 + extra)).multiply(LEAN);
        return { at: to.sub(up(floatSize, turn)).sub(slot.position), turn, size: floatSize };
    }

    // From the shut lid back to its floating place (see UNTURN_S).
    const unturnS = seat.end !== seat.lean || seat.turn !== 0 ? UNTURN_S : 0;
    function comeOut(step: KeyStep): void {
        since += step.dt;
        const turned = 1 - soft(between(since, 0, unturnS));
        const pulling = since - unturnS;
        if (pulling < PULL_S) {
            const a = Math.max(0, pulling) / PULL_S;
            const at = atHole(OUTSIDE * a * a, MathUtils.lerp(seat.lean, seat.end, turned), seat.turn * turned);
            now.at.copy(at.at);
            now.turn.copy(at.turn);
            now.size = at.size;
            inHole = true;
            put();
            return;
        }
        inHole = false;
        const s = Math.min(1, (pulling - PULL_S) / BACK_S);
        const start = atHole(OUTSIDE, seat.lean, 0);
        const end = homePose(step);
        // the speed it had at the end of the pull, in this arc's own time
        const push = out.clone().multiplyScalar(((2 * OUTSIDE) / PULL_S) * BACK_S);
        const s2 = s * s;
        const s3 = s2 * s;
        now.at
            .copy(start.at)
            .multiplyScalar(2 * s3 - 3 * s2 + 1)
            .addScaledVector(push, s3 - 2 * s2 + s)
            .addScaledVector(end.at, 3 * s2 - 2 * s3);
        // it leaves the hole still pointing along it, and stands upright as it comes
        now.turn.slerpQuaternions(start.turn, end.turn, soft(between(s, 0.08, 1)));
        now.size = MathUtils.lerp(start.size, end.size, soft(s));
        put();
        if (s >= 1) state = 'home';
    }

    // into the hole by itself, from where it is, as a hand would put it
    function flyIn(): void {
        state = 'in';
        mayOpen = false;
        since = 0;
        lineUp = GLIDE_S;
        arc = GLIDE_LIFT;
        from = { at: now.at.clone(), turn: now.turn.clone(), size: now.size };
        heard('glide', ARRIVE_S);
        heard('press', lineUp + GO_IN_S + SETTLE_S);
    }

    // The camera was turned round the container: the key goes round with it, so it keeps its place on the screen.
    function goRound(face: Quaternion): void {
        if (facedOnce && placed && (state === 'home' || state === 'held') && !faced.equals(face)) {
            const round = face.clone().multiply(faced.clone().invert());
            const centre = new Vector3(0, AIM, 0);
            const from = up(now.size, now.turn).add(now.at).sub(centre);
            now.turn.premultiply(round);
            now.at.copy(from.applyQuaternion(round).add(centre).sub(up(now.size, now.turn)));
            grip.applyQuaternion(round);
        }
        faced.copy(face);
        facedOnce = true;
    }

    // at home or in the hand: it goes after the place it should be at
    function follow(step: KeyStep): void {
        const held = state === 'held';
        const home = held ? null : homePose(step);
        const turn = home?.turn ?? step.face.clone();
        const to = step.mouse.clone().add(grip);
        let size = floatSize;
        if (held) {
            const [a, b] = [step.pixels(to), step.pixels(middle())];
            swing.x += (a.x - b.x - swing.x) * Math.min(1, step.dt * 10);
            swing.y += (a.y - b.y - swing.y) * Math.min(1, step.dt * 10);
            const lean = (px: number): number => MathUtils.clamp(px * 0.004, -0.6, 0.6);
            turn.multiply(angled(Z, -lean(swing.x))).multiply(angled(X, lean(swing.y)));
        }
        const at = home?.at ?? to.clone().sub(up(size, turn)).sub(slot.position);
        pulled = 0;
        if (held) {
            const far = (point: Vector3): number => {
                const [a, b] = [step.pixels(point), step.pixels(hole.clone().add(slot.position))];
                return Math.hypot(a.x - b.x, a.y - b.y);
            };
            const tip = new Vector3(0, -seat.stop * size, 0).applyQuaternion(turn).add(at).add(slot.position);
            pulled = 1 - MathUtils.smoothstep(Math.min(far(to), far(tip)), MAGNET * 0.4, MAGNET);
            const before = atHole(OUTSIDE, seat.lean, 0);
            at.lerp(before.at, pulled);
            turn.slerp(before.turn, pulled);
            size = MathUtils.lerp(size, before.size, pulled);
        }
        // in its entrance it stands in its place at once, so the fast spin is not smoothed away
        const near = placed && (held || magic === null) ? 1 - Math.exp(-(held ? HAND_PULL : HOME_PULL) * step.dt) : 1;
        placed = true;
        now.at.lerp(at, near);
        now.turn.slerp(turn, near);
        now.size += (size - now.size) * near;
        put();
    }

    // Nothing of the key is drawn deeper in the hole than "deep"; the hole moves with its container, and with the lid it is in.
    function cutInHole(): void {
        if (!inHole) {
            cut.set(Z, FAR);
            return;
        }
        const place = new Matrix4().setPosition(slot.position);
        if (seat.onLid) {
            rig.lid.updateWorldMatrix(true, false);
            // first asked for while the lid is still shut
            lidWhenShut ??= rig.lid.matrixWorld.clone().invert().multiply(place);
            place.multiplyMatrices(rig.lid.matrixWorld, lidWhenShut);
        }
        cut.setFromNormalAndCoplanarPoint(out, out.clone().multiplyScalar(-seat.deep).add(hole)).applyMatrix4(place);
    }

    return {
        holder,
        ghosts: (on) => seeThrough(on ? 0.5 : 1),
        free() {
            for (const { twin } of parts) twin.dispose();
        },
        // while it grows back for Open more it is already on its way in: busy, not to be taken
        state: () => (regrowing ? 'in' : state),
        ready: () => state === 'home' && !regrowing && (magic === null ? shown > 0.9 : magicAt(magicTime).stands),
        resting: () => state === 'home' && !regrowing && (magic === null ? shown < 0.01 || shown > 0.99 : magicTime === 0) && !light.visible,
        middle,
        light: () => (magic === null || magicTime === 0 ? null : { at: middle().sub(slot.position), colour: seat.colour, strength: magicAt(magicTime).light }),
        take(mouse) {
            state = 'held';
            grip.copy(middle()).sub(mouse);
            swing.x = swing.y = 0;
        },
        letGo(overHole) {
            if (state !== 'held') return;
            if (!overHole || pulled <= CATCH) {
                state = 'home';
                return;
            }
            state = 'in';
            mayOpen = false;
            since = 0;
            lineUp = LINE_UP_S;
            arc = 0;
            from = { at: now.at.clone(), turn: now.turn.clone(), size: now.size };
            heard('in', lineUp + GO_IN_S);
        },
        openLid() {
            mayOpen = true;
            if (state === 'seated' && !lifted) lift();
        },
        knock() {
            if (state !== 'seated' || lifted) return;
            const down = rig.knock();
            if (down !== null) heard('knock', down);
        },
        takeBack(more) {
            if (state !== 'seated') return;
            again = more;
            // Open more: gone from the hole at once, so the lid shuts empty
            if (more) shown = 0;
            state = 'shutting';
            // a lid that never opened (the opening failed) shuts without a sound
            if (lifted) heard('shut', rig.shut());
            lifted = false;
        },
        reset() {
            if (again || regrowing) seeThrough(1);
            again = regrowing = lifted = false;
            if (state === 'home') return;
            state = 'home';
            inHole = false;
            slot.attach(holder);
            rig.shut();
        },
        move(step) {
            goRound(step.face);
            enter(step);
            if (again) shown = 0;
            else if (regrowing) {
                fading += step.dt;
                const f = soft(Math.min(1, fading / FADE_S));
                shown = MathUtils.lerp(FADE_FROM, 1, f);
                seeThrough(f);
            } else if (magic === null) shown += ((step.here ? 1 : 0) - shown) * Math.min(1, step.dt * 9);
            if (state === 'shutting' && rig.isShut()) {
                slot.attach(holder);
                state = again ? 'home' : 'out';
                since = 0;
                if (again) {
                    again = false;
                    regrowing = true;
                    fading = 0;
                    inHole = false;
                    placed = false; // it stands in its floating place at once
                    shown = FADE_FROM;
                    seeThrough(0);
                    heard('back', BACK_HIT_S);
                }
            }
            if (regrowing && state === 'home' && fading >= FADE_S) {
                regrowing = false;
                seeThrough(1);
                flyIn();
            }
            if (state === 'in') goIn(step.dt);
            else if (state === 'out') comeOut(step);
            else if (state === 'home' || state === 'held') follow(step);
            // the sparks go where the key has just been put
            if (magic !== null && step.here) magic.set(magicTime, holder, step.face);
            holder.visible = (shown > 0.01 && (magic === null || magicAt(magicTime).begun)) || first;
            first = false;
            const glow = state === 'held' ? (0.55 + 0.45 * Math.sin(step.time * 5)) * GLOW + pulled * 0.4 : magic === null ? 0 : magicAt(magicTime).hole;
            light.material.opacity += (glow - light.material.opacity) * Math.min(1, step.dt * 8);
            light.visible = light.material.opacity > 0.01;
            cutInHole();
        },
    };
}
