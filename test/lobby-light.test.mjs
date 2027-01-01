// The light version of the lobby's looks for slow PCs (53, point 7; the switch kasp_lobbylight): the same look with what costs the
// graphics card the most made smaller. Off unless the player turns it on, and then every look is exactly the full one.
// The lobby runs in Node on the page of lobby-page.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOOKS, forward, isSquare, kaspLightPrograms, kaspLightShadow, kaspLobbyPrograms, openLobby, settle } from './lobby-page.mjs';

const RAINY = ['day-rainy', 'night-rainy'];
const FOGGY = ['day-foggy', 'night-foggy', 'day-snowy'];
// the looks with the painted sunlight taken out of the wall and floor pictures
const CLEANED = LOOKS.filter((look) => !isSquare(look) && !['day-normal', 'day-sunny'].includes(look));
const texts = (page) => [...page.seen.used].map((program) => program.text);
const fogs = (page) => texts(page).filter((text) => text.includes('uFlAmt'));
const grounds = (page) => texts(page).filter((text) => text.includes('uSpark,uSize'));
const fullFog = (text) => text.includes('/10.;');
const fullGround = (text) => text.includes('i<6;');
// the look drawn for two minutes, its hangar and its made pictures there; asked = the numbers each made picture was asked with
async function drawn(look, { pictures = 600, ...options } = {}) {
    const asked = [];
    globalThis.Worker = class {
        postMessage({ kind, args }) {
            asked.push([kind, args.at(-1)]);
            queueMicrotask(() => this.onmessage({ data: { made: null } }));
        }
        terminate() {}
    };
    const page = await openLobby(look, { own: { gl: null }, hangar: true, ...options });
    page.picture();
    const wanted = isSquare(look) ? [] : ['hangar read', ...(CLEANED.includes(look) ? ['night pictures'] : [])];
    for (let i = 0; i < 60 && !wanted.every((step) => page.lobby.state.loading[step] > 0); i++) await settle();
    await settle();
    const built = page.seen.linked;
    const { shadow } = page.picture(page.load).light;
    for (let i = 0; i < pictures; i++) {
        forward(200);
        page.picture();
    }
    delete globalThis.Worker;
    assert.deepEqual([page.lobby.state.broken, page.lobby.state.passBroken], [false, false]);
    return { page, built, asked, shadow };
}

for (const look of LOOKS) {
    test(`${look}: the switch off, the full look`, async () => {
        const { page, built, asked, shadow } = await drawn(look, { pictures: 5 });
        assert.equal(page.lobby.state.light, false);
        assert.equal(built, kaspLobbyPrograms[look].first.length);
        assert.ok(fogs(page).every(fullFog) && grounds(page).every(fullGround));
        assert.deepEqual([fogs(page).length, grounds(page).length], [FOGGY.includes(look) ? 1 : 0, isSquare(look) ? 1 : 0]);
        assert.ok(asked.every(([, numbers]) => numbers.smaller === undefined), 'the full-size pictures');
        assert.deepEqual([shadow[0], page.game.shadowsOn], [4096, true]);
    });

    test(`${look}: the switch on, its own programs only, none missing and none never drawn`, async () => {
        const { page, built } = await drawn(look, { light: true });
        assert.equal(page.lobby.state.light, true);
        const { first, soon } = kaspLightPrograms(kaspLobbyPrograms[look]);
        assert.equal(built, first.length, 'built with the pass');
        // (the square's lamps and windows are not in the stand-in, and the lightning may strike before it is built)
        const late = page.lobby.state.latePrograms;
        assert.deepEqual(late.filter((name) => !soon.includes(name)), [], 'none is missing from the list');
        if (!isSquare(look)) assert.equal(page.seen.used.size - late.length, built, 'none on the list is never drawn');
        assert.ok(!fogs(page).some(fullFog) && !grounds(page).some(fullGround), 'never the dear ones');
        assert.deepEqual([fogs(page).length, texts(page).filter((text) => text.includes('uHalf')).length, grounds(page).length], FOGGY.includes(look) ? [1, 1, 0] : [0, 0, isSquare(look) ? 1 : 0]);
    });

    test(`${look}: the switch on, a smaller tank shadow, and smaller made pictures`, async () => {
        const { page, asked, shadow } = await drawn(look, { light: true, pictures: 5 });
        if (look === 'day-foggy') assert.equal(page.game.shadowsOn, false, 'it shows none, so none is drawn');
        else {
            assert.equal(page.game.shadowsOn, true);
            assert.ok([1024, 2048].includes(shadow[0]), `${shadow[0]}`);
            // what one pixel of it covers, and how soft its edge is in its own pixels: the game's own is 2048 over the whole reach, 3 soft
            assert.ok(shadow[1] / shadow[0] <= 1000 / 1999 + 0.001 && shadow[5] >= 1, JSON.stringify(shadow));
        }
        const night = asked.filter(([kind]) => kind === 'night');
        assert.equal(night.length, CLEANED.includes(look) ? 2 : 0, 'the wall and the floor');
        assert.ok(night.every(([, numbers]) => numbers.smaller === 4), JSON.stringify(night));
    });
}

test('the light shadow: no coarser on the ground than the game\'s own, at least a pixel and a half soft', () => {
    const light = (reach, blur) => kaspLightShadow({ size: 4096, reach, blur, strength: 0.7, gap: 12, bias: 0.001 });
    assert.deepEqual(light(0.4, 0.4), { size: 1024, reach: 0.4, blur: 0.5, strength: 0.7, gap: 12, bias: 0.001 });
    assert.deepEqual([light(1, 0.1).size, light(0.55, 0.7).blur], [2048, 0.7]);
});

for (const look of RAINY)
    test(`${look}: the switch on, the puddles' mirror half as wide and high, its wall too`, async () => {
        for (const [light, mirror, wall] of [[false, '50x100', 2048], [true, '25x50', 1024]]) {
            const { page } = await drawn(look, { light, pictures: 5 });
            assert.ok(page.seen.sizes.includes(mirror) && !page.seen.sizes.includes(light ? '50x100' : '25x50'), page.seen.sizes.join());
            assert.deepEqual(page.bitmaps.filter((one) => one.name === 'gar1.webp' && !one.closed).map((one) => one.width), [wall]);
        }
    });

// A picture goes on at its other side unless it is told to stop: until 2027-01-01 the half-size fog was not, and the outermost 2 or 3
// pixels of the screen had fog of the opposite edge.
for (const look of LOOKS)
    test(`${look}: every picture it draws into stops at its edges, with the switch off and on`, async () => {
        for (const light of [false, true]) {
            const { page } = await drawn(look, { light, pictures: 5 });
            assert.ok(page.seen.sizes.length > 0);
            if (light && FOGGY.includes(look)) assert.ok(page.seen.sizes.includes('50x50'), 'the half-size fog among them');
            const open = page.seen.empty.filter((one) => one.TEXTURE_WRAP_S !== 'CLAMP_TO_EDGE' || one.TEXTURE_WRAP_T !== 'CLAMP_TO_EDGE');
            assert.deepEqual(open.map((one) => one.size), [], `light ${light}`);
        }
    });

test('a card that cannot draw into the half-size picture gets the full-size fog', async () => {
    const { page } = await drawn('day-foggy', { light: true, halves: false, pictures: 5 });
    assert.ok(fogs(page).some(fullFog));
    assert.ok(page.picture().ours > 0);
});

// Every place of a text that its light version changes must still be there: a place that is not found would leave the full one's steps in
// it, without an error.
test('the light texts are the full ones with every one of their places changed', async () => {
    for (const [look, of, places] of [
        ['day-foggy', fogs, ['52.9829189', 'discard', '/10.;', 'i<10;', '/14.', 'i<14;', '/16.,', 'i<16;']],
        ['new-year-2027', grounds, ['floor(q/cs);', 'int j=-1', '/6.', 'i<6;']],
    ]) {
        const [full, light] = [await drawn(look, { pictures: 5 }), await drawn(look, { light: true, pictures: 5 })].map(({ page }) => of(page)[0]);
        for (const gone of places) assert.deepEqual([full.includes(gone), light.includes(gone)], [true, false], `${look}: ${gone}`);
        if (look !== 'day-foggy') continue;
        const count = (text, piece) => text.split(piece).length - 1;
        assert.equal(count(light, 'i<11;'), count(full, 'i<14;'));
        assert.equal(count(light, '(floor(gl_FragCoord.xy)*2.+.5)'), 2, 'the place and the depth of the full picture');
        assert.equal(count(light, 'gl_FragCoord.xy'), 2, 'and nothing else by the small one');
    }
});

// The full looks turn the game's shadows on and the floor's sharpness up whatever the player has set; the light version keeps the
// player's own.
test("the light version leaves the player's own shadows and sharpness, and gives the game its own back", async () => {
    for (const look of ['day-foggy', 'night-rainy', 'new-year-2027-day'])
        for (const shadows of [true, false]) {
            const sharp = isSquare(look) ? 1 : 16;
            for (const [light, want] of [[false, [true, sharp]], [true, [shadows && look !== 'day-foggy', 1]]]) {
                const { page } = await drawn(look, { shadows, light, pictures: 5 });
                const now = () => [page.game.shadowsOn, page.game.sharpness];
                assert.deepEqual(now(), want, `${look}, light ${light}, the player's shadows ${shadows}`);
                // the look stops on an error: everything goes back as it was
                page.system.target = null;
                page.picture();
                assert.deepEqual([page.lobby.state.broken, ...now()], [true, shadows, 1], "the player's own again");
            }
        }
});
