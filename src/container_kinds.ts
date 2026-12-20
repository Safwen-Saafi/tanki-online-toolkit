// The containers' kinds, in the order of the game's tabs, and the 3D row they stand in (build-plan 47b): plain data and sums, used by
// the page's scripts and by the 3D's own script (src/containers_3d.ts). The row is a ring: after the last kind comes the first.
export const CONTAINER_KINDS = ['common', 'rare', 'epic', 'legendary'] as const;
export type ContainerKind = (typeof CONTAINER_KINDS)[number];

// how long the magic entrance of a key plays (s), see containers_3d_magic.ts
export const KEY_MAGIC_S = 2.7;
// how long a container takes to fall and stand still (s), see containers_3d_fall.ts
export const CONTAINER_FALL_S = 0.8;

const COUNT = CONTAINER_KINDS.length;

// Where the kind with this number stands when the camera is at this place: the copy of its place in the ring nearest the camera.
export function placeNear(index: number, camera: number): number {
    return index + COUNT * Math.round((camera - index) / COUNT);
}

// The file to load next: the containers on the screen first, the picked one and then its two neighbours; then the keys of those that are
// there, the picked one's first; the container across, out of sight, last, and its key (owner 2026-12-20: the three fall, then the key).
// containers, keys: the kinds whose file was tried already. inRoom: in the room the neighbours are out of sight too, so the picked
// one's key comes before them. undefined when nothing is left.
export function nextFile(picked: ContainerKind, containers: ReadonlySet<ContainerKind>, keys: ReadonlySet<ContainerKind>, inRoom = false): { readonly kind: ContainerKind; readonly key: boolean } | undefined {
    const at = CONTAINER_KINDS.indexOf(picked);
    const far = (kind: ContainerKind): number => Math.abs(placeNear(CONTAINER_KINDS.indexOf(kind), at) - at);
    const near = [...CONTAINER_KINDS].sort((a, b) => far(a) - far(b));
    const container = near.find((kind) => !containers.has(kind));
    if (container !== undefined && far(container) <= (inRoom ? 0 : 1)) return { kind: container, key: false };
    const key = near.find((kind) => containers.has(kind) && !keys.has(kind));
    if (key !== undefined) return { kind: key, key: true };
    return container === undefined ? undefined : { kind: container, key: false };
}

// The kind in front when the camera is at this place.
export function kindAt(camera: number): ContainerKind {
    const index = ((Math.round(camera) % COUNT) + COUNT) % COUNT;
    return CONTAINER_KINDS[index] ?? CONTAINER_KINDS[0];
}

// Where the camera has to go for this kind from where it is heading: the shortest way round the ring.
export function goalFor(kind: ContainerKind, goal: number): number {
    return placeNear(CONTAINER_KINDS.indexOf(kind), goal);
}

// One step of the glide, dt seconds long: a smooth spring that eases in and out, never passes its goal from a stand, and takes a new
// goal on the way. It settles in about GLIDE_S; "done" when it stands on the goal.
export interface Glide {
    readonly at: number;
    readonly speed: number;
}
const GLIDE_S = 0.7;
export function glideStep(glide: Glide, goal: number, dt: number): Glide & { readonly done: boolean } {
    const pull = 6 / GLIDE_S;
    const speed = glide.speed + (pull * pull * (goal - glide.at) - 2 * pull * glide.speed) * dt;
    const at = glide.at + speed * dt;
    const done = Math.abs(goal - at) < 1e-4 && Math.abs(speed) < 1e-4;
    return done ? { at: goal, speed: 0, done } : { at, speed, done };
}
