// MAIN-world content script: the combo manager's service (build-plan 31a), window.__kaspComboService. It reads what the player wears,
// saves it as a combo in localStorage["kasp_combos"], and puts a whole saved combo back on with the game's own actions, through the
// injector's hook in the game's garage module (window.__kaspCombos, patchCombos). The garage panel (31b) and the lobby's dock tab
// (31c) only call it.
// How it reads: only the garage state's own lists, `items` (every item, skin and shot colour, grouped by family) and `devices` (the
// augments, grouped by turret or hull), each walked once per save or equip; never the whole game memory. The game loads these lists
// when the garage first opens in a session (proven live, 2026-11-30): before that ready() is false and nothing is read or saved.
// How it equips (the other extension's proven order and rules, written our way): the cooldown first (while it runs nothing is sent);
// turret, hull, grenade, drone and paint with the game's Equip action, the highest Mk owned of each saved family, nothing for a part
// already on, a part not owned skipped; the skins and the shot colour; the protections compared as a set (unwanted off first, then the
// missing ones, each in its saved slot when free); the augments, each fully checked before anything is sent (the game is asked for
// the turret's or hull's augment list and waited for at most 2 s, right after the click); the worn paint selected again at the end,
// so the 3D tank shows it. About 100 ms between two orders, like quick clicks. Nothing runs between equips: no clock, no watcher.
(function () {
    'use strict';

    const STORE_KEY = 'kasp_combos';
    const GAP_MS = 100;
    const LIST_WAIT_MS = 2000;
    const LIST_CHECK_MS = 100;
    const MAX_NAME = 15;
    const MAX_NODES = 300000;
    const MAX_DEPTH = 40;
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
    const GAME_ID = /^\d{1,20}$/;

    type Raw = Record<string, unknown>;
    const isObject = (v: unknown): v is Raw => v !== null && typeof v === 'object';
    const sleep = (ms: number): Promise<void> => new Promise((done) => window.setTimeout(done, ms));
    const text = (v: unknown): string => {
        try {
            return v === null || v === undefined ? '' : String(v);
        } catch {
            return '';
        }
    };

    const hook = (): KaspCombosHook | null => window.__kaspCombos ?? null;

    // ---- reading the game ----

    function garage(): Raw | null {
        const h = hook();
        const state = h?.garage();
        return h !== null && isObject(state) && state[h.names.isLoaded] === true ? state : null;
    }

    // Every object under `from` that has all of `fields`, without going into one once found. Kotlin's lists and maps are plain objects,
    // arrays, Maps and Sets in the page, with names that change with every game build, so they are walked by shape.
    function collect(from: unknown, fields: readonly string[]): Raw[] {
        const found: Raw[] = [];
        const seen = new Set<object>();
        const stack: Array<[unknown, number]> = [[from, 0]];
        let nodes = 0;
        while (stack.length > 0 && nodes < MAX_NODES) {
            const next = stack.pop();
            if (next === undefined) break;
            const [o, depth] = next;
            if (!isObject(o) || depth > MAX_DEPTH || seen.has(o)) continue;
            seen.add(o);
            nodes++;
            if (fields.every((f) => f in o)) {
                found.push(o);
                continue;
            }
            try {
                const values = Array.isArray(o) ? o : o instanceof Map ? [...o.values()] : o instanceof Set ? [...o] : Object.values(o);
                for (const v of values) if (isObject(v)) stack.push([v, depth + 1]);
            } catch {
                // an object that cannot be read is skipped
            }
        }
        return found;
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

    // A worn skin or shot colour: its item, only when owned (the standard skin is never owned: saving it would only ever be "not owned").
    function wornOn(g: Garage, item: Raw | undefined, field: string): KaspComboPart | null {
        if (item === undefined) return null;
        const id = item[field];
        const worn = id === null || id === undefined ? undefined : g.byId.get(text(id));
        return worn !== undefined && worn[g.names.owned] === true ? partOf(g, worn) : null;
    }

    function wornCombo(g: Garage): KaspCombo {
        const n = g.names;
        const worn = g.items.filter((item) => item[n.mounted] === true);
        const inSlot = (category: string): Raw | undefined => worn.find((item) => categoryOf(g, item) === category);
        const turret = inSlot('WEAPON');
        const hull = inSlot('ARMOR');
        const devices = devicesOf(g).filter((d) => d[n.installed] === true);
        const augmentOn = (owner: Raw | undefined): KaspComboPart | null => {
            if (owner === undefined) return null;
            const base = baseOf(g, owner);
            const d = devices.find((device) => text(device[n.deviceBase]) === base);
            return d === undefined ? null : devicePart(g, d);
        };
        const slots: (KaspComboPart | null)[] = [null, null, null, null];
        for (const item of worn) {
            const at = item[n.mountIndex];
            if (categoryOf(g, item) === PROTECTION && typeof at === 'number' && at >= 0 && at < 4) slots[at] = partOf(g, item);
        }
        const part = (item: Raw | undefined): KaspComboPart | null => (item === undefined ? null : partOf(g, item));
        return {
            id: '',
            name: '',
            order: 0,
            turret: part(turret),
            hull: part(hull),
            grenade: part(inSlot('BAZOOKA')),
            drone: part(inSlot('DRONE')),
            paint: part(inSlot('PAINT')),
            turretAugment: augmentOn(turret),
            hullAugment: augmentOn(hull),
            turretSkin: wornOn(g, turret, n.mountedSkin),
            hullSkin: wornOn(g, hull, n.mountedSkin),
            turretShot: wornOn(g, turret, n.mountedShotSkin),
            protections: slots.some((p) => p !== null) ? slots : null,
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
        let protections: (KaspComboPart | null)[] | null = null;
        if (v['protections'] !== null && v['protections'] !== undefined) {
            if (!Array.isArray(v['protections']) || v['protections'].length !== 4) return null;
            protections = [];
            for (const p of v['protections']) {
                const part = checkPart(p);
                if (part === undefined) return null;
                protections.push(part);
            }
        }
        return { ...(parts as Record<KaspComboSlot, KaspComboPart | null>), id: v['id'], name: v['name'], order: v['order'], protections };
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
    function sameProtections(a: KaspCombo['protections'], b: KaspCombo['protections']): boolean {
        const x = (a ?? []).filter((p): p is KaspComboPart => p !== null).map((p) => p.base).sort();
        const y = (b ?? []).filter((p): p is KaspComboPart => p !== null).map((p) => p.base).sort();
        return x.length === y.length && x.every((base, i) => base === y[i]);
    }
    function sameLoadout(a: KaspCombo, b: KaspCombo): boolean {
        return (
            (['turret', 'hull', 'grenade', 'drone', 'paint'] as const).every((s) => sameFamily(a[s], b[s])) &&
            (['turretAugment', 'hullAugment', 'turretSkin', 'hullSkin', 'turretShot'] as const).every((s) => sameId(a[s], b[s])) &&
            sameProtections(a.protections, b.protections)
        );
    }

    // ---- the service ----

    function ready(): boolean {
        return garage() !== null;
    }

    function read(): KaspCombo | null {
        const g = readGarage();
        return g === null ? null : wornCombo(g);
    }

    function newId(): string {
        return Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e9).toString(36);
    }

    function freeName(combos: readonly KaspCombo[]): string {
        const taken = new Set(combos.map((c) => c.name));
        for (let i = 1; ; i++) if (!taken.has(`Combo ${i}`)) return `Combo ${i}`;
    }

    function save(): ReturnType<KaspComboService['save']> {
        const worn = read();
        if (worn === null) return { ok: false, reason: 'not-loaded' };
        if (worn.turret === null && worn.hull === null && worn.grenade === null && worn.drone === null) return { ok: false, reason: 'empty' };
        const combos = load();
        // the same loadout again replaces that combo and keeps its name; a new one goes first
        const same = combos.find((c) => sameLoadout(c, worn));
        const rest = combos.filter((c) => c !== same);
        const combo: KaspCombo = { ...worn, id: newId(), name: same?.name ?? freeName(combos), order: 0 };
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

    async function equip(id: string): Promise<KaspComboReport> {
        const combo = load().find((c) => c.id === id);
        const h = hook();
        const g = readGarage();
        if (h === null || g === null) return { ok: false, garage: 'not-loaded', cooldownMs: 0, parts: [] };
        if (combo === undefined) return { ok: false, garage: 'loaded', cooldownMs: 0, reason: 'missing', parts: [] };
        if (busy) return { ok: false, garage: 'loaded', cooldownMs: 0, reason: 'busy', parts: [] };
        const wait = cooldownMs();
        if (wait > 0) return { ok: false, garage: 'loaded', cooldownMs: wait, reason: 'cooldown', parts: [] };
        busy = true;
        try {
            return await equipAll(h, g, combo);
        } finally {
            busy = false;
        }
    }

    async function equipAll(h: KaspCombosHook, g: Garage, combo: KaspCombo): Promise<KaspComboReport> {
        const n = g.names;
        const parts: KaspComboReportPart[] = [];
        let sent = false;
        // one order to the game, after the gap since the last one
        const order = async (send: () => boolean): Promise<boolean> => {
            if (sent) await sleep(GAP_MS);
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

        // the skins and the shot colour, on the turret and hull now chosen
        const wear = async (slot: KaspComboSlot, owner: Raw | undefined, field: string, put: (s: Raw, i: Raw) => boolean): Promise<void> => {
            const part = combo[slot];
            if (part === null || owner === undefined) return;
            const skin = g.byId.get(part.id);
            if (skin === undefined || skin[n.owned] !== true) {
                report(slot, part.name, 'not-owned');
                return;
            }
            if (text(owner[field]) === part.id) {
                report(slot, nameOf(skin, part), 'unchanged');
                return;
            }
            const ok = await order(() => put(skin, owner));
            if (ok) h.select(owner[n.id]);
            report(slot, nameOf(skin, part), ok ? 'applied' : 'failed', ok ? undefined : 'the game refused it');
        };
        await wear('turretSkin', chosen.turret, n.mountedSkin, h.skin);
        await wear('hullSkin', chosen.hull, n.mountedSkin, h.skin);
        await wear('turretShot', chosen.turret, n.mountedShotSkin, h.shot);

        // Protections: unwanted ones off first, then each missing one in its saved slot when free, else the first free slot.
        async function protections(saved: readonly (KaspComboPart | null)[]): Promise<void> {
            const now: (Raw | null)[] = [null, null, null, null];
            for (const item of g.items) {
                const at = item[n.mountIndex];
                if (item[n.mounted] === true && categoryOf(g, item) === PROTECTION && typeof at === 'number' && at >= 0 && at < 4) now[at] = item;
            }
            const want: Array<{ readonly part: KaspComboPart; readonly item: Raw; readonly slot: number }> = [];
            saved.forEach((part, slot) => {
                if (part === null) return;
                const item = owned(part, PROTECTION);
                if (item === null) report('protection', part.name, 'not-owned');
                else if (!want.some((w) => baseOf(g, w.item) === baseOf(g, item))) want.push({ part, item, slot });
            });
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
            const worn = new Set(now.filter((item): item is Raw => item !== null).map((item) => baseOf(g, item)));
            const missing = want.filter((w) => !worn.has(baseOf(g, w.item)));
            for (const w of want) if (worn.has(baseOf(g, w.item))) report('protection', nameOf(w.item, w.part), 'unchanged');
            // those whose saved slot is free first, so one never takes another's slot
            missing.sort((a, b) => Number(!free.has(a.slot)) - Number(!free.has(b.slot)));
            for (const w of missing) {
                const slot = free.has(w.slot) ? w.slot : [...free].sort()[0];
                if (slot === undefined) {
                    report('protection', nameOf(w.item, w.part), 'failed', 'no free slot');
                    continue;
                }
                free.delete(slot);
                const ok = await order(() => h.protect(w.item, slot));
                report('protection', nameOf(w.item, w.part), ok ? 'applied' : 'failed', ok ? undefined : 'the game refused it');
            }
        }

        // the protections, as a set
        if (combo.protections !== null) await protections(combo.protections);

        // the augments: the owner's augment list asked for (the Equip action already asks when the turret or hull changed)
        const augmentFor: Array<['turretAugment' | 'hullAugment', Raw | undefined]> = [
            ['turretAugment', chosen.turret],
            ['hullAugment', chosen.hull],
        ];
        const wanted = augmentFor.filter(([slot, owner]) => combo[slot] !== null && owner !== undefined);
        if (wanted.length > 0) {
            for (const [, owner] of wanted) if (owner !== undefined) h.loadDevices(owner);
            const bases = wanted.map(([, owner]) => (owner === undefined ? '' : baseOf(g, owner)));
            const until = performance.now() + LIST_WAIT_MS;
            while (!bases.every((base) => devicesOf(g).some((d) => text(d[n.deviceBase]) === base)) && performance.now() < until) await sleep(LIST_CHECK_MS);
            for (const [slot, owner] of wanted) {
                const part = combo[slot];
                if (part === null || owner === undefined) continue;
                const base = baseOf(g, owner);
                const list = devicesOf(g).filter((d) => text(d[n.deviceBase]) === base);
                const want = list.find((d) => text(d[n.deviceId]) === part.id);
                const now = list.find((d) => d[n.installed] === true);
                if (list.length === 0) {
                    report(slot, part.name, 'failed', 'the augment list did not come');
                } else if (want === undefined || want[n.deviceOwned] !== true) {
                    report(slot, part.name, 'not-owned');
                } else if (now !== undefined && text(now[n.deviceId]) === part.id) {
                    report(slot, text(want[n.deviceName]) || part.name, 'unchanged');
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

    // the hook comes with the game's code, later; the service is there from the start while the switch is on (applies at the next start)
    if (!(window.__kaspPage?.isOn('kasp_combomanager') ?? true)) return;
    window.__kaspComboService = { ready, read, save, list: load, equip, rename, remove, reorder, cooldownMs };
})();
