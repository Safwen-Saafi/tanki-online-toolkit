// The combo chat code (src/modules/garage/combo_code.ts, build-plan 31d2, audit F-74): the one format two players' copies of the
// extension share, so a code posted in chat by one version must decode in every later one. The source file is bundled here with
// esbuild (nothing written) and run in Node, which has the same crypto.subtle and TextEncoder as the page.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let encode;
let decode;
let LINE;
let CODE_VERSION;

// 14 example ids in the code's order (turret, hull, grenade, drone, paint, the two augments, the two skins, the shot colour, then the
// four protections), some slots empty. Not real items: the code only carries digits.
const IDS = ['740012', '740105', '', '911001', '520000017', '1300456', '', '880001', '', '880002', '6100001', '', '6100003', ''];
// The code version 1 made for IDS on 2026-12-05. Kept as it is: if this test fails, codes already posted in chat no longer decode.
const PINNED = '4f3n7kk5qqfggfcgm9tgkt6ffzkrwqjqsqp738hgzjpwggrqn62ns76s6mw';

before(async () => {
    const built = await build({ entryPoints: [path.join(ROOT, 'src/modules/garage/combo_code.ts')], bundle: true, format: 'esm', write: false });
    const code = built.outputFiles[0].text;
    ({ encode, decode, LINE, CODE_VERSION } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`));
});

test('a code posted on 2026-12-05 still decodes to the same ids, and the same ids still give that code', async () => {
    assert.equal(CODE_VERSION, 1);
    assert.deepEqual(await decode(PINNED), IDS);
    assert.equal(await encode(IDS), PINNED);
});

test('a full loadout and an empty one come back whole', async () => {
    const full = ['1', '22', '333', '4444', '55555', '666666', '7777777', '88888888', '999999999', '10', '20', '30', '40', '12345678901234567890'];
    assert.deepEqual(await decode(await encode(full)), full);
    const empty = Array(14).fill('');
    assert.deepEqual(await decode(await encode(empty)), empty);
});

test('a code the chat turned into capitals still decodes', async () => {
    assert.deepEqual(await decode(PINNED.toUpperCase()), IDS);
});

test('a changed, cut, starred or too long code gives nothing', async () => {
    // one letter of the ids changed
    const changed = (PINNED[3] === 'b' ? 'c' : 'b');
    assert.equal(await decode(PINNED.slice(0, 3) + changed + PINNED.slice(4)), null);
    // one check letter changed
    const last = PINNED.at(-1) === 'b' ? 'c' : 'b';
    assert.equal(await decode(PINNED.slice(0, -1) + last), null);
    // cut short, starred by the chat's filter, a letter the code never uses, too short, too long
    assert.equal(await decode(PINNED.slice(0, -1)), null);
    assert.equal(await decode(PINNED.slice(0, 10) + '***' + PINNED.slice(13)), null);
    assert.equal(await decode(PINNED.slice(0, 10) + 'a' + PINNED.slice(11)), null);
    assert.equal(await decode('bcdf'), null);
    assert.equal(await decode('b'.repeat(251)), null);
});

test('the chat line is found with its version and code, whatever the names', () => {
    const found = LINE.exec(`[Friend] TOTK1 Hammer Mk7 + Hopper: ${PINNED}`);
    assert.ok(found);
    assert.equal(found[1], '1');
    assert.equal(found[2], PINNED);
    assert.equal(LINE.exec('TOTK1 no code here'), null);
});
