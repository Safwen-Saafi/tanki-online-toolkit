// The 3D containers' ring (src/container_kinds.ts, build-plan 47b): the order the four come in, and the next
// one at a notch of the wheel. The file is plain data and sums, so its types are stripped and it runs as it is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './page.mjs';

const { CONTAINER_KINDS, kindBeside, nearFirst } = await import(pathToFileURL(path.join(ROOT, 'src', 'container_kinds.ts')).href);

test('the picked container comes first, then its two neighbours, the one across last', () => {
    assert.deepEqual(nearFirst('common'), ['common', 'rare', 'legendary', 'epic']);
    assert.equal(nearFirst('legendary')[0], 'legendary');
    assert.equal(nearFirst('legendary')[3], 'rare');
    for (const kind of CONTAINER_KINDS) assert.equal(new Set(nearFirst(kind)).size, 4);
});

test('one wheel notch goes to the next or previous kind, round both ends', () => {
    assert.deepEqual(CONTAINER_KINDS.map((kind) => kindBeside(kind, 1)), ['rare', 'epic', 'legendary', 'common']);
    assert.deepEqual(CONTAINER_KINDS.map((kind) => kindBeside(kind, -1)), ['legendary', 'common', 'rare', 'epic']);
});
