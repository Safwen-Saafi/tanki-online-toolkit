// Which heading of our settings tab is on screen (build-plan 35d, src/modules/screens/settings_headings.ts): the row lit on the left
// while the list scrolls.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const { outputFiles } = await esbuild.build({
    entryPoints: [fileURLToPath(new URL('../src/modules/screens/settings_headings.ts', import.meta.url))],
    bundle: true,
    format: 'esm',
    write: false,
});
const { headingAt } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);

// four headings in a list 1000 tall, seen 300 at a time: it scrolls to 700 at most
const TOPS = [20, 200, 500, 900];
const at = (scrollTop) => headingAt(TOPS, scrollTop, 300, 1000);

test('the heading on screen is the last one at or above the top of the view', () => {
    assert.equal(at(0), 0, 'above the first heading, the first one');
    assert.equal(at(199), 0);
    assert.equal(at(200), 1, 'exactly on a heading');
    assert.equal(at(499), 1);
    assert.equal(at(500), 2);
    assert.equal(at(650), 2);
});

test('half a pixel short of a heading still counts as on it', () => {
    assert.equal(at(199.5), 1);
    assert.equal(at(499.4), 2);
});

test('the end of the list is its last heading, which can never reach the top', () => {
    assert.equal(at(700), 3);
    assert.equal(at(699.5), 3);
});

test('a list with nothing to scroll shows its first heading, and one with no heading none', () => {
    assert.equal(headingAt([20, 100], 0, 300, 300), 0);
    assert.equal(headingAt([], 0, 300, 1000), -1);
});
