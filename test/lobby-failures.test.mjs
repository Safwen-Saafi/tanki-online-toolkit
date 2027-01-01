// The lobby looks when something goes wrong (src/modules/lobby/lobby.ts), on the made-up page of lobby-page.mjs: a download that fails is
// asked for again, one error does not switch the look off until the page is loaded again and says what it was, and the hangar's big wall
// picture is not kept where nothing draws it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { card, holdClock, openLobby, until } from './lobby-page.mjs';

// this piece (or everything asked for) has come, or could not
const loaded = (page, piece) => until(() => Object.entries(page.lobby.state.asked).every(([name, how]) => how !== 'loading' || (piece ?? name) !== name));
const count = (list, name) => list.filter((one) => one === name).length;

// Until 2027-01-01 each piece was asked for once: a connection that dropped for a moment left the look without it until a reload.
for (const [look, piece, file] of [
    ['new-year-2027-day', 'day sky', 'newyear2027-day-sky.webp'],
    ['night-normal', 'hangar', 'object.3ds'],
    ['halloween', 'season', 'halloween2024-object.3ds'],
]) {
    test(`${look}: the ${piece} that could not be downloaded is asked for again`, async () => {
        const page = await openLobby(look, { timed: true, hangar: look === 'night-normal', fails: { [file]: 2 } });
        holdClock();
        const stand = () => [count(page.downloads, file), page.lobby.state.asked[piece]];
        await loaded(page, piece);
        assert.deepEqual(stand(), [1, 'failed']);
        page.run(1_500);
        assert.deepEqual(stand(), [1, 'failed'], 'not at once');
        page.run(700);
        await loaded(page, piece);
        assert.deepEqual(stand(), [2, 'failed'], 'after 2 seconds');
        page.run(5_200);
        await loaded(page, piece);
        assert.deepEqual(stand(), [3, 'ready'], 'and after 5 more');
    });
}

test('a file that never comes is asked for 6 times in about two minutes, then left out', async () => {
    const file = 'newyear2027-day-sky.webp';
    const page = await openLobby('new-year-2027-day', { timed: true, fails: { [file]: Infinity } });
    holdClock();
    for (let i = 0; i < 40; i++) {
        await loaded(page);
        page.run(5_000);
    }
    await loaded(page);
    assert.equal(count(page.downloads, file), 6);
    assert.ok(page.picture(page.load).ours > 0, 'the look without it');
});

// into a battle and back: a new lobby on a new graphics context, the old one's ticks stopped
async function battle(page) {
    globalThis.__kaspGraphics.made(card('BattleComponentStyle-canvasContainer').gl);
    page.run(2_000, { pictures: false });
    globalThis.__kaspGraphics.made(page.gl);
}

test('one error while drawing: the look stops, says why, and is back in the next lobby', async () => {
    const page = await openLobby('day-normal', { timed: true });
    holdClock();
    assert.ok(page.picture(page.load).ours > 0);
    assert.deepEqual(page.lobby.state.failures, []);
    page.seen.fail = true;
    page.picture();
    page.seen.fail = false;
    assert.deepEqual([page.lobby.state.passBroken, page.lobby.state.failures], [true, ['picture: the card gave up']]);
    page.run(5_000);
    assert.equal(page.picture().ours, 0, 'not again in the same lobby');
    await battle(page);
    assert.ok(page.picture().ours > 0, 'the next lobby has its look');
    // a second time: it stays off
    page.seen.fail = true;
    page.picture();
    page.seen.fail = false;
    assert.equal(page.lobby.state.failures.length, 2);
    await battle(page);
    assert.equal(page.picture().ours, 0);
});

test("one error in the lobby's own tick: the game's lobby goes on as it was, the next one has the look again", async () => {
    const page = await openLobby('day-normal', { timed: true });
    holdClock();
    assert.ok(page.picture(page.load).ours > 0);
    const { target } = page.system;
    page.system.target = null;
    page.picture();
    page.system.target = target;
    assert.equal(page.lobby.state.broken, true);
    assert.match(page.lobby.state.failures[0], /^frame: ./);
    assert.equal(page.picture().ours, 0);
    // the battle found while the old lobby still runs: the second try waits for the new one
    globalThis.__kaspGraphics.made(card('BattleComponentStyle-canvasContainer').gl);
    page.run(5_000);
    assert.equal(page.lobby.state.broken, true, 'the old lobby is still there');
    page.run(4_000, { pictures: false });
    globalThis.__kaspGraphics.made(page.gl);
    assert.ok(page.picture().ours > 0);
    assert.equal(page.lobby.state.broken, false);
});

// The hangar's wall (4096 x 4096, 67 MB unpacked, 85 MB on the graphics card) was kept by every look; only the puddles' mirror shows it.
const walls = (page) => page.bitmaps.filter((one) => one.name === 'gar1.webp' && !one.closed);
for (const look of ['day-normal', 'night-normal', 'halloween', 'christmas', 'day-foggy']) {
    test(`${look}: the big wall picture is not kept`, async () => {
        const page = await openLobby(look, { own: { gl: null }, hangar: true });
        await until(() => page.lobby.state.loading['hangar read'] > 0);
        await loaded(page);
        page.picture(page.load);
        for (let i = 0; i < 10; i++) page.picture();
        assert.deepEqual(walls(page), []);
        assert.equal(page.seen.sent.includes('gar1.webp'), false);
        assert.equal(page.lobby.state.passBroken, false);
    });
}
for (const look of ['day-rainy', 'night-rainy']) {
    test(`${look}: the puddles' mirror has the wall at half its size`, async () => {
        const page = await openLobby(look, { own: { gl: null }, hangar: true });
        await until(() => page.lobby.state.loading['hangar read'] > 0);
        await loaded(page);
        page.picture(page.load);
        page.picture();
        assert.deepEqual(walls(page).map((one) => one.width), [2048]);
        assert.ok(page.seen.sent.includes('gar1.webp'), 'the mirror shows it');
    });
}
