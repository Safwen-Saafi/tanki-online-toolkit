// The player's saved choices for the battle screen (src/hud_choices.ts, build-plan 52a): the one reader of the text saved under kasp_hud.
// Players' layouts are kept in this shape, so a change that breaks one of these tests breaks a saved layout.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';

let hud;

before(async () => {
    const built = await build({ entryPoints: [path.join(ROOT, 'src/hud_choices.ts')], bundle: true, format: 'esm', write: false });
    hud = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
});

const read = (parts, v = 1) => Object.fromEntries(hud.readHudChoices(JSON.stringify({ v, parts })));
const place = { at: 'right', x: -24, y: 0, size: 70 };

test('a full layout is read as it was saved', () => {
    assert.equal(hud.HUD_KEY, 'kasp_hud');
    const parts = {
        radar: { place, solid: 50 },
        mine: { off: true },
        health: { colours: { fill: '#ff4fd8', rest: '#2B1052' } },
        repair: { signs: { key: { size: 150 }, count: { off: true } }, colours: { key: '#ff4fd8', letter: '#ffffff', count: '#33bbff', wait: '#ffcc00', icon: '#bfe500', ground: '#101010' } },
        nuclear: { place, signs: { count: { size: 50, off: true } }, colours: { ring: '#ff4fd8' } },
        overdrive: { signs: { key: { size: 200 } }, colours: { percent: '#ff4fd8', ring: '#33bbff', rest: '#33bbff80', ground: '#00000000' } },
    };
    assert.deepEqual(read(parts), parts);
});

test('every part and every point of the screen is known', () => {
    const names = ['radar', 'health', 'repair', 'armour', 'damage', 'speed', 'mine', 'gold', 'nuclear', 'grenade', 'turret', 'hull', 'emoji', 'overdrive', 'scoreBlue', 'barBlue', 'clock', 'barRed', 'scoreRed', 'log', 'reload', 'effects'];
    assert.deepEqual(Object.keys(read(Object.fromEntries(names.map((name) => [name, { off: true }])))), names);
    for (const at of ['top-left', 'top', 'top-right', 'left', 'middle', 'right', 'bottom-left', 'bottom', 'bottom-right']) {
        assert.deepEqual(read({ radar: { place: { ...place, at } } }).radar.place.at, at);
    }
});

test('nothing saved, broken text, another version or another shape is no choice at all', () => {
    const texts = [null, '', '{"v":1,"parts":', 'null', '[]', '5', '{}', '{"v":1}', '{"v":1,"parts":[]}', '{"v":1,"parts":null}'];
    for (const text of texts) assert.equal(hud.readHudChoices(text).size, 0, String(text));
    for (const v of [0, 2, '1', null]) assert.deepEqual(read({ radar: { off: true } }, v), {}, String(v));
});

test('a part this version does not know is passed over, and the others are kept', () => {
    assert.deepEqual(read({ tracks: { off: true }, constructor: { off: true }, ['__proto__']: { off: true }, mine: { off: true } }), { mine: { off: true } });
});

test('one wrong number in a place drops the whole place, and the rest of the part is kept', () => {
    const wrong = [
        ['at', 'centre'], ['at', 'toString'], ['at', 4], ['at', undefined],
        ['x', '5'], ['x', 4001], ['x', null], ['y', -4001], ['y', undefined],
        ['size', 49], ['size', 201], ['size', '70'],
    ];
    for (const [field, value] of wrong) {
        assert.deepEqual(read({ radar: { place: { ...place, [field]: value }, solid: 50 } }), { radar: { solid: 50 } }, `${field} ${value}`);
    }
    for (const value of [[], 'right', null, 5]) assert.deepEqual(read({ radar: { place: value, solid: 50 } }), { radar: { solid: 50 } });
    for (const [field, value] of [['x', 4000], ['y', -4000], ['size', 50], ['size', 200]]) {
        assert.equal(read({ radar: { place: { ...place, [field]: value } } }).radar.place[field], value);
    }
});

test("a place at the window's own edge says so, and a wrong word for it is dropped alone", () => {
    const edge = { ...place, edge: true };
    assert.deepEqual(read({ gold: { place: edge } }), { gold: { place: edge } });
    for (const wrong of [false, 1, 'true', null]) assert.deepEqual(read({ gold: { place: { ...place, edge: wrong } } }), { gold: { place } }, String(wrong));
    const written = hud.writeHudChoices(null, new Map([['gold', { place: { ...edge, x: -9.6 } }], ['mine', { place }]]));
    assert.deepEqual(JSON.parse(written).parts, { gold: { place: { ...edge, x: -10 } }, mine: { place } });
});

test('a wrong solid, off or colour is dropped alone', () => {
    for (const solid of [9, 101, '50', null, true]) assert.deepEqual(read({ radar: { place, solid } }), { radar: { place } }, String(solid));
    for (const solid of [10, 100]) assert.deepEqual(read({ radar: { solid } }), { radar: { solid } });
    for (const off of [false, 1, 'true', null]) assert.deepEqual(read({ mine: { off, solid: 50 } }), { mine: { solid: 50 } }, String(off));
    for (const rest of ['red', '#fff', '#2b10522', '#2b1052800', '#2b10528g', 'x#2b1052', '#2b1052\n', 5, null]) {
        assert.deepEqual(read({ health: { colours: { fill: '#ff4fd8', rest } } }), { health: { colours: { fill: '#ff4fd8' } } }, String(rest));
    }
    // a colour the part does not have
    assert.deepEqual(read({ health: { colours: { fill: '#ff4fd8', edge: '#ffffff' } } }), { health: { colours: { fill: '#ff4fd8' } } });
    assert.deepEqual(read({ radar: { colours: { fill: '#ff4fd8' }, solid: 50 } }), { radar: { solid: 50 } });
    const rings = { colours: { ring: '#101010', harm: '#ff4fd880', rest: '#202020' } };
    assert.deepEqual(read({ reload: rings, effects: rings }), { reload: { colours: { rest: '#202020' } }, effects: { colours: { ring: '#101010', harm: '#ff4fd880' } } });
    const signs = { colours: { mark: '#101010', ground: '#ff4fd880', key: '#202020' } };
    assert.deepEqual(read({ log: signs, effects: signs }), { log: { colours: { mark: '#101010' } }, effects: { colours: { ground: '#ff4fd880' } } });
    const both = { colours: { ground: '#101010', text: '#ff4fd880' } };
    assert.deepEqual(read({ scoreBlue: both, barRed: both, clock: both, log: both }), { scoreBlue: { colours: { ground: '#101010' } }, barRed: { colours: { ground: '#101010' } }, clock: { colours: { text: '#ff4fd880' } } });
});

test('the two team colours are read and written beside the parts, each alone, and are never see-through', () => {
    const teams = { colours: { allies: '#40e0d0', enemies: '#FF00C8' } };
    assert.deepEqual(read({ teams, radar: { solid: 50 } }), { radar: { solid: 50 }, teams });
    const choices = hud.readHudChoices(JSON.stringify({ v: 1, parts: { teams: { colours: { allies: '#40e0d080', enemies: 'red', neutral: '#ffffff' } } } }));
    assert.deepEqual([hud.sideColour(choices, 'allies'), hud.sideColour(choices, 'enemies')], ['#40e0d0', null]);
    assert.deepEqual([hud.sideColour(new Map(), 'allies'), hud.HUD_SIDES], [null, { allies: '#33bbff', enemies: '#ff6666' }]);
    const text = hud.writeHudChoices(null, new Map([['teams', teams]]));
    assert.deepEqual(JSON.parse(text), { v: 1, parts: { teams } });
    assert.equal(hud.writeHudChoices(text, new Map()), null);
    // no part of the screen has them, and they are no part
    assert.deepEqual([read({ radar: teams, scoreBlue: teams }), hud.HUD_PART_NAMES.includes('teams')], [{}, false]);
});

test('the theme is read and written beside the parts, only one there is', () => {
    const themed = (screen) => ({ theme: { designs: { screen } } });
    for (const name of [...hud.HUD_THEME_NAMES, ...hud.HUD_COLOUR_NAMES]) {
        const choices = hud.readHudChoices(JSON.stringify({ v: 1, parts: themed(name) }));
        // (a full one or one of colours, never both)
        const isFull = hud.HUD_THEME_NAMES.includes(name);
        assert.deepEqual([hud.themeOf(choices), hud.colourThemeOf(choices)], isFull ? [name, null] : [null, name]);
        assert.deepEqual(JSON.parse(hud.writeHudChoices(null, choices)), { v: 1, parts: themed(name) });
    }
    for (const wrong of ['', 'fire', 7, null]) assert.deepEqual(read(themed(wrong)), {});
    assert.deepEqual([hud.themeOf(new Map()) ?? hud.colourThemeOf(new Map()), hud.HUD_PART_NAMES.includes('theme')], [null, false]);
    // the game's own again: nothing is left of it
    assert.equal(hud.writeHudChoices(JSON.stringify({ v: 1, parts: themed('ice') }), new Map()), null);
});

test('a colour is red, green, blue and how solid it is, whole when it does not say', () => {
    assert.deepEqual([hud.rgbaOf('#ff4fd8'), hud.rgbaOf('#FF4FD800'), hud.rgbaOf('#1a1a1a80')], [[255, 79, 216, 1], [255, 79, 216, 0], [26, 26, 26, 128 / 255]]);
});

test('a wrong size or off of a sign is dropped alone, and so is a sign the part does not have', () => {
    const count = { size: 80 };
    for (const size of [49, 201, '150', null, true]) assert.deepEqual(read({ mine: { signs: { key: { size, off: true }, count } } }), { mine: { signs: { key: { off: true }, count } } }, String(size));
    for (const off of [false, 1, 'true', null]) assert.deepEqual(read({ mine: { signs: { key: { size: 50, off }, count } } }), { mine: { signs: { key: { size: 50 }, count } } }, String(off));
    for (const key of [{}, { size: 5, off: 0 }, [], 'off', null, 5]) assert.deepEqual(read({ mine: { signs: { key, count } } }), { mine: { signs: { count } } }, JSON.stringify(key));
    for (const signs of [{}, { key: {} }, [], 'key', null, 5]) assert.deepEqual(read({ mine: { signs, solid: 50 } }), { mine: { solid: 50 } }, JSON.stringify(signs));
    // the nuclear charge has no key, the emoji button no number, a device neither
    const both = { key: { off: true }, count: { off: true } };
    assert.deepEqual(read({ nuclear: { signs: both }, emoji: { signs: both }, turret: { signs: both }, radar: { signs: both } }), { nuclear: { signs: { count: { off: true } } }, emoji: { signs: { key: { off: true } } } });
    assert.deepEqual(read({ mine: { signs: { constructor: { off: true }, toString: { off: true } } } }), {});
});

test("designs are read and written, one for each turret, and one this version does not know is dropped alone", () => {
    // saved in players' layouts: a name that goes away is a design that is lost
    const [MARKS, GAUGES] = [['corners', 'sight', 'arrows', 'diamond', 'brackets', 'cross', 'claws', 'rings'], ['round', 'bars', 'lines', 'cut', 'dials', 'fans']];
    assert.deepEqual([hud.designsOf('lock'), hud.designsOf('magnum'), hud.designsOf('radar')], [{ striker: MARKS, gauss: MARKS, terminator: MARKS }, { gauges: GAUGES }, {}]);
    for (const design of MARKS) assert.deepEqual(read({ lock: { designs: { gauss: design } } }), { lock: { designs: { gauss: design } } });
    for (const design of GAUGES) assert.deepEqual(read({ magnum: { designs: { gauges: design } } }), { magnum: { designs: { gauges: design } } });
    const parts = { lock: { designs: { striker: 'claws', gauss: 'sight', terminator: 'claws' }, solid: 50 }, magnum: { designs: { gauges: 'dials' }, colours: { angle: '#ff4fd8' } } };
    const text = hud.writeHudChoices(null, hud.readHudChoices(JSON.stringify({ v: 1, parts })));
    assert.deepEqual(JSON.parse(text), { v: 1, parts });
    for (const wrong of ['stars', 'round', 'constructor', '', 5, null, ['claws']]) assert.deepEqual(read({ lock: { designs: { striker: wrong, gauss: 'sight' } } }), { lock: { designs: { gauss: 'sight' } } }, String(wrong));
    for (const designs of [[], 'claws', null, 5, {}, { striker: 'dials' }, { magnum: 'claws' }]) assert.deepEqual(read({ lock: { designs, solid: 50 } }), { lock: { solid: 50 } }, JSON.stringify(designs));
    // a part without any, and what has none in it
    assert.deepEqual(read({ radar: { designs: { gauges: 'dials' } }, magnum: { designs: { striker: 'claws', constructor: 'dials' } } }), {});
    // a newer version's turret is written back as it was, and stays when the others go
    const newer = JSON.stringify({ v: 1, parts: { lock: { designs: { striker: 'claws', scorpion: 'claws' } }, radar: { designs: { rings: 'thin' } } } });
    assert.deepEqual(JSON.parse(hud.writeHudChoices(newer, hud.readHudChoices(newer))), JSON.parse(newer));
    assert.deepEqual(JSON.parse(hud.writeHudChoices(newer, new Map())).parts, { lock: { designs: { scorpion: 'claws' } }, radar: { designs: { rings: 'thin' } } });
});

test('a part with nothing good left in it is not there', () => {
    for (const part of [{}, { off: false }, { place: {}, solid: 0, signs: { key: { off: false } }, colours: {} }, [], 'off', null, 5]) assert.deepEqual(read({ health: part }), {}, JSON.stringify(part));
});

test('what is written is read again as it was, in whole numbers, and nothing changed is no text at all', () => {
    const choices = hud.readHudChoices(JSON.stringify({ v: 1, parts: { radar: { place, solid: 50 }, mine: { off: true, solid: 40 }, health: { colours: { rest: '#2b1052' } } } }));
    const text = hud.writeHudChoices(null, choices);
    assert.deepEqual(JSON.parse(text), { v: 1, parts: { radar: { place, solid: 50 }, health: { colours: { rest: '#2b1052' } }, mine: { solid: 40, off: true } } });
    assert.deepEqual(hud.readHudChoices(text), choices);
    const signs = { key: { size: 150 }, count: { off: true } };
    const signed = hud.writeHudChoices(null, new Map([['mine', { signs, colours: { key: '#ff4fd8' } }], ['gold', { signs: { key: { size: 120.4 } } }]]));
    assert.deepEqual(JSON.parse(signed), { v: 1, parts: { mine: { signs, colours: { key: '#ff4fd8' } }, gold: { signs: { key: { size: 120 } } } } });
    const uneven = new Map([['radar', { place: { at: 'left', x: 3.6, y: -4.4, size: 99.7 }, solid: 33.3 }]]);
    assert.deepEqual(JSON.parse(hud.writeHudChoices(null, uneven)).parts.radar, { place: { at: 'left', x: 4, y: -4, size: 100 }, solid: 33 });
    assert.equal(hud.writeHudChoices(null, new Map()), null);
    assert.equal(hud.writeHudChoices(JSON.stringify({ v: 1, parts: { radar: { place } } }), new Map()), null);
});

test('what is drawn on a sign is white or dark as the game has it, and the other one on a colour it could not be seen on', () => {
    const on = (colour) => ['white', 'dark'].map((own) => hud.drawnOn(hud.rgbaOf(colour), own));
    // the game's own two, and colours between: nothing changes
    for (const colour of ['#33bbff', '#ff6666', '#ff0000', '#ff00c8', '#ffa500', '#209090', '#777777']) assert.deepEqual(on(colour), ['white', 'dark'], colour);
    for (const colour of ['#ffffff', '#ffff00', '#00ff00', '#40e0d0', '#ffd0d0']) assert.deepEqual(on(colour), ['dark', 'dark'], colour);
    for (const colour of ['#000000', '#0000ff', '#202040', '#550055']) assert.deepEqual(on(colour), ['white', 'white'], colour);
    // on no colour the two are one with the ground
    const light = (colour) => hud.rgbaOf(colour).slice(0, 3).map((n) => (n / 255) ** 2.2).reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0.05);
    for (let r = 0; r < 256; r += 51) for (let g = 0; g < 256; g += 51) for (let b = 0; b < 256; b += 51) {
        const colour = `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
        for (const drawn of on(colour)) {
            const [low, high] = [light(colour), light(hud.HUD_DRAWN[drawn])].sort((one, two) => one - two);
            assert.ok(high / low > 1.65, `${colour} ${drawn} ${high / low}`);
        }
    }
});

test("a newer version's parts, fields and colours are written back as they were, until they are let go", () => {
    const newer = { v: 1, parts: { tracks: { place, colours: { text: '#ffffff' } }, radar: { solid: 50, key: { size: 80 }, colours: { rings: '#123456' } }, health: { colours: { fill: '#ff4fd8', glow: '#abcdef' } } } };
    const before = JSON.stringify(newer);
    assert.deepEqual(JSON.parse(hud.writeHudChoices(before, hud.readHudChoices(before))), newer);
    const other = new Map([['radar', { off: true }]]);
    assert.deepEqual(JSON.parse(hud.writeHudChoices(before, other)).parts, {
        tracks: newer.parts.tracks,
        radar: { off: true, key: { size: 80 }, colours: { rings: '#123456' } },
        health: { colours: { glow: '#abcdef' } },
    });
    assert.deepEqual(JSON.parse(hud.writeHudChoices(null, other)).parts, { radar: { off: true } });
    // a sign the part does not have here, and a field of one it has
    const signed = { v: 1, parts: { turret: { signs: { key: { size: 80 } } }, mine: { signs: { key: { size: 80, font: 'big' }, count: { off: true }, glow: { off: true } } } } };
    const text = JSON.stringify(signed);
    assert.deepEqual(JSON.parse(hud.writeHudChoices(text, hud.readHudChoices(text))), signed);
    assert.deepEqual(JSON.parse(hud.writeHudChoices(text, new Map())).parts, { turret: signed.parts.turret, mine: { signs: { key: { font: 'big' }, glow: { off: true } } } });
    for (const broken of ['{"v":1,"par', 'null', '{"v":2,"parts":{"clock":{}}}']) assert.deepEqual(JSON.parse(hud.writeHudChoices(broken, other)), { v: 1, parts: { radar: { off: true } } });
});
