// Rules the type check cannot see: the manifest and the files it names, the versions, no `any` type, and the one list two files
// keep in step by hand. Files are only read here, nothing is run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXTENSION = path.join(ROOT, 'extension');
const SRC = path.join(ROOT, 'src');

const readJson = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
const manifest = readJson('extension/manifest.json');

// Every file under a folder, as paths relative to it with forward slashes.
function filesUnder(folder) {
    const found = [];
    const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else found.push(path.relative(folder, full).split(path.sep).join('/'));
        }
    };
    walk(folder);
    return found;
}

// The TypeScript files that go into the built scripts (types.d.ts only holds types and builds nothing).
const sourceFiles = filesUnder(SRC).filter((file) => file.endsWith('.ts') && !file.endsWith('.d.ts'));

test('every file the manifest names exists', () => {
    const missing = [];
    for (const entry of manifest.content_scripts) {
        for (const file of [...(entry.js ?? []), ...(entry.css ?? [])]) {
            if (!fs.existsSync(path.join(EXTENSION, file))) missing.push(file);
        }
    }
    for (const group of manifest.web_accessible_resources) {
        for (const resource of group.resources) {
            if (resource.endsWith('/*')) {
                const folder = path.join(EXTENSION, resource.slice(0, -2));
                const hasFile = fs.existsSync(folder) && fs.readdirSync(folder, { withFileTypes: true }).some((entry) => entry.isFile());
                if (!hasFile) missing.push(`${resource} (no file in the folder)`);
            } else if (!fs.existsSync(path.join(EXTENSION, resource))) {
                missing.push(resource);
            }
        }
    }
    assert.deepEqual(missing, [], `the manifest names files that are not in extension/: ${missing.join(', ')}`);
});

// scripts/build.mjs builds three scripts: the injector alone, then the page world's entry, and the extension world's entry.
const ENTRIES = { 'page.ts': 'js/page.js', 'content.ts': 'js/content.js' };

test('the manifest lists exactly the three built scripts, in their worlds', () => {
    const lists = manifest.content_scripts.map((entry) => ({ world: entry.world ?? 'ISOLATED', js: entry.js ?? [] }));
    assert.deepEqual(lists, [
        { world: 'MAIN', js: ['js/injector.js', 'js/page.js'] },
        { world: 'ISOLATED', js: ['js/content.js'] },
    ]);
});

// The import lines of an entry, as source paths: "import './modules/core/glide';" is "modules/core/glide.ts".
const importsOf = (entry) =>
    [...fs.readFileSync(path.join(SRC, entry), 'utf8').matchAll(/^import '\.\/([^']+)';/gm)].map((line) => `${line[1]}.ts`);

const BOTH_WORLDS = 'modules/core/box.ts';

// The files src/injector.ts imports by name (built into js/injector.js with it): "from './patch_edits'" is "patch_edits.ts".
const injectorImports = () =>
    [...fs.readFileSync(path.join(SRC, 'injector.ts'), 'utf8').matchAll(/^import [^;]* from '\.\/([^']+)';/gm)].map((line) => `${line[1]}.ts`);

test('every source file is imported by exactly one entry (core/box.ts by both)', () => {
    const imported = [...Object.keys(ENTRIES).flatMap(importsOf), ...injectorImports()];
    const own = new Set(['injector.ts', ...Object.keys(ENTRIES)]);
    const problems = [];
    for (const file of sourceFiles.filter((name) => !own.has(name))) {
        const times = imported.filter((name) => name === file).length;
        // core/box.ts is started by both entries on purpose: one copy of the feature box in each world (build-plan 34e)
        const wanted = file === BOTH_WORLDS ? 2 : 1;
        if (times !== wanted) problems.push(`src/${file} is imported ${times} times`);
    }
    assert.deepEqual(problems, [], problems.join('; '));
});

test('every import line of an entry names a source file that exists', () => {
    const missing = Object.keys(ENTRIES).flatMap((entry) => importsOf(entry).filter((file) => !sourceFiles.includes(file)).map((file) => `src/${entry} imports ${file}`));
    assert.deepEqual(missing, [], missing.join('; '));
});

// An import starts the imported file first, so a file importing one listed after it would start it early, and an import loop
// starts files out of their place. esbuild writes a "// src/..." line above each file in the built script, in start order.
test('each built script starts its files in the order of its entry', () => {
    for (const [entry, built] of Object.entries(ENTRIES)) {
        const text = fs.readFileSync(path.join(EXTENSION, built), 'utf8');
        const started = [...text.matchAll(/^ {2}\/\/ src\/(modules\/\S+\.ts)$/gm)].map((line) => line[1]);
        assert.deepEqual(started, importsOf(entry), `extension/${built} starts its files out of the order of src/${entry}`);
    }
});

test('the version is the same in the manifest, package.json and the lockfile', () => {
    const lock = readJson('package-lock.json');
    const versions = {
        'extension/manifest.json': manifest.version,
        'package.json': readJson('package.json').version,
        'package-lock.json': lock.version,
        'package-lock.json (packages[""])': lock.packages[''].version,
    };
    const differ = Object.entries(versions).filter(([, version]) => version !== manifest.version);
    assert.deepEqual(differ, [], `versions differ: ${Object.entries(versions).map(([file, version]) => `${file} ${version}`).join(', ')}`);
});

test('no any type in src', () => {
    const found = [];
    for (const file of filesUnder(SRC).filter((name) => name.endsWith('.ts'))) {
        const source = ts.createSourceFile(file, fs.readFileSync(path.join(SRC, file), 'utf8'), ts.ScriptTarget.Latest, true);
        const visit = (node) => {
            if (node.kind === ts.SyntaxKind.AnyKeyword) found.push(`src/${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`);
            ts.forEachChild(node, visit);
        };
        visit(source);
    }
    assert.deepEqual(found, [], `any is used at ${found.join(', ')}`);
});

// A file in a feature box (core/box.ts, build-plan 34f) makes its timers, frames, observers and window or document listeners
// through the box, so they are undone when it goes off, and listens only through it: box.listen (window, document, anything kept)
// and box.onElement (its own elements).
const RAW_TIMERS = new Set(['setTimeout', 'setInterval', 'requestAnimationFrame']);
test('a boxed file makes no timer, frame, observer or listener outside its box', () => {
    const found = [];
    for (const file of sourceFiles.filter((name) => name !== BOTH_WORLDS)) {
        const source = ts.createSourceFile(file, fs.readFileSync(path.join(SRC, file), 'utf8'), ts.ScriptTarget.Latest, true);
        let boxed = false;
        const raw = [];
        const note = (node, what) => raw.push(`src/${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${what}`);
        const visit = (node) => {
            if (ts.isCallExpression(node)) {
                const callee = node.expression;
                if (ts.isIdentifier(callee)) {
                    if (callee.text === 'startBox') boxed = true;
                    if (RAW_TIMERS.has(callee.text)) note(node, callee.text);
                    // a bare call, with no window. in front, is the window's own listener
                    if (callee.text === 'addEventListener' || callee.text === 'removeEventListener') note(node, callee.text);
                } else if (ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression)) {
                    const owner = callee.expression.text;
                    const name = callee.name.text;
                    if (owner === 'window' && RAW_TIMERS.has(name)) note(node, `window.${name}`);
                }
                if (ts.isPropertyAccessExpression(callee) && (callee.name.text === 'addEventListener' || callee.name.text === 'removeEventListener')) {
                    note(node, callee.name.text);
                }
            }
            if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'MutationObserver') note(node, 'new MutationObserver');
            ts.forEachChild(node, visit);
        };
        visit(source);
        if (boxed) found.push(...raw);
    }
    assert.deepEqual(found, [], `made outside the box: ${found.join(', ')}`);
});

// The extension's world shares a helper by import: the file that makes it exports it, its users import it. Nothing of ours hangs
// on that world's window (the page's world's window.__kasp... names are another matter).
test('no extension-world helper on window in src', () => {
    const found = [];
    for (const file of filesUnder(SRC).filter((name) => name.endsWith('.ts'))) {
        fs.readFileSync(path.join(SRC, file), 'utf8').split('\n').forEach((line, index) => {
            if (/window\.kasp[A-Z]/.test(line)) found.push(`src/${file}:${index + 1}`);
        });
    }
    assert.deepEqual(found, [], `window.kasp... is used at ${found.join(', ')}; export the helper and import it instead`);
});

// A type lives in the file that owns it; src/types.d.ts keeps only what has to be shared: what the injector (built alone) names, what
// Window names, what files of both worlds name, and the types those use.
test('every type in types.d.ts is shared', () => {
    const idsIn = (file, text) => {
        const ids = new Set();
        const visit = (node) => {
            if (ts.isIdentifier(node)) ids.add(node.text);
            ts.forEachChild(node, visit);
        };
        visit(ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true));
        return ids;
    };
    const declared = ts.createSourceFile('types.d.ts', fs.readFileSync(path.join(SRC, 'types.d.ts'), 'utf8'), ts.ScriptTarget.Latest, true);
    const types = new Map(declared.statements.filter((s) => s.name !== undefined).map((s) => [s.name.text, s]));
    const named = (files) => {
        const ids = new Set();
        for (const file of files) for (const id of idsIn(file, fs.readFileSync(path.join(SRC, file), 'utf8'))) ids.add(id);
        return ids;
    };
    const injector = named(['injector.ts']);
    const page = named(importsOf('page.ts'));
    const content = named(importsOf('content.ts'));
    const kept = new Set([...types.keys()].filter((name) => name === 'Window' || injector.has(name) || (page.has(name) && content.has(name))));
    for (let grew = true; grew; ) {
        grew = false;
        for (const name of kept) {
            for (const id of idsIn(name, types.get(name).getText())) {
                if (types.has(id) && !kept.has(id)) {
                    kept.add(id);
                    grew = true;
                }
            }
        }
    }
    const notShared = [...types.keys()].filter((name) => !kept.has(name));
    assert.deepEqual(notShared, [], `only one world uses ${notShared.join(', ')}; move each to the file that owns it`);
});

// The page's world shares by import too. Its window keeps only what the injector (built apart, it cannot import) or the game's code
// it patches reaches, so a name there must be one src/injector.ts uses as well, or the owner's console tool below.
test('the page world keeps on window only what the injector or the console reaches', () => {
    const CONSOLE = new Set(['__kaspSearchSound', '__kaspStatus']);
    const injector = new Set(fs.readFileSync(path.join(SRC, 'injector.ts'), 'utf8').match(/__kasp[A-Z]\w*/g));
    const found = [];
    for (const file of filesUnder(path.join(SRC, 'modules')).filter((name) => name.endsWith('.ts'))) {
        fs.readFileSync(path.join(SRC, 'modules', file), 'utf8').split('\n').forEach((line, index) => {
            for (const [, name] of line.matchAll(/window\.(__kasp[A-Z]\w*)/g)) {
                if (!injector.has(name) && !CONSOLE.has(name)) found.push(`${name} at src/modules/${file}:${index + 1}`);
            }
        });
    }
    assert.deepEqual(found, [], `on window but not reached by the injector: ${found.join(', ')}; export it and import it instead`);
});

// injector.ts (the page's world) and switches.ts (the extension's world) cannot share code, so each keeps the list of switches
// that are off by default, and both say to change them together.
test('the off-by-default switches are the same list in injector.ts and switches.ts', () => {
    const listIn = (file) => {
        const text = fs.readFileSync(path.join(SRC, file), 'utf8');
        const match = /const OFF_BY_DEFAULT\b[^=]*=\s*new Set\(\[([^\]]*)\]\)/.exec(text);
        assert.ok(match !== null, `src/${file} has no OFF_BY_DEFAULT list this test can read`);
        return [...match[1].matchAll(/'([^']+)'/g)].map((key) => key[1]).sort();
    };
    assert.deepEqual(listIn('injector.ts'), listIn('modules/core/switches.ts'));
});
