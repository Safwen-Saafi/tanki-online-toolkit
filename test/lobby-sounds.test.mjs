// The lobby looks' sounds and lightning (src/modules/lobby/lobby.ts), on the made-up page of lobby-page.mjs with a silent sound and a
// clock that only the test moves: one thunder at a time, no strike in the player's face when the lobby comes back, everything silent
// once the lobby is left, and no second copy of a recording in memory.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holdClock, openLobby, until } from './lobby-page.mjs';

// the lobby of this look, drawn and clicked once, its sounds read
async function heard(look) {
    const page = await openLobby(look, { sounds: true, timed: true, hangar: true });
    holdClock();
    page.picture(page.load);
    page.click();
    const rain = look.endsWith('rainy');
    await until(() => page.lobby.state.sounds === 'ready' && (!rain || (page.lobby.state.rainHiss !== null && page.lobby.state.thunder === 'ready')));
    assert.equal(page.lobby.state.sounds, 'ready');
    return page;
}
const loops = (page) => page.audio.played.filter((one) => one.node.loop);
const thunders = (page) => page.audio.played.filter((one) => !one.node.loop);

test('day-rainy: ten minutes of lightning, and never two thunders at a time', async () => {
    const page = await heard('day-rainy');
    page.run(600_000);
    const all = thunders(page);
    // a whole minute of one of the three, a flash about every 20 seconds: about 17 in ten minutes
    assert.ok(all.length >= 10, `${all.length} thunders`);
    assert.ok(all.length >= page.lobby.state.strikes - 1, 'each flash has its thunder (the last one may still be on its way)');
    all.slice(1).forEach((one, i) => assert.ok(one.start - all[i].end > 3500, `thunder ${i + 2} starts ${one.start - all[i].end} ms after the one before`));
});

// Until 2027-01-01 the near thunder always started after its crack (at 0.5 s of its file), and asked for more than the file has.
test('night-rainy: the near thunder is the rumble alone once, and the next time from its crack on', async () => {
    const page = await heard('night-rainy');
    for (let i = 0; i < 200 && thunders(page).length < 12; i++) page.run(10_000);
    const near = thunders(page).slice(0, 12).filter((_, i) => i % 3 === 2);
    assert.deepEqual(near.map((one) => one.from), [3.2, 0.4, 3.2, 0.4], 'every third one, by turns');
    for (const { node, from, seconds } of near) assert.ok(from + seconds <= node.buffer.duration, `${from} s and ${seconds} more of ${node.buffer.duration}`);
    assert.equal(page.downloads.filter((file) => file === 'thunder-loud.ogg').length, 1, 'read once for both');
    assert.equal(new Set(near.map(({ node }) => node.buffer)).size, 1);
});

test('day-rainy: back in the lobby after a while, no lightning in the first 4 seconds', async () => {
    const page = await heard('day-rainy');
    for (let i = 0; i < 20; i++) {
        page.run(5_000 + i * 1700);
        page.run(60_000, { pictures: false });
        const before = page.lobby.state.strikes;
        page.run(3_600);
        assert.equal(page.lobby.state.strikes, before, `time ${i + 1}`);
    }
});

for (const look of ['day-normal', 'night-normal', 'day-rainy', 'day-snowy', 'christmas'])
    test(`${look}: the lobby left, every sound goes silent and then sleeps; back, it plays again`, async () => {
        const page = await heard(look);
        const levels = () => [...Object.values(page.lobby.state.soundLevels), ...(page.lobby.state.rainHiss === null ? [] : [page.lobby.state.rainHiss])];
        page.run(1_000);
        assert.ok(levels().length > 0 && levels().every((level) => level > 0), 'all heard');
        const started = loops(page).length;
        page.run(3_000, { pictures: false });
        assert.ok(levels().every((level) => level === 0), 'all silent');
        assert.equal(page.audio.suspended, 0, 'still fading');
        page.run(5_000, { pictures: false });
        assert.ok(page.audio.suspended > 0, 'asleep');
        page.run(2_000);
        assert.ok(levels().every((level) => level > 0), 'all heard again');
        assert.equal(loops(page).length, started, 'the same loops, woken, not started again');
    });

test('day-rainy: the lobby left in the middle of a thunder, it stops; back, the thunder comes again', async () => {
    const page = await heard('day-rainy');
    for (let i = 0; i < 2000 && !thunders(page).some((one) => one.end - performance.now() > 20_000); i++) page.run(200);
    page.run(5_000, { pictures: false });
    const now = performance.now();
    assert.ok(thunders(page).length > 0);
    assert.deepEqual(thunders(page).filter((one) => one.end > now), [], 'no thunder goes on');
    page.run(120_000);
    assert.ok(thunders(page).some((one) => one.start > now));
});

// Until 2027-01-01 a loop was made in a second list as big as the recording (Day: 77 MB for the city alone, twice that while it was
// made), and the long recordings were 3 minutes long.
for (const [look, names] of Object.entries({ 'day-normal': ['city'], 'night-normal': ['night'], 'day-rainy': ['roof'], christmas: ['fire', 'wind', 'snowfall'] })) {
    test(`${look}: its sounds loop in the recordings themselves, none longer than about a minute`, async () => {
        const page = await heard(look);
        assert.deepEqual(names.filter((name) => !(name in page.lobby.state.soundLevels)), [], 'its loops play');
        const rain = look === 'day-rainy' ? 1 : 0;
        assert.equal(page.audio.made, rain, "only the rain's own sound is made in the page");
        // (the rain's own sound loops whole)
        const cut = loops(page).filter(({ node }) => node.loopEnd > 0);
        assert.equal(cut.length, loops(page).length - rain);
        for (const { node } of cut) {
            const length = node.buffer.duration;
            assert.ok(length < 65, `${length} s`);
            assert.ok(node.loopEnd > node.loopStart && Math.abs(length - 1.5 - node.loopEnd) < 0.02, `its last 1.5 s are faded into its start (${node.loopStart} to ${node.loopEnd} of ${length})`);
        }
    });
}
