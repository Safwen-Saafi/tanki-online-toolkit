// Reading the game's own objects from the page (its Kotlin lists and maps, whose names change with every game build), shared by the
// combo service (combos.ts) and the battle reading (battle_protections.ts). Nothing here runs by itself.
const MAX_NODES = 300000;
const MAX_DEPTH = 40;

export type Raw = Record<string, unknown>;
export const isObject = (v: unknown): v is Raw => v !== null && typeof v === 'object';
export const text = (v: unknown): string => {
    try {
        return v === null || v === undefined ? '' : String(v);
    } catch {
        return '';
    }
};

// Every object under `from` that has all of `fields`, without going into one once found. Kotlin's lists and maps are plain objects,
// arrays, Maps and Sets in the page, with names that change with every game build, so they are walked by shape.
export function collect(from: unknown, fields: readonly string[]): Raw[] {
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

// One of the game's own methods called on one of its objects (a map's get, a set's has), or null when it is not there or throws
export function ask(target: unknown, method: string, value: unknown): unknown {
    try {
        const run = isObject(target) ? target[method] : null;
        return typeof run === 'function' ? (run.call(target, value) ?? null) : null;
    } catch {
        return null;
    }
}
