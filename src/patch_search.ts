// The injector's searches through the game's code (build-plan 39, 2026-12-08): every hook finds its spots with them. A pattern
// that starts with a name is tried at every place of the 10 MB file, one that starts with plain text only where that text is,
// so allOf reads a leading name backwards and findShape looks only around a shape's rarest plain text; both give the same
// matches as a plain search. Built into js/injector.js (src/injector.ts imports it); test/patch-search.test.mjs runs it alone.
import type { KaspEdit } from './patch_edits';

// A name read from the game's script (letters, digits, _ and $), made safe to search with: a bare $ in a pattern means
// "end of text", so a name like Z$ would find nothing. Every name the settings-tab hook puts in a pattern goes through here.
export function asPattern(name: string): string {
    return name.replace(/\$/g, '\\$');
}

export function exactlyOne(code: string, pattern: RegExp): RegExpExecArray | null {
    const found = allOf(code, pattern);
    return found.length === 1 ? found[0] : null;
}

// Every match of a 'g' pattern, as code.matchAll gives them. A pattern that starts with a name ([\w$]+, kept or not) followed
// by text that cannot be part of a name is searched with that name read backwards from the text (a look-behind), and each
// match then given back its name: a pattern that starts with any name is tried at every place of the 10 MB file (about 45 ms),
// one that starts with plain text only where that text is (about 5 to 10 ms; the same matches, saved game file, 2026-12-08).
// Look-behinds before the name, as in (?<![\w$.])([\w$]+)\(, and plain text before it, as in \.([\w$]+)=function (a dot is
// everywhere in the file, "=function(" far less), go in with it; the name may be kept by number or by role.
export const NAME_LEAD = /^(?:\(\?<!(?:\\.|[^()\\])*\))*((?:\\[.(){}[\]]|[=,;:"!<> ])*)(?:\[\\w\$\]\+|\((?:\?<\w+>)?\[\\w\$\]\+\))(?=\\[.()[\]{}+*?|/^]|[=,;:"'!<>&%\- ])/;
export function allOf(code: string, pattern: RegExp): RegExpExecArray[] {
    const lead = NAME_LEAD.exec(pattern.source);
    if (lead === null) return [...code.matchAll(pattern)];
    const before = (lead[1] ?? '').replace(/\\/g, '').length;
    const behind = new RegExp(`(?<=${lead[0]})${pattern.source.slice(lead[0].length)}`, pattern.flags);
    return [...code.matchAll(behind)].map((found) => {
        const end = found.index + found[0].length;
        // (the look-behind read the whole name, as a forwards search does, and the plain text before it)
        let start = found.index;
        while (start > 0 && /[\w$]/.test(code[start - 1] ?? '')) start--;
        start -= before;
        found[0] = code.slice(start, end);
        found.index = start;
        return found;
    });
}

// A pattern made from a piece of the game's code as we read it, with «role» in place of each name the game's builds change:
// the first «role» stands for any name, each later one for that same name again, and a role in `known` for that exact name.
// Every other character must be there as written, so a match proves the code is still the one we read, word for word.
// With it, the shape's longest stretch of plain text (its anchor: the known names count as plain text), and the most text a
// match can have before and after it (a name taken as SHAPE_NAME_MAX characters at most; the longest in the game file is 85).
export const SHAPE_NAME_MAX = 128;
export type ShapeAnchor = { readonly text: string; readonly before: number; readonly after: number };
export function shapePattern(shape: string, known: Readonly<Record<string, string>> = {}): { readonly pattern: RegExp; readonly anchor: ShapeAnchor | null } {
    const seen = new Set<string>();
    let source = '';
    // the stretches of plain text, each with the most text before it
    const runs: { text: string; before: number }[] = [{ text: '', before: 0 }];
    let length = 0;
    const plain = (text: string): void => {
        (runs[runs.length - 1] as { text: string }).text += text;
        length += text.length;
    };
    for (const part of shape.split(/(«\w+»)/)) {
        const role = /^«(\w+)»$/.exec(part)?.[1];
        const name = role === undefined ? undefined : known[role];
        if (role === undefined) {
            source += part.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
            plain(part);
            continue;
        }
        if (name !== undefined) {
            source += asPattern(name);
            plain(name);
            continue;
        }
        if (seen.has(role)) source += `\\k<${role}>`;
        else {
            seen.add(role);
            source += `(?<${role}>[\\w$]+)`;
        }
        length += SHAPE_NAME_MAX;
        runs.push({ text: '', before: length });
    }
    const longest = runs.reduce((a, b) => (b.text.length > a.text.length ? b : a));
    const anchor = longest.text === '' ? null : { text: longest.text, before: longest.before, after: length - longest.before - longest.text.length };
    return { pattern: new RegExp(source, 'g'), anchor };
}

// The one place in the code with this shape, with the name each role stands for there; null when none or more than one.
// A shape whose anchor is in the file only a few times is matched only around those places (a plain text search through the
// file takes 2 to 5 ms, a shape about 10 to 50: saved game file, 2026-12-08); any other is matched through the whole file.
export const SHAPE_ANCHOR_MIN = 8;
export const SHAPE_ANCHOR_HITS = 64;
type Found = { readonly at: number; readonly text: string; readonly names: Readonly<Record<string, string>> };
function searchShape(code: string, shape: string, known?: Readonly<Record<string, string>>): Found | null {
    const { pattern, anchor } = shapePattern(shape, known);
    const hits: number[] = [];
    const anchored = anchor !== null && anchor.text.length >= SHAPE_ANCHOR_MIN;
    if (anchored) {
        for (let at = code.indexOf(anchor.text); at >= 0 && hits.length <= SHAPE_ANCHOR_HITS; at = code.indexOf(anchor.text, at + 1)) hits.push(at);
    }
    let found: RegExpExecArray | null;
    if (!anchored || hits.length > SHAPE_ANCHOR_HITS) found = exactlyOne(code, pattern);
    else {
        // each place's stretch, widened so that no name is cut at either end (a forwards search reads a whole name)
        const matches = new Map<number, RegExpExecArray>();
        for (const at of hits) {
            let start = Math.max(0, at - anchor.before);
            while (start > 0 && /[\w$]/.test(code[start - 1] ?? '')) start--;
            let end = Math.min(code.length, at + anchor.text.length + anchor.after);
            while (end < code.length && /[\w$]/.test(code[end] ?? '')) end++;
            for (const match of code.slice(start, end).matchAll(pattern)) {
                match.index += start;
                matches.set(match.index, match);
            }
        }
        found = matches.size === 1 ? ([...matches.values()][0] ?? null) : null;
    }
    return found === null || found.groups === undefined ? null : { at: found.index, text: found[0], names: found.groups };
}

// Each shape is searched once in a file: with a theme on the battle screen, twelve edits ask for the same two places. The answers hold
// the game's whole file, so the injector lets them go when all edits are made.
let answered: { readonly code: string; readonly answers: Map<string, Found | null> } | null = null;
export function forgetShapes(): void {
    answered = null;
}
export function findShape(code: string, shape: string, known?: Readonly<Record<string, string>>): Found | null {
    if (answered?.code !== code) answered = { code, answers: new Map() };
    const { answers } = answered;
    const asked = JSON.stringify([shape, known]);
    const before = answers.get(asked);
    if (before !== undefined) return before;
    const found = searchShape(code, shape, known);
    answers.set(asked, found);
    return found;
}

// Where this text stands, when it is in the code exactly once.
export function onlyPlace(code: string, text: string): number | null {
    const at = code.indexOf(text);
    return at < 0 || code.includes(text, at + 1) ? null : at;
}

// The edit that puts `text` in the place of `game`, which stands in what was found, the first one after `after`.
export function instead(found: { readonly at: number; readonly text: string }, game: string, text: string, after = ''): KaspEdit {
    const from = found.text.indexOf(after) + after.length;
    return { at: found.at + found.text.indexOf(game, from), length: game.length, text };
}

