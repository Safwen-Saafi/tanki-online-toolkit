// MAIN-world content script: the combo manager's service (build-plan 31a), kaspComboService. It reads what the player wears,
// saves it as a combo in localStorage["kasp_combos"], and puts a whole saved combo back on with the game's own actions, through the
// injector's hook in the game's garage module (window.__kaspCombos, patchCombos). The garage panel (31b) and the lobby's dock tab
// (31c) only call it.
// How it reads: only the garage state's own lists, `items` (every item, skin and shot colour, grouped by family) and `devices` (the
// augments, grouped by turret or hull), each walked once per save or equip; never the whole game memory. The game loads these lists
// when the garage first opens in a session (proven live, 2026-11-30): before that ready() is false and nothing is read or saved.
// How it equips (the other extension's proven order and rules, written our way): the cooldown first (while it runs nothing is sent);
// turret, hull, grenade, drone and paint with the game's Equip action, the highest Mk owned of each saved family, nothing for a part
// already on, a part not owned skipped; the skins and the shot colour; the protections its caller gives, compared as a set (a combo has
// none of its own, build-plan 49b: with none given the worn ones stay; unwanted off first, then the missing ones); the augments, each fully checked before anything is sent (the game is asked for
// the turret's or hull's augment list and waited for at most 2 s, right after the click); the worn paint selected again at the end,
// so the 3D tank shows it. About 100 ms between two orders, like quick clicks. Nothing runs between equips: no clock, no watcher.
// It runs in a feature box (core/box.ts, build-plan 34f4), made at load and kept: its pauses and timers go through the box.
// Switched off, the server messages in slices end, and an equip already running sends nothing more and reports back.
import { startBox } from '../core/box';
import { NO_TURRET, bestOwned, countProtections, percentAt, rankProtections, readEnemies } from './battle_protections';
import type { BattleEnemy, TickProtection } from './battle_protections';
import { CODE_SLOTS, CODE_VERSION, GAME_ID, LINE, decode, encode } from './combo_code';
import { ask, collect, isObject, text } from './game_objects';
import type { Raw } from './game_objects';

// One saved part of a combo (load-bearing: the stored list and the export file, 31d). id: the game's item or augment id as text;
// base: its item family (for an augment, its turret's or hull's family), so the highest Mk owned is equipped; name and picture as
// last seen (the picture only as an https address on a tankionline.com host).
export interface KaspComboPart {
    readonly id: string;
    readonly base: string;
    readonly name: string;
    readonly picture: string | null;
}

export type KaspComboSlot = 'turret' | 'hull' | 'grenade' | 'drone' | 'paint' | 'turretAugment' | 'hullAugment' | 'turretSkin' | 'hullSkin' | 'turretShot';

// One saved combo (load-bearing). It has no protections (build-plan 49b: every battle needs others); the ones an older version saved
// are not read, and are gone the next time the list is written.
export type KaspCombo = { readonly id: string; readonly name: string; readonly order: number } & {
    readonly [slot in KaspComboSlot]: KaspComboPart | null;
};

// Published by src/modules/garage/combos.ts (MAIN world): the combo manager's service, which 31b and 31c use. ready(): the garage's
// items are in the game's memory (the garage was opened this session). read(): what is worn now, as a combo not saved yet (null
// before the garage was opened). save() stores what is worn ('not-loaded' before that, 'empty' with nothing worn, 'storage' when the
// browser refused the write). equip() resolves with the report; with `protections` it also puts those on, 4 at most, and takes the
// other worn ones off.
export interface KaspComboService {
    readonly ready: () => boolean;
    readonly read: () => KaspCombo | null;
    readonly save: () => Promise<{ readonly ok: true; readonly combo: KaspCombo } | { readonly ok: false; readonly reason: 'not-loaded' | 'empty' | 'storage' }>;
    readonly list: () => readonly KaspCombo[];
    readonly equip: (id: string, protections?: readonly KaspComboPart[]) => Promise<KaspComboReport>;
    readonly rename: (id: string, name: string) => boolean;
    readonly remove: (id: string) => boolean;
    readonly reorder: (ids: readonly string[]) => boolean;
    readonly cooldownMs: () => number;
    // 31b: the saved combo fully worn now, or null
    readonly worn: () => string | null;
    // each saved combo's parts as they are now in the game, the one fully worn and the one exactly worn (the Save card says it is
    // already saved), from one read of the garage (a screen's drawing asks once, never per card); null before the garage is loaded
    readonly snapshot: () => KaspComboSnapshot | null;
    // the garage's data from the lobby (spike 2026-12-02): sends the game's own garage request when the garage is not loaded and
    // waits for the data (when the lobby's Combos window opens, or a press of Equip after a failed try, up to 30 s); true once the
    // garage is loaded
    readonly loadGarage: () => Promise<boolean>;
    // 31d1: these saved combos saved as one file through the browser's download (false when none of them is saved); the browser's file
    // picker (null when closed without a file; call it from the click itself); a file's combos added (needs the garage loaded)
    readonly exportFile: (ids: readonly string[]) => Promise<boolean>;
    readonly chooseFile: () => Promise<File | null>;
    readonly importFile: (file: Blob) => Promise<KaspComboImport>;
    // 31d2: one saved combo's chat line `TOTK1 <turret> + <hull>: <code>` (at most 299 letters, the lobby chat box's limit; null when it is not saved); the chat
    // line in a text, broken or not (null when there is none); a chat line's combo added (needs the garage loaded)
    readonly shareLine: (id: string) => Promise<string | null>;
    readonly findCode: (text: string) => string | null;
    readonly addCode: (text: string) => Promise<KaspComboCodeAdd>;
    // what each of these chat lines is before any click: broken, newer, a combo already saved, or new (one garage read for all;
    // nothing written)
    readonly codeStates: (lines: readonly string[]) => Promise<KaspComboCodeState[]>;
    // 49d: the battle's numbers for the garage's own tiles, by the item's id, read once, now; null outside a battle, before the garage
    // is loaded, or when the battle's names were not found
    readonly tileNumbers: () => ReadonlyMap<string, KaspTileNumber> | null;
}

// The battle that is loaded (build-plan 49b): its enemies, and for each turret family of the game the protection the game's own list
// gives against it with its counts. protections (49c): the ones the enemies' turrets ask for, best first, owned or not, then the
// player's others (Armadillo, mine and Spectrum first). slots: how many he may wear.
export interface KaspBattleTurret {
    readonly base: string;
    readonly name: string;
    // the game's word for the protection against it ("RAILGUN_RESISTANCE") and that protection's name; null when the game's list
    // has none for this turret
    readonly property: string | null;
    readonly protection: string | null;
    readonly users: number;
    readonly kills: number;
    readonly shield: number;
}

// One protection for the Choose prots page: the part to equip, its strength now (%, null when the game's numbers are not there), the
// turret it stops (null for Armadillo, mine and Spectrum), the enemies who use that turret with their kills, and its white icon.
export interface KaspBattleProtection extends TickProtection {
    readonly part: KaspComboPart;
    readonly turret: string | null;
    readonly percent: number | null;
    readonly kills: number;
    readonly icon: string | null;
}

export interface KaspBattle {
    readonly mode: string;
    readonly enemies: readonly BattleEnemy[];
    readonly turrets: readonly KaspBattleTurret[];
    readonly protections: readonly KaspBattleProtection[];
    readonly slots: number;
}

// What a garage tile says in a battle: on a turret, the enemies protected against it; on a protection, the enemies who use the turret it
// stops with their kills, and whether it is one of the best the player owns.
export type KaspTileNumber =
    | { readonly kind: 'shield'; readonly shield: number }
    | { readonly kind: 'users'; readonly users: number; readonly kills: number; readonly best: boolean };

export type KaspComboCodeState = 'broken' | 'newer' | 'saved' | 'new';

// What adding a chat code did (load-bearing): the added combo's name and how many of its parts this game does not list (left out),
// or why nothing was added
export type KaspComboCodeAdd =
    | { readonly ok: true; readonly name: string; readonly left: number }
    | { readonly ok: false; readonly reason: 'not-code' | 'broken' | 'newer' | 'known' | 'nothing' | 'not-loaded' | 'storage' };

// What an import did (load-bearing for 31d2): the counts, or why the whole file was refused (nothing added then)
export type KaspComboImport =
    | { readonly ok: true; readonly added: number; readonly known: number; readonly broken: number }
    | { readonly ok: false; readonly reason: 'not-ours' | 'damaged' | 'newer' | 'too-big' | 'not-loaded' | 'storage' };

export interface KaspComboSnapshot {
    readonly worn: string | null;
    readonly same: string | null;
    readonly views: ReadonlyMap<string, readonly KaspComboView[]>;
    // the battle that is loaded (49c), from the same read of the garage; null outside one
    readonly battle: KaspBattle | null;
}

// One part of a saved combo as it is now (31b): its name and picture read live from the game, whether the player still owns it
// (an augment whose list the game has not sent yet counts as owned) and whether it is worn now. slot: a KaspComboSlot.
export interface KaspComboView {
    readonly slot: string;
    readonly name: string;
    readonly picture: string | null;
    readonly owned: boolean;
    readonly worn: boolean;
    // a slot the combo left on standard (no augment, the standard skin or shot colour), or locked (the turret or hull has no skins
    // or shot colours at all): the line shows the game's own picture for it
    readonly state?: 'standard' | 'locked';
}

export const kaspComboService: KaspComboService | undefined = (function () {
    'use strict';

    const feature = startBox('combos', () => {});

    const STORE_KEY = 'kasp_combos';
    const GAP_MS = 100;
    const LIST_WAIT_MS = 2000;
    const LIST_CHECK_MS = 100;
    // a name's longest length (a turret and its augment's name fit: "Scorpion Vacuum shell")
    const MAX_NAME = 32;
    // the game's category of each slot (BAZOOKA is the grenade)
    const ITEM_SLOTS = [
        ['turret', 'WEAPON'],
        ['hull', 'ARMOR'],
        ['grenade', 'BAZOOKA'],
        ['drone', 'DRONE'],
        ['paint', 'PAINT'],
    ] as const;
    const PROTECTION = 'RESISTANCE_MODULE';
    const PICTURE = /^https:\/\/[a-z0-9.-]*tankionline\.com\/[^\s"'()<>\\]*$/i;

    // the box's pause: it ends at once when the box is off, so every loop waiting on it also asks whether the box is on
    const sleep = feature.sleep;

    const hook = (): KaspCombosHook | null => window.__kaspCombos ?? null;

    // ---- reading the game ----

    function garage(): Raw | null {
        const h = hook();
        const state = h?.garage();
        return h !== null && isObject(state) && state[h.names.isLoaded] === true ? state : null;
    }

    interface Garage {
        readonly state: Raw;
        readonly names: KaspComboNames;
        readonly items: readonly Raw[];
        readonly byId: ReadonlyMap<string, Raw>;
    }

    // The garage's items once: each id once, the owned copy first.
    function readGarage(): Garage | null {
        const h = hook();
        const state = garage();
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

    function devicesOf(g: Garage): Raw[] {
        const n = g.names;
        const state = garage() ?? g.state;
        return collect(state[n.devices], [n.deviceId, n.deviceBase, n.installed]);
    }

    const categoryOf = (g: Garage, item: Raw): string => text(item[g.names.category]);
    const idOf = (g: Garage, item: Raw): string => text(item[g.names.id]);
    function baseOf(g: Garage, item: Raw): string {
        const mod = item[g.names.modification];
        return isObject(mod) && mod[g.names.base] !== undefined && mod[g.names.base] !== null ? text(mod[g.names.base]) : idOf(g, item);
    }
    function mkOf(g: Garage, item: Raw): number {
        const mod = item[g.names.modification];
        const mk = isObject(mod) ? mod[g.names.mk] : null;
        return typeof mk === 'number' ? mk : 0;
    }
    function pictureOf(resource: unknown, urlName: string): string | null {
        try {
            const read = isObject(resource) ? resource[urlName] : null;
            const address = typeof read === 'function' ? text(read.call(resource)) : '';
            return PICTURE.test(address) ? address : null;
        } catch {
            return null;
        }
    }
    function partOf(g: Garage, item: Raw): KaspComboPart {
        return { id: idOf(g, item), base: baseOf(g, item), name: text(item[g.names.name]), picture: pictureOf(item[g.names.preview], g.names.url) };
    }
    function devicePart(g: Garage, device: Raw): KaspComboPart {
        const n = g.names;
        return { id: text(device[n.deviceId]), base: text(device[n.deviceBase]), name: text(device[n.deviceName]), picture: pictureOf(device[n.devicePicture], n.url) };
    }

    // The game's own Standard (its skins screen, 2026-12-01): a turret's or hull's skin list and a turret's shot colour list are its
    // `availableSkins` and `availableShotSkins` ids turned into items in order; the screen's Standard is the first item of the list,
    // which for shot colours is the turret itself put before them. So the standard skin is the first skin of availableSkins (shown
    // only with more than one), the standard shot colour the turret (shown only with any shot colour); with none the game shows a lock.
    function standardSkin(g: Garage, owner: Raw): Raw | null {
        const ids = listIds(owner[g.names.availableSkins]);
        if (ids === null || ids.length < 2) return null;
        for (const id of ids) {
            const item = g.byId.get(id);
            if (item !== undefined) return item;
        }
        return null;
    }
    function standardShot(g: Garage, owner: Raw): Raw | null {
        const ids = listIds(owner[g.names.availableShotSkins]);
        return ids === null || ids.length === 0 ? null : owner;
    }

    // A worn skin or shot colour: its item, only when owned; null for standard (the standard skin is never owned).
    function wornOn(g: Garage, item: Raw | undefined, field: string): KaspComboPart | null {
        if (item === undefined) return null;
        const id = item[field];
        if (id === null || id === undefined || text(id) === idOf(g, item)) return null;
        const worn = g.byId.get(text(id));
        return worn !== undefined && worn[g.names.owned] === true ? partOf(g, worn) : null;
    }

    // A skin's look: the turret or hull wearing it (the picture the game's Skins tab shows), or null
    function skinLook(g: Garage, skinId: string | undefined): string | null {
        const skin = skinId === undefined ? undefined : g.byId.get(skinId);
        return skin === undefined ? null : pictureOf(skin[g.names.skinPreview], g.names.url);
    }

    // A game list of ids, from its own text ("[a, b]"; Kotlin's lists spell themselves out), or null when unreadable
    function listIds(list: unknown): string[] | null {
        const said = text(list).trim();
        if (!said.startsWith('[') || !said.endsWith(']')) return null;
        const inner = said.slice(1, -1).trim();
        return inner === '' ? [] : inner.split(',').map((id) => id.trim());
    }
    const listSize = (list: unknown): number | null => listIds(list)?.length ?? null;

    // Whether a turret's or hull's augment list is in the game's memory (the game sends it only when asked)
    const augmentsKnown = (g: Garage, owner: Raw): boolean => devicesOf(g).some((d) => text(d[g.names.deviceBase]) === baseOf(g, owner));

    // Asks the game for these turrets' and hulls' augment lists and waits for them, 2 s at most
    async function loadAugments(h: KaspCombosHook, g: Garage, owners: readonly Raw[]): Promise<void> {
        for (const owner of owners) if (!augmentsKnown(g, owner)) h.loadDevices(owner);
        const until = performance.now() + LIST_WAIT_MS;
        while (feature.on() && !owners.every((owner) => augmentsKnown(g, owner)) && performance.now() < until) await sleep(LIST_CHECK_MS);
    }

    // `all`: the augment list when the caller has already read it (one read of the garage per drawing, see snapshot())
    function wornCombo(g: Garage, all: readonly Raw[] = devicesOf(g)): KaspCombo {
        const n = g.names;
        const worn = g.items.filter((item) => item[n.mounted] === true);
        const inSlot = (category: string): Raw | undefined => worn.find((item) => categoryOf(g, item) === category);
        const turret = inSlot('WEAPON');
        const hull = inSlot('ARMOR');
        const devices = all.filter((d) => d[n.installed] === true);
        const augmentOn = (owner: Raw | undefined): KaspComboPart | null => {
            if (owner === undefined) return null;
            const base = baseOf(g, owner);
            const d = devices.find((device) => text(device[n.deviceBase]) === base);
            return d === undefined ? null : devicePart(g, d);
        };
        const part = (item: Raw | undefined): KaspComboPart | null => (item === undefined ? null : partOf(g, item));
        const skinOn = (owner: Raw | undefined): KaspComboPart | null => {
            const std = owner === undefined ? null : standardSkin(g, owner);
            return std !== null && owner !== undefined && text(owner[n.mountedSkin]) === idOf(g, std) ? null : wornOn(g, owner, n.mountedSkin);
        };
        const turretSkin = skinOn(turret);
        const hullSkin = skinOn(hull);
        // the turret and hull pictured in their worn skin, as the game's Skins tab shows them
        const looked = (item: Raw | undefined, skin: KaspComboPart | null): KaspComboPart | null => {
            const p = part(item);
            const look = skinLook(g, skin?.id);
            return p === null || look === null ? p : { ...p, picture: look };
        };
        return {
            id: '',
            name: '',
            order: 0,
            turret: looked(turret, turretSkin),
            hull: looked(hull, hullSkin),
            grenade: part(inSlot('BAZOOKA')),
            drone: part(inSlot('DRONE')),
            paint: part(inSlot('PAINT')),
            turretAugment: augmentOn(turret),
            hullAugment: augmentOn(hull),
            turretSkin,
            hullSkin,
            turretShot: wornOn(g, turret, n.mountedShotSkin),
        };
    }

    // ---- storage ----

    const SLOTS: readonly KaspComboSlot[] = ['turret', 'hull', 'grenade', 'drone', 'paint', 'turretAugment', 'hullAugment', 'turretSkin', 'hullSkin', 'turretShot'];

    function checkPart(v: unknown): KaspComboPart | null | undefined {
        if (v === null) return null;
        if (!isObject(v) || typeof v['id'] !== 'string' || typeof v['base'] !== 'string' || typeof v['name'] !== 'string') return undefined;
        if (!GAME_ID.test(v['id']) || !GAME_ID.test(v['base']) || v['name'].length > 80) return undefined;
        const picture = typeof v['picture'] === 'string' && PICTURE.test(v['picture']) ? v['picture'] : null;
        return { id: v['id'], base: v['base'], name: v['name'], picture };
    }

    // A stored combo, checked whole; anything wrong drops it (never repaired by guessing).
    function checkCombo(v: unknown): KaspCombo | null {
        if (!isObject(v) || typeof v['id'] !== 'string' || !/^[\w-]{1,40}$/.test(v['id'])) return null;
        if (typeof v['name'] !== 'string' || v['name'].trim() === '' || v['name'].length > MAX_NAME) return null;
        if (typeof v['order'] !== 'number' || !Number.isFinite(v['order'])) return null;
        const parts: Partial<Record<KaspComboSlot, KaspComboPart | null>> = {};
        for (const slot of SLOTS) {
            const part = checkPart(v[slot] ?? null);
            if (part === undefined) return null;
            parts[slot] = part;
        }
        // saved before the standard fix (2026-12-01): a skin or shot colour that is the turret or hull itself was standard
        const own = (slot: KaspComboSlot, owner: KaspComboSlot): void => {
            if (parts[slot] !== null && parts[slot]?.id === parts[owner]?.id) parts[slot] = null;
        };
        own('turretShot', 'turret');
        own('turretSkin', 'turret');
        own('hullSkin', 'hull');
        return { ...(parts as Record<KaspComboSlot, KaspComboPart | null>), id: v['id'], name: v['name'], order: v['order'] };
    }

    function load(): KaspCombo[] {
        let raw: unknown = null;
        try {
            raw = JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null');
        } catch {
            return [];
        }
        if (!isObject(raw) || raw['v'] !== 1 || !Array.isArray(raw['combos'])) return [];
        const combos: KaspCombo[] = [];
        for (const c of raw['combos']) {
            const combo = checkCombo(c);
            if (combo !== null && !combos.some((had) => had.id === combo.id)) combos.push(combo);
        }
        return combos.sort((a, b) => a.order - b.order);
    }

    // Written in order, numbered again from 0; false when the browser refused it.
    function store(combos: readonly KaspCombo[]): boolean {
        try {
            localStorage.setItem(STORE_KEY, JSON.stringify({ v: 1, combos: combos.map((c, order) => ({ ...c, order })) }));
            return true;
        } catch {
            return false;
        }
    }

    // ---- the same loadout ----

    const sameFamily = (a: KaspComboPart | null, b: KaspComboPart | null): boolean => (a === null || b === null ? a === b : a.base === b.base);
    const sameId = (a: KaspComboPart | null, b: KaspComboPart | null): boolean => (a === null || b === null ? a === b : a.id === b.id);
    function sameLoadout(a: KaspCombo, b: KaspCombo): boolean {
        return (
            (['turret', 'hull', 'grenade', 'drone', 'paint'] as const).every((s) => sameFamily(a[s], b[s])) &&
            (['turretAugment', 'hullAugment', 'turretSkin', 'hullSkin', 'turretShot'] as const).every((s) => sameId(a[s], b[s]))
        );
    }

    // ---- what a saved combo is now in the game (31b) ----

    // The family's item the equip would put on: the highest Mk owned; else any of the family, for its name and picture.
    function familyItem(g: Garage, part: KaspComboPart, category: string): { readonly item: Raw | null; readonly owned: boolean } {
        let best: Raw | null = null;
        let any: Raw | null = null;
        for (const item of g.items) {
            if (categoryOf(g, item) !== category || baseOf(g, item) !== part.base) continue;
            any ??= item;
            if (item[g.names.owned] === true && (best === null || mkOf(g, item) > mkOf(g, best))) best = item;
        }
        return { item: best ?? any, owned: best !== null };
    }

    // The garage read once for a whole drawing: its items, its augment list and what is worn. Reading the garage walks the game's
    // whole item store, so a screen asks for one snapshot per drawing, never once per card (owner 2026-12-02: with ten combos the
    // per-card reads came to about forty walks and froze the lobby for a moment when the window opened).
    interface Reading {
        readonly g: Garage;
        readonly devices: readonly Raw[];
        readonly now: KaspCombo;
    }
    function reading(): Reading | null {
        const g = readGarage();
        if (g === null) return null;
        const devices = devicesOf(g);
        return { g, devices, now: wornCombo(g, devices) };
    }

    // A saved combo's parts as they are now: each one's name and picture read live from the game (in its language), whether it is
    // owned and whether it is worn.
    function describeWith(r: Reading, combo: KaspCombo): KaspComboView[] {
        const { g, now } = r;
        const n = g.names;
        const views: KaspComboView[] = [];
        const view = (slot: string, part: KaspComboPart, item: Raw | null, owned: boolean, worn: boolean, picture?: string | null): void => {
            views.push({
                slot,
                name: (item === null ? '' : text(item[n.name])) || part.name,
                picture: picture ?? (item === null ? null : pictureOf(item[n.preview], n.url)) ?? part.picture,
                owned,
                worn,
            });
        };
        const icons = hook()?.icons;
        const owners: Partial<Record<'turret' | 'hull', Raw>> = {};
        for (const [slot, category] of ITEM_SLOTS) {
            const part = combo[slot];
            if (part === null) continue;
            const { item, owned } = familyItem(g, part, category);
            if ((slot === 'turret' || slot === 'hull') && item !== null) owners[slot] = item;
            // the turret and hull in the combo's skin
            const skin = slot === 'turret' ? combo.turretSkin : slot === 'hull' ? combo.hullSkin : null;
            view(slot, part, item, owned, sameFamily(part, now[slot]), skinLook(g, skin?.id) ?? undefined);
        }
        // a slot the combo left empty on a turret or hull: standard, or locked when it has none at all (the game's own tests: more
        // than one skin, any shot colour; every turret and hull takes augments)
        const empty = (slot: string, state: 'standard' | 'locked', picture: string | null | undefined): void => {
            views.push({ slot, name: '', picture: picture ?? null, owned: true, worn: false, state });
        };
        for (const owner of ['turret', 'hull'] as const) {
            const item = owners[owner];
            if (item === undefined) continue;
            if (combo[`${owner}Augment`] === null) empty(`${owner}Augment`, 'standard', owner === 'turret' ? icons?.noAugment : icons?.noAugmentHull);
            if (combo[`${owner}Skin`] === null) {
                const many = (listSize(item[n.availableSkins]) ?? 2) > 1;
                empty(`${owner}Skin`, many ? 'standard' : 'locked', many ? icons?.standardSkin : icons?.locked);
            }
        }
        if (owners.turret !== undefined && combo.turretShot === null) {
            const any = (listSize(owners.turret[n.availableShotSkins]) ?? 1) > 0;
            empty('turretShot', any ? 'standard' : 'locked', any ? icons?.standardShot : icons?.locked);
        }
        for (const slot of ['turretAugment', 'hullAugment'] as const) {
            const part = combo[slot];
            if (part === null) continue;
            // the augment list of a turret or hull comes only when asked; until then its saved name, counted as owned
            const device = r.devices.find((d) => text(d[n.deviceId]) === part.id);
            const owned = device === undefined || device[n.deviceOwned] === true;
            view(slot, part, null, owned, sameId(part, now[slot]), device === undefined ? part.picture : pictureOf(device[n.devicePicture], n.url));
            if (device !== undefined) views[views.length - 1] = { ...views[views.length - 1], name: text(device[n.deviceName]) || part.name };
        }
        for (const slot of ['turretSkin', 'hullSkin', 'turretShot'] as const) {
            const part = combo[slot];
            if (part === null) continue;
            const item = g.byId.get(part.id) ?? null;
            view(slot, part, item, item !== null && item[n.owned] === true, sameId(part, now[slot]));
        }
        return views;
    }

    // Whether a saved combo is fully on: every part it saved (a slot it left empty is not looked at), by the equip's own rules.
    function isWorn(saved: KaspCombo, now: KaspCombo): boolean {
        const items = (['turret', 'hull', 'grenade', 'drone', 'paint'] as const).every((s) => saved[s] === null || sameFamily(saved[s], now[s]));
        // an empty skin, shot colour or augment slot is standard: it counts only when standard is on
        const others = (['turretAugment', 'hullAugment', 'turretSkin', 'hullSkin', 'turretShot'] as const).every((s) => sameId(saved[s], now[s]));
        return items && others;
    }

    // Everything a screen draws, from one read of the garage: each saved combo's parts, the one fully worn (see worn()) and the one
    // exactly worn (what Save would replace). Null before the garage is loaded.
    function snapshot(): KaspComboSnapshot | null {
        const r = reading();
        if (r === null) return null;
        const combos = load();
        const views = new Map<string, readonly KaspComboView[]>();
        for (const combo of combos) views.set(combo.id, describeWith(r, combo));
        const { g, now } = r;
        const wornOwners = g.items.filter((item) => item[g.names.mounted] === true && ['WEAPON', 'ARMOR'].includes(categoryOf(g, item)));
        const known = wornOwners.every((owner) => r.devices.some((d) => text(d[g.names.deviceBase]) === baseOf(g, owner)));
        return {
            worn: combos.find((c) => isWorn(c, now))?.id ?? null,
            same: known ? (combos.find((c) => sameLoadout(c, now))?.id ?? null) : null,
            views,
            battle: battleOf(g),
        };
    }

    // the id of the first saved combo that is fully on now, or null
    function worn(): string | null {
        const now = read();
        if (now === null) return null;
        return load().find((c) => isWorn(c, now))?.id ?? null;
    }

    // ---- the service ----

    function ready(): boolean {
        return garage() !== null;
    }

    // ---- the garage's data from the lobby (spike, 2026-12-02) ----
    // The garage's items come only when the server is asked for the garage, and the game asks only from its Garage button (and its
    // in-battle garage key). Leaving a battle throws them away again (the game closes the garage on both sides), and an old copy cannot
    // equip: the equip orders go to the server's garage, which is closed until it is asked for again. The hook's load() sends the same
    // request as the Garage button, without its screen switch (leaving the garage sends the server nothing, so the server is left as
    // after a garage visit). Owner's pick (2026-12-02): when the player opens the lobby's Combos window while the garage is not loaded
    // (one request per opening, as the Garage button sends one per click; a press of Equip before it has come waits for the same
    // one). Never sent on its own: earlier tries at the lobby's start or after each battle were dropped (requests the player did not
    // ask for).
    const LOAD_WAIT_MS = 30000;
    const LOAD_CHECK_MS = 150;

    // the request on its way (an opening and a press of Equip share it, so it goes out once)
    let loadingGarage: Promise<boolean> | null = null;

    function loadGarage(): Promise<boolean> {
        if (ready()) return Promise.resolve(true);
        // never while the game searches for a battle (owner 2026-12-03): the combo windows are locked then
        if (document.documentElement.hasAttribute('data-kasp-at-search')) return Promise.resolve(false);
        loadingGarage ??= (async (): Promise<boolean> => {
            const h = hook();
            // the game's server messages carried out in slices while the garage comes (injector.ts, socket-slices), so the lobby keeps
            // drawing while the game unpacks it
            window.__kaspSocketSlices = true;
            // an error in the game's own request counts as not loaded, so what waits for it goes on
            if (h === null || !feature.hook(() => h.load(), () => false)()) return false;
            // waited for right after the click, as the game's loader waits after the Garage button
            const until = performance.now() + LOAD_WAIT_MS;
            while (feature.on() && !ready() && performance.now() < until) await sleep(LOAD_CHECK_MS);
            return ready();
        })().finally(() => {
            window.__kaspSocketSlices = false;
            loadingGarage = null;
        });
        return loadingGarage;
    }

    function read(): KaspCombo | null {
        const g = readGarage();
        return g === null ? null : wornCombo(g);
    }

    function newId(): string {
        return Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e9).toString(36);
    }

    // A new combo's name (owner, 2026-12-01): its turret and the turret's augment ("Standard" with none), with a number after it when
    // that name is taken; "Combo" with no turret.
    function freeName(combos: readonly KaspCombo[], worn: KaspCombo): string {
        const standard = (window.__kaspPage?.language() ?? 'EN') === 'RU' ? 'Стандарт' : 'Standard';
        const base = (worn.turret === null ? 'Combo' : `${worn.turret.name} ${worn.turretAugment?.name ?? standard}`).trim().slice(0, MAX_NAME - 3);
        const taken = new Set(combos.map((c) => c.name));
        if (!taken.has(base)) return base;
        for (let i = 2; ; i++) if (!taken.has(`${base} ${i}`)) return `${base} ${i}`;
    }

    // Saves what is worn. The worn turret's and hull's augment lists are asked for first (the game sends them only when asked), so
    // "no augment" is saved only when it is true: a combo's empty augment slot is put back to standard by its equip.
    async function save(): ReturnType<KaspComboService['save']> {
        const h = hook();
        const g = readGarage();
        if (h === null || g === null) return { ok: false, reason: 'not-loaded' };
        const n = g.names;
        await loadAugments(h, g, g.items.filter((item) => item[n.mounted] === true && ['WEAPON', 'ARMOR'].includes(categoryOf(g, item))));
        const worn = read();
        if (worn === null) return { ok: false, reason: 'not-loaded' };
        if (worn.turret === null && worn.hull === null && worn.grenade === null && worn.drone === null) return { ok: false, reason: 'empty' };
        const combos = load();
        // the same loadout again replaces that combo and keeps its name; a new one goes first
        const same = combos.find((c) => sameLoadout(c, worn));
        const rest = combos.filter((c) => c !== same);
        const combo: KaspCombo = { ...worn, id: newId(), name: same?.name ?? freeName(combos, worn), order: 0 };
        return store([combo, ...rest]) ? { ok: true, combo } : { ok: false, reason: 'storage' };
    }

    function rename(id: string, name: string): boolean {
        const clean = name.trim().slice(0, MAX_NAME);
        const combos = load();
        if (clean === '' || !combos.some((c) => c.id === id)) return false;
        return store(combos.map((c) => (c.id === id ? { ...c, name: clean } : c)));
    }

    function remove(id: string): boolean {
        const combos = load();
        const rest = combos.filter((c) => c.id !== id);
        return rest.length !== combos.length && store(rest);
    }

    function reorder(ids: readonly string[]): boolean {
        const combos = load();
        const byId = new Map(combos.map((c) => [c.id, c]));
        const ordered = ids.map((id) => byId.get(id)).filter((c): c is KaspCombo => c !== undefined);
        if (ordered.length !== combos.length) return false;
        return store(ordered);
    }

    function cooldownMs(): number {
        const h = hook();
        const state = garage();
        if (h === null || state === null) return 0;
        const end = Number(text(state[h.names.delay]));
        return Number.isFinite(end) ? Math.max(0, end - Date.now()) : 0;
    }

    // ---- equipping ----

    let busy = false;

    async function equip(id: string, protections: readonly KaspComboPart[] | null = null): Promise<KaspComboReport> {
        const combo = load().find((c) => c.id === id);
        const h = hook();
        const g = readGarage();
        if (h === null || g === null) return { ok: false, garage: 'not-loaded', cooldownMs: 0, parts: [] };
        if (combo === undefined) return { ok: false, garage: 'loaded', cooldownMs: 0, reason: 'missing', parts: [] };
        if (busy) return { ok: false, garage: 'loaded', cooldownMs: 0, reason: 'busy', parts: [] };
        // no equip while the game searches for a battle (owner 2026-12-03: too heavy on the game); both combo windows are locked then
        // (combos_screen.css, lobby_combos.css), this stops a key press too. The search mark is page_marks.ts's.
        if (document.documentElement.hasAttribute('data-kasp-at-search')) {
            return { ok: false, garage: 'loaded', cooldownMs: 0, reason: 'searching', parts: [] };
        }
        const wait = cooldownMs();
        if (wait > 0) return { ok: false, garage: 'loaded', cooldownMs: wait, reason: 'cooldown', parts: [] };
        busy = true;
        try {
            return await equipAll(h, g, combo, protections);
        } finally {
            busy = false;
        }
    }

    async function equipAll(h: KaspCombosHook, g: Garage, combo: KaspCombo, chosenProtections: readonly KaspComboPart[] | null): Promise<KaspComboReport> {
        const n = g.names;
        const parts: KaspComboReportPart[] = [];
        let sent = false;
        // one order to the game, after the gap since the last one; none once the box is off (each part left reports failed)
        const order = async (send: () => boolean): Promise<boolean> => {
            if (sent) await sleep(GAP_MS);
            if (!feature.on()) return false;
            sent = true;
            return send();
        };
        const report = (slot: string, name: string, status: KaspComboReportPart['status'], reason?: string): void => {
            parts.push(reason === undefined ? { slot, name, status } : { slot, name, status, reason });
        };
        // the highest Mk owned of a saved family, in its category
        const owned = (part: KaspComboPart, category: string): Raw | null => {
            let best: Raw | null = null;
            for (const item of g.items) {
                if (item[n.owned] !== true || categoryOf(g, item) !== category || baseOf(g, item) !== part.base) continue;
                if (best === null || mkOf(g, item) > mkOf(g, best)) best = item;
            }
            return best;
        };
        const nameOf = (item: Raw | null, part: KaspComboPart): string => (item === null ? part.name : text(item[n.name]) || part.name);

        // the turret, hull, grenade, drone and paint
        const chosen: Partial<Record<'turret' | 'hull' | 'paint', Raw>> = {};
        for (const [slot, category] of ITEM_SLOTS) {
            const part = combo[slot];
            if (part === null) continue;
            const item = owned(part, category);
            if (item === null) {
                report(slot, part.name, 'not-owned');
                continue;
            }
            if (slot === 'turret' || slot === 'hull' || slot === 'paint') chosen[slot] = item;
            if (item[n.mounted] === true) {
                report(slot, nameOf(item, part), 'unchanged');
                continue;
            }
            const ok = await order(() => h.mount(item));
            if (ok) h.select(item[n.id]);
            report(slot, nameOf(item, part), ok ? 'applied' : 'failed', ok ? undefined : 'the game refused it');
        }

        // A turret or hull keeps its own augment, skin and shot colour: when the equip put on another turret or hull, the ones it
        // brings are already on it (nothing to send), yet they are new on the tank, so they count as changed (owner, 2026-12-01).
        const newOwners = new Set(parts.filter((p) => (p.slot === 'turret' || p.slot === 'hull') && p.status === 'applied').map((p) => p.slot));
        const stayed = (slot: string, name: string): void => {
            const owner = slot.startsWith('turret') ? 'turret' : slot.startsWith('hull') ? 'hull' : null;
            if (owner !== null && newOwners.has(owner)) report(slot, name, 'applied', `came with the new ${owner}`);
            else report(slot, name, 'unchanged');
        };

        // the skins and the shot colour, on the turret and hull now chosen
        // (an empty slot is standard: the game's own standard put back, unless the turret or hull has none, the lock)
        // What each turret and hull wears after it (its skin's id, null for standard), for the garage skins module below.
        const skinsWorn: Array<{ readonly owner: Raw; readonly skinId: string | null }> = [];
        const wear = async (slot: KaspComboSlot, owner: Raw | undefined, field: string, put: (s: Raw, i: Raw) => boolean, standard: (o: Raw) => Raw | null): Promise<void> => {
            const part = combo[slot];
            if (owner === undefined) return;
            const worn = (skinId: string | null): void => {
                if (slot === 'turretSkin' || slot === 'hullSkin') skinsWorn.push({ owner, skinId });
            };
            if (part === null) {
                const std = standard(owner);
                if (std === null) return;
                if (text(owner[field]) === idOf(g, std)) {
                    stayed(slot, '');
                    worn(null);
                    return;
                }
                const ok = await order(() => put(std, owner));
                if (ok) h.select(owner[n.id]);
                if (ok) worn(null);
                report(slot, '', ok ? 'applied' : 'failed', ok ? undefined : 'the game refused it');
                return;
            }
            const skin = g.byId.get(part.id);
            if (skin === undefined || skin[n.owned] !== true) {
                report(slot, part.name, 'not-owned');
                return;
            }
            if (text(owner[field]) === part.id) {
                stayed(slot, nameOf(skin, part));
                worn(part.id);
                return;
            }
            const ok = await order(() => put(skin, owner));
            if (ok) h.select(owner[n.id]);
            if (ok) worn(part.id);
            report(slot, nameOf(skin, part), ok ? 'applied' : 'failed', ok ? undefined : 'the game refused it');
        };
        await wear('turretSkin', chosen.turret, n.mountedSkin, h.skin, (o) => standardSkin(g, o));
        await wear('hullSkin', chosen.hull, n.mountedSkin, h.skin, (o) => standardSkin(g, o));
        await wear('turretShot', chosen.turret, n.mountedShotSkin, h.shot, (o) => standardShot(g, o));
        // The garage skins module (garage_skins.ts, the other world) learns a skin only from the game's Skins tab, so a skin put on
        // here would leave the garage's tiles showing the old one (owner 2026-12-03). It is told each turret's and hull's skin now:
        // the picture the Skins tab shows for it (the one that module saves), or none for standard. A skin whose picture cannot be
        // read is left as the module last saw it.
        for (const { owner, skinId } of skinsWorn) {
            const art = skinId === null ? null : skinLook(g, skinId);
            if (skinId !== null && art === null) continue;
            window.postMessage({ type: 'kasp:combo-skin', item: text(owner[n.name]), art }, window.location.origin);
        }

        // Protections: unwanted ones off first, then each missing one in the first free slot.
        async function protections(chosen: readonly KaspComboPart[]): Promise<void> {
            const now: (Raw | null)[] = [null, null, null, null];
            for (const item of g.items) {
                const at = item[n.mountIndex];
                if (item[n.mounted] === true && categoryOf(g, item) === PROTECTION && typeof at === 'number' && at >= 0 && at < 4) now[at] = item;
            }
            const want: Array<{ readonly part: KaspComboPart; readonly item: Raw }> = [];
            for (const part of chosen) {
                const item = owned(part, PROTECTION);
                if (item === null) report('protection', part.name, 'not-owned');
                else if (!want.some((w) => baseOf(g, w.item) === baseOf(g, item))) want.push({ part, item });
            }
            const wantBases = new Set(want.map((w) => baseOf(g, w.item)));
            const free = new Set<number>();
            for (let slot = 0; slot < 4; slot++) {
                const item = now[slot];
                if (item === null) free.add(slot);
                else if (!wantBases.has(baseOf(g, item))) {
                    const ok = await order(() => h.unprotect(item));
                    report('protection', text(item[n.name]), ok ? 'applied' : 'failed', ok ? 'taken off' : 'the game refused it');
                    if (ok) free.add(slot);
                }
            }
            // only the slots the player has unlocked: the game throws above them
            for (const slot of free) if (slot >= slotsOf(g)) free.delete(slot);
            const worn = new Set(now.filter((item): item is Raw => item !== null).map((item) => baseOf(g, item)));
            const missing = want.filter((w) => !worn.has(baseOf(g, w.item)));
            for (const w of want) if (worn.has(baseOf(g, w.item))) report('protection', nameOf(w.item, w.part), 'unchanged');
            for (const w of missing) {
                const slot = [...free].sort()[0];
                if (slot === undefined) {
                    report('protection', nameOf(w.item, w.part), 'failed', 'no free slot');
                    continue;
                }
                free.delete(slot);
                const ok = await order(() => h.protect(w.item, slot));
                report('protection', nameOf(w.item, w.part), ok ? 'applied' : 'failed', ok ? undefined : 'the game refused it');
            }
        }

        // the protections, as a set, only when the caller picked some (build-plan 49)
        if (chosenProtections !== null) await protections(chosenProtections);

        // the augments: the owner's augment list asked for (the Equip action already asks when the turret or hull changed); an empty
        // slot is standard, the augment on taken off
        const augmentFor: Array<['turretAugment' | 'hullAugment', Raw | undefined]> = [
            ['turretAugment', chosen.turret],
            ['hullAugment', chosen.hull],
        ];
        const wanted = augmentFor.filter((pair): pair is ['turretAugment' | 'hullAugment', Raw] => pair[1] !== undefined);
        if (wanted.length > 0) {
            await loadAugments(h, g, wanted.map(([, owner]) => owner));
            for (const [slot, owner] of wanted) {
                const part = combo[slot];
                const base = baseOf(g, owner);
                const list = devicesOf(g).filter((d) => text(d[n.deviceBase]) === base);
                const now = list.find((d) => d[n.installed] === true);
                if (part === null) {
                    if (list.length === 0) report(slot, '', 'failed', 'the augment list did not come');
                    else if (now === undefined) stayed(slot, '');
                    else {
                        const ok = await order(() => h.removeDevice(now, owner));
                        if (ok) h.select(owner[n.id]);
                        report(slot, '', ok ? 'applied' : 'failed', ok ? undefined : 'the game refused it');
                    }
                    continue;
                }
                const want = list.find((d) => text(d[n.deviceId]) === part.id);
                if (list.length === 0) {
                    report(slot, part.name, 'failed', 'the augment list did not come');
                } else if (want === undefined || want[n.deviceOwned] !== true) {
                    report(slot, part.name, 'not-owned');
                } else if (now !== undefined && text(now[n.deviceId]) === part.id) {
                    stayed(slot, text(want[n.deviceName]) || part.name);
                } else {
                    const off = now === undefined || (await order(() => h.removeDevice(now, owner)));
                    const ok = off && (await order(() => h.insertDevice(want, owner)));
                    if (ok) h.select(owner[n.id]);
                    report(slot, text(want[n.deviceName]) || part.name, ok ? 'applied' : 'failed', ok ? undefined : 'the game refused it');
                }
            }
        }

        // the worn paint shown again on the 3D tank
        const paint = chosen.paint ?? g.items.find((item) => item[n.mounted] === true && categoryOf(g, item) === 'PAINT');
        if (paint !== undefined) h.select(paint[n.id]);
        return { ok: parts.every((p) => p.status !== 'failed'), garage: 'loaded', cooldownMs: 0, parts };
    }

    // ---- the file (31d1) ----
    // { app, v, exported, combos, check }: each combo without its id and order (given on import), check = SHA-256 of the combos array
    // exactly as written. The check catches a damaged or hand-changed file, not someone who works it out again on purpose: the part
    // checks and the game check below are what keep a bad combo out. A file is untrusted (it may come from anyone).

    const FILE_APP = 'tanki-online-toolkit-combos';
    const FILE_VERSION = 1;
    const FILE_MAX_BYTES = 1_000_000;
    const FILE_MAX_COMBOS = 200;

    async function checkValue(combos: unknown): Promise<string> {
        const bytes = new TextEncoder().encode(JSON.stringify(combos));
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
        return [...hash].map((b) => b.toString(16).padStart(2, '0')).join('');
    }

    // these saved combos (in the list's order) in one file: one combo is named after it (combo-railgun-scout.json), several are counted
    // (tanki-combos-3-2026-12-02.json)
    async function exportFile(ids: readonly string[]): Promise<boolean> {
        const wanted = new Set(ids);
        const combos = load().filter((c) => wanted.has(c.id));
        const text = await fileText(combos);
        if (text === null) return false;
        const slug = combos[0]?.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'combo';
        const day = new Date().toISOString().slice(0, 10);
        const address = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
        const link = document.createElement('a');
        link.href = address;
        link.download = combos.length === 1 ? `combo-${slug}.json` : `tanki-combos-${combos.length}-${day}.json`;
        link.click();
        feature.timeout(() => URL.revokeObjectURL(address), 1000);
        return true;
    }

    function chooseFile(): Promise<File | null> {
        if (!feature.on()) return Promise.resolve(null);
        return new Promise((done) => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.json,application/json';
            feature.onElement(input, 'change', () => done(input.files?.[0] ?? null), { once: true });
            feature.onElement(input, 'cancel', () => done(null), { once: true });
            input.click();
        });
    }

    async function fileText(combos: readonly KaspCombo[]): Promise<string | null> {
        if (combos.length === 0) return null;
        const out = combos.map((c) => {
            const combo: Record<string, unknown> = { name: c.name };
            for (const slot of SLOTS) combo[slot] = c[slot];
            // the place protections had (build-plan 49b), so an older version still reads the file
            combo['protections'] = null;
            return combo;
        });
        const file = { app: FILE_APP, v: FILE_VERSION, exported: new Date().toISOString(), combos: out, check: await checkValue(out) };
        return JSON.stringify(file, null, 2);
    }

    // A combo against the game: a part the game lists must be in the right category for its slot (and a turret, hull, grenade, drone or
    // paint of the family saved); a part the game does not list is kept (the equip skips it as not owned). An augment belongs to its
    // turret's or hull's family.
    function fitsGame(g: Garage, combo: KaspCombo): boolean {
        const item = (part: KaspComboPart, category: string): boolean => {
            const known = g.byId.get(part.id);
            return known === undefined || (categoryOf(g, known) === category && baseOf(g, known) === part.base);
        };
        for (const [slot, category] of ITEM_SLOTS) {
            const part = combo[slot];
            if (part !== null && !item(part, category)) return false;
        }
        // a skin or shot colour the game lists must be one of its turret's or hull's own (the lists the game's Skins tabs show)
        const skins = [['turretSkin', 'turret', g.names.availableSkins], ['hullSkin', 'hull', g.names.availableSkins], ['turretShot', 'turret', g.names.availableShotSkins]] as const;
        for (const [slot, owner, field] of skins) {
            const part = combo[slot];
            const ownerPart = combo[owner];
            if (part === null || !g.byId.has(part.id)) continue;
            const ownerItem = ownerPart === null ? undefined : g.byId.get(ownerPart.id);
            const list = ownerItem === undefined ? null : listIds(ownerItem[field]);
            if (ownerPart === null || (list !== null && !list.includes(part.id))) return false;
        }
        const owners = [['turretAugment', 'turret'], ['hullAugment', 'hull']] as const;
        return !owners.some(([augment, owner]) => combo[augment] !== null && combo[augment]?.base !== combo[owner]?.base);
    }

    // Adds a file's combos: the whole file checked first, then each combo whole (a broken one skipped, never half added), one already
    // saved skipped, the names kept (a number after a taken one), the added ones first in the file's order, in one write. Only adds.
    async function importFile(file: Blob): Promise<KaspComboImport> {
        if (file.size > FILE_MAX_BYTES) return { ok: false, reason: 'too-big' };
        let raw: unknown;
        try {
            raw = JSON.parse(await file.text());
        } catch {
            return { ok: false, reason: 'not-ours' };
        }
        if (!isObject(raw) || raw['app'] !== FILE_APP || typeof raw['v'] !== 'number') return { ok: false, reason: 'not-ours' };
        if (raw['v'] > FILE_VERSION) return { ok: false, reason: 'newer' };
        if (raw['v'] !== FILE_VERSION || !Array.isArray(raw['combos']) || typeof raw['check'] !== 'string') return { ok: false, reason: 'not-ours' };
        if (raw['combos'].length > FILE_MAX_COMBOS) return { ok: false, reason: 'too-big' };
        if ((await checkValue(raw['combos'])) !== raw['check']) return { ok: false, reason: 'damaged' };
        const g = readGarage();
        if (g === null) return { ok: false, reason: 'not-loaded' };
        const had = load();
        const added: KaspCombo[] = [];
        let known = 0;
        let broken = 0;
        const taken = new Set(had.map((c) => c.name));
        for (const entry of raw['combos']) {
            const combo = isObject(entry) ? checkCombo({ ...entry, id: newId(), order: 0 }) : null;
            if (combo === null || !fitsGame(g, combo)) {
                broken++;
                continue;
            }
            if ([...had, ...added].some((c) => sameLoadout(c, combo))) {
                known++;
                continue;
            }
            const name = untaken(combo.name, taken);
            taken.add(name);
            added.push({ ...combo, name });
        }
        if (added.length > 0 && !store([...added, ...had])) return { ok: false, reason: 'storage' };
        return { ok: true, added: added.length, known, broken };
    }

    // a name as it is, or with a number after it when it is taken ("Name 2")
    function untaken(name: string, taken: ReadonlySet<string>): string {
        if (!taken.has(name)) return name;
        const base = name.slice(0, MAX_NAME - 3);
        for (let i = 2; ; i++) if (!taken.has(`${base} ${i}`)) return `${base} ${i}`;
    }

    // ---- the chat code (31d2) ----
    // The code itself (its letters, check and version) is in combo_code.ts, the format two players' copies share.

    // the code's last 4 places were the combo's protections (build-plan 49b): written empty, and not looked at in a code read
    const NO_PROTECTIONS = ['', '', '', ''];

    // the lobby chat box takes at most 299 letters (its own limit, read in the game's code, build 6522cbc6)
    const LINE_MAX = 299;

    // What each of these chat lines is before any click (the chat's Add combo button says it at once, owner 2026-12-02): 'broken'
    // (its letters or check fail), 'newer' (a later version), 'saved' (a combo already saved), or 'new'. Saved is judged as Add judges
    // it (sameLoadout): the turret, hull, grenade, drone and paint by family (any Mk), the augments, skins and shot colour by id;
    // a part this game does not list counts as left out (Add leaves it out). Without the garage loaded only an
    // exact match counts (the button's click then checks fully). One read of the garage for all the lines, nothing written.
    async function codeStates(lines: readonly string[]): Promise<KaspComboCodeState[]> {
        const decoded = await Promise.all(
            lines.map(async (line): Promise<string[] | 'broken' | 'newer'> => {
                const found = LINE.exec(line);
                const version = found === null ? 0 : Number(found[1]);
                if (version > CODE_VERSION) return 'newer';
                return (version === CODE_VERSION ? await decode(found?.[2] ?? '') : null) ?? 'broken';
            }),
        );
        if (decoded.every((ids) => !Array.isArray(ids))) return decoded.map((d) => (Array.isArray(d) ? 'new' : d));
        const saved = load();
        const g = readGarage();
        const devices = g === null ? [] : devicesOf(g);
        const lacks = (combo: KaspCombo, at: number, id: string): boolean => {
            if (g === null) return false;
            const slot = CODE_SLOTS[at];
            if (slot !== 'turretAugment' && slot !== 'hullAugment') return !g.byId.has(id);
            // an augment counts as missing only when its turret's or hull's list is in the game's memory and it is not in it
            const owner = combo[slot === 'turretAugment' ? 'turret' : 'hull']?.base;
            const list = devices.filter((d) => text(d[g.names.deviceBase]) === owner);
            return list.length > 0 && !list.some((d) => text(d[g.names.deviceId]) === id);
        };
        // an item id's family in this game, or null (an empty slot, or a part this game does not list)
        const familyIn = (id: string): string | null => {
            const item = g === null || id === '' ? undefined : g.byId.get(id);
            return g === null || item === undefined ? null : baseOf(g, item);
        };
        const isItem = (slot: KaspComboSlot): boolean => ITEM_SLOTS.some(([s]) => s === slot);
        const matches = (combo: KaspCombo, ids: readonly string[]): boolean => {
            const have = CODE_SLOTS.map((slot) => combo[slot]?.id ?? '');
            if (g === null) return have.every((id, i) => ids[i] === id);
            return CODE_SLOTS.every((slot, i) => {
                const id = ids[i] ?? '';
                if (isItem(slot)) return (combo[slot]?.base ?? null) === familyIn(id);
                return have[i] === id || (have[i] === '' && id !== '' && lacks(combo, i, id));
            });
        };
        return decoded.map((ids) => (!Array.isArray(ids) ? ids : saved.some((combo) => matches(combo, ids)) ? 'saved' : 'new'));
    }

    // a name for the chat line: no line break, and no colon (the line's names end at the first ": ")
    const lineName = (part: KaspComboPart | null): string => (part === null ? '' : part.name.replace(/[:\s]+/gu, ' ').trim());

    // one saved combo's chat line, at most 299 letters (the lobby chat box's limit), or null when it is not saved
    async function shareLine(id: string): Promise<string | null> {
        const combo = load().find((c) => c.id === id);
        if (combo === undefined) return null;
        const ids = [...CODE_SLOTS.map((slot) => combo[slot]?.id ?? ''), ...NO_PROTECTIONS];
        const code = await encode(ids);
        const head = `TOTK${CODE_VERSION} `;
        const names = [lineName(combo.turret), lineName(combo.hull)].filter((s) => s !== '').join(' + ') || 'Combo';
        return `${head}${names.slice(0, LINE_MAX - head.length - 2 - code.length).trim()}: ${code}`;
    }

    // the chat line in a text (a chat message, a paste), or null; finds a broken code too, so Add can say it is broken
    function findCode(said: string): string | null {
        return LINE.exec(said)?.[0] ?? null;
    }

    // Adds the combo of a chat line: the form and the check first, then each id looked up in this game (a part it does not list is
    // left out and counted: a code carries no names), then the same checks as a file's combo, one already saved refused, one write.
    // Needs the garage loaded (the caller asks for it first, as for a file).
    async function addCode(said: string): Promise<KaspComboCodeAdd> {
        const found = LINE.exec(said);
        if (found === null) return { ok: false, reason: 'not-code' };
        const version = Number(found[1]);
        if (version > CODE_VERSION) return { ok: false, reason: 'newer' };
        if (version !== CODE_VERSION) return { ok: false, reason: 'not-code' };
        const ids = await decode(found[2] ?? '');
        if (ids === null) return { ok: false, reason: 'broken' };
        const h = hook();
        const g = readGarage();
        if (h === null || g === null) return { ok: false, reason: 'not-loaded' };
        const n = g.names;
        const at = (slot: (typeof CODE_SLOTS)[number]): string => ids[CODE_SLOTS.indexOf(slot)] ?? '';
        // the augment lists of the code's turret and hull, which the game sends only when asked
        const owners = (['turret', 'hull'] as const).map((s) => g.byId.get(at(s))).filter((item): item is Raw => item !== undefined);
        await loadAugments(h, g, owners);
        const devices = devicesOf(g);
        let left = 0;
        const item = (id: string): KaspComboPart | null => {
            if (id === '') return null;
            const known = g.byId.get(id);
            if (known === undefined) left++;
            return known === undefined ? null : partOf(g, known);
        };
        const augment = (id: string): KaspComboPart | null => {
            if (id === '') return null;
            const known = devices.find((d) => text(d[n.deviceId]) === id);
            if (known === undefined) left++;
            return known === undefined ? null : devicePart(g, known);
        };
        const parts: Record<string, KaspComboPart | null> = {};
        for (const slot of CODE_SLOTS) parts[slot] = slot === 'turretAugment' || slot === 'hullAugment' ? augment(at(slot)) : item(at(slot));
        // the turret and hull pictured in their skins, as a saved combo is
        for (const [owner, skin] of [['turret', 'turretSkin'], ['hull', 'hullSkin']] as const) {
            const look = skinLook(g, parts[skin]?.id);
            const p = parts[owner];
            if (p !== null && p !== undefined && look !== null) parts[owner] = { ...p, picture: look };
        }
        const combo = checkCombo({ ...parts, id: newId(), name: 'Combo', order: 0 });
        if (combo === null || !fitsGame(g, combo)) return { ok: false, reason: 'broken' };
        if (CODE_SLOTS.every((slot) => combo[slot] === null)) return { ok: false, reason: 'nothing' };
        const had = load();
        if (had.some((c) => sameLoadout(c, combo))) return { ok: false, reason: 'known' };
        // named after its turret and hull in this game's language ("Scorpion + Hopper")
        const named = [combo.turret?.name ?? '', combo.hull?.name ?? ''].map((s) => s.trim()).filter((s) => s !== '').join(' + ') || 'Combo';
        const name = untaken(named.slice(0, MAX_NAME - 3).trim(), new Set(had.map((c) => c.name)));
        return store([{ ...combo, name }, ...had]) ? { ok: true, name, left } : { ok: false, reason: 'storage' };
    }

    // ---- the battle (49b) ----

    // The property a protection is about: the one of its upgrade's values the game names as a protection
    function propertyOf(b: KaspBattleNames, item: Raw): string | null {
        const said = collect(item[b.params], [b.paramProperty, b.paramValue]).map((p) => text(p[b.paramProperty]));
        return said.find((name) => name.endsWith('_RESISTANCE')) ?? null;
    }

    // how many protections the player may wear: the slots he unlocked, 4 at most
    function slotsOf(g: Garage): number {
        const b = hook()?.battle ?? null;
        const slots = b === null ? null : g.state[b.slots];
        return typeof slots === 'number' ? Math.max(0, Math.min(4, slots)) : 4;
    }

    function percentOf(b: KaspBattleNames, item: Raw, property: string): number | null {
        const params = item[b.params];
        const value = collect(params, [b.paramProperty, b.paramValue]).find((p) => text(p[b.paramProperty]) === property);
        const upgrade = isObject(params) ? params[b.upgrade] : null;
        if (!isObject(params) || !isObject(upgrade) || value === undefined) return null;
        return percentAt(value[b.paramStart], value[b.paramValue], params[b.level], upgrade[b.levels]);
    }

    // every Mk of a turret and every protection; none for a turret the game has no protection for, nor for a protection about no turret
    function tileNumbers(): ReadonlyMap<string, KaspTileNumber> | null {
        const b = hook()?.battle ?? null;
        const g = readGarage();
        const battle = g === null ? null : battleOf(g);
        if (b === null || g === null || battle === null) return null;
        const best = bestOwned(battle.protections, battle.slots);
        const numbers = new Map<string, KaspTileNumber>();
        for (const item of g.items) {
            const id = text(item[g.names.id]);
            const category = categoryOf(g, item);
            if (category === 'WEAPON') {
                const base = baseOf(g, item);
                const turret = battle.turrets.find((t) => t.base === base && t.property !== null);
                if (turret !== undefined) numbers.set(id, { kind: 'shield', shield: turret.shield });
            } else if (category === PROTECTION) {
                const property = propertyOf(b, item);
                const turret = property === null ? undefined : battle.turrets.find((t) => t.property === property);
                if (property !== null && turret !== undefined) {
                    numbers.set(id, { kind: 'users', users: turret.users, kills: turret.kills, best: item[g.names.owned] === true && best.includes(property) });
                }
            }
        }
        return numbers;
    }

    function battleOf(g: Garage): KaspBattle | null {
        const h = hook();
        const b = h?.battle ?? null;
        if (h === null || b === null) return null;
        // the game's list is by item id, one for each Mk: the first of the family it knows is the family's
        const turrets = new Map<string, { name: string; module: Raw | null }>();
        for (const item of g.items) {
            if (categoryOf(g, item) !== 'WEAPON') continue;
            const base = baseOf(g, item);
            const had = turrets.get(base) ?? { name: text(item[g.names.name]), module: null };
            had.module ??= g.byId.get(text(ask(g.state[b.modules], b.get, item[g.names.id]))) ?? null;
            turrets.set(base, had);
        }
        const familyOf = (id: string): string | null => {
            const item = g.byId.get(id);
            const base = item === undefined ? id : baseOf(g, item);
            return turrets.has(base) ? base : null;
        };
        const read = readEnemies(h.state(), b, familyOf);
        if (read === null) return null;
        const stops = new Map<string, string>();
        for (const [base, { module }] of turrets) {
            const property = module === null ? null : propertyOf(b, module);
            if (property !== null) stops.set(base, property);
        }
        const counts = countProtections(read.enemies, stops);
        const views = [...turrets].map(([base, { name, module }]) => {
            const property = stops.get(base) ?? null;
            const count = property === null ? undefined : counts.get(property);
            return { base, name, property, protection: module === null ? null : text(module[g.names.name]), users: count?.users ?? 0, kills: count?.kills ?? 0, shield: count?.shield ?? 0 };
        });
        // each protection once, by what it is about: the player's strongest, or one he does not own
        const mine = new Map<string, KaspBattleProtection>();
        for (const item of g.items) {
            if (categoryOf(g, item) !== PROTECTION) continue;
            const property = propertyOf(b, item);
            if (property === null) continue;
            const count = counts.get(property);
            const one: KaspBattleProtection = {
                property,
                part: partOf(g, item),
                turret: views.find((t) => t.property === property)?.name ?? null,
                percent: percentOf(b, item, property),
                owned: item[g.names.owned] === true,
                worn: item[g.names.mounted] === true,
                users: count?.users ?? 0,
                kills: count?.kills ?? 0,
                icon: h.protectionIcons[property] ?? null,
            };
            const had = mine.get(property);
            if (had === undefined || Number(one.owned) - Number(had.owned) > 0 || (one.owned === had.owned && (one.percent ?? 0) > (had.percent ?? 0))) mine.set(property, one);
        }
        const needed = rankProtections(counts).map((property) => mine.get(property)).filter((p): p is KaspBattleProtection => p !== undefined);
        const place = (p: KaspBattleProtection): number => (NO_TURRET.includes(p.property) ? NO_TURRET.indexOf(p.property) : NO_TURRET.length);
        const others = [...mine.values()]
            .filter((p) => p.owned && p.users === 0)
            .sort((x, y) => place(x) - place(y) || (x.turret ?? x.part.name).localeCompare(y.turret ?? y.part.name));
        return { mode: read.mode, enemies: read.enemies, turrets: views, protections: [...needed, ...others], slots: slotsOf(g) };
    }

    // switched off: the game's server messages run whole again
    feature.onOff(() => {
        window.__kaspSocketSlices = false;
    });

    // the hook comes with the game's code, later; the service is there from the start while the switch is on (applies at the next start)
    if (!(window.__kaspPage?.isOn('kasp_combomanager') ?? true)) return;
    return {
        ready, read, save, list: load, equip, rename, remove, reorder, cooldownMs, worn, snapshot, loadGarage, exportFile, chooseFile, importFile, shareLine, findCode, addCode, codeStates, tileNumbers,
    };
})();
