// The 3D containers' ring (src/container_kinds.ts, build-plan 47b): the order the four come in, and the next
// one at a notch of the wheel. The file is plain data and sums, so its types are stripped and it runs as it is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './page.mjs';

const { CONTAINER_KINDS, colouredKey, colouredKeys, kindBeside, nearFirst } = await import(pathToFileURL(path.join(ROOT, 'src', 'container_kinds.ts')).href);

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

test('a grey key picture gets its own kind\'s coloured one, whatever the order in the game\'s code', () => {
    const files = colouredKeys('1:t.exports=i.p+"static/images/rare_key_active.a1.png",2:t.exports=i.p+"static/images/rare_key_inactive.b2.png",3:t.exports=i.p+"static/images/standard_key_active.c3.png"');
    assert.deepEqual(files, ['static/images/rare_key_active.a1.png', 'static/images/standard_key_active.c3.png']);
    assert.equal(colouredKey('https://game.example/play/static/images/standard_key_inactive.d4.png', files), 'https://game.example/play/static/images/standard_key_active.c3.png');
    assert.equal(colouredKey('https://game.example/play/static/images/rare_key_inactive.b2.png', files), 'https://game.example/play/static/images/rare_key_active.a1.png');
    // already coloured, not known, or no key at all: the game's own picture stays
    for (const other of ['static/images/rare_key_active.a1.png', 'static/images/epic_key_inactive.e5.png', 'static/images/common.png']) assert.equal(colouredKey(other, files), null);
});
