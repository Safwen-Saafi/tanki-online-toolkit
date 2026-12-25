// Which of the 3D Containers screen's frames are drawn with the light containers (src/containers_3d_pace.ts, build-plan 50). The file is
// plain sums, so its types are stripped and it runs as it is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './page.mjs';

const { buildPace } = await import(pathToFileURL(path.join(ROOT, 'src', 'containers_3d_pace.ts')).href);

// the times (ms) of the frames drawn of a screen with this many a second. shake: how uneven the browser's times are (ms)
function drawn(screen, seconds, moving, { shake = 0, pace = buildPace(), from = 0 } = {}) {
    const times = Array.from({ length: Math.round(screen * seconds) }, (_, i) => from + (i * 1000) / screen + shake * Math.sin(i * 12.9898));
    return times.filter((time) => pace(time, moving));
}
const gaps = (times) => times.slice(1).map((time, i) => time - times[i]);

test('120 a second while something moves, or all the screen has, and 30 at rest, also with uneven frame times', () => {
    for (const screen of [60, 75, 120, 144, 165, 180, 240]) {
        for (const shake of [0, 0.3]) {
            for (const [moving, wanted] of [[true, Math.min(screen, 120)], [false, 30]]) {
                const count = drawn(screen, 10, moving, { shake }).length / 10;
                // of a screen just over 120, a little too early counts as in time: 124 at 165 Hz
                assert.ok(Math.abs(count - wanted) <= (moving ? 4 : 0.5), `${screen} Hz, moving ${moving}, shaking ${shake} ms: ${count} a second`);
            }
        }
    }
});

test('a screen that is not exactly 120 loses no frame, and a slower one is drawn at every frame', () => {
    for (const screen of [119.88, 120, 120.04, 59.94, 60, 50]) assert.equal(drawn(screen, 60, true, { shake: 0.2 }).length, Math.round(screen * 60), `${screen} Hz`);
    assert.ok(drawn(20, 10, false).length === 200, 'also at rest, on a PC that manages 20');
});

test('no gap is longer than one frame of the screen too much', () => {
    for (const screen of [144, 165, 180]) assert.ok(Math.max(...gaps(drawn(screen, 5, true))) <= 1000 / 120 + 1000 / screen + 0.01, `${screen} Hz`);
});

test('from rest to moving the first frame comes in time, and after a pause it does not hurry to catch up', () => {
    const pace = buildPace();
    const rest = drawn(180, 0.98, false, { pace }); // the last one drawn 13 ms ago
    const moving = drawn(180, 1, true, { pace, from: 980 });
    assert.ok(moving[0] - rest.at(-1) <= 1000 / 120 + 1000 / 180 + 0.01, `${moving[0] - rest.at(-1)} ms`);
    // the page stood still for 2 s
    const after = drawn(180, 0.5, true, { pace, from: 4000 });
    assert.equal(after[0], 4000);
    assert.ok(after.filter((time) => time < 4100).length <= 13, `${after.filter((time) => time < 4100).length} in the first tenth of a second`);
});
