// What the 3D containers stand in (build-plan 47e), part of js/containers_3d.js: the room (containers_3d_room.ts).
// src/containers_3d.ts brings the containers, the keys and the rewards and knows only what is named here.
// Each container has a place of its own (slot): its key, its keyhole light and its rewards are worked out in the scene of that place.
import { MathUtils, Quaternion, Vector3 } from 'three';
import type { Group, Object3D, PerspectiveCamera, Scene, Texture } from 'three';
import type { ContainerKind } from './container_kinds';
import type { RewardShow } from './containers_3d_show';

export const MIDDLE = 0.52; // the container in front stands at 52% of the screen's width
export const AIM = 0.42; // the height the room's camera looks at and turns round (m)
export const CAM_YAW = MathUtils.degToRad(32); // the camera sees a container this far from its front
// the main lamp and the cool one behind, from the place of a container
export const KEY_AT = new Vector3(-1.6, 3.2, 2.2);
export const RIM_AT = new Vector3(2, 1.6, -2.4);

// The key of the container in front floats on its right: its place on the screen (of the width and the height), and how far from the
// camera it is (m, so it passes in front of every part of the container). The rest of its numbers are in containers_3d_key.ts.
export const KEY_RIGHT = 0.785;
export const KEY_DOWN = 0.36;
const KEY_DEPTH = 2.75;

// The opening's view (owner 2026-12-20): while the rewards show, the container faces the player straight on, in the middle of the screen, so
// its open lid stands round the reward. The camera goes round to the container's front as the lid opens, and back at the end.
const FACE_PULL = 7; // there after about a second, as the first reward comes up

export interface Facing {
    // radians to add to the camera's way round the container, and how far to the left the picture moves (of the screen's width)
    readonly turn: () => number;
    readonly left: () => number;
    // 0 the usual view, 1 straight on
    readonly done: () => number;
    readonly move: (dt: number, opening: boolean) => void;
    readonly reset: () => void;
}
// softly off and softly there, from wherever it is
export function buildFacing(): Facing {
    let at = 0;
    let speed = 0;
    return {
        turn: () => -CAM_YAW * at,
        left: () => (MIDDLE - 0.5) * at,
        done: () => at,
        move(dt, opening) {
            speed += (FACE_PULL * FACE_PULL * ((opening ? 1 : 0) - at) - 2 * FACE_PULL * speed) * dt;
            at += speed * dt;
        },
        reset() {
            at = speed = 0;
        },
    };
}

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);

// turned to a camera that looks at a container from this height and this far round it (radians)
export const facing = (up: number, yaw = CAM_YAW): Quaternion => new Quaternion().setFromAxisAngle(Y, yaw).multiply(new Quaternion().setFromAxisAngle(X, -up));

// The point KEY_DEPTH in front of the camera at this place on the screen (0 to 1 of its width and height).
export function atScreen(camera: PerspectiveCamera, right: number, down: number): Vector3 {
    camera.updateMatrixWorld();
    const way = new Vector3(right * 2 - 1, 1 - down * 2, 0.5).unproject(camera).sub(camera.position);
    return way.multiplyScalar(KEY_DEPTH / way.dot(camera.getWorldDirection(new Vector3()))).add(camera.position);
}

// The player's hand on the view of the container in front. Pixels and seconds as the browser gives them.
export interface View {
    // the mouse has taken it; turned by this many pixels in this time (s); let go: it runs on a little, unless the mouse had stopped
    readonly hold: () => void;
    readonly turn: (right: number, down: number, seconds: number) => void;
    readonly letGo: (stopped: boolean) => void;
    // the wheel, in pixels (plus is out); true once it is all the way out, at the usual distance
    readonly zoom: (by: number) => boolean;
    // a look from close up, and back to the usual view
    readonly closer: () => void;
    readonly back: () => void;
    readonly zoomed: () => boolean;
    readonly turned: () => boolean;
    // the nearest container at this place on the screen (0 to 1), of those that stand there
    readonly under: (right: number, down: number, standing: (kind: ContainerKind) => boolean) => ContainerKind | null;
}

export interface Stage {
    readonly slots: Readonly<Record<ContainerKind, Group>>;
    // the scene a container's place is in, the camera as that scene has it, and the rewards that rise there
    readonly scene: (kind: ContainerKind) => Scene;
    readonly camera: (kind: ContainerKind) => PerspectiveCamera;
    readonly show: (kind: ContainerKind) => RewardShow;
    // every scene, for freeing
    readonly scenes: readonly Scene[];
    // the turn of a kind's key, which goes round with the view
    readonly keyFace: (kind: ContainerKind) => Quaternion;
    // turning and zooming
    readonly view: View;
    // the camera is zoomed in on this kind: its key steps aside. fine: so near that its fine shapes show
    readonly close: (kind: ContainerKind) => boolean;
    readonly fine: (kind: ContainerKind) => boolean;
    // done once the empty stage can be drawn without holding the page up; a failure throws
    readonly ready: Promise<unknown>;
    // builds what stands behind the containers and is not in the empty stage yet (the space look's planets), once, after ready. Gives back the
    // kinds it failed for
    readonly planets: () => Promise<readonly ContainerKind[]>;
    // what shines in the metal parts, given before the first model comes
    readonly surround: (light: Texture) => void;
    // the camera at once in front of this kind
    readonly arrive: (kind: ContainerKind) => void;
    readonly size: (width: number, height: number) => void;
    // the mouse on the page, from its middle (-0.5 to 0.5)
    readonly mouse: (right: number, down: number) => void;
    // the picture lower by this much of its height (a landing's jolt)
    readonly shift: (down: number) => void;
    // one step of the camera, on its way to the kind in front; opening: its rewards show, so it faces the player
    readonly move: (dt: number, front: ContainerKind, opening: boolean) => void;
    // how many places from the front a kind is
    readonly away: (kind: ContainerKind) => number;
    // the camera moves, by itself or by the player's hand (not its drift with the mouse)
    readonly moving: () => boolean;
    // the camera is close enough to this kind: its container may fall, its key may come
    readonly here: (kind: ContainerKind) => boolean;
    // where its key floats, in its scene
    readonly home: (kind: ContainerKind) => Vector3;
    // builds a model's graphics programs beside the page's work, before it is put in its place. cut: its materials are cut by a plane (a key)
    readonly warm: (kind: ContainerKind, model: Object3D, cut: boolean) => Promise<unknown>;
    // a model has just been put there: its shapes and pictures go to the graphics card before it shows
    readonly first: (kind: ContainerKind) => void;
    // since: how long ago each container was let fall (s); one that still waits is not in it. open: its lid is up
    readonly render: (dt: number, since: ReadonlyMap<ContainerKind, number>, open: (kind: ContainerKind) => boolean) => void;
    // every container, key and planet is loaded: the planet in front lights up, and what is behind the containers may move (owner 2026-12-23)
    readonly loaded: (done: boolean) => void;
    readonly free: () => void;
}
