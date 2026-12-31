// Every change the injector makes to the game's code, on the real game file the update check last saved as good: each change is
// found by the shape of the game's code, and one that no longer finds it is skipped alone, quietly. This shows it at once.
// The game file is never committed, so on a fresh copy of the repo (and on GitHub's machines) this test is skipped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { hookName, knownGood, runInjector, sourceHooks, syntaxProblem } from '../scripts/game-update-check/lib.mjs';
import { INJECTOR, ROOT } from './page.mjs';

const saved = knownGood(path.join(ROOT, 'scripts', 'game-update-check', 'bundles'));
const skip = saved === null ? 'no saved game file: save one with the game update check (scripts/game-update-check/start.cmd)' : false;

test('every hook goes into the saved game file, with no error, and the code still parses', { skip }, async () => {
    const run = await runInjector(INJECTOR, fs.readFileSync(saved.file, 'utf8'), saved.name);
    assert.equal(run.failed, null, `the stand-in run went wrong: ${run.failed}`);
    const went = new Set(run.hooked.map(hookName));
    const missing = sourceHooks(path.join(ROOT, 'src', 'injector.ts')).filter((name) => !went.has(name));
    assert.deepEqual(missing, [], `hooks that did not go into ${saved.name}: ${missing.join(', ')}`);
    assert.deepEqual(run.errors, []);
    assert.equal(syntaxProblem(run.patchedCode), null);
    assert.equal(syntaxProblem(run.themedCode), null);
});

test("the update check knows every edit of the battle screen by its name, a full theme's too", () => {
    const source = path.join(ROOT, 'src', 'injector.ts');
    const known = sourceHooks(source);
    const written = [...fs.readFileSync(source, 'utf8').matchAll(/'(hud-[\w-]+)'/g)].map(([, name]) => name);
    assert.ok(written.length > 40 && written.includes('hud-theme-radar'));
    assert.deepEqual([...new Set(written)].filter((name) => !known.includes(name)), []);
});
