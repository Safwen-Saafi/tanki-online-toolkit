// The battle screen editor's sums (src/modules/screens/hud_editor_sums.ts, build-plan 52b), run beside the engine that places the real parts
// (src/hud_parts.ts): what the page shows must be what the battle draws. The page is tested in hud-editor-page.test.mjs.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { inflateSync } from 'node:zlib';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';

let hud;

before(async () => {
    const contents = "export * from './src/modules/screens/hud_editor_sums'; export { HUD_ASIDE, HUD_PAGE_HOMES, interfaceScale } from './src/hud_page'; export { HUD_LOOKS, HUD_LOOK_NAMES, wearingTheme, withLook } from './src/modules/screens/hud_editor_looks'; export { GAME_COLOURS } from './src/modules/screens/hud_editor_drawings'; export { HUD_COLOUR_THEMES } from './src/hud_colour_themes'; export { colouredChoices } from './src/hud_theme_choices'; export { HUD_COLOUR_NAMES, colourThemeOf, themeOf } from './src/hud_choices'; export { readHudChoices, rgbaOf, writeHudChoices } from './src/hud_choices'; export { hudParts } from './src/hud_parts'; export { HUD_THEME_NAMES, HUD_PART_NAMES, HUD_PARTS, HUD_POINTS, isOnPage } from './src/hud_choices'; export { GAME_GAUGES, MAGNUM_DESIGNS } from './src/hud_designs';";
    const built = await build({ stdin: { contents, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'esm', write: false });
    hud = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
});

const FULL_HD = { w: 1920, h: 1080, unit: 1 };
// (1920 by 953 is a browser window that is not full screen)
const STAGES = [[1920, 1080], [1280, 720], [2560, 1080], [1920, 953], [1000, 900]].flatMap(([w, h]) => [0.75, 1, 1.5].map((unit) => ({ w, h, unit })));
const round = (box) => [box.x, box.y, box.w, box.h].map((n) => Math.round(n * 1000) / 1000);
// the same window for a part that is an element of the game's page: its unit is without the interface size slider (hud-page.test.mjs)
// ... and the target warning is drawn in the window's own pixels (hud-alarms.test.mjs)
const stageFor = (name, stage) => (name === 'alert' ? { ...stage, unit: 1 } : hud.isOnPage(name) ? { ...stage, unit: Math.min((stage.h * 1600) / 1080, stage.w) / 1600, edge: true } : stage);
const EMPTY = { choices: new Map(), others: true };
// (the kill log's place is a share of the window: every sum is told which one)
const shape = (name, stage, choices = EMPTY.choices) => hud.shapeOf(choices, name, stage);
const home = (name, stage) => hud.homeOf(name, stage).place;
// the sums take all that is picked: here one part alone
const alone = (sum) => (of, place, ...rest) => hud[sum]([{ shape: of, place, off: false }], ...rest)[0];
const [movedPlace, nudgedPlace, sizedPlace, pulledPlace, spotPlace] = ['movedPlaces', 'nudgedPlaces', 'sizedPlaces', 'pulledPlaces', 'spotPlaces'].map(alone);
const withPlace = (draft, name, place, stage) => hud.withPlaces(draft, [name], [place], stage);
const withSign = (draft, name, ...rest) => hud.withSign(draft, [name], ...rest);

// The game's own sum for the parts on its left and right sides (cut from its code, its letters made readable): in a window wider than 16:9,
// such as a browser window that is not full screen, it brings them in from the edges. The parts in the middle, the kill log and the chat have others.
const ON_SIDES = ['radar', 'overdrive', 'nuclear', 'grenade', 'turret', 'hull', 'emoji', 'repair', 'armour', 'damage', 'speed', 'mine', 'gold', 'fund'];
function gameSide(t, n, size, i) {
    const r = t.w, e = t.h, u = r * (size - 1), s = e * (size - 1), o = n.x / r, _ = n.y / e, a = o - n.ax, h = _ - n.ay;
    const c = r / e, l = e * Math.min(c, 16 / 9), f = r - l, v = f / 2;
    return Object.assign(i, { x: v + o * l + (f + u) * a, y: n.y + s * h, w: n.w * size, h: n.h * size });
}

// a picture as the game places it: hung on its point of the screen, all of it grown by the interface size
const NAMES = { x: 'x', y: 'y', width: 'w', height: 'h', place: 'put', tall: 'tall', add: 'add', remove: 'remove', each: 'each', draw: 'draw', solid: 'solid', point: null };
const SUPPLIES = { repair: 'FIRST_AID', armour: 'DOUBLE_ARMOR', damage: 'DOUBLE_DAMAGE', speed: 'NITRO', mine: 'MINE', gold: 'GOLD_BOX', nuclear: 'NUCLEAR', grenade: 'GRENADE', turret: 'WEAPON_DEVICE', hull: 'HULL_DEVICE' };
function engineBox(name, place, stage) {
    if (name === 'effects') return effectsBox(place, stage);
    if (name === 'magnum') return magnumBox(place, stage);
    const { place: home, w: wide, h: high } = hud.homeOf(name, stage);
    const { unit } = stage;
    // the clock's text is as wide as its digits: smaller than the box the page and the engine both give it, at its top; the kill log is a
    // share of the window, higher than its lines
    const [w, h] = name === 'clock' ? [50, 24] : name === 'log' ? [(0.28 * stage.w) / unit, (0.3 * stage.h) / unit] : [wide, high];
    const [across, down] = hud.HUD_POINTS[home.at];
    class Picture {
        put(screen, out) {
            if (name === 'log') return Object.assign(out, { x: 0.7 * screen.w, y: 0.2 * screen.h, w: 0.28 * screen.w, h: 0.3 * screen.h });
            // the chat grows from its lower left corner, a share of the window
            if (name === 'chat') return Object.assign(out, { x: (18 / 1920) * screen.w, y: 0.65 * screen.h - 184 * unit, w: 480 * unit, h: 184 * unit });
            if (ON_SIDES.includes(name)) {
                const [x, y] = [screen.w * across + home.x - w * across, screen.h * down + home.y - h * down];
                return gameSide(screen, { x, y, w, h, ax: across, ay: down }, unit, out);
            }
            Object.assign(out, { w: w * stage.unit, h: h * stage.unit });
            return Object.assign(out, { x: screen.w * across + home.x * stage.unit - out.w * across, y: screen.h * down + home.y * stage.unit - out.h * down });
        }
        tall() {
            return h;
        }
        add() {}
        each(action) {
            action(this);
        }
        draw() {}
        solid() {
            return 1;
        }
    }
    const warned = [];
    const parts = hud.hudParts(NAMES, new Map(place === null ? [] : [[name, { place }]]), (line) => warned.push(line));
    const picture = new Picture();
    if (name in SUPPLIES) parts.supply({ toString: () => SUPPLIES[name] }, picture);
    else if (hud.HUD_ROWS.score.includes(name)) parts.score(name, [picture]);
    else parts.part(name, picture);
    const out = { x: 5, y: 5, w: 5, h: 5 };
    picture.put({ x: 0, y: 0, w: stage.w, h: stage.h }, out);
    assert.deepEqual(warned, []);
    if (name === 'clock' || name === 'log') Object.assign(out, { x: out.x - (out.w * (wide - w)) / w / 2, w: (out.w * wide) / w, h: (out.h * high) / h });
    return round(out);
}

// Magnum's angle and power: the picture they are on has no size, 1 by 1 at 0, 0, grown from the screen's middle; here all of them as one box on it
function magnumBox(place, stage, design) {
    const { w, h, unit } = stage;
    const { box } = design === undefined ? hud.GAME_GAUGES : hud.MAGNUM_DESIGNS[design];
    const choice = { ...(place === null ? {} : { place }), ...(design === undefined ? {} : { designs: { gauges: design } }) };
    class Picture {
        constructor(x, y, wide, high, ...on) {
            Object.assign(this, { x, y, wide, high, on });
        }
        put(screen, out) {
            const from = [screen.w, screen.h].map((whole) => (whole / 2) * (1 - unit));
            Object.assign(out, { x: from[0] + this.x * unit, y: from[1] + this.y * unit, w: this.wide * unit, h: this.high * unit });
        }
        tall() {
            return this.high;
        }
        add() {}
        each(action) {
            [this, ...this.on].forEach(action);
        }
        draw() {}
        solid() {
            return 1;
        }
    }
    const all = new Picture((w - box.w) / 2, h / 2 + box.top, box.w, box.h);
    const warned = [];
    hud.hudParts(NAMES, new Map([['magnum', choice]]), (line) => warned.push(line)).part('magnum', new Picture(0, 0, 1, 1, all));
    const out = { x: 5, y: 5, w: 5, h: 5 };
    all.put({ x: 0, y: 0, w, h }, out);
    assert.deepEqual(warned, []);
    return round(out);
}

// three effects as the game lays them out from the middle of the screen, or from the row's start or end by our edit in its code
// (under a theme its icons are bigger, and their lower side is 12 higher: patchHudEffectRings)
const THEMED = { designs: { screen: 'ice' } };
function effectsBox(place, stage, isThemed = false) {
    const { unit } = stage;
    const [across] = hud.HUD_POINTS[place?.at ?? 'bottom'];
    const [side, step, hole] = isThemed ? [40, 45, 3.8] : [32, 37, 1];
    const long = 30 + 2 * step;
    const start = { 0: 0, 0.5: -long / 2, 1: -long }[across];
    class Picture {
        constructor(x, y, side) {
            Object.assign(this, { x, y, side });
        }
        put(screen, out) {
            Object.assign(out, { x: screen.w / 2 + this.x * unit, y: screen.h + this.y * unit, w: this.side * unit, h: this.side * unit });
        }
        tall() {
            return this.side;
        }
        add() {}
        each(action) {
            action(this);
        }
        draw() {}
        solid() {
            return 1;
        }
    }
    const warned = [];
    const parts = hud.hudParts(NAMES, new Map([...(place === null ? [] : [['effects', { place }]]), ...(isThemed ? [['theme', THEMED]] : [])]), (line) => warned.push(line));
    const boxes = [0, 1, 2].map((i) => {
        const [x, y] = [start + step * i - (side - 30) / 2, -58 - 54 + 31 - side - (isThemed ? 12 : 0)];
        const [icon, ring] = [new Picture(x, y, side), new Picture(x + hole, y + hole, side - 2 * hole)];
        parts.effect(icon, ring, false, false);
        const [out, inner] = [icon, ring].map((one) => {
            const box = { x: 5, y: 5, w: 5, h: 5 };
            one.put({ x: 0, y: 0, w: stage.w, h: stage.h }, box);
            return box;
        });
        // the ring stays in the middle of its picture
        const grown = (unit * (place?.size ?? 100)) / 100;
        assert.deepEqual(round(inner), round({ x: out.x + hole * grown, y: out.y + hole * grown, w: (side - 2 * hole) * grown, h: (side - 2 * hole) * grown }));
        return out;
    });
    assert.deepEqual(warned, []);
    return round({ ...boxes[0], w: boxes[2].x + boxes[2].w - boxes[0].x });
}

test('the page shows each part where and as big as the engine draws it, in every window and at every interface size', () => {
    // (the parts that are elements of the game's page are no pictures of the engine: hud-page.test.mjs)
    const names = hud.HUD_PART_NAMES.filter((name) => !hud.isOnPage(name));
    assert.deepEqual([names.length, hud.HUD_PART_NAMES.length], [28, 39]);
    // (the lock mark is on an enemy in battle, its size a number in the game's code: hud-aim.test.mjs; so is all of the two alarms: hud-alarms.test.mjs)
    for (const name of names.filter((one) => !['lock', 'alert', 'destroy'].includes(one))) {
        for (const stage of STAGES) {
            assert.deepEqual(round(hud.boxOf(shape(name, stage), hud.placeOf(EMPTY.choices, name, stage), stage)), engineBox(name, null, stage), `${name}, not changed`);
            for (const at of Object.keys(hud.HUD_POINTS)) {
                const place = { at, x: 37, y: -21, size: 140 };
                assert.deepEqual(round(hud.boxOf(shape(name, stage), place, stage)), engineBox(name, place, stage), `${name}, ${at}, ${JSON.stringify(stage)}`);
            }
        }
    }
});

test("under a theme the row of effects is as big on the page as in the battle, wherever it hangs", () => {
    const choices = new Map([['theme', THEMED]]);
    for (const stage of STAGES) {
        assert.deepEqual(round(hud.boxOf(shape('effects', stage, choices), hud.placeOf(choices, 'effects', stage), stage)), effectsBox(null, stage, true));
        for (const at of Object.keys(hud.HUD_POINTS)) {
            const place = { at, x: 37, y: -21, size: 140 };
            assert.deepEqual(round(hud.boxOf(shape('effects', stage, choices), place, stage)), effectsBox(place, stage, true), `${at}, ${JSON.stringify(stage)}`);
        }
    }
});

// How solid each pixel of a picture is (of 8 bits a colour with its own solidity, as all of ours are), row by row.
function solids(file) {
    const png = fs.readFileSync(file);
    const [w, h] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    assert.deepEqual([...png.subarray(24, 29)], [8, 6, 0, 0, 0], file);
    const parts = [];
    for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) if (png.toString('latin1', at + 4, at + 8) === 'IDAT') parts.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
    const raw = inflateSync(Buffer.concat(parts));
    const px = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
        const kind = raw[y * (w * 4 + 1)];
        for (let x = 0; x < w * 4; x++) {
            const [left, up, both] = [x < 4 ? 0 : px[y * w * 4 + x - 4], y === 0 ? 0 : px[(y - 1) * w * 4 + x], x < 4 || y === 0 ? 0 : px[(y - 1) * w * 4 + x - 4]];
            const near = [left, up, both].map((one) => Math.abs(left + up - both - one));
            const paeth = near[0] <= near[1] && near[0] <= near[2] ? left : near[1] <= near[2] ? up : both;
            px[y * w * 4 + x] = raw[y * (w * 4 + 1) + 1 + x] + [0, left, up, (left + up) >> 1, paeth][kind];
        }
    }
    return { w, h, at: (x, y) => px[(y * w + x) * 4 + 3], light: (x, y) => Math.max(...px.subarray((y * w + x) * 4, (y * w + x) * 4 + 3)) };
}

// The owner's screenshot of 2026-12-31: the effects on the edge of the kitten's body, round the two bars.
test("under every theme the effects stand clear of what it draws round the two bars, seven at once too, and over Big's bigger bars", () => {
    const close = [];
    for (const theme of hud.HUD_THEME_NAMES) {
        const jaw = solids(path.join(ROOT, 'extension', 'hud_editor', theme, 'jaw.png'));
        const top = Array.from({ length: jaw.w }, (_, x) => Array.from({ length: jaw.h }, (_row, y) => y).find((y) => jaw.at(x, y) >= 100) ?? jaw.h);
        for (const name of hud.HUD_LOOK_NAMES) {
            const { choices } = hud.withLook(hud.wearingTheme(EMPTY, theme), name);
            const [row, bar] = ['effects', 'reload'].map((part) => hud.boxOf(shape(part, FULL_HD, choices), hud.placeOf(choices, part, FULL_HD), FULL_HD));
            // (the picture, 396 wide round a bar of 302 and 27 over it, in pixels of its own: jaw in src/hud_theme.ts)
            const one = (bar.w / 302) * (396 / jaw.w);
            const from = { x: bar.x - 47 * (bar.w / 302), y: bar.y - 27 * (bar.w / 302) };
            for (let i = -3; i <= 3; i++) {
                const middle = { x: row.x + row.w / 2 + 45 * i, y: row.y + 20 };
                const room = top.map((y, x) => [from.x + (x + 0.5) * one - middle.x, from.y + y * one - middle.y]).filter(([dx]) => Math.abs(dx) < 20).map(([dx, dy]) => dy - Math.sqrt(400 - dx * dx));
                if (Math.min(...room) < 1) close.push(`${theme}, ${name}, effect ${i}: ${Math.min(...room).toFixed(1)}`);
            }
        }
    }
    assert.deepEqual(close, []);
});

// The owner's wish of 2026-12-31: under every theme no part lies on another, and no text touches the frame that holds it. (Two pixels of a
// picture for one of the game's; the places are the game's own, read in its code.)
test("under every theme the rank's plate, the clock's and the score bars stand clear of one another", () => {
    const close = [];
    for (const theme of hud.HUD_THEME_NAMES) {
        const [rank, xp, clock] = ['rank', 'xp', 'clock'].map((name) => solids(path.join(ROOT, 'extension', 'hud_editor', theme, `${name}.png`)));
        const solidIn = (picture, x0, x1, y0, y1) => {
            const found = [];
            for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (picture.at(x, y) >= 90) found.push(x);
            return found;
        };
        // the plate starts 12 left of the rank, the frame of the XP bar 5 left of the bar
        const [plate, aside] = [hud.HUD_PAGE_HOMES.rank.x - 12, hud.HUD_ASIDE];
        const right = plate + (Math.max(...solidIn(rank, 0, rank.w, 0, rank.h)) + 1) / 2;
        const bar = hud.HUD_PAGE_HOMES.xpBar.x + aside.xpBar - 5 + Math.min(...solidIn(xp, 0, 60, 0, xp.h)) / 2;
        for (const [what, left] of [['bar', bar], ['name', hud.HUD_PAGE_HOMES.name.x + aside.name], ['numbers', hud.HUD_PAGE_HOMES.xpText.x + aside.xpText]]) if (left - right < 2) close.push(`${theme}: rank and ${what} ${left - right}`);
        // the bars begin 49 from the clock's middle, and what is drawn of them is 17 to 38 down the plate
        const at = clock.w / 2 - 98;
        const on = [...solidIn(clock, 0, at, 34, 76), ...solidIn(clock, clock.w - at, clock.w, 34, 76)].length;
        if (on > 0) close.push(`${theme}: ${on} pixels of the clock on the bars`);
    }
    assert.deepEqual(close, []);
});

test("under every theme the score's sign and number have room in their box, a full bar stays in its frame, and a key's letter clear of the lines", () => {
    const close = [];
    for (const theme of hud.HUD_THEME_NAMES) {
        const [box, over, key] = ['score-box', 'score-teeth', 'key'].map((name) => solids(path.join(ROOT, 'extension', 'hud_editor', theme, `${name}.png`)));
        // (the sign is 16 high in the middle of 24)
        for (let y = 6; y < 42; y++) for (let x = 14; x < 108; x++) if (box.light(x, y) > 90) close.push(`${theme}: score box ${x}, ${y}`);
        // the filling is under this picture, from 2 to 98 across: both ends of it are under the frame
        for (const x of [4, 6, over.w - 7, over.w - 5]) if (over.at(x, 24) < 200) close.push(`${theme}: side of the bar ${x}`);
        // (the two whose hole has a line over or under it; a letter is 12 to 38 down)
        const lines = { gt: (light) => light > 60, kitty: (light) => light < 200 }[theme];
        for (let y = 10; y < 39 && lines !== undefined; y++) if (lines(key.light(24, y))) close.push(`${theme}: key ${y}`);
    }
    assert.deepEqual(close, []);
});

// The owner's screenshot of 2026-12-29: the repair kit made bigger on the page in full screen, then a battle in a window that is not.
test('a button changed alone stays beside the others in a window that is not full screen', () => {
    const place = sizedPlace(shape('repair', FULL_HD), home('repair', FULL_HD), 130, FULL_HD);
    const gaps = [[1920, 1080, 1], [1920, 953, 0.88], [2560, 1080, 1], [1280, 720, 0.67]].map(([w, h, unit]) => {
        const stage = { w, h, unit };
        const [kit, armour] = [engineBox('repair', place, stage), engineBox('armour', null, stage)];
        return Math.round(((armour[0] - kit[0] - kit[2]) / unit) * 100) / 100;
    });
    assert.deepEqual(gaps, [6, 6, 6, 6]);
});

test("in a wide window a part can go out of the game's sides, to the window's edge, and it stays at the edge in any other window", () => {
    const wide = { w: 2560, h: 1080, unit: 1 };
    const [inside, out] = [-280, 9999].map((dx) => movedPlace(shape('gold', wide), home('gold', wide), dx, 0, wide));
    assert.deepEqual([inside, out], [{ at: 'bottom-right', x: -350, y: -58, size: 100 }, { at: 'bottom-right', x: 0, y: -58, size: 100, edge: true }]);
    const right = (place, stage) => stage.w - engineBox('gold', place, stage)[0] - 44;
    assert.deepEqual([wide, FULL_HD].map((stage) => [right(inside, stage), right(out, stage)]), [[670, 0], [350, 0]]);
    // back between the sides it hangs on them again
    assert.equal(movedPlace(shape('gold', wide), out, -500, 0, wide).edge, undefined);
    // the whole row hangs on the edges as soon as one of its buttons stands there
    const row = hud.movedPlaces(hud.membersOf(EMPTY.choices, hud.HUD_ROWS.supplies, wide), 200, 0, wide);
    assert.deepEqual(row.map(({ x, edge }) => [x, edge]), [-440, -390, -340, -290, -240, -190].map((x) => [x, true]));
});

// All a button shows on the window, as the engine places it: the button itself, its key sign's box and its number, where the game hangs
// them. (How long a number is changes: 36 is the page's own.)
function engineSees(name, choice, stage) {
    const { place: home, w, h, key = 24 } = hud.homeOf(name, stage);
    const [across, down] = hud.HUD_POINTS[home.at];
    const { signs } = hud.HUD_PARTS[name];
    const { unit } = stage;
    class Picture {
        shown = [];
        put(screen, out) {
            const [dx, dy, wide, high] = this.at ?? [0, 0, w, h];
            const [x, y] = [screen.w * across + home.x - w * across + dx, screen.h * down + home.y - h * down + dy];
            gameSide(screen, { x, y, w: wide, h: high, ax: across, ay: down }, unit, out);
        }
        tall() {
            return h;
        }
        add() {}
        remove(gone) {
            this.shown = this.shown.filter((one) => one !== gone);
        }
        each(action) {
            for (const one of [this, ...this.shown]) action(one);
        }
        draw() {}
        solid() {
            return 1;
        }
    }
    const button = new Picture();
    const hang = (field, at) => {
        button[field] = Object.assign(new Picture(), { at });
        button.shown.push(button[field]);
    };
    if (signs.includes('key')) hang('box', [(w - key) / 2, -30, key, 24]);
    if (signs.includes('count')) hang('count', [(w - 36) / 2, h + 4, 36, 20]);
    const warned = [];
    const fields = { box: 'box', count: 'count' };
    const looks = { on: new Map(['supply', 'nuclear', 'emoji', 'overdrive'].map((kind) => [kind, fields])), colours: null };
    const parts = hud.hudParts(NAMES, new Map([[name, choice]]), (line) => warned.push(line), looks);
    if (name in SUPPLIES) parts.supply({ toString: () => SUPPLIES[name] }, button);
    else parts.part(name, button);
    const boxes = [button, ...button.shown].map((one) => {
        const out = { x: 5, y: 5, w: 5, h: 5 };
        one.put({ x: 0, y: 0, w: stage.w, h: stage.h }, out);
        return out;
    });
    assert.deepEqual(warned, []);
    const [x, y] = [Math.min(...boxes.map((one) => one.x)), Math.min(...boxes.map((one) => one.y))];
    return round({ x, y, w: Math.max(...boxes.map((one) => one.x + one.w)) - x, h: Math.max(...boxes.map((one) => one.y + one.h)) - y });
}

test("the green frame goes round what the engine draws, with the signs as big as the player wants them or not there", () => {
    const names = hud.HUD_PART_NAMES.filter((name) => hud.HUD_PARTS[name].signs.length > 0);
    assert.equal(names.length, 10);
    const place = { at: 'left', x: 300, y: 40, size: 140 };
    const looks = [{}, { size: 50 }, { size: 150 }, { size: 200 }, { off: true }];
    for (const name of names) {
        for (const stage of STAGES) {
            for (const key of looks) {
                for (const count of looks) {
                    for (const more of [{}, { place }]) {
                        const choice = { ...more, signs: { key, count } };
                        const choices = new Map([[name, choice]]);
                        assert.deepEqual(round(hud.seenBoxOf(shape(name, stage, choices), hud.placeOf(choices, name, stage), stage)), engineSees(name, choice, stage), `${name} ${JSON.stringify([choice, stage])}`);
                    }
                }
            }
        }
    }
});

test('one sign changes alone, 100% or on again is no change, and a sign that grows over the edge pushes its button in', () => {
    const put = (draft, sign, change) => withSign(draft, 'mine', sign, change, FULL_HD);
    const both = put(put(hud.withPart(EMPTY, 'mine', { solid: 40 }), 'key', { size: 150 }), 'count', { off: true });
    assert.deepEqual(both.choices.get('mine'), { solid: 40, signs: { key: { size: 150 }, count: { off: true } } });
    assert.deepEqual(put(both, 'key', { off: true }).choices.get('mine').signs.key, { size: 150, off: true });
    const one = put(both, 'key', { size: undefined });
    assert.deepEqual(one.choices.get('mine'), { solid: 40, signs: { count: { off: true } } });
    assert.deepEqual(put(one, 'count', { off: undefined }).choices.get('mine'), { solid: 40 });
    assert.equal(put(put(EMPTY, 'key', { off: true }), 'key', { off: undefined }).choices.size, 0);

    for (const stage of STAGES) {
        for (const [name, sign, dx, dy] of [['mine', 'key', 0, -9999], ['mine', 'count', 0, 9999], ['mine', 'count', 9999, 0], ['overdrive', 'key', -9999, 0]]) {
            const edge = withPlace(EMPTY, name, movedPlace(shape(name, stage), home(name, stage), dx, dy, stage), stage);
            const grown = withSign(edge, name, sign, { size: 200 }, stage);
            const seen = hud.seenBoxOf(shape(name, stage, grown.choices), hud.placeOf(grown.choices, name, stage), stage);
            const far = stage.unit / 2 + 0.001;
            const what = `${name} ${sign} ${JSON.stringify(stage)}`;
            assert.ok(seen.x >= -far && seen.y >= -far && seen.x + seen.w <= stage.w + far && seen.y + seen.h <= stage.h + far, what);
            assert.notDeepEqual(hud.placeOf(grown.choices, name, FULL_HD), hud.placeOf(edge.choices, name, FULL_HD), what);
        }
        // with room for it the button stays exactly where it is
        const place = { at: 'middle', x: 10, y: 10, size: 90 };
        assert.equal(withSign(withPlace(EMPTY, 'mine', place, stage), 'mine', 'key', { size: 200 }, stage).choices.get('mine').place, place);
    }
});

test('the parts the player has not touched stand where the owner measured them', () => {
    const at = (name) => round(hud.boxOf(shape(name, FULL_HD), home(name, FULL_HD), FULL_HD));
    assert.deepEqual(at('radar'), [24, 100, 150, 150]);
    assert.deepEqual(at('health'), [809, 1004, 302, 8]);
    assert.deepEqual(['repair', 'armour', 'damage', 'speed', 'mine', 'gold'].map(at), [1556, 1606, 1656, 1706, 1756, 1806].map((x) => [x, 978, 44, 44]));
    assert.deepEqual(['nuclear', 'grenade', 'turret', 'hull', 'emoji'].map(at), [162, 212, 262, 312, 362].map((x) => [x, 978, 44, 44]));
    // (its ring's middle is 114,996)
    assert.deepEqual(at('overdrive'), [70, 952, 88, 88]);
    // the score is as far from the middle on both sides
    assert.deepEqual(hud.HUD_ROWS.score.map(at), [[753, 19, 62, 24], [817, 19, 100, 24], [928, 16, 64, 30], [1003, 19, 100, 24], [1105, 19, 62, 24]]);
    // the chat ends right over the box one types in, 16 from the window's side; the fund's right and lower sides are the game's own numbers
    assert.deepEqual([at('chat'), at('fund')], [[18, 518, 480, 184], [1920 - 70 - 112, 1080 - 154 - 28, 112, 28]]);
    // the key sign over a button and the number under it
    assert.deepEqual(round(hud.seenBoxOf(shape('repair', FULL_HD), home('repair', FULL_HD), FULL_HD)), [1556, 948, 44, 98]);
    assert.deepEqual(['nuclear', 'emoji', 'hull', 'overdrive'].map((name) => round(hud.seenBoxOf(shape(name, FULL_HD), home(name, FULL_HD), FULL_HD))), [[162, 978, 44, 68], [362, 948, 44, 74], [312, 978, 44, 44], [70, 922, 88, 118]]);
});

test('the kill log is a share of the window, as high as the lines that fit, 7 at most', () => {
    const at = (w, h, unit) => round(hud.boxOf(shape('log', { w, h, unit }), home('log', { w, h, unit }), { w, h, unit }));
    assert.deepEqual(at(1920, 1080, 1), [1344, 216, 537.6, 7 * 35 - 13]);
    assert.deepEqual(at(1920, 1080, 1.5), [1344, 216, 537.6, (6 * 35 - 13) * 1.5]);
    assert.deepEqual(at(1280, 720, 1), [896, 144, 358.4, 6 * 35 - 13]);
    // too low for one line: one all the same
    assert.deepEqual(at(400, 100, 1), [280, 20, 112, 22]);
});

test("the chat is at its share of the window, and is brought in from no side in a window wider than 16:9", () => {
    const at = (w, h, unit) => round(hud.boxOf(shape('chat', { w, h, unit }), home('chat', { w, h, unit }), { w, h, unit }));
    assert.deepEqual([at(1280, 720, 1), at(1920, 1080, 1.5), at(2560, 1080, 1)], [[12, 284, 480, 184], [18, 426, 720, 276], [24, 518, 480, 184]]);
});

test('a moved part lands where it was dropped, hangs on the nearest point, and its place is in whole numbers', () => {
    const radar = home('radar', FULL_HD);
    for (const [dx, dy, at] of [[0, 0, 'top-left'], [800, 0, 'top'], [1700, 400, 'right'], [860, 360, 'middle'], [1700, 800, 'bottom-right'], [10, 820, 'bottom-left']]) {
        const place = movedPlace(shape('radar', FULL_HD), radar, dx, dy, FULL_HD);
        assert.equal(place.at, at);
        assert.deepEqual(round(hud.boxOf(shape('radar', FULL_HD), place, FULL_HD)), [24 + dx, 100 + dy, 150, 150], at);
    }
    for (const stage of STAGES) {
        const place = movedPlace(shape('gold', stage), home('gold', stage), -333.3, -222.2, stage);
        assert.deepEqual([place.x, place.y, place.size].map(Number.isInteger), [true, true, true]);
        const was = hud.boxOf(shape('gold', stage), home('gold', stage), stage);
        const is = hud.boxOf(shape('gold', stage), place, stage);
        assert.ok(Math.abs(is.x - was.x + 333.3) <= stage.unit / 2 + 0.001 && Math.abs(is.y - was.y + 222.2) <= stage.unit / 2 + 0.001);
    }
});

test('a part can never leave the window, with its key sign and its number, nor by growing', () => {
    for (const window of STAGES) {
        // (what is as wide as the window has its own test below)
        for (const name of hud.HUD_PART_NAMES.filter((one) => one !== 'destroy')) {
            const stage = stageFor(name, window);
            for (const size of [50, 100, 200]) {
                for (const [dx, dy] of [[-9999, -9999], [9999, 9999], [9999, -9999], [0, 9999]]) {
                    const place = sizedPlace(shape(name, stage), movedPlace(shape(name, stage), home(name, stage), dx, dy, stage), size, stage);
                    const seen = hud.seenBoxOf(shape(name, stage), place, stage);
                    const far = stage.unit / 2 + 0.001;
                    // (the chat and Magnum's two at their biggest can be wider than a small window: then they stand against the left edge)
                    const [wide, bigger] = [seen.x + seen.w <= stage.w + far, seen.w > stage.w];
                    assert.ok(seen.x >= -far && seen.y >= -far && (bigger ? seen.x <= far : wide) && seen.y + seen.h <= stage.h + far, `${name} ${JSON.stringify(place)}`);
                    if (bigger) assert.ok(['chat', 'magnum'].includes(name) && size === 200, name);
                }
            }
        }
    }
    // a window too small for the part: it stands against the left and the top edge
    const tiny = { w: 100, h: 60, unit: 1 };
    const { x, y } = hud.boxOf(shape('radar', tiny), movedPlace(shape('radar', tiny), home('radar', tiny), 50, 50, tiny), tiny);
    assert.ok(Math.abs(x) <= 0.5 && Math.abs(y) <= 0.5);
});

test("each design of Magnum's two: the page shows it where the battle draws it, by a box of its own", () => {
    assert.deepEqual(hud.GAME_GAUGES.box, { w: 410, h: 56, top: -56 });
    for (const design of Object.keys(hud.MAGNUM_DESIGNS)) {
        const choices = new Map([['magnum', { designs: { gauges: design } }]]);
        for (const stage of STAGES) {
            assert.deepEqual(round(hud.boxOf(shape('magnum', stage, choices), hud.placeOf(choices, 'magnum', stage), stage)), magnumBox(null, stage, design), `${design}, not moved`);
            for (const at of Object.keys(hud.HUD_POINTS)) {
                const place = { at, x: 37, y: -21, size: 140 };
                assert.deepEqual(round(hud.boxOf(shape('magnum', stage, choices), place, stage)), magnumBox(place, stage, design), `${design}, ${at}, ${JSON.stringify(stage)}`);
            }
        }
    }
});

test("another design is no place: a part that was not moved stays so, one that was stays as far from its own place, and in the window", () => {
    const pick = (draft, design, stage = FULL_HD) => hud.withDesign(draft, 'magnum', ['gauges'], design, stage);
    const magnum = ({ choices }) => choices.get('magnum');
    const middle = (draft, stage) => {
        const { y, h } = hud.boxOf(shape('magnum', stage, draft.choices), hud.placeOf(draft.choices, 'magnum', stage), stage);
        return (y + h / 2 - stage.h / 2) / stage.unit;
    };
    const own = (design) => (design === undefined ? hud.GAME_GAUGES : hud.MAGNUM_DESIGNS[design]).box;
    const names = Object.keys(hud.MAGNUM_DESIGNS);
    for (const design of names) {
        assert.deepEqual([magnum(pick(EMPTY, design)), pick(pick(EMPTY, design), undefined).choices.size], [{ designs: { gauges: design } }, 0]);
        // moved 60 up and 90 left of its own place, and sized: the same with every other design, there and back
        const place = { at: 'middle', x: -90, y: -28 - 60, size: 80 };
        const start = withPlace(EMPTY, 'magnum', place, FULL_HD);
        for (const other of [...names, undefined]) {
            const moved = pick(pick(start, design), other);
            const { top, h } = own(other);
            assert.ok(Math.abs(middle(moved, FULL_HD) - (top + h / 2 - 60)) < 0.51, `${design} ${other}`);
            assert.deepEqual([magnum(moved).place.at, magnum(moved).place.x, magnum(moved).place.size], ['middle', -90, 80]);
        }
        assert.deepEqual(magnum(pick(pick(start, design), undefined)), { place });
        // one at the window's edge hangs there, whatever its size
        for (const stage of STAGES) {
            const low = withPlace(EMPTY, 'magnum', { at: 'bottom', x: 0, y: 0, size: 200 }, stage);
            const draft = pick(low, design, stage);
            const { x, y, w, h } = hud.boxOf(shape('magnum', stage, draft.choices), hud.placeOf(draft.choices, 'magnum', stage), stage);
            // (one wider than the window starts at its left side)
            assert.ok(x >= -0.51 * stage.unit && y >= -0.51 * stage.unit && x + Math.min(w, stage.w) <= stage.w + 0.51 * stage.unit && y + h <= stage.h + 0.51 * stage.unit, `${design} ${JSON.stringify(stage)} ${[x, y, w, h]}`);
        }
    }
});

test("a mark for one turret or for all three, beside the lock mark's size", () => {
    const lock = ({ choices }) => choices.get('lock');
    const place = { at: 'middle', x: 0, y: 0, size: 150 };
    const sized = withPlace(EMPTY, 'lock', place, FULL_HD);
    const one = hud.withDesign(sized, 'lock', ['gauss'], 'claws', FULL_HD);
    assert.deepEqual(lock(one), { place, designs: { gauss: 'claws' } });
    const all = hud.withDesign(one, 'lock', ['striker', 'gauss', 'terminator'], 'sight', FULL_HD);
    assert.deepEqual(lock(all), { place, designs: { striker: 'sight', gauss: 'sight', terminator: 'sight' } });
    const less = hud.withDesign(all, 'lock', ['striker'], undefined, FULL_HD);
    assert.deepEqual(lock(less), { place, designs: { gauss: 'sight', terminator: 'sight' } });
    assert.deepEqual(lock(hud.withDesign(less, 'lock', ['striker', 'gauss', 'terminator'], undefined, FULL_HD)), { place });
});

test('the lock mark stands in the middle and takes a size alone, wherever it is dropped or saved', () => {
    for (const stage of STAGES) {
        const middle = { at: 'middle', x: 0, y: 0, size: 100 };
        assert.deepEqual(hud.placeOf(EMPTY.choices, 'lock', stage), middle);
        assert.equal(withPlace(EMPTY, 'lock', { at: 'right', x: -40, y: 12, size: 100 }, stage).choices.size, 0);
        assert.deepEqual(withPlace(EMPTY, 'lock', { at: 'top', x: 70, y: 3, size: 160, edge: true }, stage).choices.get('lock'), { place: { ...middle, size: 160 } });
        const byHand = new Map([['lock', { place: { at: 'left', x: 5, y: 5, size: 70 } }]]);
        assert.deepEqual(hud.placeOf(byHand, 'lock', stage), { ...middle, size: 70 });
        const { x, y, w, h } = hud.boxOf(shape('lock', stage), hud.placeOf(byHand, 'lock', stage), stage);
        assert.deepEqual(round({ x: x + w / 2, y: y + h / 2, w, h }), round({ x: stage.w / 2, y: stage.h / 2, w: 70 * stage.unit, h: 70 * stage.unit }));
    }
});

test('an arrow key always moves a part by one, also where its point of the screen changes', () => {
    for (const stage of STAGES) {
        let place = home('radar', FULL_HD);
        for (let i = 0; i < 900; i++) {
            const was = hud.boxOf(shape('radar', stage), place, stage).x;
            place = nudgedPlace(shape('radar', stage), place, 1, 0, stage);
            const by = hud.boxOf(shape('radar', stage), place, stage).x - was;
            const end = stage.w - 150 * stage.unit;
            if (was + 1.5 * stage.unit > end) break;
            assert.ok(by > 0.49 * stage.unit && by < 1.51 * stage.unit, `${by} at ${was}`);
        }
    }
});

test('the slider keeps the point the part hangs on still, a handle keeps what is across from it still', () => {
    const right = { at: 'right', x: -24, y: 0, size: 100 };
    const grown = sizedPlace(shape('radar', FULL_HD), right, 160, FULL_HD);
    assert.deepEqual(grown, { ...right, size: 160 });
    assert.deepEqual(sizedPlace(shape('radar', FULL_HD), right, 7, FULL_HD).size, 50);
    assert.deepEqual(sizedPlace(shape('radar', FULL_HD), right, 999, FULL_HD).size, 200);

    const middle = { at: 'middle', x: 0, y: 0, size: 100 };
    for (const name of ['radar', 'repair', 'health']) {
        const was = hud.seenBoxOf(shape(name, FULL_HD), middle, FULL_HD);
        for (const [by, [right, down]] of Object.entries(hud.HUD_PULLS)) {
            const place = pulledPlace(shape(name, FULL_HD), middle, by, (right * was.w) / 2, (down * was.h) / 2, FULL_HD);
            const is = hud.seenBoxOf(shape(name, FULL_HD), place, FULL_HD);
            // (the bar is thin: over or under it the mouse goes further for as much)
            const isThin = name === 'health' && right === 0;
            assert.equal(place.size, isThin ? 110 : 150, `${name} ${by}`);
            const still = ({ x, y, w, h }) => [x + (w * (1 - right)) / 2, y + (h * (1 - down)) / 2];
            still(is).forEach((n, i) => assert.ok(Math.abs(n - still(was)[i]) <= 0.5 + 1e-6, `${name} ${by}`));
            // along a side the mouse changes nothing
            if (right === 0 || down === 0) assert.equal(pulledPlace(shape(name, FULL_HD), middle, by, right === 0 ? 90 : 0, down === 0 ? 90 : 0, FULL_HD).size, 100, `${name} ${by}`);
        }
    }
});

test('a part snaps to the margins, the middle and the other parts when it is near, and to nothing when it is not', () => {
    const box = (x, y) => ({ x, y, w: 100, h: 50 });
    assert.deepEqual(hud.snapped(box(20, 300), [], FULL_HD), { dx: 4, dy: 0, lineX: 24, lineY: null });
    assert.deepEqual(hud.snapped(box(913, 512), [], FULL_HD), { dx: -3, dy: 3, lineX: 960, lineY: 540 });
    assert.deepEqual(hud.snapped(box(1793, 1010), [], FULL_HD), { dx: 3, dy: -4, lineX: 1896, lineY: 1056 });
    assert.deepEqual(hud.snapped(box(400, 300), [], FULL_HD), { dx: 0, dy: 0, lineX: null, lineY: null });
    // beside another part: its left edge, and its middle
    assert.deepEqual(hud.snapped(box(402, 299), [{ x: 400, y: 200, w: 60, h: 250 }], FULL_HD), { dx: -2, dy: 1, lineX: 400, lineY: 325 });
    // the window's middle wins over another part's edge that is nearer
    assert.equal(hud.snapped(box(914, 300), [{ x: 913, y: 0, w: 1, h: 1 }], FULL_HD).lineX, 960);
    // the nearest line wins, and the margin grows with the interface size
    assert.equal(hud.snapped(box(400, 300), [{ x: 396, y: 0, w: 1, h: 1 }, { x: 401, y: 0, w: 1, h: 1 }], FULL_HD).lineX, 401);
    assert.equal(hud.snapped(box(34, 300), [], { ...FULL_HD, unit: 1.5 }).lineX, 36);
});

test('undo and redo go through the steps, a new change drops the redo, and 60 steps are kept', () => {
    const steps = hud.hudSteps();
    const [a, b, c] = [40, 50, 60].map((solid) => hud.withPart(EMPTY, 'radar', { solid }));
    assert.equal(steps.undo(a), null);
    steps.keep(EMPTY);
    steps.keep(a);
    assert.equal(steps.undo(b), a);
    assert.equal(steps.undo(a), EMPTY);
    assert.equal(steps.canUndo(), false);
    assert.equal(steps.redo(EMPTY), a);
    assert.equal(steps.redo(a), b);
    assert.equal(steps.undo(b), a);
    steps.keep(a);
    assert.equal(steps.canRedo(), false);
    assert.equal(steps.redo(c), null);
    for (let i = 0; i < 100; i++) steps.keep(a);
    let count = 0;
    while (steps.undo(a) !== null) count++;
    assert.equal(count, 60);
});

test('what is put back to the game is no change', () => {
    const moved = withPlace(EMPTY, 'mine', movedPlace(shape('mine', FULL_HD), home('mine', FULL_HD), -100, -100, FULL_HD), FULL_HD);
    assert.equal(moved.choices.has('mine'), true);
    assert.equal(hud.sameDraft(moved, EMPTY), false);
    const back = withPlace(moved, 'mine', movedPlace(shape('mine', FULL_HD), moved.choices.get('mine').place, 100, 100, FULL_HD), FULL_HD);
    assert.equal(back.choices.has('mine'), false);
    assert.equal(hud.sameDraft(back, EMPTY), true);
    assert.equal(EMPTY.choices.size, 0);
    // the kill log's own place is a share of the window, so never in whole numbers: moved there and back it is no change either (in a wide
    // window it stands out of the game's sides; brought in between them and back out it can land one pixel aside)
    for (const stage of STAGES) {
        const far = withPlace(EMPTY, 'log', movedPlace(shape('log', stage), home('log', stage), -20 * stage.unit, 40 * stage.unit, stage), stage);
        assert.equal(far.choices.has('log'), true);
        assert.equal(withPlace(far, 'log', movedPlace(shape('log', stage), far.choices.get('log').place, 20 * stage.unit, -40 * stage.unit, stage), stage).choices.size, 0, JSON.stringify(stage));
    }

    const pink = hud.withPart(hud.withPart(EMPTY, 'health', { solid: 40 }), 'health', { colours: { fill: '#ff4fd8' } });
    assert.deepEqual(pink.choices.get('health'), { solid: 40, colours: { fill: '#ff4fd8' } });
    assert.deepEqual(hud.withPart(pink, 'health', { solid: undefined, colours: {} }).choices.size, 0);
    assert.equal(hud.sameDraft(EMPTY, { ...EMPTY, others: false }), false);
    // the signs stay through any other change, and go when nothing is left of them
    const signed = hud.withPart(hud.withPart(EMPTY, 'mine', { signs: { key: { off: true } } }), 'mine', { solid: 40 });
    assert.deepEqual(signed.choices.get('mine'), { solid: 40, signs: { key: { off: true } } });
    assert.equal(hud.withPart(signed, 'mine', { solid: undefined, signs: {} }).choices.size, 0);
});

test("the game's interface size slider, and the usual size when it is not known", () => {
    const sizes = [['0', 0.75], ['25', 0.875], ['50', 1], ['75', 1.25], ['100', 1.5]];
    for (const [slider, scale] of sizes) assert.equal(hud.interfaceScale([slider]), scale, slider);
    assert.equal(hud.interfaceScale(['100', '100']), 1.5);
    for (const unknown of [[], ['0', '100'], [''], ['big'], ['-1'], ['101']]) assert.equal(hud.interfaceScale(unknown), 1, JSON.stringify(unknown));
});

test("the self-destruct stripes are as wide as the window at every size and only grow higher, wherever they are dropped or saved", () => {
    const card = { w: 330, h: 420 };
    for (const stage of STAGES) {
        const home = { at: 'top', x: 0, y: 0, size: 100 };
        assert.deepEqual(hud.placeOf(EMPTY.choices, 'destroy', stage), home);
        assert.equal(withPlace(EMPTY, 'destroy', { at: 'left', x: 40, y: 12, size: 100 }, stage).choices.size, 0);
        for (const size of [50, 100, 115, 200]) {
            const byHand = new Map([['destroy', { place: { at: 'bottom-right', x: -5, y: -90, size, edge: true } }]]);
            assert.deepEqual(hud.placeOf(byHand, 'destroy', stage), { ...home, size });
            const seen = hud.boxOf(shape('destroy', stage, byHand), hud.placeOf(byHand, 'destroy', stage), stage);
            assert.deepEqual(round(seen).map((n) => n + 0), round({ x: 0, y: 0, w: stage.w, h: (0.05 * stage.h * size) / 100 }), `${size} ${JSON.stringify(stage)}`);
            // the card goes under them, clear of the bar at the top
            if (stage.w < 1280 || stage.h < 720) continue;
            const em = stage.h / 67.5;
            const tools = { x: stage.w / 2 - 32 * em, y: 0.1 * stage.h + 5.5 * em, w: 64 * em, h: 7.4 * em };
            const box = { ...hud.cardSpot(seen, card, tools, stage), ...card };
            assert.deepEqual([hud.overlap(box, seen), hud.overlap(box, tools), box.y + box.h <= stage.h - 12], [false, false, true]);
        }
    }
});

test('the nine spots put what the player sees against the margins or in the middle', () => {
    for (const stage of [FULL_HD, { w: 1280, h: 720, unit: 0.75 }]) {
        for (const name of hud.HUD_PART_NAMES.filter((one) => one !== 'destroy')) {
            for (const spot of Object.keys(hud.HUD_POINTS)) {
                const [across, down] = hud.HUD_POINTS[spot];
                const seen = hud.seenBoxOf(shape(name, stage), spotPlace(shape(name, stage), home(name, stage), spot, stage), stage);
                const margin = 24 * stage.unit;
                const x = [margin, (stage.w - seen.w) / 2, stage.w - margin - seen.w][across * 2];
                const y = [margin, (stage.h - seen.h) / 2, stage.h - margin - seen.h][down * 2];
                assert.ok(Math.abs(seen.x - x) <= 0.5 * stage.unit + 1e-6 && Math.abs(seen.y - y) <= 0.5 * stage.unit + 1e-6, `${name} ${spot}`);
            }
        }
    }
});

test('the card is always whole on the window, never on the part when a side has room, and clear of the bar at the top', () => {
    const card = { w: 330, h: 420 };
    for (const window of [FULL_HD, { w: 1280, h: 720, unit: 0.75 }]) {
        // (under the battle messages, two rows high)
        const [em, w] = [window.h / 67.5, window.w];
        const tools = { x: w / 2 - 32 * em, y: 0.1 * window.h + 5.5 * em, w: 64 * em, h: 7.4 * em };
        for (const name of hud.HUD_PART_NAMES.filter((one) => one !== 'destroy')) {
            const stage = stageFor(name, window);
            for (const size of [50, 100, 200]) {
                for (const spot of Object.keys(hud.HUD_POINTS)) {
                    const seen = hud.seenBoxOf(shape(name, stage), spotPlace(shape(name, stage), { ...home(name, stage), size }, spot, stage), stage);
                    const at = hud.cardSpot(seen, card, tools, stage);
                    const box = { ...at, ...card };
                    const what = `${name} ${size} ${spot} ${stage.w}`;
                    assert.ok(at.x >= 12 && at.y >= 12 && at.x + card.w <= stage.w - 12 && at.y + card.h <= stage.h - 12, `off the window: ${what}`);
                    // (the kill log, the chat, its box, Magnum's two and the target warning at their biggest, in the middle of a small window, leave no room anywhere)
                    const beside = Math.max(seen.x, stage.w - seen.x - seen.w) >= card.w + 40;
                    const above = Math.max(seen.y - tools.y - tools.h, stage.h - seen.y - seen.h) >= card.h + 40;
                    const full = { log: ['top', 'middle', 'bottom'], chatBox: ['middle', 'bottom'], chat: ['top', 'middle', 'bottom'], magnum: ['middle', 'bottom'], alert: ['middle', 'bottom'] }[name]?.includes(spot) === true && size === 200 && stage.w === 1280;
                    assert.equal(beside || above, !full, what);
                    if (beside || above) assert.equal(hud.overlap(box, seen), false, `on the part: ${what}`);
                    assert.equal(hud.overlap(box, tools), false, `on the bar: ${what}`);
                }
            }
        }
    }
    // a part as wide as the window: under it at the top, over it at the bottom
    const wide = (y) => hud.cardSpot({ x: 10, y, w: 1900, h: 30 }, card, { x: 0, y: 0, w: 0, h: 0 }, FULL_HD);
    assert.deepEqual([wide(20), wide(1000)], [{ x: 795, y: 74 }, { x: 795, y: 556 }]);
});

test('each part is in one tab of its own beside the one with all of them, and the team colours in theirs', () => {
    assert.deepEqual([...hud.partsOf('all')].sort(), [...hud.HUD_PART_NAMES].sort());
    assert.equal(hud.partsOf('teams').size, 0);
    assert.equal(hud.tabOf('teams'), 'teams');
    for (const name of hud.HUD_PART_NAMES) {
        const tabs = hud.HUD_TAB_NAMES.filter((tab) => tab !== 'all' && hud.partsOf(tab).has(name));
        assert.deepEqual([tabs.length, tabs[0]], [1, hud.tabOf(name)], name);
        // ... with the whole of its row
        const row = hud.rowOf(name);
        if (row !== null) assert.ok(hud.namesOf({ name, whole: true }).every((other) => hud.partsOf(tabs[0]).has(other)), name);
    }
});

test('what changed between two layouts is told by name, a part, the team colours or one that is gone', () => {
    const one = hud.withPart(hud.withPart(EMPTY, 'radar', { solid: 40 }), 'mine', { off: true });
    const two = hud.withColour(hud.withPart(one, 'radar', { solid: 50 }), 'teams', 'allies', '#40e0d0');
    assert.deepEqual([hud.changedIn(one, one), hud.changedIn(EMPTY, one), hud.changedIn(one, EMPTY), hud.changedIn(one, two).toSorted()], [[], ['radar', 'mine'], ['radar', 'mine'], ['radar', 'teams']]);
});

test("one colour changes alone, and the game's own takes it away", () => {
    const both = hud.withColour(hud.withColour(EMPTY, 'health', 'fill', '#ff4fd8'), 'health', 'rest', '#2b1052');
    assert.deepEqual(both.choices.get('health'), { colours: { fill: '#ff4fd8', rest: '#2b1052' } });
    const one = hud.withColour(both, 'health', 'fill', undefined);
    assert.deepEqual(one.choices.get('health'), { colours: { rest: '#2b1052' } });
    assert.equal(hud.withColour(one, 'health', 'rest', undefined).choices.size, 0);
});

test('how solid a colour is, in whole percents, read as it was written, and a whole one is saved short', () => {
    assert.deepEqual([hud.solidOf('#ff4fd8'), hud.solidOf('#ff4fd800'), hud.solidOf('#1a1a1a80')], [100, 0, 50]);
    assert.deepEqual([['#ff4fd800', 100], ['#ff4fd8', 0], ['#1a1a1a', 50], ['#1a1a1a', 25]].map(([colour, percent]) => hud.solidColour(colour, percent)), ['#ff4fd8', '#ff4fd800', '#1a1a1a80', '#1a1a1a40']);
    for (let percent = 0; percent <= 100; percent++) assert.equal(hud.solidOf(hud.solidColour('#ff4fd8', percent)), percent);
});

// ---- a whole row (52c) ----

const LEFT = ['nuclear', 'grenade', 'turret', 'hull', 'emoji'];
const SUPPLY_ROW = ['repair', 'armour', 'damage', 'speed', 'mine', 'gold'];
// (a row's parts have the same place in every window)
const parts = (draft, names) => hud.membersOf(draft.choices, names, FULL_HD);
const puts = (draft, names, sum, ...rest) => hud.withPlaces(draft, names, hud[sum](parts(draft, names), ...rest), FULL_HD);
const boxes = (draft, names, stage) => names.map((name) => hud.boxOf(shape(name, stage, draft.choices), hud.placeOf(draft.choices, name, stage), stage));
const seenIn = (draft, names, stage) => hud.seenOf(parts(draft, names), stage);
const inside = (seen, stage, far = stage.unit / 2 + 0.001) => seen.x >= -far && seen.y >= -far && seen.x + seen.w <= stage.w + far && seen.y + seen.h <= stage.h + far;
// how far each button is from the one before it, in interface pixels
const steps = (draft, names, stage) => boxes(draft, names, stage).map((box, i, all) => (i === 0 ? 0 : (box.x - all[i - 1].x) / stage.unit)).slice(1).map((n) => Math.round(n * 1000) / 1000);

test('a button is in its row, and every other part is alone', () => {
    assert.deepEqual([hud.namesOf({ name: 'mine', whole: true }), hud.namesOf({ name: 'hull', whole: true })], [SUPPLY_ROW, LEFT]);
    assert.deepEqual([hud.namesOf(null), hud.namesOf({ name: 'mine', whole: false })], [[], ['mine']]);
    for (const name of ['effects', 'health', 'reload']) assert.deepEqual([hud.rowOf(name), hud.namesOf({ name, whole: true })], ['tank', ['effects', 'health', 'reload']]);
    for (const name of ['radar', 'log', 'overdrive']) assert.deepEqual([hud.rowOf(name), hud.namesOf({ name, whole: true })], [null, [name]]);
});

test('a row moves as one: the gaps stay, it never leaves the window, and all of it hangs on one point, so it is a row in any other window too', () => {
    for (const names of [LEFT, SUPPLY_ROW]) {
        for (const stage of STAGES) {
            for (const [dx, dy] of [[0, 0], [-333.3, -222.2], [300, -400], [-700, -500], [9999, 9999], [-9999, -9999], [9999, -9999]]) {
                const draft = puts(EMPTY, names, 'movedPlaces', dx, dy, stage);
                const what = `${names[0]} ${dx} ${dy} ${JSON.stringify(stage)}`;
                assert.deepEqual(steps(draft, names, stage), names.slice(1).map(() => 50), what);
                assert.ok(inside(seenIn(draft, names, stage), stage), what);
                const places = names.map((name) => hud.placeOf(draft.choices, name, FULL_HD));
                assert.equal(new Set(places.map(({ at, y }) => `${at} ${y}`)).size, 1, what);
                for (const other of STAGES) assert.deepEqual(steps(draft, names, other), names.slice(1).map(() => 50), `${what}, in another window`);
                assert.deepEqual(places.flatMap(({ x, y }) => [x, y]).filter((n) => !Number.isInteger(n)), []);
            }
        }
    }
});

test("a row grows with its gaps from the point it hangs on, or from its corner, and back at 100% it is the game's again", () => {
    for (const names of [LEFT, SUPPLY_ROW]) {
        for (const stage of STAGES) {
            const was = seenIn(EMPTY, names, stage);
            const big = puts(EMPTY, names, 'sizedPlaces', 150, stage);
            assert.equal(hud.sizeOf(parts(big, names)), 150);
            const is = seenIn(big, names, stage);
            if (is.x > 1 && is.x + is.w < stage.w - 1) {
                assert.deepEqual(steps(big, names, stage), names.slice(1).map(() => 75));
                // the edge of the window it hangs on
                const side = ({ x, w }) => (names === LEFT ? x : x + w);
                const own = (draft) => boxes(draft, names, stage).at(names === LEFT ? 0 : -1);
                assert.ok(Math.abs(side(own(big)) - side(own(EMPTY))) <= stage.unit / 2 + 0.001 && Math.abs(is.w / was.w - 1.5) < 0.02, `${names[0]} ${JSON.stringify(stage)}`);
            }
            assert.ok(inside(is, stage));
            assert.equal(hud.withPlaces(big, names, hud.sizedPlaces(parts(EMPTY, names), 100, stage), stage).choices.size, 0);
        }
        const free = puts(EMPTY, names, 'movedPlaces', names === LEFT ? 400 : -400, -400, FULL_HD);
        const [was, half] = [seenIn(free, names, FULL_HD), 0.5];
        const pulled = puts(free, names, 'pulledPlaces', 'se', was.w * half, was.h * half, FULL_HD);
        const is = seenIn(pulled, names, FULL_HD);
        assert.ok(Math.abs(is.x - was.x) <= 1 && Math.abs(is.y - was.y) <= 1, names[0]);
        assert.deepEqual([hud.sizeOf(parts(pulled, names)), steps(pulled, names, FULL_HD)], [150, names.slice(1).map(() => 75)]);
        for (const size of [7, 999]) assert.ok(parts(puts(EMPTY, names, 'sizedPlaces', size, FULL_HD), names).every(({ place }) => place.size === (size === 7 ? 50 : 200)));
    }
});

test('the effects and the two bars move and grow as one, and the bars never lie on each other', () => {
    const TANK = ['effects', 'health', 'reload'];
    for (const stage of STAGES) {
        const down = (draft) => boxes(draft, TANK, stage).map(({ y }, i, all) => (i === 0 ? 0 : (y - all[i - 1].y) / stage.unit)).slice(1).map((n) => Math.round(n));
        assert.deepEqual(down(EMPTY), [37, 9]);
        for (const [dx, dy] of [[-300, -200], [9999, -9999], [-9999, 9999]]) {
            const moved = puts(EMPTY, TANK, 'movedPlaces', dx, dy, stage);
            assert.deepEqual([down(moved), inside(seenIn(moved, TANK, stage), stage)], [[37, 9], true]);
            for (const other of STAGES) assert.deepEqual(boxes(moved, TANK, other).map(({ y }, i, all) => (i === 0 ? 0 : Math.round((y - all[i - 1].y) / other.unit))), [0, 37, 9]);
        }
        for (const size of [50, 150, 200]) {
            const grown = puts(EMPTY, TANK, 'sizedPlaces', size, stage);
            const [, health, reload] = boxes(grown, TANK, stage);
            assert.ok(Math.abs(reload.y - health.y - (9 * size * stage.unit) / 100) <= stage.unit + 0.001 && health.y + health.h <= reload.y + 0.001, `${size} ${JSON.stringify(stage)}`);
            assert.ok(inside(seenIn(grown, TANK, stage), stage));
        }
    }
});

test('a row of several sizes keeps its shares: it stops growing at its biggest and shrinking at its smallest one', () => {
    const mixed = hud.withPlaces(EMPTY, ['mine'], [{ ...home('mine', FULL_HD), size: 150 }], FULL_HD);
    const sizes = (size) => parts(puts(mixed, SUPPLY_ROW, 'sizedPlaces', size, FULL_HD), SUPPLY_ROW).map(({ place }) => place.size);
    assert.equal(hud.sizeOf(parts(mixed, SUPPLY_ROW)), 150);
    assert.deepEqual(sizes(180), [120, 120, 120, 120, 180, 120]);
    assert.deepEqual(sizes(200), [133, 133, 133, 133, 200, 133]);
    assert.deepEqual(sizes(50), [50, 50, 50, 50, 75, 50]);
});

test('a row stands on the nine spots by what the player sees of it, a button that is off goes along and never leaves the window', () => {
    for (const names of [LEFT, SUPPLY_ROW]) {
        const off = hud.withPart(EMPTY, names.at(-1), { off: true });
        for (const [draft, on] of [[EMPTY, names], [off, names.slice(0, -1)]]) {
            for (const spot of Object.keys(hud.HUD_POINTS)) {
                const put = puts(draft, names, 'spotPlaces', spot, FULL_HD);
                const [across, down] = hud.HUD_POINTS[spot];
                const seen = seenIn(put, names, FULL_HD);
                assert.deepEqual(round(seen), round(seenIn(put, on, FULL_HD)), 'what is off counts');
                const [x, y] = [24 + (1920 - 48 - seen.w) * across, 24 + (1080 - 48 - seen.h) * down];
                assert.ok(Math.abs(seen.x - x) <= 0.501 && Math.abs(seen.y - y) <= 0.501, `${names[0]} ${spot}`);
                assert.ok(names.every((name) => inside(seenIn(put, [name], FULL_HD), FULL_HD)), spot);
            }
        }
        // all of it off: it can still be moved
        const none = names.reduce((draft, name) => hud.withPart(draft, name, { off: true }), EMPTY);
        assert.deepEqual(round(seenIn(none, names, FULL_HD)), round(seenIn(EMPTY, names, FULL_HD)));
    }
    // a row longer than the window: each of its buttons is still on it
    const tiny = { w: 200, h: 300, unit: 1 };
    const put = puts(EMPTY, SUPPLY_ROW, 'movedPlaces', 0, 0, tiny);
    assert.ok(SUPPLY_ROW.every((name) => inside(seenIn(put, [name], tiny), tiny)));
});

test('a sign goes on every button of the row that has it, and one that grows over the edge pushes the whole row in', () => {
    const low = puts(EMPTY, LEFT, 'movedPlaces', 0, 9999, FULL_HD);
    const grown = hud.withSign(low, LEFT, 'count', { size: 200 }, FULL_HD);
    assert.deepEqual(LEFT.map((name) => grown.choices.get(name).signs), [{ count: { size: 200 } }, { count: { size: 200 } }, undefined, undefined, undefined]);
    assert.ok(inside(seenIn(grown, LEFT, FULL_HD), FULL_HD));
    const ys = (draft) => new Set(boxes(draft, LEFT, FULL_HD).map(({ y }) => y));
    assert.deepEqual([ys(grown).size, [...ys(low)][0] - [...ys(grown)][0]], [1, 20]);
    // with room for it nothing moves
    assert.equal([...hud.withSign(EMPTY, LEFT, 'key', { size: 200 }, FULL_HD).choices.values()].some(({ place }) => place !== undefined), false);
});

// ---- the ready-made looks (52g) ----

// the window as it is in the game: its interface pixel grows with the window, times the interface size slider (0.75 to 1.5)
const REAL = STAGES.map((stage) => ({ ...stage, unit: (Math.min((stage.h * 1600) / 1080, stage.w) / 1600) * stage.unit, slider: stage.unit }));
const lookBoxes = (choices, stage) =>
    new Map(
        hud.HUD_PART_NAMES.filter((name) => choices.get(name)?.off !== true).map((name) => {
            const on = stageFor(name, stage);
            return [name, hud.seenBoxOf(shape(name, on, choices), hud.placeOf(choices, name, on), on)];
        }),
    );

test('each ready-made look comes back whole from the saved text, and the battle draws its parts where the page shows them', () => {
    assert.deepEqual(hud.HUD_LOOK_NAMES, ['default', 'clean', 'close', 'big']);
    for (const name of hud.HUD_LOOK_NAMES) {
        const look = hud.HUD_LOOKS[name];
        assert.deepEqual([...hud.readHudChoices(hud.writeHudChoices(null, look))].sort(), [...look].sort(), name);
        for (const [part, { place }] of look) {
            if (place === undefined) continue;
            for (const stage of REAL) assert.deepEqual(round(hud.boxOf(shape(part, stage, look), hud.placeOf(look, part, stage), stage)), engineBox(part, place, stage), `${name}, ${part}`);
        }
    }
});

test('no part of a ready-made look leaves the window or lies on another one', () => {
    // (what stands behind all others, what stands on an enemy, and Magnum's, whose box is mostly empty)
    const free = new Set(['destroy', 'lock', 'magnum']);
    const crossed = (boxes) => {
        const names = [...boxes.keys()].filter((name) => !free.has(name));
        return names.flatMap((a, i) => names.slice(i + 1).filter((b) => hud.overlap(boxes.get(a), boxes.get(b))).map((b) => `${a} on ${b}`));
    };
    const bad = [];
    for (const name of hud.HUD_LOOK_NAMES) {
        for (const stage of REAL) {
            const boxes = lookBoxes(hud.HUD_LOOKS[name], stage);
            const where = `${name}, ${stage.w} by ${stage.h}, slider ${stage.slider}`;
            for (const [part, { x, y, w, h }] of boxes) if (hud.HUD_LOOKS[name].get(part)?.place !== undefined && (x < 0 || y < 0 || x + w > stage.w + 0.01 || y + h > stage.h + 0.01)) bad.push(`${where}: ${part} is out`);
            // (what lies on another in the game's own screen is no doing of the look)
            const before = new Set(crossed(lookBoxes(EMPTY.choices, stage)));
            // (Big at the end of the game's slider: all is 1.5 as big already, and 140% of that has no room. Its line on the page says so)
            if (name === 'big' && stage.slider === 1.5) continue;
            for (const pair of crossed(boxes)) if (!before.has(pair)) bad.push(`${where}: ${pair}`);
        }
    }
    assert.deepEqual(bad, []);
});

// ---- the colour themes (52h) ----

test('a colour theme has a colour for every part that takes one but the warnings, and what is written or drawn on it can be read', () => {
    assert.deepEqual(Object.keys(hud.HUD_COLOUR_THEMES), [...hud.HUD_COLOUR_NAMES]);
    // how far apart two colours are to the eye, 1 to 21; a see-through ground lies over snow, the lightest there is
    const light = (rgb) => rgb.map((n) => (n / 255 <= 0.04045 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4)).reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0);
    const seen = (colour) => {
        const [r, g, b, solid] = hud.rgbaOf(colour);
        return [r, g, b].map((n) => n * solid + 255 * (1 - solid));
    };
    const apart = (a, b) => {
        const [low, high] = [a, b].map((colour) => light(seen(colour))).sort((one, other) => one - other);
        return (high + 0.05) / (low + 0.05);
    };
    const ON = { letter: 'key', icon: 'ground', text: 'ground', percent: 'ground', fill: 'rest', angle: 'rest', power: 'rest', target: 'rest', ring: 'rest', wait: 'ground' };
    const bad = [];
    for (const [theme, looks] of Object.entries(hud.HUD_COLOUR_THEMES)) {
        assert.deepEqual(hud.HUD_PART_NAMES.filter((name) => hud.HUD_PARTS[name].colours.length > 0 && looks[name] === undefined), ['destroy', 'alert'], theme);
        assert.equal(looks.effects.colours.harm, undefined, theme);
        // (the supplies' own pictures keep their colours)
        assert.equal(looks.repair.colours.icon, undefined, theme);
        const parts = Object.fromEntries(Object.entries(looks));
        assert.deepEqual(Object.fromEntries(hud.readHudChoices(JSON.stringify({ v: 1, parts }))), parts, `${theme}: a colour that cannot be saved`);
        for (const [name, { colours }] of Object.entries(looks)) {
            const all = { ...hud.GAME_COLOURS[name], ...colours };
            for (const [front, back] of Object.entries(ON)) {
                // (a colour the theme leaves to the game is the game's own matter; the XP bar's rest is its second colour, half there)
                if (colours[front] === undefined || all[back] === undefined || name === 'xpBar') continue;
                const by = apart(all[front], all[back]);
                if (by < (front === 'letter' ? 4.5 : 3)) bad.push(`${theme}, ${name}: ${front} on ${back}, ${by.toFixed(1)}`);
            }
        }
    }
    assert.deepEqual(bad, []);
});

test('the two bars of a colour theme are told apart, and so are two themes', () => {
    // how far apart two colours are as the eye tells them (OKLab): 0.1 is another colour at a glance
    const lab = (colour) => {
        const [r, g, b] = hud.rgbaOf(colour).slice(0, 3).map((n) => (n / 255 <= 0.04045 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4));
        const [l, m, s] = [[0.4122, 0.5363, 0.0514], [0.2119, 0.6807, 0.1074], [0.0883, 0.2817, 0.63]].map(([x, y, z]) => Math.cbrt(x * r + y * g + z * b));
        return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s];
    };
    const apart = (a, b) => Math.hypot(...lab(a).map((n, i) => n - lab(b)[i]));
    const bars = Object.entries(hud.HUD_COLOUR_THEMES).map(([theme, { health, reload }]) => [theme, health.colours.fill, reload.colours.fill]);
    for (const [theme, health, reload] of bars) assert.ok(apart(health, reload) > 0.15, theme);
    for (const [i, [one, health, reload]] of bars.entries()) {
        for (const [other, health2, reload2] of bars.slice(i + 1)) assert.ok(apart(health, health2) + apart(reload, reload2) > 0.2, `${one} and ${other}`);
    }
});

test('a theme takes the place of another, full or of colours; a colour theme sets aside his colours alone, and any look goes with it', () => {
    const place = { at: 'right', x: 0, y: 0, size: 60 };
    const own = { health: { colours: { fill: '#123456' }, solid: 40 }, destroy: { colours: { glow: '#123456' } }, lock: { designs: { gauss: 'corners' }, colours: { ring: '#123456' } }, radar: { place }, teams: { colours: { allies: '#40e0d0' } } };
    const draft = { choices: hud.readHudChoices(JSON.stringify({ v: 1, parts: own })), others: true };
    const on = ({ choices }) => [hud.themeOf(choices), hud.colourThemeOf(choices)];
    const [demonic, neon] = [hud.wearingTheme(draft, 'demonic'), hud.wearingTheme(draft, 'neon')];
    assert.deepEqual([on(demonic), on(neon)], [['demonic', null], [null, 'neon']]);
    assert.ok(hud.sameDraft(hud.wearingTheme(demonic, 'neon'), neon) && hud.sameDraft(hud.wearingTheme(neon, 'demonic'), demonic));
    assert.ok(hud.sameDraft(hud.wearingTheme(neon, null), draft), 'his own are not back');
    const seen = Object.fromEntries(hud.colouredChoices(neon.choices));
    const { neon: looks } = hud.HUD_COLOUR_THEMES;
    assert.deepEqual([seen.health, seen.destroy, seen.lock, seen.radar, seen.teams], [{ solid: 40, ...looks.health }, undefined, { designs: { gauss: 'corners' }, ...looks.lock }, { place }, own.teams]);
    assert.equal(hud.colouredChoices(draft.choices), draft.choices);
    // (a full theme is not its matter)
    assert.equal(hud.colouredChoices(demonic.choices), demonic.choices);
    for (const name of hud.HUD_LOOK_NAMES) {
        // it draws no frame, so the look's places are those of the game's own theme
        const dressed = hud.withLook(neon, name);
        assert.deepEqual(on(dressed), [null, 'neon'], name);
        assert.ok(hud.sameDraft(hud.wearingTheme(dressed, null), hud.withLook(draft, name)), name);
        assert.ok(hud.sameDraft(hud.wearingTheme(hud.withLook(demonic, name), 'neon'), dressed), name);
    }
});

test('Default puts every part back to the game and leaves the theme and the team colours', () => {
    const teams = { colours: { allies: '#40e0d0' } };
    const parts = { mine: { off: true }, radar: { solid: 20, place: { at: 'right', x: 0, y: 0, size: 60 } }, health: { colours: { fill: '#ff4fd8' } }, teams };
    const before = hud.wearingTheme({ choices: hud.readHudChoices(JSON.stringify({ v: 1, parts })), others: true }, 'ice');
    assert.deepEqual(Object.fromEntries(hud.withLook(before, 'default').choices), { teams, theme: { designs: { screen: 'ice' } } });
    assert.ok(hud.sameDraft(hud.withLook(hud.withLook(EMPTY, 'big'), 'default'), EMPTY));
});

test('a ready-made look puts all else back to the game and leaves the team colours', () => {
    const before = { choices: hud.readHudChoices(JSON.stringify({ v: 1, parts: { mine: { off: true }, radar: { solid: 20, place: { at: 'right', x: 0, y: 0, size: 60 } }, teams: { colours: { allies: '#40e0d0' } } } })), others: true };
    const next = hud.withLook(before, 'clean');
    assert.deepEqual([next.choices.get('mine').off, next.choices.get('radar'), next.choices.get('teams')], [undefined, { solid: 75, place: { at: 'top-left', x: 24, y: 24, size: 100 } }, { colours: { allies: '#40e0d0' } }]);
    assert.equal(next.others, true);
    assert.equal(hud.HUD_LOOKS.clean.has('teams'), false, 'the look itself was changed');
});

test("no button of a ready-made look lies on a theme's frame round the two bars, whichever was picked first; with no theme the look is as it was", () => {
    const buttons = ['emoji', 'nuclear', 'grenade', 'turret', 'hull', 'overdrive', 'repair', 'armour', 'damage', 'speed', 'mine', 'gold'];
    const box = ({ choices }, name, stage) => hud.boxOf(shape(name, stage, choices), hud.placeOf(choices, name, stage), stage);
    // (the frame, 396 by 52 round bars of 302: jaw in src/hud_theme.ts)
    const frame = (draft, stage) => {
        const bar = box(draft, 'reload', stage);
        const one = bar.w / 302;
        return { x: bar.x - 47 * one, y: bar.y - 27 * one, w: 396 * one, h: 52 * one };
    };
    const meet = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    for (const name of hud.HUD_LOOK_NAMES) {
        const plain = hud.withLook(EMPTY, name);
        const themed = hud.withLook(hud.wearingTheme(EMPTY, 'ice'), name);
        assert.ok(hud.sameDraft(hud.wearingTheme(plain, 'ice'), themed), `${name}: the theme after the look`);
        assert.ok(hud.sameDraft(hud.wearingTheme(themed, null), plain), `${name}: the theme taken off again`);
        assert.ok(hud.sameDraft(plain, { choices: hud.HUD_LOOKS[name], others: true }), name);
        const on = [FULL_HD, { w: 1280, h: 720, unit: 1 }].filter((stage) => name !== 'big' || stage === FULL_HD);
        for (const stage of on) assert.deepEqual(buttons.filter((button) => meet(box(themed, button, stage), frame(themed, stage))), [], `${name} at ${stage.w}`);
    }
    // a button he moved himself stays where he put it
    const moved = { ...EMPTY, choices: new Map([...hud.HUD_LOOKS.close, ['overdrive', { place: { at: 'bottom', x: -300, y: -40, size: 100 } }]]) };
    assert.deepEqual([hud.wearingTheme(moved, 'ice').choices.get('overdrive').place.x, hud.wearingTheme(moved, 'ice').choices.get('repair').place.x], [-300, 230]);
});
