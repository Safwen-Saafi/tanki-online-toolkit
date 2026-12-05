// The injector's one join of its changes (src/patch_edits.ts, build-plan 34g): each patch's edits as a group, all or none; two
// groups wanting the same spot are both refused with a warning naming both. The source file is bundled here with esbuild (nothing
// written) and run in Node.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let joinEdits;

before(async () => {
    const built = await build({ entryPoints: [path.join(ROOT, 'src/patch_edits.ts')], bundle: true, format: 'esm', write: false });
    ({ joinEdits } = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`));
});

const join = (code, groups) => {
    const warnings = [];
    const result = joinEdits(code, groups, (line) => warnings.push(line));
    return { ...result, warnings };
};
const insert = (at, text) => ({ at, length: 0, text });
const change = (at, length, text) => ({ at, length, text });

test('edits of two groups go in at their places, the code between them kept', () => {
    const r = join('abcdefghij', [
        { label: 'one', edits: [change(2, 2, 'XY'), insert(9, '!')] },
        { label: 'two', edits: [insert(5, '+')] },
    ]);
    assert.equal(r.code, 'abXYe+fghi!j');
    assert.deepEqual(r.went, ['one', 'two']);
    assert.deepEqual(r.warnings, []);
});

test('an edit at the very start and at the very end of the code', () => {
    const r = join('middle', [{ label: 'ends', edits: [insert(0, '<'), insert(6, '>')] }]);
    assert.equal(r.code, '<middle>');
});

test('two groups changing overlapping text are both refused, and the warning names both', () => {
    const r = join('abcdefghij', [
        { label: 'first', edits: [change(2, 4, 'X')] },
        { label: 'kept', edits: [insert(8, '#')] },
        { label: 'second', edits: [change(4, 1, 'Y')] },
    ]);
    assert.equal(r.code, 'abcdefgh#ij');
    assert.deepEqual(r.went, ['kept']);
    assert.equal(r.warnings.length, 1);
    assert.match(r.warnings[0], /same spot.*first and second/);
});

test('two inserts at the same place are both refused', () => {
    const r = join('abc', [
        { label: 'a', edits: [insert(1, 'X')] },
        { label: 'b', edits: [insert(1, 'Y')] },
    ]);
    assert.equal(r.code, 'abc');
    assert.deepEqual(r.went, []);
    assert.match(r.warnings[0], /a and b/);
});

test('an insert right after another group\'s changed text is no clash', () => {
    const r = join('abcdef', [
        { label: 'a', edits: [change(1, 2, 'XY')] },
        { label: 'b', edits: [insert(3, '+')] },
    ]);
    assert.equal(r.code, 'aXY+def');
    assert.deepEqual(r.warnings, []);
});

test('a group that needs a refused one is refused too, and one that needs an absent one', () => {
    const r = join('abcdef', [
        { label: 'base', edits: [change(1, 2, 'X')] },
        { label: 'rival', edits: [insert(2, 'Y')] },
        { label: 'child', edits: [insert(5, 'C')], needs: ['base'] },
        { label: 'orphan', edits: [], needs: ['nowhere'] },
        { label: 'free', edits: [insert(6, '!')] },
    ]);
    assert.equal(r.code, 'abcdef!');
    assert.deepEqual(r.went, ['free']);
    assert.ok(r.warnings.some((line) => line.includes('child is skipped: it needs base')), r.warnings.join('\n'));
    assert.ok(r.warnings.some((line) => line.includes('orphan is skipped: it needs nowhere')), r.warnings.join('\n'));
});

test('a group whose own edits clash, or reach past the code, is refused alone', () => {
    const r = join('abcdef', [
        { label: 'broken', edits: [change(1, 3, 'X'), insert(2, 'Y')] },
        { label: 'outside', edits: [change(5, 4, 'Z')] },
        { label: 'fine', edits: [insert(0, '>')] },
    ]);
    assert.equal(r.code, '>abcdef');
    assert.deepEqual(r.went, ['fine']);
    assert.equal(r.warnings.filter((line) => line.includes('overlap each other')).length, 2);
});

test('a group with no edits goes in when nothing stops it, and no groups leave the code as it was', () => {
    assert.deepEqual(join('abc', [{ label: 'names-only', edits: [] }]).went, ['names-only']);
    const r = join('abc', []);
    assert.equal(r.code, 'abc');
    assert.deepEqual(r.went, []);
});
