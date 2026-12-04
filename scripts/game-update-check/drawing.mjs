// Part 5 of the game update check: the game code that draws the game classes our code and styles use, known-good copy against
// the new bundle. Parts 1 to 4 only see our hooks and whether a class name still exists; the update of 2026-12-04 moved the
// description on three garage lists into a new box without renaming a class, and they said nothing broke. This part reads how
// each class is drawn, so such a move shows.
//
// How the game's code is read (Kotlin compiled to JavaScript, every short name new in each build):
//   - a style object is named once: Oq(X,"GarageCommonStyle",..); a nameless one has "" (its classes read "-prop" in the page);
//   - a class is a getter on it: Nq(X).p1pe=function(){var t=..;return this.f.dk(this,Lq("subMenu",1,..;
//   - the style is reached through an accessor: function nMn(){return null==a&&new X,a}, so the drawing code calls nMn().p1pe().
// Each such call is written back as its class name ("@GarageCommonStyle-subMenu"), the bundle is parsed, and every function that
// uses one of our classes is one piece, grouped by the set of our classes it uses. Pieces are compared with every short or
// mangled name turned into _, so a new build's renaming is not a change. Uses TypeScript's parser (a dev dependency of the repo).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { filesUnder } from './lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ts = createRequire(path.join(HERE, '..', '..', 'package.json'))('typescript');

// A named class ("GarageCommonStyle-subMenu", not a half-name our selectors match on, like "...Style-block-") and a nameless one
// as our styles write it ([class~="-scrollBarVisible"]).
const NAMED_CLASS = /\b([A-Z][A-Za-z0-9]*Style)-([A-Za-z0-9]+)(?![\w-])/g;
const NAMELESS_CLASS = /\[class~="-([A-Za-z0-9]+)"\]/g;
// How many changed lines of the game's code a group shows in the report, and how many places of ours.
const SHOWN_LINES = 12;
const SHOWN_USERS = 8;
const KEYWORDS = /^(function|return|var|null|if|else|true|false|this|new|typeof|void|for|while|do|switch|case|default|break|continue|in|instanceof)$/;

// Every game class our code and styles use, with where: Map of "GarageCommonStyle-subMenu" or "-scrollBarVisible" to
// [{ file, line }]. Read from the files each run, so no list is kept by hand.
export function ourDrawingClasses(root) {
    const files = [...filesUnder(path.join(root, 'src'), '.ts'), ...filesUnder(path.join(root, 'extension', 'styles'), '.css')];
    const users = new Map();
    for (const file of files) {
        const name = path.relative(root, file).split(path.sep).join('/');
        fs.readFileSync(file, 'utf8').split('\n').forEach((text, at) => {
            const keys = new Set();
            for (const m of text.matchAll(NAMED_CLASS)) keys.add(`${m[1]}-${m[2]}`);
            for (const m of text.matchAll(NAMELESS_CLASS)) keys.add(`-${m[1]}`);
            for (const key of keys) {
                if (!users.has(key)) users.set(key, []);
                users.get(key).push({ file: name, line: at + 1 });
            }
        });
    }
    return users;
}

// The bundle with every style getter call written as its class name in quotes, "@Style-prop" ("@-prop" for a nameless style).
function withClassNames(text) {
    // Short names are reused in other scopes of the bundle, so a style's real name is never overwritten by an empty one.
    const styleName = new Map();
    for (const m of text.matchAll(/[\w$]{1,3}\(([\w$]+),"(\w*Style|)"(?=[,)])/g)) {
        if (!styleName.has(m[1]) || (styleName.get(m[1]) === '' && m[2] !== '')) styleName.set(m[1], m[2]);
    }
    const getterProp = new Map();
    for (const m of text.matchAll(/[\w$]{1,3}\(([\w$]+)\)\.([\w$]+)=function\(\)\{var t=[\w$]+;return this\.[\w$]+\.dk\(this,[\w$]{1,3}\("(\w+)",1,/g)) {
        getterProp.set(`${m[1]}.${m[2]}`, m[3]);
    }
    const accessor = new Map();
    for (const m of text.matchAll(/function ([\w$]+)\(\)\{return null==[\w$]+&&new ([\w$]+),[\w$]+\}/g)) accessor.set(m[1], m[2]);
    // (?<![\w$]): a name may start with $, which \b does not see as part of a word.
    return text.replace(/(?<![\w$])([\w$]+)\(\)\.([\w$]+)\(\)/g, (call, get, getter) => {
        const style = accessor.get(get);
        const prop = style === undefined ? undefined : getterProp.get(`${style}.${getter}`);
        if (prop === undefined || !styleName.has(style)) return call;
        return `"@${styleName.get(style)}-${prop}"`;
    });
}

// A piece's code with the build's names taken out: strings stay (a long one is shortened), and outside them every name that is
// short, has a digit or is not a plain word becomes _.
function normalised(code) {
    return code
        .split(/("(?:[^"\\]|\\.)*")/)
        .map((part, at) => {
            if (at % 2 === 1) return part.startsWith('"@') || part.length <= 40 ? part : '"<text>"';
            return part.replace(/(?<![\w$])[A-Za-z_$][\w$]*/g, (word) => (KEYWORDS.test(word) || (word.length > 5 && !/[\d$_]/.test(word)) ? word : '_'));
        })
        .join('');
}

// Map of group (our classes in the piece, sorted, joined by a space) to its pieces' normalised code.
function drawingPieces(bundleText, ours) {
    const text = withClassNames(bundleText);
    const file = ts.createSourceFile('bundle.js', text, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
    const found = new Map();
    // Walked with a list, not by recursion: the game's long comma chains overflow the stack of a recursive walk.
    const todo = [[file, null]];
    while (todo.length > 0) {
        const [node, around] = todo.pop();
        const fn = ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) ? node : around;
        if (fn !== null && ts.isStringLiteral(node) && node.text.startsWith('@') && ours.has(node.text.slice(1))) {
            if (!found.has(fn)) found.set(fn, new Set());
            found.get(fn).add(node.text.slice(1));
        }
        ts.forEachChild(node, (child) => {
            todo.push([child, fn]);
        });
    }
    const groups = new Map();
    for (const [fn, classes] of found) {
        const key = [...classes].sort().join(' ');
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(normalised(text.slice(fn.getStart(file), fn.end)));
    }
    return groups;
}

// The lines one side has and the other has not (as many times as it has more of them), the code split after ; { and }.
function lineChanges(before, after) {
    const split = (pieces) => pieces.flatMap((code) => code.replace(/([;{}])/g, '$1\n').split('\n')).map((l) => l.trim()).filter(Boolean);
    const counts = new Map();
    for (const l of split(after)) counts.set(l, (counts.get(l) ?? 0) + 1);
    const gone = [];
    for (const l of split(before)) {
        if ((counts.get(l) ?? 0) > 0) counts.set(l, counts.get(l) - 1);
        else gone.push(`- ${l}`);
    }
    const added = [];
    for (const l of split(after)) {
        if ((counts.get(l) ?? 0) > 0) {
            added.push(`+ ${l}`);
            counts.set(l, counts.get(l) - 1);
        }
    }
    return [...gone, ...added];
}

// Part 5's result: { skipped } when there is no known-good copy, else { count (our classes), changed: [{ classes, before,
// after, lines, users }] } where before and after count the group's pieces and users are the places of ours that use its classes.
export function compareDrawing({ root, nowText, goodText }) {
    if (goodText === null) return { skipped: true, count: 0, changed: [] };
    const ours = ourDrawingClasses(root);
    const good = drawingPieces(goodText, ours);
    const now = drawingPieces(nowText, ours);
    const changed = [];
    for (const key of new Set([...good.keys(), ...now.keys()])) {
        const before = [...(good.get(key) ?? [])].sort();
        const after = [...(now.get(key) ?? [])].sort();
        if (before.length === after.length && before.every((code, at) => code === after[at])) continue;
        const classes = key.split(' ');
        const users = [];
        for (const name of classes) for (const user of ours.get(name) ?? []) if (!users.some((u) => u.file === user.file && u.line === user.line)) users.push(user);
        changed.push({ classes, before: before.length, after: after.length, lines: lineChanges(before, after), users });
    }
    changed.sort((a, b) => a.classes.join(' ').localeCompare(b.classes.join(' ')));
    return { skipped: false, count: ours.size, changed };
}

// Part 5 of the report as lines of plain text.
export function drawingReportLines(drawing) {
    if (drawing.skipped) return ['5. Drawing: needs a known-good copy to compare with, so it was skipped.'];
    const { count, changed } = drawing;
    const out = [`5. Drawing: the game code that draws the ${count} game classes our code and styles use, ${changed.length === 0 ? 'none changed.' : `${changed.length} piece${changed.length === 1 ? '' : 's'} CHANGED:`}`];
    for (const group of changed) {
        out.push(`   - ${group.classes.join(', ')} (${group.before} before, ${group.after} now)`);
        for (const user of group.users.slice(0, SHOWN_USERS)) out.push(`       used in ${user.file}:${user.line}`);
        if (group.users.length > SHOWN_USERS) out.push(`       and ${group.users.length - SHOWN_USERS} more places`);
        out.push('       the game code, before (-) and now (+):');
        for (const l of group.lines.slice(0, SHOWN_LINES)) out.push(`         ${l.length > 160 ? `${l.slice(0, 157)}...` : l}`);
        if (group.lines.length > SHOWN_LINES) out.push(`         and ${group.lines.length - SHOWN_LINES} more lines`);
    }
    if (changed.length > 0) out.push('   The game draws these screens differently now: look at each one in the game.');
    return out;
}
