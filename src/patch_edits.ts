// The injector's one join of its changes to the game's code (build-plan 34g). Every patch finds its spots in the game's original
// code and reports them as a group of edits, all of the group or none; joinEdits checks them against each other and makes the
// changed code once. Two groups that want the same spot are both refused, with a warning naming both: one edit starting inside
// another's text, or both starting at the same place (two inserts there, or an insert and a change, would depend on their order).
// A group whose own edits clash is refused alone (a mistake in our patch), and a group that needs a refused one is refused too.
// Built into js/injector.js (src/injector.ts imports it); test/patch-edits.test.mjs runs it alone. It knows nothing of the game.

// One change to the game's code: the text at `at` (an index in the original code), `length` characters long, becomes `text`.
export interface KaspEdit {
    readonly at: number;
    readonly length: number;
    readonly text: string;
}

// One patch's edits, all or none; needs: the labels of the groups it cannot go in without.
export interface KaspEditGroup {
    readonly label: string;
    readonly edits: readonly KaspEdit[];
    readonly needs?: readonly string[];
}

interface Placed extends KaspEdit {
    readonly group: number;
    readonly end: number;
}

const byPlace = (a: Placed, b: Placed): number => a.at - b.at || a.end - b.end;

// Whether two edits want the same spot: the later one starts inside the earlier one's text, or both start at the same place.
const clash = (first: Placed, second: Placed): boolean => second.at < first.end || second.at === first.at;

export function joinEdits(code: string, groups: readonly KaspEditGroup[], warn: (line: string) => void): { readonly code: string; readonly went: string[] } {
    const refused = new Set<number>();
    const placed: Placed[] = [];
    groups.forEach((group, index) => {
        const own = group.edits.map((edit) => ({ ...edit, group: index, end: edit.at + edit.length })).sort(byPlace);
        const bad = own.some((edit, i) => i > 0 && clash(own[i - 1] as Placed, edit)) || own.some((edit) => edit.at < 0 || edit.end > code.length);
        if (bad) {
            refused.add(index);
            warn(`our own changes for ${group.label} overlap each other or fall outside the game's code, it is skipped`);
            return;
        }
        placed.push(...own);
    });
    placed.sort(byPlace);

    // every pair of groups that want the same spot, once: a sweep keeping the edits a later one may still start inside
    const pairs = new Set<string>();
    let open: Placed[] = [];
    for (const edit of placed) {
        open = open.filter((o) => o.end > edit.at || o.at === edit.at);
        for (const o of open) {
            if (o.group !== edit.group && clash(o, edit)) pairs.add(`${Math.min(o.group, edit.group)} ${Math.max(o.group, edit.group)}`);
        }
        open.push(edit);
    }
    for (const pair of pairs) {
        const [a, b] = pair.split(' ').map(Number) as [number, number];
        refused.add(a);
        refused.add(b);
        warn(`two changes want the same spot in the game's code, both skipped: ${groups[a]?.label} and ${groups[b]?.label}`);
    }

    // a group that needs a refused (or absent) one goes too, until nothing more changes
    const labels = (): Set<string> => new Set(groups.filter((_, i) => !refused.has(i)).map((g) => g.label));
    for (let changed = true; changed; ) {
        changed = false;
        const alive = labels();
        groups.forEach((group, index) => {
            if (refused.has(index)) return;
            const missing = (group.needs ?? []).find((need) => !alive.has(need));
            if (missing === undefined) return;
            refused.add(index);
            changed = true;
            warn(`${group.label} is skipped: it needs ${missing}, which did not go in`);
        });
    }

    // the changed code, made once
    const parts: string[] = [];
    let cursor = 0;
    for (const edit of placed) {
        if (refused.has(edit.group)) continue;
        parts.push(code.slice(cursor, edit.at), edit.text);
        cursor = edit.end;
    }
    parts.push(code.slice(cursor));
    return { code: parts.join(''), went: groups.filter((_, i) => !refused.has(i)).map((g) => g.label) };
}
