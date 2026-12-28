// The zip check (zipProblems in scripts/package.mjs): every file the manifest names must be in the release zip and not empty, so a
// broken zip never reaches a release.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { staysHome, zipProblems } from '../scripts/package.mjs';
import { ROOT } from './page.mjs';

const MANIFEST = {
    content_scripts: [{ js: ['js/injector.js'], css: ['styles/look.css'] }],
    declarative_net_request: { rule_resources: [{ id: 'game_file', enabled: true, path: 'rules/game_file.json' }] },
    web_accessible_resources: [{ resources: ['data/skins.json', 'sounds/*'] }],
};

const GOOD = [
    { name: 'LICENSE', size: 4000 },
    { name: 'THIRD-PARTY.md', size: 6000 },
    { name: 'manifest.json', size: 900 },
    { name: 'js/injector.js', size: 120000 },
    { name: 'styles/look.css', size: 3000 },
    { name: 'rules/game_file.json', size: 400 },
    { name: 'data/skins.json', size: 4000 },
    { name: 'sounds/kill.mp3', size: 20000 },
];

const without = (name) => GOOD.filter((entry) => entry.name !== name);
const emptied = (name) => GOOD.map((entry) => (entry.name === name ? { ...entry, size: 0 } : entry));

test('a zip with every manifest file in it has no problem', () => {
    assert.deepEqual(zipProblems(MANIFEST, GOOD), []);
});

test('a missing or empty file the manifest names is named', () => {
    assert.deepEqual(zipProblems(MANIFEST, without('js/injector.js')), ['js/injector.js (a content script) is not in the zip']);
    assert.deepEqual(zipProblems(MANIFEST, emptied('styles/look.css')), ['styles/look.css (a content stylesheet) is empty in the zip']);
    assert.deepEqual(zipProblems(MANIFEST, without('data/skins.json')), ['data/skins.json (a resource) is not in the zip']);
    assert.deepEqual(zipProblems(MANIFEST, without('rules/game_file.json')), ['rules/game_file.json (a network rule set) is not in the zip']);
});

test('the licence and the list of other people\'s files are in every zip', () => {
    assert.deepEqual(zipProblems(MANIFEST, without('LICENSE')), ['LICENSE (a licence notice) is not in the zip']);
    assert.deepEqual(zipProblems(MANIFEST, emptied('THIRD-PARTY.md')), ['THIRD-PARTY.md (a licence notice) is empty in the zip']);
});

test('the source maps and Chrome\'s own folder stay out of the zip, everything else goes in', () => {
    for (const name of ['js/page.js.map', 'js/injector.js.map', '_metadata', '_metadata/generated_indexed_rulesets/_ruleset1']) {
        assert.ok(staysHome(name), `${name} would go into the zip`);
    }
    for (const name of ['js/page.js', 'sounds/map.ogg', 'battle_tab_copy/maps/31.webp', 'manifest.json']) {
        assert.ok(!staysHome(name), `${name} would be left out`);
    }
});

test('a resource folder needs a file of its own, not one in a folder inside it', () => {
    assert.deepEqual(zipProblems(MANIFEST, without('sounds/kill.mp3')), ['sounds/* (a resource folder) has no file in the zip']);
    const deeper = [...without('sounds/kill.mp3'), { name: 'sounds/old/kill.mp3', size: 20000 }];
    assert.deepEqual(zipProblems(MANIFEST, deeper), ['sounds/* (a resource folder) has no file in the zip']);
});

test('the real manifest finds everything in the real extension folder', () => {
    const extension = path.join(ROOT, 'extension');
    const entries = ['LICENSE', 'THIRD-PARTY.md'].map((name) => ({ name, size: fs.statSync(path.join(ROOT, name)).size }));
    const walk = (dir) => {
        for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, item.name);
            if (item.isDirectory()) walk(full);
            else entries.push({ name: path.relative(extension, full).split(path.sep).join('/'), size: fs.statSync(full).size });
        }
    };
    walk(extension);
    const manifest = JSON.parse(fs.readFileSync(path.join(extension, 'manifest.json'), 'utf8'));
    assert.deepEqual(zipProblems(manifest, entries), []);
});
