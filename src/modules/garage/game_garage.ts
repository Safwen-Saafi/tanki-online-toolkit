// The game's garage, read through the injector's hook in the game's garage module (window.__kaspCombos, patchCombos), shared by the
// combo service (combos.ts) and the skins the account wears (worn_skins.ts). One read walks the game's whole item list (about 1,000
// items, 1.4 to 2.3 ms on the owner's PC, 2027-01-01), so its callers read once for a whole drawing or change. Nothing here runs by itself.
import { collect, isObject, text } from './game_objects';
import type { Raw } from './game_objects';

// a picture's address, only on the game's own hosts
export const PICTURE = /^https:\/\/[a-z0-9.-]*tankionline\.com\/[^\s"'()<>\\]*$/i;

export const garageHook = (): KaspCombosHook | null => window.__kaspCombos ?? null;

// The garage as the game holds it, null before it is loaded
export function garageState(): Raw | null {
    const h = garageHook();
    const state = h?.garage();
    return h !== null && isObject(state) && state[h.names.isLoaded] === true ? state : null;
}

export interface Garage {
    readonly state: Raw;
    readonly names: KaspComboNames;
    readonly items: readonly Raw[];
    readonly byId: ReadonlyMap<string, Raw>;
}

// The garage's items once: each id once, the owned copy first.
export function readGarage(): Garage | null {
    const h = garageHook();
    const state = garageState();
    if (h === null || state === null) return null;
    const n = h.names;
    const items = collect(state[n.items], [n.id, n.name, n.category, n.mounted, n.owned]);
    const byId = new Map<string, Raw>();
    for (const item of items) {
        const id = text(item[n.id]);
        const had = byId.get(id);
        if (had === undefined || (item[n.owned] === true && had[n.owned] !== true)) byId.set(id, item);
    }
    return { state, names: n, items: [...byId.values()], byId };
}

export const idOf = (g: Garage, item: Raw): string => text(item[g.names.id]);

export function pictureOf(resource: unknown, urlName: string): string | null {
    try {
        const read = isObject(resource) ? resource[urlName] : null;
        const address = typeof read === 'function' ? text(read.call(resource)) : '';
        return PICTURE.test(address) ? address : null;
    } catch {
        return null;
    }
}

// A skin's look: the turret or hull wearing it (the picture the game's Skins tab shows), or null
export function skinLook(g: Garage, skinId: string | undefined): string | null {
    const skin = skinId === undefined ? undefined : g.byId.get(skinId);
    return skin === undefined ? null : pictureOf(skin[g.names.skinPreview], g.names.url);
}
