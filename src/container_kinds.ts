// The containers' kinds, in the order of the game's tabs, which is a ring: after the last kind comes the first (build-plan 47b). Plain data and sums,
// used by the page's scripts and by the 3D's own script (src/containers_3d.ts).
export const CONTAINER_KINDS = ['common', 'rare', 'epic', 'legendary'] as const;
export type ContainerKind = (typeof CONTAINER_KINDS)[number];
// The one the screen opens on: the lobby's button always picks it, and no other can be picked until everything is loaded (owner 2026-12-23).
// Only the way back from the shop and a link in the news can open it on another one. Its first view is the only one with a ready picture.
export const OPENS_ON: ContainerKind = 'common';

// The 3D looks of the Containers screen (setting kasp_containerslook, read each time the screen opens): the eclipse, the room with a
// doorway full of fluid behind each container (containers_3d_room.ts draws it), or the space look with an object of its own behind each container
// (containers_3d_space.ts draws the eclipse and the space look; owner 2026-12-21; the eclipse stays the default).
export const CONTAINERS_LOOKS = ['eclipse', 'fluid', 'space'] as const;
export type ContainersLook = (typeof CONTAINERS_LOOKS)[number];
export const CONTAINERS_LOOK_KEY = 'kasp_containerslook';
export const CONTAINERS_LOOK_FALLBACK: ContainersLook = 'eclipse';
// The room's hue (degrees) for the game's own blue, and for the game colours (THEMES in injector.ts).
export const BLUE_HUE = 208;
export const ROOM_HUES = [BLUE_HUE, 330, 275, 345, 170, 30] as const;
// The ready picture of the room's first view, in extension/containers/ (scripts/sky-pictures/): only the fluid look's walls take the game colour.
export const viewFile = (look: ContainersLook, hue: number | null): string => `view-${look}-${OPENS_ON}${look === 'fluid' ? `-${hue ?? BLUE_HUE}` : ''}.webp`;
export const containersLookOf = (saved: string | null): ContainersLook => CONTAINERS_LOOKS.find((look) => look === saved) ?? CONTAINERS_LOOK_FALLBACK;

// The switch for slow PCs (build-plan 50, owner 2026-12-24, off by default), read each time the screen opens; it goes with any look:
// smaller files for the containers and their keys, a painted shadow, no mirror in the floor, a smaller drawing and fewer frames
// (containers_3d.ts), before the look's own background. Only the player turns it on, nothing checks his PC (owner's rule).
export const LIGHT_CONTAINERS_KEY = 'kasp_containerslight';

// The switch that joins the same rewards on one card at the end of an opening (owner 2026-12-22, on by default; container_show.ts).
export const JOIN_CARDS_KEY = 'kasp_joincards';

// The key's moments the opening sounds follow (container_sounds.ts): it comes back for Open more, glides to its hole by itself and is pressed
// in there (Open more) or starts its way in from the hand, is in (the lock), a knock while it waits, the lid starts its way open (LID_MOVES),
// and the lid lands shut. Each comes with the seconds until it really happens.
export type KeyMoment = 'back' | 'glide' | 'press' | 'in' | 'seat' | 'knock' | 'lid' | 'shut';

// How a lid opens for its key, as in the game's own opening videos (measured in them, approved by the owner on a test page, 2026-12-26):
// after pop seconds it jumps loose, high degrees, hangs there, and swings open for as long as the game's. The lid (containers_3d_rig.ts),
// its sounds (container_sounds.ts) and the first reward (container_show.ts) all follow these.
export const LID_MOVES: Readonly<Record<ContainerKind, { readonly pop: number; readonly high: number; readonly hang: number; readonly swing: number }>> = {
    common: { pop: 0.45, high: 3, hang: 0.4, swing: 0.37 },
    rare: { pop: 0.33, high: 5, hang: 0.4, swing: 0.8 },
    epic: { pop: 0.4, high: 4, hang: 0.4, swing: 0.8 },
    legendary: { pop: 0.48, high: 4, hang: 0.4, swing: 1.17 },
};
// open, it knocks back a little off its stop for this long (s)
export const LID_SETTLE_S = 0.35;
// from the start of its way until it stands open and still (s)
export function lidOpenS(kind: ContainerKind): number {
    const { pop, hang, swing } = LID_MOVES[kind];
    return pop + hang + swing + LID_SETTLE_S;
}

// The keys of a kind, as the number in its tab says (the game's own count, always drawn, "0" too; 1000 and more as "1k", "1.2k", read
// as 1); null when the tab or its number cannot be read. The one reader of it: page_marks.ts dims a kind at 0, containers_3d_loader.ts
// hides its 3D key at 0, and both leave a kind they cannot read as it is.
export function tabKeyCount(tab: Element | undefined): number | null {
    const count = parseInt(tab?.querySelector(':scope > span')?.textContent ?? '', 10);
    return Number.isNaN(count) ? null : count;
}

// The game draws all four keys coloured or all four grey, by the keys of the picked kind alone, so a kind with keys shows grey too when the
// screen opens on one without any (owner 2026-12-23). colouredKeys: the coloured pictures' files, out of the game's own code.
// colouredKey: a grey key picture's address with its coloured file in place, null when it is no grey key or its file is not known.
export const colouredKeys = (code: string): string[] => [...new Set(code.match(/static\/images\/[a-z]+_key_active\.[0-9a-f]+\.png/g) ?? [])];
export function colouredKey(address: string, files: readonly string[]): string | null {
    const grey = /static\/images\/([a-z]+)_key_inactive\.[^/]*$/.exec(address);
    if (grey === null) return null;
    const file = files.find((one) => one.startsWith(`static/images/${grey[1]}_key_active.`));
    return file === undefined ? null : address.slice(0, grey.index) + file;
}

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
