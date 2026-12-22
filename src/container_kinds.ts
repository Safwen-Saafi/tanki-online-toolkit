// The containers' kinds, in the order of the game's tabs, which is a ring: after the last kind comes the first (build-plan 47b). Plain data and sums,
// used by the page's scripts and by the 3D's own script (src/containers_3d.ts).
export const CONTAINER_KINDS = ['common', 'rare', 'epic', 'legendary'] as const;
export type ContainerKind = (typeof CONTAINER_KINDS)[number];

// The 3D looks of the Containers screen (setting kasp_containerslook, read each time the screen opens): the eclipse, the room with a
// doorway full of fluid behind each container (containers_3d_room.ts draws it), or the space look with an object of its own behind each container
// (containers_3d_space.ts draws the eclipse and the space look; owner 2026-12-21; the eclipse stays the default).
export const CONTAINERS_LOOKS = ['eclipse', 'fluid', 'space'] as const;
export type ContainersLook = (typeof CONTAINERS_LOOKS)[number];
export const CONTAINERS_LOOK_KEY = 'kasp_containerslook';
export const CONTAINERS_LOOK_FALLBACK: ContainersLook = 'eclipse';
export const containersLookOf = (saved: string | null): ContainersLook => CONTAINERS_LOOKS.find((look) => look === saved) ?? CONTAINERS_LOOK_FALLBACK;

// The switch that joins the same rewards on one card at the end of an opening (owner 2026-12-22, on by default; container_show.ts).
export const JOIN_CARDS_KEY = 'kasp_joincards';

// The key's moments the opening sounds follow (container_sounds.ts): it comes back for Open more, starts its way into the hole, is in
// (the lock), the lid starts to swing, and the lid lands shut. Each comes with the seconds until it really happens.
export type KeyMoment = 'back' | 'in' | 'seat' | 'lid' | 'shut';

// how long the magic entrance of a key plays (s), see containers_3d_magic.ts
export const KEY_MAGIC_S = 2.7;
// how long a container takes to fall and stand still (s), see containers_3d_fall.ts
export const CONTAINER_FALL_S = 0.8;

const COUNT = CONTAINER_KINDS.length;

// Every kind, the picked one first, then its two neighbours, the one across last.
export function nearFirst(picked: ContainerKind): ContainerKind[] {
    const at = CONTAINER_KINDS.indexOf(picked);
    const far = (kind: ContainerKind): number => {
        const steps = Math.abs(CONTAINER_KINDS.indexOf(kind) - at);
        return Math.min(steps, COUNT - steps);
    };
    return [...CONTAINER_KINDS].sort((a, b) => far(a) - far(b));
}

// The kind this many steps from another one, round the ring.
export function kindBeside(kind: ContainerKind, steps: number): ContainerKind {
    const index = (((CONTAINER_KINDS.indexOf(kind) + steps) % COUNT) + COUNT) % COUNT;
    return CONTAINER_KINDS[index] ?? CONTAINER_KINDS[0];
}
