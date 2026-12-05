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

// The TypeScript files tsc builds into extension/js (types.d.ts only holds types and builds nothing).
const sourceFiles = filesUnder(SRC).filter((file) => file.endsWith('.ts') && !file.endsWith('.d.ts'));
const manifestScripts = manifest.content_scripts.flatMap((entry) => entry.js ?? []);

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

test('every source file is a manifest script exactly once', () => {
    const problems = [];
    for (const file of sourceFiles) {
        const built = 'js/' + file.replace(/\.ts$/, '.js');
        const times = manifestScripts.filter((script) => script === built).length;
        if (times !== 1) problems.push(`src/${file} is in the manifest ${times} times as ${built}`);
    }
    assert.deepEqual(problems, [], problems.join('; '));
});

test('every manifest script is built from a source file', () => {
    const built = new Set(sourceFiles.map((file) => 'js/' + file.replace(/\.ts$/, '.js')));
    const leftover = manifestScripts.filter((script) => !built.has(script));
    assert.deepEqual(leftover, [], `the manifest names scripts no source file builds: ${leftover.join(', ')}`);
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
