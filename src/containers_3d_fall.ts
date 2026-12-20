// How a container comes (owner 2026-12-20: falling from the sky, fast, as the combo show sets its tank down), part of
// js/containers_3d.js: it falls from over the screen, hits the floor on one edge, rocks flat and is still. The models are only moved. Every number here is mine, not yet the owner's.
import { Group, MathUtils } from 'three';
import type { Object3D } from 'three';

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
const HALF = 0.45; // half the foot of a container (m)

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

export interface Fall {
    // the container stands in it
    readonly group: Group;
    // it waits high over the screen until this is called
    readonly drop: () => void;
    // one step of dt seconds; what happened in it: the hit, or the second, lighter knock as it comes down flat
    readonly move: (dt: number) => 'hit' | 'flat' | null;
}

// side: 1 or -1, the edge it hits on
export function buildFall(root: Object3D, side: number): Fall {
    const group = new Group();
    const body = new Group();
    body.add(root);
    group.add(body);
    let time = 0;
    let waits = true;

    function pose(): void {
        const { up: high, tilt } = fallAt(time);
        const angle = MathUtils.degToRad(tilt) * side;
        body.rotation.z = angle;
        // it stands on its lower edge, never in the floor
        body.position.y = (waits ? AWAY : high) + HALF * Math.sin(Math.abs(angle));
    }

    pose();
    return {
        group,
        drop() {
            waits = false;
        },
        move(dt) {
            if (waits || time > STILL_S) return null;
            const before = fallAt(time);
            time += dt;
            const now = fallAt(time);
            pose();
            if (now.hit && !before.hit) return 'hit';
            return now.flat && !before.flat ? 'flat' : null;
        },
    };
}
