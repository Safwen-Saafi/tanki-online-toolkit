// How a container comes (owner 2026-12-20: falling from the sky, fast, as the combo show sets its tank down), part of
// js/containers_3d.js: it falls from over the screen, hits the floor on one edge, rocks flat and is still; dust blows out from its
// foot along the floor. The models are only moved. Every number here is mine, not yet the owner's.
import { Color, Group, MathUtils, Vector3 } from 'three';
import type { Object3D, Quaternion, Texture } from 'three';
import { buildQuads, noise } from './containers_3d_quads';
import type { Quads } from './containers_3d_quads';

const WAIT_S = 0.08; // its shapes and pictures go to the graphics card in the first drawing, before it moves
const HIGH = 2.4; // m over the floor, off the top of the screen
const AWAY = 30; // where it waits for its fall: so high that its shadow is not on the floor either
const SPEED = 5; // m/s when it comes into sight
const PULL = 14; // m/s2
const FALL_S = (Math.sqrt(SPEED * SPEED + 2 * PULL * HIGH) - SPEED) / PULL;
const HIT_S = WAIT_S + FALL_S;
const FLAT_S = HIT_S + 0.11;
// its tilt (degrees) as it hits, then rocking over to the other edge and back, each time less, and how long each one takes (s)
const TILT = 3.4;
const ROCKS = [
    { from: FLAT_S, long: 0.13, tilt: -1 },
    { from: FLAT_S + 0.13, long: 0.09, tilt: 0.35 },
] as const;
const STILL_S = ROCKS[1].from + ROCKS[1].long;
const HALF = { x: 0.45, z: 0.33 }; // half the foot of a container (m)

// The container at this time of its fall (s): how high its lowest edge is, and its tilt.
export function fallAt(time: number): { readonly up: number; readonly tilt: number; readonly hit: boolean; readonly flat: boolean; readonly still: boolean } {
    const hit = time >= HIT_S;
    const falling = Math.max(0, time - WAIT_S);
    let tilt = time < FLAT_S ? TILT * (1 - (Math.max(0, time - HIT_S) / (FLAT_S - HIT_S)) ** 2) : 0;
    for (const rock of ROCKS) {
        const way = (time - rock.from) / rock.long;
        if (way > 0 && way < 1) tilt = rock.tilt * 4 * way * (1 - way);
    }
    return { up: hit ? 0 : HIGH - SPEED * falling - (PULL / 2) * falling * falling, tilt, hit, flat: time >= FLAT_S, still: time >= STILL_S };
}

const CLOUDS = 34;
const GRIT = 16;
const LONGEST_S = 1.4;
const CLOUD = new Color('#b4bccd');
const CHIP = new Color('#e4e8f2');

export interface Fall {
    // the container stands in it, the dust round it
    readonly group: Group;
    // it waits high over the screen until this is called
    readonly drop: () => void;
    // one step of dt seconds; what happened in it: the hit, or the second, lighter knock as it comes down flat
    readonly move: (dt: number) => 'hit' | 'flat' | null;
    // at once on the floor, without dust
    readonly skip: () => void;
}

// side: 1 or -1, the edge it hits on. face: the turn that faces the camera. dust: the dust's picture, null for none
export function buildFall(root: Object3D, side: number, face: Quaternion, dust: Texture | null): Fall {
    const group = new Group();
    const body = new Group();
    body.add(root);
    group.add(body);
    const right = new Vector3(1, 0, 0).applyQuaternion(face);
    const up = new Vector3(0, 1, 0).applyQuaternion(face);
    let clouds: Quads | null = dust === null ? null : buildQuads(CLOUDS + GRIT, dust, false);
    if (clouds !== null) {
        clouds.mesh.renderOrder = 1; // after the floor's shadow, over it
        group.add(clouds.mesh);
    }
    let time = 0;
    let waits = true;

    function pose(): void {
        const { up: high, tilt } = fallAt(time);
        const angle = MathUtils.degToRad(tilt) * side;
        body.rotation.z = angle;
        // it stands on its lower edge, never in the floor
        body.position.y = (waits ? AWAY : high) + HALF.x * Math.sin(Math.abs(angle));
    }

    function end(): void {
        if (clouds === null) return;
        clouds.mesh.removeFromParent();
        clouds.free();
        clouds = null;
    }

    function blow(quads: Quads, since: number): void {
        const middle = new Vector3();
        for (let i = 0; i < CLOUDS + GRIT; i++) {
            const life = i < CLOUDS ? 0.65 + (LONGEST_S - 0.65) * noise(i, 1) : 0.3 + 0.25 * noise(i, 1);
            const part = since / life;
            if (part <= 0 || part >= 1) {
                quads.hide(i);
                continue;
            }
            // from the edge of its foot, straight out of that side, a little spread
            const along = noise(i, 2) * 2 - 1;
            const long = i % 2 === 0;
            const out = i % 4 < 2 ? 1 : -1;
            const [x, z] = long ? [along * HALF.x, out * HALF.z] : [out * HALF.x, along * HALF.z];
            const [goX, goZ] = long ? [along * 0.5, out] : [out, along * 0.5];
            if (i < CLOUDS) {
                // thrown out fast, held back by the air; it grows, thins and lifts a little
                const far = (0.5 + 1.1 * noise(i, 3)) * (1 - Math.exp(-3.4 * since)) * 0.36;
                const size = 0.07 + (0.1 + 0.12 * noise(i, 4)) * (1 - Math.exp(-3 * since));
                middle.set(x + goX * far, size * 0.42 + 0.05 * since, z + goZ * far);
                const light = 0.5 * Math.min(1, since / 0.05) * (1 - part) ** 1.6;
                // a cloud low over the floor, some of them the other way round so no two look alike
                const way = noise(i, 5) < 0.5 ? -1 : 1;
                quads.set(i, middle, right.clone().multiplyScalar(size * 1.5 * way), up.clone().multiplyScalar(size * 0.75), CLOUD, light);
            } else {
                const speed = 0.6 + 0.9 * noise(i, 3);
                const high = (0.7 + 0.8 * noise(i, 4)) * since - 4.9 * since * since;
                middle.set(x + goX * speed * since, Math.max(0.004, high), z + goZ * speed * since);
                const size = 0.005 + 0.006 * noise(i, 5);
                quads.set(i, middle, right.clone().multiplyScalar(size), up.clone().multiplyScalar(size), CHIP, 1 - part);
            }
        }
        quads.done();
    }

    pose();
    return {
        group,
        drop() {
            waits = false;
        },
        move(dt) {
            if (waits || (time > STILL_S && clouds === null)) return null;
            const before = fallAt(time);
            time += dt;
            const now = fallAt(time);
            pose();
            if (clouds !== null && now.hit) blow(clouds, time - HIT_S);
            if (time > HIT_S + LONGEST_S) end();
            if (now.hit && !before.hit) return 'hit';
            return now.flat && !before.flat ? 'flat' : null;
        },
        skip() {
            if (time > STILL_S && clouds === null) return;
            waits = false;
            time = STILL_S + LONGEST_S;
            pose();
            end();
        },
    };
}
