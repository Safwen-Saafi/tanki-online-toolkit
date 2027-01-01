// The lobby's first pictures (src/modules/lobby/lobby.ts): the game opens the lobby whether or not its hangar is loaded, and draws plain
// black until it is. Whatever the look: nothing of ours is drawn over the game's picture before the hangar is in the scene (a dark blue
// background on the 2027 looks until 2026-12-18, on all the others until 2026-12-23), our look is there in the very picture the hangar
// first shows in, and with a seasonal outside the game's own town stands outside the door until the season's can be drawn.
// The lobby runs in Node on the page of lobby-page.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOOKS, SEASONAL, card, forward, holdClock, isSquare, kaspLobbyPrograms, openLobby, point, settle, until } from './lobby-page.mjs';

test('every look of the list is tried here', () => assert.equal(LOOKS.length, 13));

for (const look of LOOKS) {
    test(`${look}: nothing of ours over the game's picture until the hangar is there, then the look at once`, async () => {
        const page = await openLobby(look);
        for (let i = 0; i < 5; i++) assert.equal(page.picture().ours, 0, `picture ${i + 1}, the hangar still loading`);
        // the game puts the hangar in after the lobby's tick and draws it in the same picture
        const first = page.picture(page.load);
        assert.ok(first.game.includes(isSquare(look) ? 'wall' : 'room0'), 'the game draws the hangar');
        assert.ok(first.ours > 0, 'the look is on that same picture');
        assert.equal(page.lobby.state.broken, false);
        assert.equal(page.lobby.state.passBroken, false);
    });
}

// The 2027 square is lit by the game's own light. The game puts it in after the lobby's tick, so until 2027-01-01 the picture it first
// showed in still had the light of a room at 23:00 (blue, low from the side), in the day look too, and the next one jumped to the right
// light (seen on every new lobby in the owner's recording). The tank's shadow is the look's: the numbers of the owner's two reports of
// 2027-01-01, its reach and softness times the game's own.
const SHADOWS = { 'new-year-2027': [4096, 1000, 3000, 1, 0.0066, 0.6, 21, 7, 8], 'new-year-2027-day': [4096, 1000, 3000, 0.9, 0.001, 0.2, 12, 7, 8] };
for (const look of LOOKS.filter(isSquare)) {
    test(`${look}: the first picture with the square has the same light as the next ones, the game's own, and the look's shadow`, async () => {
        const page = await openLobby(look);
        const own = { from: [0, 0, -1], strength: 1, shadow: SHADOWS[look] };
        assert.deepEqual(page.picture().light, own, 'the square still loading');
        assert.deepEqual(page.picture(page.load).light, own, 'the picture it first shows in');
        assert.deepEqual(page.picture().light, own, 'and the next');
    });
    test(`${look}: shown on the normal hangar (no square came), the look lights it itself`, async () => {
        const page = await openLobby(look);
        page.picture(page.loadRoom);
        assert.notDeepEqual(page.picture().light.from, [0, 0, -1]);
    });
}

// The day look's light is a step over the game's picture that leaves the tank and the drone out: until 2027-01-01 it greyed them too,
// and their real colours came back all at once when the battle search's lift was in. It finds them by the tank's plate and the drone's
// place, so both must reach it in the very first picture.
test('new-year-2027-day: the day light is told where the tank and the drone are, so it leaves them out', async () => {
    const page = await openLobby('new-year-2027-day', { drone: true });
    page.picture(page.load);
    assert.deepEqual(page.seen.told.get('uTank'), [0, 2, 25, 1], "the middle of the tank's plate and its top");
    const { x, y, z } = page.system.dronePlace;
    const [dx, dy, dz, wide] = page.seen.told.get('uDrone');
    assert.ok(Math.hypot(dx - x, dy - y, dz - z) < 1, "the drone's place");
    assert.equal(wide, 120);
    assert.equal(page.lobby.state.passBroken, false);
});

// The pass keeps its own copy of the game's settings, so it never has to ask the card, which waits for all the card's work. The copy
// is checked against the card now and then; until 2027-01-01 that was in every one of a new lobby's first 120 pictures (on the owner's
// PC: 2 ms each instead of 0.2, 0.3 s in all, one of 46 ms).
test('the card is asked for the settings in three pictures of the first lobby only, never in the first ones', async () => {
    const page = await openLobby('new-year-2027');
    page.picture(page.load);
    const first = page.seen.waits;
    for (let i = 0; i < 15; i++) page.picture();
    assert.equal(page.seen.waits, first, 'the first pictures wait for nothing');
    for (let i = 0; i < 300; i++) page.picture();
    assert.equal(page.seen.waits - first, 3);
});

for (const look of SEASONAL) {
    test(`${look}: the game's own town stands outside the door until the season's outside can be drawn`, async () => {
        const page = await openLobby(look, { season: false });
        assert.ok(page.picture(page.load).game.includes('bg0'), 'the season is still loading: the town, not black');
        assert.ok(page.picture().game.includes('Sky0'), 'and the sky');
    });
    test(`${look}: with the season read, the town is never drawn once our outside is ready`, async () => {
        const page = await openLobby(look, { done: false });
        await settle();
        assert.ok(page.lobby.state.loading['season read'] > 0, 'the season is read');
        const waiting = page.picture(page.load);
        assert.deepEqual([waiting.game.includes('bg0'), waiting.ours], [true, 0], 'the graphics card still busy: the game\'s own picture');
        page.seen.done = true;
        const ready = page.picture();
        assert.deepEqual([ready.game.includes('bg0'), ready.game.includes('Sky0')], [false, false], 'hidden before the game draws');
        assert.ok(ready.ours > 0, 'our outside in the same picture');
    });
    test(`${look}: the sky and the town stay in the hangar's model`, async () => {
        const { lobby } = await openLobby(look);
        assert.deepEqual(['Sky0', 'bg0', 'light0', 'transp1'].map(lobby.removesPart), [false, false, true, true]);
    });
}

// a slow PC: the game's first picture with its hangar takes longer than the lobby's 250 ms; our look was then left out of it, with the
// sky and town of Halloween and Christmas already hidden (a black outside, seen by a player until the next picture, 2026-12-24)
for (const look of LOOKS)
    test(`${look}: the look is in the hangar's first picture however long the game takes for it`, async () => {
        for (const took of [{ drawing: 2000 }, { adding: 2000 }, { adding: 2000, drawing: 2000 }]) {
            const page = await openLobby(look);
            page.picture();
            await settle();
            page.picture();
            assert.ok(page.picture(page.load, took).ours > 0, JSON.stringify(took));
            assert.ok(page.picture(undefined, took).ours > 0, 'the next one');
        }
    });

test('nothing of ours is drawn once the lobby is gone', async () => {
    const page = await openLobby('christmas');
    page.picture();
    await settle();
    assert.ok(page.picture(page.load, { drawing: 2000 }).ours > 0);
    forward(300);
    assert.equal(page.picture(undefined, { tick: false }).ours, 0);
});

// The first time a PC meets our programs Chrome builds them, for a second or more: on a small context of our own, while the loading
// screen is up. Until then nothing is asked of the game's context, so its own programs do not wait behind ours (2026-12-24).
test('our programs are built on our own context first, and the game gets them once they are done', async () => {
    const own = card();
    own.seen.done = false;
    const page = await openLobby('christmas', { own });
    page.picture();
    await settle();
    assert.equal(own.seen.linked, 15, 'on our own context: the 12 Christmas draws and the 3 that come later');
    const early = page.picture(page.load);
    assert.equal(page.seen.linked, 0, "none on the game's while they are built");
    assert.equal(early.ours, 0);
    assert.ok(early.game.includes('bg0'), "the game's own town stands until then, no black outside");
    own.seen.done = true;
    await settle();
    await settle();
    assert.equal(own.seen.lost, 1, 'our own context is thrown away');
    assert.equal(page.seen.linked, 12);
    assert.ok(page.picture().ours > 0, 'the look');
});

// Battle lag, 2026-12-26: a page opened straight into a battle had our lobby programs and our notes on nine calls on the battle's own
// context, and the lobby a battle was started from stayed in memory through it, held by us alone.
test("a battle's and the garage tank's context get nothing of ours, a lobby's does", async () => {
    await openLobby('christmas');
    for (const [screen, programs] of [['BattleComponentStyle-canvasContainer', 0], ['#tankPreviewCanvas', 0], ['MainMenu', 12]]) {
        const { gl, seen } = card(screen);
        const before = Reflect.ownKeys(gl).length;
        globalThis.__kaspGraphics.made(gl);
        assert.equal(seen.linked, programs, screen);
        assert.equal(Reflect.ownKeys(gl).length > before, programs > 0, `${screen}: our notes on its calls`);
    }
});

test('a battle lets the lobby go, and the next lobby has the look in its first picture', async () => {
    const page = await openLobby('christmas', { quick: true });
    page.picture();
    await settle();
    assert.ok(page.picture(page.load).ours > 0);
    globalThis.__kaspGraphics.made(card('BattleComponentStyle-canvasContainer').gl);
    assert.equal(page.lobby.state.bound, true, 'the lobby is still ticking');
    forward(2000);
    await settle();
    assert.deepEqual([page.lobby.state.bound, page.lobby.state.passParts, page.lobby.state.sirenPass], [false, 0, 'no pass']);
    assert.equal(globalThis.__kaspGraphics.gl, null);
    // the programs of the new lobby still being built when its first picture is drawn: waited for, as before
    page.seen.done = false;
    globalThis.__kaspGraphics.made(page.gl);
    const first = page.picture();
    assert.ok(first.ours > 0);
    assert.equal(first.game.includes('bg0'), false, "the game's town is not seen");
});

// Audit 2026-12-26, F-107: the wait for the lobby's end had no end of its own, so a later pause of a lobby that went on (another browser
// tab) made us forget it.
test('a battle that does not start leaves the lobby as it is, also after a pause', async () => {
    const page = await openLobby('christmas', { quick: true });
    page.picture();
    await settle();
    assert.ok(page.picture(page.load).ours > 0);
    const before = page.lobby.state.passParts;
    globalThis.__kaspGraphics.made(card('BattleComponentStyle-canvasContainer').gl);
    page.battleGone();
    await settle();
    forward(2000);
    await settle();
    assert.deepEqual([page.lobby.state.bound, page.lobby.state.passParts], [true, before]);
    assert.ok(page.picture().ours > 0);
    // the next battle that does start lets it go
    page.battleComes();
    globalThis.__kaspGraphics.made(card('BattleComponentStyle-canvasContainer').gl);
    forward(2000);
    await settle();
    assert.equal(page.lobby.state.bound, false);
});

test('our programs known to the browser already: the look is in the first picture, as before', async () => {
    const page = await openLobby('christmas', { own: card() });
    page.picture();
    await settle();
    await settle();
    assert.equal(page.seen.linked, 12);
    assert.ok(page.picture(page.load).ours > 0);
});

test('a build that never ends is given up after 30 seconds, and the game gets the programs the old way', async () => {
    const own = card();
    own.seen.done = false;
    const page = await openLobby('christmas', { own });
    page.picture();
    await settle();
    assert.equal(page.seen.linked, 0);
    forward(31_000);
    await settle();
    await settle();
    assert.equal(page.seen.linked, 12);
    assert.ok(page.picture(page.load).ours > 0);
});

test('no context of our own to be had: the programs go to the game as before', async () => {
    const page = await openLobby('christmas', { own: { gl: null } });
    page.picture();
    await settle();
    assert.equal(page.seen.linked, 12);
    assert.ok(page.picture(page.load).ours > 0);
});

test("the game's own wall and floor pictures are not sent to the card again when only their shapes are drawn", async () => {
    const page = await openLobby('day-normal', { hangar: true });
    page.picture();
    for (let i = 0; i < 10; i++) await settle();
    page.picture(page.load);
    page.picture();
    assert.ok(page.seen.sent.includes('bg1 1024.webp'), "the road's picture is sent, so the hangar was read and drawn with");
    assert.deepEqual(page.seen.sent.filter((name) => /^(gar1|flr1)/.test(name ?? '')), []);
});

// The game's own first programs wait on the card behind ours, so a look builds only what it draws (kaspLobbyPrograms). Two minutes of
// each look: a program missing from its list shows as late, one too many as never drawn. (The 2027 square's stand-in here has no lamps
// and windows, so its list, all of its own programs, is only counted.)
for (const look of LOOKS) {
    test(`${look}: exactly the programs it draws are built before its first picture`, async () => {
        const { first, soon } = kaspLobbyPrograms[look];
        const page = await openLobby(look, { own: { gl: null }, hangar: true });
        page.picture();
        const wanted = ['day-normal', 'day-sunny'].includes(look) || isSquare(look) ? [] : ['night pictures'];
        for (let i = 0; i < 60 && !(isSquare(look) || ['hangar read', ...wanted].every((step) => page.lobby.state.loading[step] > 0)); i++) await settle();
        await settle();
        assert.equal(page.seen.linked, first.length, 'built with the pass');
        page.picture(page.load);
        for (let i = 0; i < 600; i++) {
            forward(200);
            page.picture();
        }
        assert.equal(page.lobby.state.passBroken, false);
        const late = page.lobby.state.latePrograms;
        if (isSquare(look)) assert.deepEqual(late, []);
        else {
            // (the lightning may strike before the lobby has built it, as the made-up time runs faster than its timers)
            assert.deepEqual(late.filter((name) => !soon.includes(name)), [], 'none is missing from the list');
            assert.equal(page.seen.used.size - late.length, first.length, 'none on the list is never drawn');
        }
    });
}

test('the later programs come one at a time once the lobby has stood for a moment, and no picture waits for one', async () => {
    const page = await openLobby('night-rainy', { own: card(), quick: true });
    page.picture();
    const { first, soon } = kaspLobbyPrograms['night-rainy'];
    await until(() => page.seen.linked >= first.length);
    assert.equal(page.seen.linked, first.length);
    // the card slow with the first of them: the others wait their turn
    page.picture(page.load);
    page.seen.done = false;
    await until(() => page.seen.linked > first.length);
    await settle();
    assert.equal(page.seen.linked, first.length + 1);
    page.seen.done = true;
    await until(() => page.seen.linked >= first.length + soon.length);
    assert.equal(page.seen.linked, first.length + soon.length);
    assert.deepEqual(page.lobby.state.latePrograms, []);
    assert.ok(page.picture().ours > 0);
});

test('a program missing from its look\'s list is built when it is first drawn', async () => {
    const page = await openLobby('day-foggy', { own: card(), forgot: 'fogx' });
    page.picture();
    await until(() => page.seen.linked >= 3);
    await settle();
    assert.equal(page.seen.linked, 3);
    assert.ok(page.picture(page.load).ours > 0);
    assert.equal(page.lobby.state.passBroken, false);
    assert.deepEqual(page.lobby.state.latePrograms, ['fogx']);
});

// The camera in the lobby's first pictures, 200 a second: only the game's slow breathing (as its own code works it out, after our part of
// each tick) may move it. It ran to the mouse's side in the first 0.3 s, and jumped a little in the second picture (2026-12-24).
test('the camera stands at its place from the first picture on, wherever the mouse is', async () => {
    for (const at of [null, [1500, 800], [0, 0]]) {
        const page = await openLobby('christmas');
        holdClock();
        const { cam, wobble } = page.system;
        if (at !== null) page.mouse(...at);
        let time = 0;
        const pictures = (count) =>
            Array.from({ length: count }, (_, i) => {
                const dt = i === 0 ? 0.02 : 0.005;
                forward(dt * 1000);
                time += dt;
                page.picture(() => Object.assign(wobble, point(30 * Math.sin(0.3 * time), 30 * Math.sin(0.1 * time + 0.3), 30 * Math.sin(0.2 * time + 0.6))));
                return [cam.x + wobble.x, cam.y + wobble.y, cam.z + wobble.z];
            });
        const steps = (seen) => seen.slice(1).map((spot, i) => Math.hypot(...spot.map((v, k) => v - seen[i][k])));
        // the breathing goes at most 0.1 of the game's units in a picture
        assert.ok(Math.max(...steps(pictures(60))) < 0.3, `the mouse at ${at}`);
        // back from the garage or the shop (the same 3D), the mouse somewhere else meanwhile
        page.mouse(200, 700);
        forward(60_000);
        assert.ok(Math.max(...steps(pictures(60))) < 0.3, `back from the garage, the mouse at ${at} before`);
        // moved while the lobby stands, the camera still follows it softly
        const before = pictures(1)[0];
        page.mouse(1500, 100);
        const after = pictures(60);
        assert.ok(Math.max(...steps(after)) < 5 && Math.hypot(...after.at(-1).map((v, k) => v - before[k])) > 20, 'the camera follows the mouse');
    }
});

// The player goes from the lobby to another tab and comes back: the game ticks on about once a second while the tab is hidden, and the
// camera jumped to where it would have been by then (owner 2026-12-25). It goes on from the picture he left, and so does the drone.
const apart = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
// what the breathing alone moves the camera in one picture, at most, 200 pictures a second
const ONE_PICTURE = 0.1;
// away = the hidden ticks' steps, first = the step of the first picture back
const AWAY = {
    'under a second, no hidden tick': { away: [], first: 0.7 },
    '5 seconds': { away: Array(5).fill(1), first: 0.4 },
    'a minute': { away: Array(60).fill(1), first: 0.9 },
    '10 minutes, the last ones a minute apart': { away: [...Array(300).fill(1), ...Array(5).fill(60)], first: 40 },
};
for (const [name, { away, first }] of Object.entries(AWAY)) {
    test(`back from another tab (${name}): the camera and the drone go on from where they were`, async () => {
        const page = await openLobby('christmas', { drone: true });
        holdClock();
        for (let i = 0; i < 400; i++) page.gameTick(0.005);
        // the mouse goes up to the tabs, and the tab is changed before the camera has followed it
        page.mouse(1500, 5);
        let left = null;
        for (let i = 0; i < 5; i++) left = page.gameTick(0.005);
        page.tab(true);
        for (const step of away) page.gameTick(step);
        page.tab(false);
        let last = page.gameTick(first);
        assert.ok(apart(last.camera, left.camera) < ONE_PICTURE, `the camera moved ${apart(last.camera, left.camera)} in the first picture back`);
        assert.ok(apart(last.drone, left.drone) < 0.01, `the drone moved ${apart(last.drone, left.drone)}`);
        let [camera, drone] = [0, 0];
        for (let i = 0; i < 200; i++) {
            const next = page.gameTick(0.005);
            camera = Math.max(camera, apart(next.camera, last.camera));
            drone = Math.max(drone, apart(next.drone, last.drone));
            last = next;
        }
        // the mouse follow is the fastest: a twentieth of what is left of its way in a picture
        assert.ok(camera < 5 && drone < 5, `then ${camera} and ${drone} at most in a picture`);
        assert.ok(apart(last.camera, left.camera) > 1, 'the camera moves again');
        assert.ok(apart(last.drone, left.drone) > 1, 'the drone flies again');
        assert.equal(page.lobby.state.broken, false);
    });
}

test('to another tab while the camera glides for a search: the glide goes on after it', async () => {
    const page = await openLobby('christmas', { search: true });
    holdClock();
    for (let i = 0; i < 20; i++) page.gameTick(0.005);
    const rest = page.gameTick(0.005);
    page.searching(true);
    let left = null;
    for (let i = 0; i < 60; i++) left = page.gameTick(0.005);
    assert.ok(apart(left.camera, rest.camera) > 1, 'the glide is on its way');
    for (const away of [[], [1, 1, 1]]) {
        page.tab(true);
        for (const step of away) page.gameTick(step);
        page.tab(false);
        const jump = apart(page.gameTick(0.8).camera, left.camera);
        assert.ok(jump < ONE_PICTURE, `the camera moved ${jump} in the first picture back, ${away.length} hidden ticks`);
        left = page.gameTick(0.005);
    }
    let last = left;
    let most = 0;
    for (let i = 0; i < 1000; i++) {
        const next = page.gameTick(0.005);
        most = Math.max(most, apart(next.camera, last.camera));
        last = next;
    }
    assert.ok(apart(last.camera, left.camera) > 20 && most < 5, `the glide goes on, ${most} at most in a picture`);
});

test('a freeze of the page moves the camera no more than one long picture', async () => {
    const page = await openLobby('christmas');
    holdClock();
    for (let i = 0; i < 400; i++) page.gameTick(0.005);
    const before = page.gameTick(0.005);
    assert.ok(apart(page.gameTick(8).camera, before.camera) < 1.5);
});

test('a lobby that comes up while the player is on another tab: its look in the first picture he sees, the camera at the mouse', async () => {
    const page = await openLobby('christmas');
    holdClock();
    // from the battle to the other tab: no lobby yet
    page.tab(true);
    page.mouse(1500, 100);
    for (let i = 0; i < 5; i++) page.gameTick(1);
    page.load();
    page.gameTick(1);
    page.tab(false);
    assert.ok(page.picture().ours > 0);
    let last = page.gameTick(0.005);
    for (let i = 0; i < 60; i++) {
        const next = page.gameTick(0.005);
        assert.ok(apart(next.camera, last.camera) < 0.3);
        last = next;
    }
});

// The player accepts an invite, or the lobby is left, in the middle of the show of a new combo (audit F-95).
test('the equip of a show goes out once although the lobby is no longer drawn', async () => {
    const page = await openLobby('day-normal', { hangar: true });
    page.picture();
    await until(() => page.lobby.state.rings !== null);
    page.picture(page.load);
    holdClock();
    page.picture();
    let sent = 0;
    const equipped = page.lobby.equipShow(async () => {
        sent++;
        return { ok: true, garage: 'loaded', cooldownMs: 0, parts: [] };
    });
    page.picture();
    assert.equal(sent, 0, 'the show did not start: the equip went out at once');
    page.lobby.equipWindow(false);
    // no picture of the lobby from here on
    assert.equal((await equipped).ok, true);
    assert.equal(sent, 1);
    // back in the lobby long after: the rest of the show is not played, and nothing is sent again
    forward(10_000);
    page.picture();
    page.picture();
    assert.equal(sent, 1);
    assert.equal(page.lobby.state.broken, false);
});
