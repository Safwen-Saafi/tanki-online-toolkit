// MAIN-world content script: the combo equip animation, the tractor beam (build-plan 31, 2026-12-01). The owner's ask, after two
// rounds: a real sci-fi UFO taking the tank and bringing the new combo, realistic, smooth, no lag. The game's garage tank is one 3D
// model holding the hull, the turret and the drone as separate parts, each with an upside-down copy under the floor (the
// reflection). The injector hands the model and these parts' names to showroom.ts every garage frame (window.__kaspShowroom.parts),
// which passes them here with its camera; the drone's extra move goes through showroom.ts's drone answer and the camera's rumble
// through its camera answer.
// The show, run around the combo service's equip (run), as a 1.5x fast-forward (players asked for speed, 2026-12-07): every time
// below and in the code is the show's own clock, which runs SPEED times real time, so the look is the same, only quicker:
//   1. take (2.85 s, 1.9 s real): the drone rises out of the top of the screen, to the ship above it; the room's light drops (a camera
//      exposing for the beam); at 1 s the beam strikes on from above, flickering like a big lamp, onto a pool of light on the floor;
//      dust lifts from the floor and is drawn up into it; an energy pulse runs down the beam and grabs the tank (its suspension
//      gives, it shivers); the tank struggles (it rises a little and hangs, wobbling off balance: tipping both ways, bobbing, on
//      uneven rhythms), then it is yanked up out of the screen. The camera does not move (owner, 2026-12-01: camera moves were tried, then dropped), only the rumble and the jolt;
//   2. load: the beam holds (its haze drifting up) while the equip runs and the game brings the new 3D parts (it waits for every
//      part the equip changed, a new turret or hull or a skin on one, or a new drone, then 0.15 s more, real; 1 s of show at least, 6 s
//      real at most);
//   3. give (2.85 s, 1.9 s real): an energy pulse runs down the beam; the new tank is lowered from above, slowing down, turning into place;
//      it stops and hangs a little over the floor, wobbling off balance as it did going up, then it is set down; it touches down on its
//      suspension (it gives a little and settles), the camera jolts, the dust blows out along the floor; the beam flickers off, the
//      light comes back, the drone comes down to its place.
// What makes it real (research, 2026-12-01: film and motion design light beams): light adds to the picture (additive blending); a
// beam is seen only through haze, so it is streaky, not smooth, with feathered edges, brightest and bluest at its source and
// fading, paler, towards its foot; a glow at the source; light spilling on the ground; dust kicked up. The
// beam, its haze and the dust are baked pictures (extension/showroom/ufo-*.png, made by the seeded script
// scripts/combo-anim/textures.mjs); every frame writes only transforms and opacities, the haze drift and the beam's shimmer are CSS animations and
// the dust Web Animations (the browser runs them on its own): no canvas, no blur. Nothing shrinks or spins. No part ever goes
// below the floor (its reflection would come up through it). A combo already worn is equipped with no show.
// How a part is moved: the game sets a part's place, size and turn when its model loads, and turns the turret every frame; so each
// frame of the show writes the part's resting values changed by the show, and puts them back at the end. A part the game swapped (a
// new object) has its resting values read again first, and a place the game wrote again (a turret put on a new hull's mount); a turn
// or size is never read again mid-show (the game turns the turret from where it points: reading it piled the show's turn up). The floor copy
// gets the same move with its height (and tilt) turned over. Only the model seen when the show started is touched (the lobby's own
// 3D tank uses the same code). Leaving the Combos screen ends the show at once, every part back. Nothing runs between shows.
// The sound: five real recordings the owner picked (extension/sounds/ufo-*, credits in UFO-SOUNDS-CREDITS.txt), loaded when the
// Combos screen first draws and scheduled on the show's clock: the fly-by as the drone rises to the ship; an impact swelling up to
// its peak exactly as the beam strikes on; the hum looping while the beam is on; the abduction rising as the tank is lifted and
// peaking as it leaves the screen; a heavy impact as the new tank touches down; the fly-by again, quieter, as the ship leaves. Each
// brought to the same peak, then set by its own loudness, all at the Lobby sounds slider's (off at 0%).
// It runs in a feature box (core/box.ts, build-plan 34f4), made at load and kept: its timers and pauses go through the box and its
// sound loads are guarded. Switched off, a show already running finishes without its sounds' fades (its frames come from showroom.ts).
import { startBox } from '../core/box';

// The combo equip animation (build-plan 31, combo_anim.ts): run(equip) plays the show around the combo service's equip and answers
// with its report once the parts are back. showroom.ts asks it each garage frame for the drone's extra move (in the floor's axes,
// from the drone's home place in screen terms), lets it shake the camera (camera) and move the hull and turret (frame, with the
// camera and the tank's floor height).
interface KaspComboAnim {
    readonly run: (equip: () => Promise<KaspComboReport>) => Promise<KaspComboReport>;
    readonly drone: (angle: number) => { readonly x: number; readonly y: number; readonly z: number } | null;
    readonly frame: (model: unknown, names: KaspShowroomModel, camera: KaspShowroomCamera, ground: number) => void;
    // the show's rumble and jolt: changes showroom.ts's camera answer for this frame in place
    readonly camera: (answer: KaspShowroomCamera) => void;
}

export const kaspComboAnim: KaspComboAnim = (function () {
    'use strict';

    const feature = startBox('combo-anim', () => {});

    const SCREEN_MARK = 'data-kasp-combos';
    const SCREEN_ID = 'kasp-combos';
    // How many times faster than real time the show's clock runs (owner, 2026-12-07: 3x was too fast, 1.5x). The poses, flickers, wobbles and moments
    // below keep the owner's numbers on the show's clock; what waits in real time (the sleeps, the sounds' schedule, the animations'
    // durations) is divided by it. The camera's jolt and rumble, the sounds' fades and the waits for the game stay in real time.
    const SPEED = 1.5;
    // the take's moments (ms): the beam strikes on (the strike sound's peak lands here), the pulse starts down it, it grabs the tank,
    // the tank starts to rise, hangs, is yanked; the take ends as it leaves the screen
    const STRIKE_MS = 1000;
    const PULSE_MS = 1100;
    const GRAB_MS = 1400;
    const LIFT_MS = 1650;
    const HANG_MS = 2050;
    const YANK_MS = 2450;
    const TAKE_MS = 2850;
    // the new tank touches down (give, ms)
    const STOP_MS = 900;
    const SET_MS = 1500;
    const TOUCH_MS = 1800;
    const GIVE_MS = 2850;
    const SETTLE_MS = 150;
    // the beam holds at least this long with the tank away, even when the new parts are there at once (owner, 2026-12-01; show clock)
    const HOLD_MS = 1000;
    // the waits for the game, real time: the most the beam waits for the new parts, how often it looks
    const WAIT_MS = 6000;
    const CHECK_MS = 50;
    // a show starts only while the garage draws (its last frame with the Combos screen this recent)
    const LIVE_MS = 400;
    // how high the tank is lifted (out of the screen) and where the drone waits (game units over the floor)
    const LIFT = 1350;
    const DRONE_AWAY = 1100;
    // the beam's source over the tank (off the top of the screen) and the radius of its foot on the floor (game units)
    const SOURCE_UP = 1700;
    const FOOT = 380;

    // ---- easing ----
    const smooth = (k: number): number => k * k * (3 - 2 * k);
    const easeOut = (k: number): number => 1 - Math.pow(1 - k, 3);
    const easeBack = (k: number): number => {
        const c = 1.3;
        return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2);
    };
    const share = (t: number, t0: number, t1: number): number => Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
    // from a to b between t0 and t1 (before: a, after: b)
    const seg = (t: number, t0: number, t1: number, a: number, b: number, ease: (k: number) => number = smooth): number => a + (b - a) * ease(share(t, t0, t1));
    // straight lines through [time, value] points (a lamp's flicker)
    const through = (t: number, points: readonly (readonly [number, number])[]): number => {
        if (t <= points[0][0]) return points[0][1];
        for (let i = 1; i < points.length; i++) {
            const [t1, v1] = points[i];
            const [t0, v0] = points[i - 1];
            if (t <= t1) return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
        }
        return points[points.length - 1][1];
    };

    // A part's pose: its move in screen terms (game units: right on screen, towards the camera, up), its height scale (the
    // suspension), its turn round the up axis, its tilt sideways (roll) and forward or back (pitch), as seen from the camera.
    interface Pose {
        right: number;
        toward: number;
        up: number;
        tall: number;
        turn: number;
        roll: number;
        pitch: number;
    }
    const rest = (): Pose => ({ right: 0, toward: 0, up: 0, tall: 1, turn: 0, roll: 0, pitch: 0 });

    // ---- the show's state ----
    type Phase = 'idle' | 'take' | 'load' | 'give';
    let phase: Phase = 'idle';
    let phaseAt = 0;
    let lastFrameAt = -Infinity;
    let lastSeenAt = -Infinity;
    let showModel: object | null = null;
    let lastSwapAt = 0;
    const swapped = new Set<string>();
    let ending = false;
    const fired = new Set<string>();

    // the show's clock: ms since the phase started, SPEED times real time
    const time = (): number => (performance.now() - phaseAt) * SPEED;
    // a moment on the show's clock in real seconds (for the sound's schedule)
    const sec = (ms: number): number => ms / SPEED / 1000;
    const current = (): Phase => phase;

    // ---- the poses, by phase and time ----

    // The hang's off-balance wobble (owner, 2026-12-01: "jiggle in an unequilibrated way more"): a bob up and down, a tip sideways and
    // a tip forward and back, a little turn, each mixed from two rhythms that never line up; k (0 to 1) is how much of it.
    function wobble(tw: number, k: number): { readonly up: number; readonly roll: number; readonly pitch: number; readonly turn: number } {
        return {
            up: k * (14 * Math.sin(tw / 150) + 6 * Math.sin(tw / 67 + 1)),
            roll: k * (0.07 * Math.sin(tw / 230) + 0.03 * Math.sin(tw / 97 + 2)),
            pitch: k * (0.05 * Math.sin(tw / 310 + 1) + 0.025 * Math.sin(tw / 121)),
            turn: k * 0.04 * Math.sin(tw / 400),
        };
    }
    const HANG_UP = 150;

    // The tank (hull and turret together). Taken: grabbed as the pulse reaches it (its suspension gives and it shivers), it struggles
    // (rises a little and hangs, wobbling off balance), then it is yanked up out of the screen. Given: lowered from above, slowing
    // down, it stops and hangs a little over the floor, wobbling the same way, then it is set down; on touching down the hull's
    // suspension gives (its height) and settles.
    function tankPose(t: number): Pose {
        const p = rest();
        if (phase === 'take') {
            const shiver = 3 * share(t, GRAB_MS, LIFT_MS) * (1 - share(t, LIFT_MS, LIFT_MS + 200));
            p.right = shiver * Math.sin(t / 17);
            p.toward = shiver * Math.sin(t / 23 + 1);
            p.tall = t < LIFT_MS ? seg(t, GRAB_MS, GRAB_MS + 150, 1, 0.97) : seg(t, LIFT_MS, LIFT_MS + 250, 0.97, 1, easeBack);
            const yank = share(t, YANK_MS, TAKE_MS);
            const w = wobble(t - LIFT_MS, share(t, LIFT_MS, LIFT_MS + 300) * (1 - yank));
            p.up = seg(t, LIFT_MS, HANG_MS, 0, HANG_UP, easeOut) + w.up + (LIFT - HANG_UP) * yank * yank * yank;
            p.turn = seg(t, LIFT_MS, YANK_MS, 0, 0.12) + 0.28 * yank * yank + w.turn;
            p.roll = w.roll;
            p.pitch = w.pitch;
        } else if (phase === 'load') {
            p.up = LIFT;
            p.turn = 0.4;
        } else if (phase === 'give') {
            const down = easeOut(share(t, 0, STOP_MS));
            const set = share(t, SET_MS, TOUCH_MS);
            const w = wobble(t - STOP_MS, share(t, STOP_MS, STOP_MS + 250) * (1 - set));
            p.up = (HANG_UP + (LIFT - HANG_UP) * (1 - down) + w.up) * (1 - set * set);
            p.turn = -0.3 * (1 - down) + w.turn;
            p.roll = w.roll;
            p.pitch = w.pitch;
            if (t >= TOUCH_MS) p.tall = t < TOUCH_MS + 90 ? seg(t, TOUCH_MS, TOUCH_MS + 90, 1, 0.975, easeOut) : seg(t, TOUCH_MS + 90, TOUCH_MS + 400, 0.975, 1, easeBack);
        }
        return p;
    }

    // the drone: up out of the screen to the ship before the beam, down to its place after it (a little lean as it goes)
    function dronePose(t: number): Pose {
        const p = rest();
        if (phase === 'take') {
            p.up = DRONE_AWAY * Math.pow(share(t, 0, 750), 2);
            p.roll = 0.2 * Math.sin(Math.PI * share(t, 0, 750));
        } else if (phase === 'load') {
            p.up = DRONE_AWAY;
        } else if (phase === 'give') {
            const k = share(t, TOUCH_MS + 250, GIVE_MS);
            p.up = DRONE_AWAY * (1 - easeOut(k));
            p.roll = -0.15 * Math.sin(Math.PI * k);
        }
        return p;
    }

    // the beam's power (0 off, 1 full): it strikes on with a flicker, holds, flickers off
    function power(t: number): number {
        if (phase === 'take') return through(t, [[STRIKE_MS - 20, 0], [STRIKE_MS + 10, 0.85], [STRIKE_MS + 45, 0.2], [STRIKE_MS + 85, 1], [STRIKE_MS + 125, 0.5], [STRIKE_MS + 200, 1]]);
        if (phase === 'load') return 1;
        if (phase === 'give') return through(t, [[TOUCH_MS + 200, 1], [TOUCH_MS + 240, 0.35], [TOUCH_MS + 280, 0.85], [TOUCH_MS + 350, 0.15], [TOUCH_MS + 450, 0]]);
        return 0;
    }

    // how far the room's light has dropped (0 normal, 1 down)
    function exposure(t: number): number {
        if (phase === 'take') return seg(t, 200, STRIKE_MS, 0, 1);
        if (phase === 'load') return 1;
        if (phase === 'give') return seg(t, TOUCH_MS + 300, TOUCH_MS + 850, 1, 0);
        return 0;
    }

    // ---- writing a part: its resting values changed by the pose ----

    type Raw = Record<string, unknown>;
    const isObject = (v: unknown): v is Raw => v !== null && typeof v === 'object';
    interface Vec {
        x: number;
        y: number;
        z: number;
    }
    const vecOf = (v: unknown, n: KaspShowroomModel): Vec | null =>
        isObject(v) && typeof v[n.x] === 'number' && typeof v[n.y] === 'number' && typeof v[n.z] === 'number' ? { x: v[n.x] as number, y: v[n.y] as number, z: v[n.z] as number } : null;
    const same = (a: Vec, b: Vec | null): boolean => b !== null && a.x === b.x && a.y === b.y && a.z === b.z;

    // one value of a part (its place, size or turn): its resting value and what was last written
    interface Held {
        rest: Vec;
        written: Vec | null;
    }
    interface Part {
        obj: Raw | null;
        place: Held;
        size: Held;
        turn: Held;
    }
    const held = (): Held => ({ rest: { x: 0, y: 0, z: 0 }, written: null });
    const newPart = (): Part => ({ obj: null, place: held(), size: held(), turn: held() });
    type PartKey = 'hull' | 'hullMirror' | 'turret' | 'turretMirror' | 'drone' | 'droneMirror';
    const parts: Record<PartKey, Part> = {
        hull: newPart(),
        hullMirror: newPart(),
        turret: newPart(),
        turretMirror: newPart(),
        drone: newPart(),
        droneMirror: newPart(),
    };

    // A value written: from its resting value, or the resting value back (goal null). The resting value is read when the part is
    // first seen (the show's start, or a new model the game swapped in); a place (follow) also when the game wrote it since (it
    // places the turret again on a new hull's mount). A turn or size never follows: the game turns the turret every frame from where
    // it points, so taking its value as the new rest added the show's turn again each frame and left the turret turned (owner,
    // 2026-12-01).
    function hold(h: Held, v: unknown, n: KaspShowroomModel, goal: ((r: Vec) => Vec) | null, fresh: boolean, follow: boolean): void {
        const now = vecOf(v, n);
        if (now === null || !isObject(v)) return;
        if (fresh || (follow && (h.written === null || !same(now, h.written)))) h.rest = now;
        const value = goal === null ? h.rest : goal(h.rest);
        v[n.x] = value.x;
        v[n.y] = value.y;
        v[n.z] = value.z;
        h.written = goal === null ? null : value;
    }

    // A part in its pose (null: back at rest); its floor copy with the height and the tilt turned over. extra: a move in the floor's
    // axes on top (the turret kept on its mount while the hull turns). The drone's place is set by the game every frame and moved by
    // showroom.ts, so for it only its size and turn (place false).
    function pose(key: PartKey, obj: unknown, n: KaspShowroomModel, p: Pose | null, angle: number, mirror: boolean, place: boolean, extra?: Vec): void {
        if (!isObject(obj)) return;
        const h = parts[key];
        const fresh = h.obj !== obj;
        if (fresh) {
            if (h.obj !== null) {
                lastSwapAt = performance.now();
                swapped.add(key.replace('Mirror', ''));
            }
            h.obj = obj;
            h.place.written = h.size.written = h.turn.written = null;
        }
        const flip = mirror ? -1 : 1;
        if (place) {
            const e = extra ?? { x: 0, y: 0, z: 0 };
            const move = p === null ? null : { x: -p.right * Math.sin(angle) + p.toward * Math.cos(angle) + e.x, y: p.right * Math.cos(angle) + p.toward * Math.sin(angle) + e.y, z: p.up + e.z };
            hold(h.place, obj[n.place], n, move === null ? null : (r) => ({ x: r.x + move.x, y: r.y + move.y, z: r.z + flip * move.z }), fresh, true);
        }
        hold(h.size, obj[n.size], n, p === null ? null : (r) => ({ x: r.x, y: r.y, z: r.z * p.tall }), fresh, false);
        // the tilt: the roll round the axis pointing at the camera, the pitch round the one pointing right on screen
        const tilt = p === null ? { x: 0, y: 0 } : tiltOf(p, angle);
        hold(h.turn, obj[n.turn], n, p === null ? null : (r) => ({ x: r.x + flip * tilt.x, y: r.y + flip * tilt.y, z: r.z + p.turn }), fresh, false);
    }

    // the pose's roll and pitch as the game's turn angles round the floor's x and y axes
    const tiltOf = (p: Pose, angle: number): { readonly x: number; readonly y: number } => ({
        x: p.roll * Math.cos(angle) - p.pitch * Math.sin(angle),
        y: p.roll * Math.sin(angle) + p.pitch * Math.cos(angle),
    });

    // A point turned as the game turns a part (its own code, 2026-12-01: round x, then y, then z, the size applied first).
    function turned(v: Vec, x: number, y: number, z: number): Vec {
        const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
        return {
            x: cz * cy * v.x + (cz * sy * sx - sz * cx) * v.y + (cz * sy * cx + sz * sx) * v.z,
            y: sz * cy * v.x + (sz * sy * sx + cz * cx) * v.y + (sz * sy * cx - cz * sx) * v.z,
            z: -sy * v.x + cy * sx * v.y + cy * cx * v.z,
        };
    }

    function letGo(): void {
        for (const h of Object.values(parts)) {
            h.obj = null;
            h.place.written = h.size.written = h.turn.written = null;
        }
        showModel = null;
    }

    // ---- the camera: a 3D point (the tank's floor axes, game units) to a screen pixel (see showroom.ts, aimAtGrenade) ----

    function project(p: Vec, cam: KaspShowroomCamera, ground: number): { x: number; y: number } | null {
        const cos = Math.cos(cam.angle);
        const sin = Math.sin(cam.angle);
        const panX = -sin * cam.side;
        const panY = cos * cam.side;
        const eye = { x: cos * cam.distance + panX, y: sin * cam.distance + panY, z: cam.height };
        const f = { x: panX - eye.x, y: panY - eye.y, z: ground + cam.look - eye.z };
        const fl = Math.hypot(f.x, f.y, f.z);
        f.x /= fl;
        f.y /= fl;
        f.z /= fl;
        const rl = Math.hypot(f.x, f.y);
        const r = { x: f.y / rl, y: -f.x / rl, z: 0 };
        const u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x };
        const d = { x: p.x - eye.x, y: p.y - eye.y, z: p.z - eye.z };
        const depth = d.x * f.x + d.y * f.y + d.z * f.z;
        if (depth < 1) return null;
        const focal = innerHeight / 2 / Math.tan(cam.fov / 2);
        return { x: innerWidth / 2 + (focal * (d.x * r.x + d.y * r.y + d.z * r.z)) / depth, y: innerHeight / 2 - (focal * (d.x * u.x + d.y * u.y + d.z * u.z)) / depth };
    }

    // ---- the light: CSS shapes built once a show, then moved by transform and opacity only ----

    // each shape's own box (px), scaled to fit every frame; the dim's clear radius in its own box
    const BEAM = 1000;
    const POOL = 1000;
    const DIM_HOLE = 400;
    interface Light {
        readonly dim: HTMLDivElement;
        readonly pool: HTMLDivElement;
        readonly beam: HTMLDivElement;
        readonly glow: HTMLDivElement;
    }
    let light: Light | null = null;
    // the beam's foot on screen, kept for the dust (its middle, half width and half depth)
    let foot: { c: { x: number; y: number }; halfWide: number; halfDeep: number } | null = null;

    const div = (cls: string): HTMLDivElement => {
        const e = document.createElement('div');
        e.className = cls;
        return e;
    };

    function lightUp(): Light | null {
        if (light !== null && light.beam.isConnected) return light;
        const screen = document.getElementById(SCREEN_ID);
        if (screen === null) return null;
        // the beam: its picture, a mirrored copy shimmering over it, and the haze drifting inside its shape
        const beam = div('kasp-cb-beam');
        const hazeClip = div('kasp-cb-hazeclip');
        hazeClip.append(div('kasp-cb-haze'), div('kasp-cb-pulse'));
        beam.append(div('kasp-cb-shimmer'), hazeClip);
        const glow = div('kasp-cb-glow');
        light = { dim: div('kasp-cb-dim'), pool: div('kasp-cb-pool'), beam, glow };
        screen.prepend(light.dim, light.pool, light.beam, light.glow);
        return light;
    }

    // the light fades out with the show, then goes
    function lightOut(): void {
        const was = light;
        light = null;
        foot = null;
        if (was === null) return;
        for (const e of Object.values(was)) e.animate([{ opacity: e.style.opacity || '0' }, { opacity: 0 }], { duration: 400 / SPEED, fill: 'forwards' });
        feature.timeout(() => {
            for (const e of Object.values(was)) e.remove();
        }, 600 / SPEED);
    }

    // The frame's light: the beam from its source high over the tank to the middle of its foot on the floor; the foot's half width and
    // half depth on screen; the beam's turn, length and width as one transform; the pool, the dim's clear middle and the glow (where
    // the beam comes in at the top of the screen) placed with it.
    function drawLight(t: number, floor: Vec, cam: KaspShowroomCamera, ground: number): void {
        const l = lightUp();
        if (l === null) return;
        const angle = cam.angle;
        const side = { x: -Math.sin(angle), y: Math.cos(angle) };
        const toward = { x: Math.cos(angle), y: Math.sin(angle) };
        const on = (s: number, w: number): { x: number; y: number } | null =>
            project({ x: floor.x + side.x * s + toward.x * w, y: floor.y + side.y * s + toward.y * w, z: floor.z }, cam, ground);
        const a = project({ x: floor.x, y: floor.y, z: floor.z + SOURCE_UP }, cam, ground);
        const c = on(0, 0);
        const left = on(-FOOT, 0);
        const right = on(FOOT, 0);
        const near = on(0, FOOT);
        const far = on(0, -FOOT);
        if (a === null || c === null || left === null || right === null || near === null || far === null) return;
        const halfWide = Math.hypot(right.x - left.x, right.y - left.y) / 2;
        const halfDeep = Math.max(6, Math.abs(near.y - far.y) / 2);
        foot = { c, halfWide, halfDeep };
        const dx = c.x - a.x;
        const dy = c.y - a.y;
        const length = Math.hypot(dx, dy);
        const lit = power(t);
        // the beam's box: its top middle at the source, turned to the foot; the picture's foot (its 95 %) on the floor's middle,
        // as wide there as the foot plus a little
        const sy = length / 0.95 / BEAM;
        const sx = (2 * halfWide * 1.1) / (0.95 * BEAM);
        l.beam.style.transform = `translate(${a.x}px, ${a.y}px) rotate(${Math.atan2(-dx, dy)}rad) scale(${sx}, ${sy})`;
        l.beam.style.opacity = String(lit);
        l.pool.style.transform = `translate(${c.x}px, ${c.y}px) scale(${(halfWide * 1.5) / (POOL / 2)}, ${(halfDeep * 1.5) / (POOL / 2)})`;
        l.pool.style.opacity = String(lit);
        // the room's light drops round a clear middle over the tank
        const hole = Math.max(halfWide * 1.7, length * 0.45);
        l.dim.style.transform = `translate(${c.x}px, ${c.y - halfDeep * 2}px) scale(${hole / DIM_HOLE})`;
        l.dim.style.opacity = String(exposure(t));
        // the glow where the beam comes in at the top of the screen (on its line, at the top edge)
        const k = dy === 0 ? 0 : -a.y / dy;
        const gx = a.y < 0 && k > 0 && k < 1 ? a.x + dx * k : a.x;
        const gy = a.y < 0 ? 0 : a.y;
        l.glow.style.transform = `translate(${gx}px, ${gy}px) scale(${Math.max(0.5, halfWide / 300)})`;
        l.glow.style.opacity = String(lit);
    }

    // The energy pulse: a bright band running down the beam once (it grabs the tank, or brings the new one).
    function pulse(): void {
        const band = light?.beam.querySelector('.kasp-cb-pulse');
        if (!(band instanceof HTMLElement)) return;
        band.animate(
            [
                { transform: 'translateY(-20%)', opacity: 0 },
                { opacity: 1, offset: 0.15 },
                { opacity: 0.9, offset: 0.75 },
                { transform: 'translateY(620%)', opacity: 0 },
            ],
            { duration: 600 / SPEED, easing: 'cubic-bezier(.35,0,.65,1)' },
        );
    }

    // The floor's dust (soft smoky clouds round the foot): drawn up into the beam, turning slowly, as the tank lifts; or blown out
    // low along the floor when the new tank touches down.
    function dust(way: 'up' | 'out', count: number): void {
        const screen = document.getElementById(SCREEN_ID);
        const f = foot;
        if (screen === null || f === null) return;
        const k = Math.max(0.45, f.halfWide / 300);
        for (let i = 0; i < count; i++) {
            const turn = (i / count) * Math.PI * 2 + Math.random() * 0.6;
            const from = way === 'up' ? 0.95 + Math.random() * 0.2 : 0.4;
            const x0 = f.c.x + Math.cos(turn) * f.halfWide * from;
            const y0 = f.c.y + Math.sin(turn) * f.halfDeep * from;
            const x1 = way === 'up' ? f.c.x + Math.cos(turn) * f.halfWide * 0.35 : x0 + Math.cos(turn) * f.halfWide * 0.85;
            const y1 = way === 'up' ? y0 - (120 + Math.random() * 120) * k : y0 + Math.sin(turn) * f.halfDeep * 0.6 - 12 * k;
            const spin = (Math.random() - 0.5) * 120;
            const cloud = div('kasp-cb-dust');
            screen.prepend(cloud);
            cloud.animate(
                [
                    { transform: `translate(${x0}px, ${y0}px) rotate(0deg) scale(${(way === 'up' ? 0.8 : 0.5) * k})`, opacity: 0 },
                    { opacity: way === 'up' ? 0.55 : 0.75, offset: 0.25 },
                    { transform: `translate(${x1}px, ${y1}px) rotate(${spin}deg) scale(${(way === 'up' ? 1.5 : 2) * k})`, opacity: 0 },
                ],
                { duration: ((way === 'up' ? 1600 : 1100) + Math.random() * 400) / SPEED, delay: (Math.random() * (way === 'up' ? 500 : 120)) / SPEED, easing: way === 'up' ? 'cubic-bezier(.4,0,.6,1)' : 'cubic-bezier(.1,.6,.3,1)', fill: 'both' },
            ).onfinish = () => cloud.remove();
        }
    }

    // ---- the sound: the owner's recordings, on the show's clock ----

    const SOUNDS = { hum: 'ufo-hum.ogg', abduction: 'ufo-abduction.mp3', flyby: 'ufo-flyby.mp3', strike: 'ufo-strike.mp3', touchdown: 'ufo-touchdown.mp3' } as const;
    type Sound = keyof typeof SOUNDS;
    // each one's loudness once its peak is brought to PEAK (the hum is steady, so it is quieter; the impacts lead)
    const PEAK = 0.9;
    const LOUD: Readonly<Record<Sound, number>> = { hum: 0.32, abduction: 0.6, flyby: 0.5, strike: 0.75, touchdown: 0.8 };
    // where in its file each sound's moment is (seconds): the strike's peak, the abduction's peak, the touchdown's hit
    const STRIKE_PEAK = 1.03;
    const ABDUCTION_PEAK = 1.34;
    const TOUCH_HIT = 0.04;
    let audio: AudioContext | null = null;
    const buffers = new Map<Sound, { readonly buf: AudioBuffer; readonly norm: number } | 'loading' | 'failed'>();
    let out: GainNode | null = null;
    let hum: { readonly source: AudioBufferSourceNode; readonly gain: GainNode } | null = null;

    const loudness = (): number => window.__kaspPage?.volume('kasp_lobby_volume') ?? 1;

    // The sounds are fetched and decoded once, the first time the Combos screen draws (so the first show has them).
    function loadSounds(): void {
        const base = document.documentElement.getAttribute('data-kasp-sounds-base');
        if (base === null || buffers.size > 0 || typeof AudioContext === 'undefined') return;
        try {
            audio ??= new AudioContext();
        } catch {
            return;
        }
        const ctx = audio;
        for (const key of Object.keys(SOUNDS) as Sound[]) {
            buffers.set(key, 'loading');
            fetch(base + SOUNDS[key])
                .then((r) => {
                    if (!r.ok) throw new Error(SOUNDS[key]);
                    return r.arrayBuffer();
                })
                .then((data) => ctx.decodeAudioData(data))
                .then(
                    feature.guard((buf: AudioBuffer) => {
                        let peak = 0;
                        for (let ch = 0; ch < buf.numberOfChannels; ch++) {
                            const d = buf.getChannelData(ch);
                            for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
                        }
                        buffers.set(key, { buf, norm: PEAK / (peak || 1) });
                    }),
                    feature.guard(() => buffers.set(key, 'failed')),
                );
        }
    }

    // the show's output, at the slider's loudness; made (and the sound woken) inside the Equip click
    function output(): { readonly ctx: AudioContext; readonly to: GainNode } | null {
        const volume = loudness();
        if (audio === null || volume <= 0) return null;
        if (audio.state === 'suspended') audio.resume().catch(() => {});
        if (out === null) {
            out = audio.createGain();
            out.gain.value = volume;
            out.connect(audio.destination);
        }
        return { ctx: audio, to: out };
    }

    // One sound, `at` seconds from now (a negative `at` starts it that far into the file), at its loudness times `level`; looped
    // (the hum) with a fade in. Answers its source and gain, or null (not loaded, or no sound).
    function play(key: Sound, at: number, level = 1, from = 0, loop = false): { readonly source: AudioBufferSourceNode; readonly gain: GainNode } | null {
        const o = output();
        const b = buffers.get(key);
        if (o === null || b === undefined || typeof b === 'string') return null;
        const source = o.ctx.createBufferSource();
        source.buffer = b.buf;
        source.loop = loop;
        const gain = o.ctx.createGain();
        const start = o.ctx.currentTime + Math.max(0, at);
        const level0 = b.norm * LOUD[key] * level;
        if (loop) {
            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.linearRampToValueAtTime(level0, start + 0.15);
        } else {
            gain.gain.value = level0;
        }
        source.connect(gain).connect(o.to);
        source.start(start, Math.max(0, from - Math.min(0, at)));
        return { source, gain };
    }

    // the take's sounds, from its start (all scheduled at once on the sound's own clock)
    function takeSound(): void {
        play('flyby', 0);
        play('strike', sec(STRIKE_MS) - STRIKE_PEAK);
        hum = play('hum', sec(STRIKE_MS), 1, 0, true);
        play('abduction', sec(TAKE_MS) - ABDUCTION_PEAK);
    }

    // the give's sounds: the touchdown's hit on the moment, the hum fading as the beam flickers off, the ship leaving
    function giveSound(): void {
        play('touchdown', sec(TOUCH_MS) - TOUCH_HIT);
        humOff(sec(TOUCH_MS + 200), 0.35);
        play('flyby', sec(TOUCH_MS + 250), 0.55, 1.2);
    }

    function humOff(at: number, fade: number): void {
        const h = hum;
        hum = null;
        if (h === null || audio === null) return;
        const when = audio.currentTime + at;
        h.gain.gain.cancelScheduledValues(when);
        h.gain.gain.setValueAtTime(h.gain.gain.value, when);
        h.gain.gain.linearRampToValueAtTime(0, when + fade);
        h.source.stop(when + fade + 0.05);
    }

    // the show's sound ends: its output fades (long at the show's end, for the ship's tail; short when cut), then goes
    function soundOff(fade: number): void {
        const was = out;
        out = null;
        humOff(0, Math.min(fade, 0.35));
        if (was === null || audio === null) return;
        const now = audio.currentTime;
        was.gain.cancelScheduledValues(now);
        was.gain.setValueAtTime(was.gain.value, now);
        was.gain.linearRampToValueAtTime(0, now + fade);
        feature.timeout(() => was.disconnect(), fade * 1000 + 100);
    }

    // ---- the camera: a faint rumble while the beam is on, a small jolt when the tank touches down ----

    let jolt = -Infinity;
    let rumble = 0;

    // showroom.ts's answer for this frame, changed in place by the rumble and the jolt
    function camera(answer: KaspShowroomCamera): void {
        const now = performance.now();
        const t = now - jolt;
        const touch = t < 450 ? -6 * Math.exp(-t / 100) * Math.cos(t / 34) : 0;
        if (rumble <= 0 && touch === 0) return;
        answer.side += rumble * 1.2 * Math.sin(now / 23) * Math.sin(now / 71);
        answer.height += rumble * 1.2 * Math.sin(now / 29 + 1) + touch;
    }

    // ---- each garage frame ----

    function frame(model: unknown, n: KaspShowroomModel, cam: KaspShowroomCamera, ground: number): void {
        if (!isObject(model)) return;
        if (document.documentElement.hasAttribute(SCREEN_MARK)) {
            lastSeenAt = performance.now();
            if (buffers.size === 0) loadSounds();
        }
        if (phase === 'idle') return;
        if (showModel === null) showModel = model;
        if (model !== showModel) {
            // the garage drew another tank model and not the show's for a while (the garage was left and made anew): the show's tank
            // is gone with its poses, so the show ends here without putting anything back
            if (performance.now() - lastFrameAt > LIVE_MS) drop();
            return;
        }
        lastFrameAt = performance.now();
        if (ending || !document.documentElement.hasAttribute(SCREEN_MARK)) {
            end(model, n, 0.3);
            return;
        }
        const t = time();
        const angle = cam.angle;
        const tank = tankPose(t);
        const drone = dronePose(t);
        // the turret stays on its mount: the mount point (from the hull's foot) squashed with the suspension and turned and tipped with
        // the hull, as the game turns the hull
        const hullRest = parts.hull.place.rest;
        const turretRest = parts.turret.place.rest;
        const mount = { x: turretRest.x - hullRest.x, y: turretRest.y - hullRest.y, z: turretRest.z - hullRest.z };
        const tilt = tiltOf(tank, angle);
        const moved = turned({ x: mount.x, y: mount.y, z: mount.z * tank.tall }, tilt.x, tilt.y, tank.turn);
        const onMount = { x: moved.x - mount.x, y: moved.y - mount.y, z: moved.z - mount.z };
        const turret = { ...tank, tall: 1 };
        pose('hull', model[n.hull], n, tank, angle, false, true);
        pose('hullMirror', model[n.hullMirror], n, tank, angle, true, true);
        pose('turret', model[n.turret], n, turret, angle, false, true, onMount);
        pose('turretMirror', model[n.turretMirror], n, turret, angle, true, true, onMount);
        pose('drone', model[n.drone], n, drone, angle, false, false);
        pose('droneMirror', model[n.droneMirror], n, drone, angle, true, false);
        // the light, from high over the tank to the floor under it (the model's place plus the hull's, in the tank's floor axes)
        const origin = vecOf(model[n.place], n) ?? { x: 0, y: 0, z: ground };
        drawLight(t, { x: origin.x + hullRest.x, y: origin.y + hullRest.y, z: origin.z + 2 }, cam, ground);
        rumble = power(t);
        const once = (name: string, due: number, play: () => void): void => {
            if (t >= due && !fired.has(name)) {
                fired.add(name);
                play();
            }
        };
        if (phase === 'take') {
            once('lift', STRIKE_MS + 150, () => dust('up', 8));
            once('pulse', PULSE_MS, pulse);
        } else if (phase === 'give') {
            once('pulse', 0, pulse);
            once('touch', TOUCH_MS, () => {
                jolt = performance.now();
                dust('out', 10);
            });
            if (t >= GIVE_MS) end(model, n, 3);
        }
    }

    function end(model: Raw, n: KaspShowroomModel, soundFade: number): void {
        pose('hull', model[n.hull], n, null, 0, false, true);
        pose('hullMirror', model[n.hullMirror], n, null, 0, true, true);
        pose('turret', model[n.turret], n, null, 0, false, true);
        pose('turretMirror', model[n.turretMirror], n, null, 0, true, true);
        pose('drone', model[n.drone], n, null, 0, false, false);
        pose('droneMirror', model[n.droneMirror], n, null, 0, true, false);
        drop(soundFade);
    }

    // the show's state, light and sound let go (end() puts the parts back first)
    function drop(soundFade = 0.3): void {
        phase = 'idle';
        ending = false;
        rumble = 0;
        letGo();
        lightOut();
        soundOff(soundFade);
    }

    // the drone's flight for showroom.ts (in the floor's axes; straight up, so its home does not matter)
    function droneFlight(angle: number): Vec | null {
        if (phase === 'idle') return null;
        const p = dronePose(time());
        return { x: -p.right * Math.sin(angle) + p.toward * Math.cos(angle), y: p.right * Math.cos(angle) + p.toward * Math.sin(angle), z: p.up };
    }

    function setPhase(next: Phase): void {
        phase = next;
        phaseAt = performance.now();
        fired.clear();
    }

    // the box's pause: it ends at once when the box is off, so the loops waiting on it also ask whether the box is on
    const sleep = feature.sleep;

    // The show around an equip: take, the equip and the wait for the new parts, give; it answers with the equip's report once the
    // tank is back. Without a garage frame lately (the 3D does not draw), or while a show runs, only the equip.
    async function run(equip: () => Promise<KaspComboReport>): Promise<KaspComboReport> {
        if (phase !== 'idle' || !document.documentElement.hasAttribute(SCREEN_MARK) || performance.now() - lastSeenAt > LIVE_MS) return equip();
        setPhase('take');
        takeSound();
        lastFrameAt = performance.now();
        await sleep(TAKE_MS / SPEED);
        if (current() !== 'take' || performance.now() - lastFrameAt > LIVE_MS) {
            // the parts go back at the garage's next frame (none may come now); the sound stops now, so the beam's hum never keeps
            // looping on another screen
            if (current() !== 'idle') {
                ending = true;
                rumble = 0;
                soundOff(0.3);
            }
            return equip();
        }
        setPhase('load');
        swapped.clear();
        const report = await equip();
        // the parts whose 3D model the equip changed (a new turret or hull, or a skin on it, or a new drone; a shot colour or an
        // augment changes no model)
        const changed = (slots: readonly string[]): boolean => report.parts.some((p) => slots.includes(p.slot) && p.status === 'applied');
        const expected = [...(changed(['hull', 'hullSkin']) ? ['hull'] : []), ...(changed(['turret', 'turretSkin']) ? ['turret'] : []), ...(changed(['drone']) ? ['drone'] : [])];
        const until = performance.now() + WAIT_MS;
        const equipped = performance.now();
        const waiting = (): boolean =>
            time() < HOLD_MS || !expected.every((p) => swapped.has(p)) || performance.now() - Math.max(lastSwapAt, equipped) < SETTLE_MS;
        while (feature.on() && current() === 'load' && performance.now() < until && waiting()) await sleep(CHECK_MS);
        if (current() === 'load') {
            setPhase('give');
            giveSound();
        }
        const back = performance.now() + GIVE_MS / SPEED + 1000;
        while (feature.on() && current() === 'give' && performance.now() < back) await sleep(CHECK_MS);
        return report;
    }

    return { run, drone: droneFlight, frame, camera };
})();
