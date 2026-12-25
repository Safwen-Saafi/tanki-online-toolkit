// The room's camera (build-plan 47e), part of js/containers_3d.js: it flies from container to container, and the player turns it
// round the one in front, all the way round and from near the floor to nearly straight above, and zooms it. Every number is the owner's
// approved test page's (containers-studio.html, 2026-12-20).
import { MathUtils } from 'three';
import type { ContainerKind } from './container_kinds';
import { AIM } from './containers_3d_stage';
import type { View } from './containers_3d_stage';

const rad = MathUtils.degToRad;

// at: its spot on the floor (x and z, m). way: where the camera looks, in degrees (0 is +z, 90 is +x). tilt: added to the camera's height
// (degrees). lift: how high the camera climbs on its flight to this spot.
interface Spot {
    readonly at: readonly [number, number];
    readonly way: number;
    readonly tilt: number;
    readonly lift: number;
}
export type Spots = Readonly<Record<ContainerKind, Spot>>;
export const SPOTS: Spots = {
    common: { at: [0.86, 1.94], way: -33, tilt: 0, lift: 0.6 },
    rare: { at: [-3, -1.53], way: -110, tilt: 2, lift: 1 },
    epic: { at: [-2.88, 1.57], way: -26, tilt: -1, lift: 0.2 },
    legendary: { at: [3.39, 0.09], way: 34, tilt: 1, lift: 1.5 },
};
// The room look's spots (the owner's ask, 2026-12-21: each container takes one side of the room): each in the middle of a side of its own,
// 2.5 m from the wall's foot, the camera looking straight at that side, and the next container one side further round.
export const ROOM_SPOTS: Spots = {
    common: { ...SPOTS.common, at: [0, 2.2], way: 0 },
    rare: { ...SPOTS.rare, at: [3.1, 0], way: 90 },
    epic: { ...SPOTS.epic, at: [0, -2.2], way: 180 },
    legendary: { ...SPOTS.legendary, at: [-3.1, 0], way: -90 },
};
export const UP = 14; // degrees over the level line
export const NEAR = 4.1; // m from the container
export const LENS = 28;
const GLIDE_S = 1.1;
const LIFT = 0.6;

// ---------- turning and zooming ----------
const LOW = rad(4);
const HIGH = rad(82);
const PIXEL = 0.008; // radians for each pixel the mouse is dragged
const CLOSER = 0.62; // a click comes this close, of the usual distance
const CLOSEST = 1.8 / NEAR;
const ZOOM_PIXEL = 0.0013; // how much a pixel of the wheel zooms
const ZOOM_MOST = 150; // pixels of one turn of the wheel that count
const RUN_ON = 5; // how fast it stops once let go (1/s)

// The camera's state: the point it looks at, the way it looks, how far over the level line it is tilted (radians), how far away it is and
// its lens.
const PARTS = ['x', 'y', 'z', 'way', 'up', 'far', 'lens'] as const;
type Pose = Record<(typeof PARTS)[number], number>;
const spotPose = (spots: Spots, kind: ContainerKind): Pose => {
    const { at, way, tilt } = spots[kind];
    return { x: at[0], y: AIM, z: at[1], way: rad(way), up: rad(UP + tilt), far: NEAR, lens: LENS };
};
const still = (): Pose => ({ x: 0, y: 0, z: 0, way: 0, up: 0, far: 0, lens: 0 });

// the same angle between minus and plus half a turn
export const shortWay = (angle: number): number => angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI));

// The smoothest way from a place and a speed to a place at rest, s from 0 to 1 of a way that takes "long" seconds: place, speed and push
// all start and end without a jump.
function ease(from: number, speed: number, to: number, s: number, long: number): number {
    const d = to - from;
    const v = speed * long;
    return from + v * s + s * s * s * (10 * d - 6 * v + s * (8 * v - 15 * d + s * (6 * d - 3 * v)));
}

// What the player adds to the pose, each part going softly after where he wants it.
interface Pulled {
    at: number;
    to: number;
    speed: number;
    readonly pull: number;
}

export interface Flyer extends Omit<View, 'under'> {
    // where the camera is now, with what the player turned and zoomed
    readonly pose: Readonly<Pose>;
    // flies to this kind, from wherever the camera is, also in the middle of a flight; a turned view is simply where the flight starts
    readonly go: (kind: ContainerKind) => void;
    readonly arrive: (kind: ContainerKind) => void;
    readonly move: (dt: number) => void;
    // how much of the flight to another container is done; 1 in front of it, however it is turned
    readonly done: () => number;
    // how far the view is turned and tilted from the usual one (radians); nothing on the way to another container
    readonly away: () => { readonly turn: number; readonly tilt: number };
    // no flight, no hand on it, and what was turned or zoomed has come to rest
    readonly resting: () => boolean;
}

// spots: where the containers stand in this look (the room has its own)
export function buildFlyer(first: ContainerKind, spots: Spots = SPOTS): Flyer {
    let front = first;
    let moving = still();
    // where the flights have brought it, without what the player added
    const base = spotPose(spots, first);
    let flight: { readonly from: Pose; readonly to: Pose; readonly speed: Pose; readonly long: number; readonly lift: number; readonly back: boolean; time: number } | null = null;
    const turn: Pulled = { at: 0, to: 0, speed: 0, pull: 22 };
    const tilt: Pulled = { at: 0, to: 0, speed: 0, pull: 22 };
    const zoom: Pulled = { at: 1, to: 1, speed: 0, pull: 11 };
    const spin = { turn: 0, tilt: 0 };
    let held = false;

    const between = (): boolean => flight !== null && !flight.back;
    const zoomed = (): boolean => zoom.to < 0.999;
    const away = (): { turn: number; tilt: number } =>
        between() ? { turn: 0, tilt: 0 } : { turn: shortWay(base.way + turn.at - rad(spots[front].way)), tilt: base.up + tilt.at - rad(UP + spots[front].tilt) };

    function straight(): void {
        Object.assign(turn, { at: 0, to: 0, speed: 0 });
        Object.assign(tilt, { at: 0, to: 0, speed: 0 });
        Object.assign(zoom, { at: 1, to: 1, speed: 0 });
        spin.turn = spin.tilt = 0;
    }

    // seconds: null for a flight to another container, else straight back to the usual view of the one in front
    function fly(kind: ContainerKind, seconds: number | null): void {
        front = kind;
        // what was turned becomes the camera's own place
        base.way += turn.at;
        base.up += tilt.at;
        base.far *= zoom.at;
        moving.way += turn.speed;
        moving.up += tilt.speed;
        straight();
        const to = spotPose(spots, kind);
        to.way = base.way + shortWay(to.way - base.way);
        const far = Math.hypot(to.x - base.x, to.z - base.z);
        flight = {
            from: { ...base },
            to,
            speed: { ...moving },
            // a longer way takes a little longer, not twice as long
            long: seconds ?? GLIDE_S * (0.8 + 0.03 * far),
            lift: spots[kind].lift * LIFT,
            back: seconds !== null,
            time: 0,
        };
    }

    function moveFlight(dt: number): void {
        if (flight === null) return;
        const before = { ...base };
        flight.time = Math.min(flight.long, flight.time + dt);
        const s = flight.time / flight.long;
        for (const part of PARTS) base[part] = ease(flight.from[part], flight.speed[part], flight.to[part], s, flight.long);
        if (!flight.back) {
            // up and down again on the way, and the lens a little wider, so the room goes by
            const climb = 64 * (s * (1 - s)) ** 3;
            base.up += climb * flight.lift * 0.2;
            base.far += climb * flight.lift * 1.1;
            base.lens += climb * 9;
        }
        for (const part of PARTS) moving[part] = (base[part] - before[part]) / dt;
        if (s < 1) return;
        flight = null;
        moving = still();
    }

    function moveView(dt: number): void {
        if (!held) {
            // let go, it runs on a little
            turn.to += spin.turn * dt;
            tilt.to += spin.tilt * dt;
            const fade = Math.exp(-RUN_ON * dt);
            spin.turn *= fade;
            spin.tilt *= fade;
        }
        tilt.to = Math.min(HIGH - base.up, Math.max(LOW - base.up, tilt.to));
        const step = Math.min(dt, 0.025);
        for (const part of [turn, tilt, zoom]) {
            part.speed += (part.pull * part.pull * (part.to - part.at) - 2 * part.pull * part.speed) * step;
            part.at += part.speed * step;
        }
    }

    return {
        get pose() {
            return { ...base, way: base.way + turn.at, up: base.up + tilt.at, far: base.far * zoom.at };
        },
        go: (kind) => fly(kind, null),
        arrive(kind) {
            front = kind;
            Object.assign(base, spotPose(spots, kind));
            moving = still();
            flight = null;
            held = false;
            straight();
        },
        move(dt) {
            if (dt === 0) return;
            moveFlight(dt);
            moveView(dt);
        },
        done: () => (flight === null || flight.back ? 1 : flight.time / flight.long),
        away,
        resting: () => flight === null && !held && [turn, tilt, zoom].every((part) => Math.abs(part.to - part.at) < 0.0005 && Math.abs(part.speed) < 0.005),
        hold() {
            held = true;
            spin.turn = spin.tilt = 0;
        },
        turn(right, down, seconds) {
            const k = PIXEL * (0.45 + 0.55 * zoom.at); // near the container it turns more finely
            turn.to -= right * k;
            tilt.to += down * k;
            spin.turn += ((-right * k) / seconds - spin.turn) * 0.35;
            spin.tilt += ((down * k) / seconds - spin.tilt) * 0.35;
        },
        letGo(stopped) {
            held = false;
            if (stopped) spin.turn = spin.tilt = 0;
        },
        zoom(by) {
            zoom.to = Math.min(1, Math.max(CLOSEST, zoom.to * Math.exp(Math.max(-ZOOM_MOST, Math.min(ZOOM_MOST, by)) * ZOOM_PIXEL)));
            if (zoom.to <= 0.97 || by <= 0) return false;
            zoom.to = 1;
            return true;
        },
        closer() {
            zoom.to = Math.max(CLOSEST, CLOSER);
        },
        back() {
            // still on its way there: it simply flies on
            if (between()) fly(front, null);
            else fly(front, 0.7 + 0.12 * Math.abs(away().turn)); // a longer way back takes longer
        },
        zoomed,
        turned: () => zoomed() || Math.abs(turn.to) > 0.02 || Math.abs(tilt.to) > 0.02,
    };
}
