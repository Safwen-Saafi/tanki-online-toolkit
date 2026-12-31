// The pictures of a full theme of the battle screen (src/hud_theme.ts, build-plan 52h): what the player's choices become under it, which
// pictures the game is given, and that every place is found in the saved game files (skipped with none saved, as on GitHub's machines).
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { build } from 'esbuild';
import { GAME } from './hud-game.mjs';
import { ROOT, openPage } from './page.mjs';

// where the extension's files are, as its other world writes it on the page, and the theme the player picked
const BASE = `chrome-extension://${'a'.repeat(32)}/hud_editor/`;
const FOLDER = `${BASE}demonic/`;
const pageWith = (base) => ({ getAttribute: (name) => (name === 'data-kasp-hud-base' ? base : null) });
const picked = (screen) => ({ theme: { designs: { screen } } });
const themeOn = (name = 'demonic') => hud.hudThemeOn(pageWith(BASE), hud.readHudChoices(JSON.stringify({ v: 1, parts: picked(name) })));
let hud;
const said = [];
const warn = (line) => said.push(line);
// every file the theme asked for, by its address; each is loaded, 30 by 40, until a test says otherwise
const asked = new Map();
before(async () => {
    const contents = "export * from './src/hud_theme'; export * from './src/hud_theme_choices'; export * from './src/hud_theme_paint'; export * from './src/hud_runes'; export { hudPictures } from './src/hud_pictures'; export { HUD_PAGE_FILES } from './src/hud_page'; export { gaugesOf, HUD_THEME_NAMES, readHudChoices } from './src/hud_choices'; export { hudParts, findHudNames } from './src/hud_parts'; export { patchHudEffectRings } from './src/hud_tank'; export { joinEdits } from './src/patch_edits';";
    const built = await build({ stdin: { contents, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'esm', write: false });
    hud = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
    globalThis.Image = class {
        complete = true;
        width = 30;
        height = 40;
        naturalWidth = 30;
        set src(address) {
            asked.set(address, this);
        }
    };
    globalThis.document = {
        createElement: () => {
            const canvas = { width: 0, height: 0, drawn: [], getContext: () => ({ drawImage: (...what) => canvas.drawn.push(what) }) };
            return canvas;
        },
    };
});
beforeEach(() => (said.length = 0));

// the game's holder of a picture, and a picture as it loads one
class Held {
    constructor(width, height) {
        this.im = { width, height };
    }
}
class Loaded {
    constructor(held) {
        this.of = held;
    }
}
const open = (picture) => picture.of;
const make = (held) => new Loaded(held);
const size = ({ im }) => [im.width, im.height];

test("under a theme the player's places stay and his colours are set aside, but for the teams'", () => {
    const place = { at: 'right', x: -24, y: 0, size: 70 };
    const own = { radar: { place }, health: { colours: { fill: '#ff4fd8' } }, overdrive: { solid: 50, colours: { ring: '#ff4fd8' } }, lock: { designs: { gauss: 'corners' } }, magnum: { designs: { gauges: 'round' } }, effects: { colours: { ring: '#ff4fd8' } }, mine: { off: true }, teams: { colours: { allies: '#40e0d0' } } };
    for (const name of hud.HUD_THEME_NAMES) {
        const theme = themeOn(name);
        const saved = hud.readHudChoices(JSON.stringify({ v: 1, parts: { ...own, ...picked(name) } }));
        const themed = hud.themedChoices(saved, theme);
        assert.ok(!JSON.stringify([...themed]).includes('#ff4fd8'), name);
        assert.deepEqual([themed.get('radar'), themed.get('mine').off, themed.get('teams'), themed.get('theme'), themed.get('effects')], [{ place }, true, own.teams, picked(name).theme, { colours: { ring: theme.looks.name.colours.text } }]);
        assert.equal(themed.get('overdrive').solid, 50);
        // his design of a lock mark and of Magnum's two goes with his colours: the theme has its own
        assert.equal(themed.get('lock').designs, undefined);
        assert.deepEqual(hud.gaugesOf(themed), hud.gaugesOf(saved));
        assert.notDeepEqual(hud.gaugesOf(themed), hud.gaugesOf(hud.readHudChoices(JSON.stringify({ v: 1, parts: own }))));
        // with nothing else saved the theme's own are there, each a colour the reader takes; Magnum's gauges are the themes' alone, so nobody can save them
        const alone = Object.fromEntries(hud.themedChoices(new Map(), theme));
        const read = Object.fromEntries(hud.readHudChoices(JSON.stringify({ v: 1, parts: alone })));
        assert.equal(read.magnum.designs, undefined);
        assert.deepEqual({ ...read, magnum: { ...read.magnum, designs: alone.magnum.designs } }, alone);
    }
    // each has colours of its own, for the same parts (the fund's number is the game's cyan in the first one)
    const [demonic, ...later] = hud.HUD_THEME_NAMES.map((name) => themeOn(name).looks);
    for (const looks of later) assert.deepEqual(Object.keys(looks).filter((name) => demonic[name] === undefined), ['fund']);
    for (const name of ['health', 'overdrive', 'mine', 'chat', 'xpBar']) assert.equal(new Set([demonic, ...later].map((looks) => JSON.stringify(looks[name]))).size, hud.HUD_THEME_NAMES.length, name);
});

test('there is a theme only when the player picked one, and only from the extension\'s own folder', () => {
    for (const name of hud.HUD_THEME_NAMES) assert.deepEqual([themeOn(name).name, themeOn(name).folder], [name, `${BASE}${name}/`]);
    const read = (parts) => hud.readHudChoices(JSON.stringify({ v: 1, parts }));
    for (const parts of [{}, picked('fire'), picked('../demonic'), picked(1), { theme: { colours: { screen: '#ff4fd8' } } }]) assert.equal(hud.hudThemeOn(pageWith(BASE), read(parts)), null);
    for (const other of [null, '', 'https://example.com/hud_editor/', `${BASE}x`, FOLDER]) assert.equal(hud.hudThemeOn(pageWith(other), read(picked('ice'))), null);
});

const shipped = (name) => path.join(ROOT, 'extension', 'hud_editor', name);
const sizeOf = (file) => {
    const png = fs.readFileSync(file);
    return [png.readUInt32BE(16), png.readUInt32BE(20)];
};
test('each theme has every file that is asked for and no other, all of the same sizes', () => {
    const folders = hud.HUD_THEME_NAMES.map((name) => {
        asked.clear();
        hud.hudTheme('im', themeOn(name), new Map(), null, warn);
        assert.ok([...asked.keys()].every((address) => path.posix.dirname(address) === `${BASE}${name}`), name);
        // (the rest are the page's, by its style sheet)
        const files = [...[...asked.keys()].map((address) => path.posix.basename(address)), ...hud.HUD_PAGE_FILES.map((file) => `${file}.png`)].sort();
        assert.deepEqual(files, fs.readdirSync(shipped(name)).sort(), name);
        return files.map((file) => [file, ...sizeOf(path.join(shipped(name), file))]);
    });
    for (const sizes of folders) assert.deepEqual(sizes, folders[0]);
    // and a page may load them
    const { web_accessible_resources: [{ resources }] } = JSON.parse(fs.readFileSync(path.join(ROOT, 'extension', 'manifest.json'), 'utf8'));
    for (const name of hud.HUD_THEME_NAMES) assert.ok(resources.includes(`hud_editor/${name}/*`), name);
});

test("a picture of the game's shared sheet keeps the game's size, one drawn alone has the file's, and each is made once", () => {
    asked.clear();
    const theme = hud.hudTheme('im', themeOn(), new Map(), null, warn);
    assert.ok([...asked.values()].every((file) => file.crossOrigin === 'anonymous'));

    const plate = new Held(88, 88);
    const ours = theme.held('drive', plate);
    assert.ok(ours instanceof Held && ours !== plate);
    assert.deepEqual([size(ours), size(plate)], [[88, 88], [88, 88]]);
    assert.deepEqual(ours.im.drawn, [[asked.get(`${FOLDER}drive.png`), 0, 0, 88, 88]]);
    assert.equal(theme.held('drive', plate), ours);

    const mark = theme.picture('mark', new Loaded(new Held(24, 24)), open, make);
    assert.ok(mark instanceof Loaded);
    assert.deepEqual(size(mark.of), [30, 40]);
    // the game asks again for every mark it makes, and keeps what it drew by the object
    assert.equal(theme.picture('mark', new Loaded(new Held(24, 24)), open, make), mark);
    // the key's sign is used both ways: one picture
    const sign = theme.held('key', new Held(48, 48));
    assert.equal(theme.picture('key', new Loaded(new Held(48, 48)), open, make).of, sign);
    assert.deepEqual(said, []);
});

test("a picture that is not there leaves the game's own, said once", () => {
    asked.clear();
    const theme = hud.hudTheme('im', themeOn(), new Map(), null, warn);
    asked.get(`${FOLDER}mark.png`).complete = false;
    asked.get(`${FOLDER}key.png`).naturalWidth = 0;
    const [first, second] = [new Loaded(new Held(24, 24)), new Loaded(new Held(24, 24))];
    assert.equal(theme.picture('mark', first, open, make), first);
    assert.equal(theme.picture('mark', second, open, make), second);
    const [row, emoji] = [new Held(48, 48), new Held(48, 48)];
    assert.deepEqual([theme.held('key', row) === row, theme.held('key', emoji) === emoji], [true, true]);
    // the game's own step fails: the same
    const radar = new Loaded(new Held(240, 240));
    const broken = () => {
        throw new Error('no such step');
    };
    for (let i = 0; i < 2; i++) assert.equal(theme.picture('radar', radar, open, broken), radar);
    assert.deepEqual(said.map((line) => /picture ([\w-]+) could/.exec(line)?.[1]), ['mark', 'key', 'radar']);
});

// ---- the pictures the game has none for, on a small model of the game's: a picture says its rectangle and draws itself, then what is on it ----

const NAMES = { x: 'x', y: 'y', width: 'w', height: 'h', place: 'where', tall: 'tall', add: 'add', remove: 'drop', each: 'each', draw: 'draw', solid: 'solid', point: { x: 'px', y: 'py' } };
const drawn = [];
class Pic {
    kids = [];
    level = 1;
    constructor(name, x, y, w, h, scale = 1) {
        Object.assign(this, { name, scale, px: 0, py: 0, box: { x, y, w, h } });
    }
    where(screen, out) {
        const { x, y, w, h } = this.box;
        Object.assign(out, { x, y, w: w * this.scale, h: h * this.scale });
    }
    tall() {
        return this.box.h;
    }
    solid() {
        return this.level;
    }
    add(child) {
        this.kids.push(child);
    }
    each(action) {
        action(this);
        for (const kid of this.kids) kid.each(action);
    }
    draw(frame, renderer) {
        const out = {};
        this.where(frame, out);
        drawn.push([this.name, [out.x, out.y, out.w, out.h].map(Math.round), this.solid()]);
        for (const kid of this.kids) kid.draw(frame, renderer);
    }
}
// a theme with the game's way to make a picture, and the engine it hangs its pictures with
const FRAME = { x: 0, y: 0, w: 1920, h: 1080 };
function stage(parts = {}) {
    asked.clear();
    drawn.length = 0;
    const made = [];
    const theme = hud.hudTheme('im', themeOn(), new Map(), { names: NAMES, fund: 'back', drive: { holder: 'keys', box: 'back' } }, warn);
    const name = (canvas) => /([\w-]+)\.png$/.exec([...asked].find(([, file]) => file === canvas.drawn[0][0])[0])[1];
    const maker = (canvas) => {
        made.push(name(canvas));
        return () => new Pic(`our ${name(canvas)}`, 0, 0, 0, 0);
    };
    const engine = hud.hudParts(NAMES, hud.readHudChoices(JSON.stringify({ v: 1, parts })), warn, undefined, theme.dress);
    const show = (...pictures) => {
        drawn.length = 0;
        for (const one of pictures) one.draw(FRAME, 0);
        return drawn.map((line) => [...line]);
    };
    return { theme, maker, made, engine, show };
}

test('the jaw is drawn right after the reload bar, round both bars, as solid as it, and not round the tank', () => {
    const { theme, maker, made, engine, show } = stage();
    theme.maker(maker);
    // (the game's picture of the bar is 1 more than the bar, 302 by 8, on every side)
    const bar = new Pic('reload', 808, 1012, 304, 10);
    engine.part('reload', bar, false);
    bar.level = 0.4;
    assert.deepEqual(show(bar), [['reload', [808, 1012, 304, 10], 0.4], ['our jaw', [762, 986, 396, 52], 0.4]]);
    // a bigger interface: everything grows with the bar
    bar.scale = 2;
    assert.deepEqual(show(bar)[1], ['our jaw', [808 - 92, 1012 - 52, 792, 104], 0.4]);
    // the next battle's bar has a picture of its own, from the same file loaded once
    const next = new Pic('reload', 808, 1012, 304, 10);
    engine.part('reload', next, false);
    assert.equal(show(next).length, 2);
    assert.deepEqual(made, ['jaw']);
    const follows = new Pic('reload', 860, 600, 200, 6);
    engine.part('reload', follows, true);
    assert.deepEqual(show(follows), [['reload', [860, 600, 200, 6], 1]]);
    assert.deepEqual(said, []);
});

test("the clock's plate goes under its text, in the middle, and the teeth over a score bar's filling, as big as the bar", () => {
    const { theme, maker, engine, show } = stage();
    theme.maker(maker);
    // (as the game lays them out in a window of 1920: the ":" and the space after it, 7.2, round the middle, 960)
    const [minutes, seconds] = [new Pic('12:', 925.5, 16, 38.1, 30), new Pic('04', 963.6, 16, 30.9, 30)];
    engine.score('clock', [minutes, seconds, undefined]);
    const [[, plate], ...texts] = show(minutes, seconds).map(([name, rect]) => [name, rect]);
    assert.deepEqual([plate, texts.map(([name]) => name)], [[842, 3, 236, 64], ['12:', '04']]);
    // what is seen of the figures begins 0.8 inside the first text and ends 2 before the second one's end: as far from the plate's middle on both sides
    const middle = plate[0] + plate[2] / 2;
    assert.ok(Math.abs(middle - (925.5 + 0.8) - (963.6 + 30.9 - 2 - middle)) <= 1.5);
    const number = new Pic('7', 952.3, 16, 15.4, 30);
    engine.score('clock', [undefined, undefined, number]);
    const [name, rect, solid] = show(number)[0];
    assert.deepEqual([name, solid, Math.abs(rect[0] + 118 - 959.4) <= 0.5], ['our clock', 1, true]);

    const [bar, filling] = [new Pic('bar', 817, 19, 100, 24), new Pic('filling', 866, 23, 46, 15)];
    engine.score('barBlue', [bar, filling]);
    assert.deepEqual(show(bar, filling).map(([name, rect]) => [name, rect]), [['bar', [817, 19, 100, 24]], ['filling', [866, 23, 46, 15]], ['our score-teeth', [817, 19, 100, 24]]]);
    assert.deepEqual(said, []);
});

test("the fund's box and the overdrive's key are drawn in the stead of the game's, under what is on them", () => {
    const { theme, maker, engine, show } = stage();
    theme.maker(maker);
    const fund = Object.assign(new Pic('fund', 0, 0, 1, 1), { back: new Pic('box', 1726, 892, 136, 28) });
    for (const one of [fund.back, new Pic('25 000', 1800, 896, 50, 20)]) fund.add(one);
    engine.part('fund', fund);
    assert.deepEqual(show(fund).map(([name, rect]) => [name, rect]), [['fund', [0, 0, 1, 1]], ['our fund', [1718, 886, 152, 40]], ['25 000', [1800, 896, 50, 20]]]);
    const keys = Object.assign(new Pic('holder', 80, 922, 68, 24), { back: new Pic('round', 80, 922, 68, 24) });
    keys.add(keys.back);
    const drive = Object.assign(new Pic('drive', 70, 952, 88, 88), { keys });
    drive.add(keys);
    engine.part('overdrive', drive);
    assert.deepEqual(show(drive).map(([name]) => name), ['drive', 'holder', 'our key-wide']);
    // an overdrive with no key sign (a touch screen) is left alone
    const bare = new Pic('drive', 70, 952, 88, 88);
    engine.part('overdrive', bare);
    assert.deepEqual(show(bare).length, 1);
    assert.deepEqual(said, []);
});

test('a part the player moved, made fainter or turned off takes its new picture along', () => {
    const place = { at: 'top-left', x: 100, y: 50, size: 50 };
    const { theme, maker, engine, show } = stage({ reload: { place, solid: 50 }, clock: { off: true } });
    theme.maker(maker);
    const bar = new Pic('reload', 808, 1012, 304, 10);
    engine.part('reload', bar, false);
    const [game, ours] = show(bar);
    assert.deepEqual(game, ['reload', [100, 50, 152, 5], 0.5]);
    assert.deepEqual(ours, ['our jaw', [100 - 23, 50 - 13, 198, 26], 0.5]);
    const [minutes, seconds] = [new Pic('12:', 932, 16, 30, 30), new Pic('04', 962, 16, 28, 30)];
    engine.score('clock', [minutes, seconds]);
    assert.deepEqual(show(minutes, seconds), []);
    assert.deepEqual(said, []);
});

test("a new picture that cannot be made or drawn leaves the game's part as it is, said once", () => {
    const { theme, engine, show } = stage();
    const box = () => Object.assign(new Pic('fund', 0, 0, 1, 1), { back: new Pic('box', 1726, 892, 136, 28) });
    const [first, second] = [box(), box()];
    for (const fund of [first, second]) {
        fund.add(fund.back);
        engine.part('fund', fund);
    }
    // the game never said how it makes one
    for (let i = 0; i < 3; i++) assert.deepEqual(show(first, second).map(([name]) => name), ['fund', 'box', 'fund', 'box']);
    assert.equal(said.length, 1);
    // one whose drawing fails: the bar is still drawn, once
    theme.maker(() => () => Object.assign(new Pic('ours', 0, 0, 0, 0), { draw: () => miss() }));
    const miss = () => {
        throw new Error('no such pass');
    };
    const bar = new Pic('reload', 809, 1013, 302, 8);
    engine.part('reload', bar, false);
    for (let i = 0; i < 3; i++) assert.deepEqual(show(bar).map(([name]) => name), ['reload']);
    assert.equal(said.length, 2);
});

// ---- the rune figures, on a small model of the game's font: a picture, a line for each letter, and what goes to the graphics card ----

const GAME_TABLE = 'id=48 x=1 y=2 width=63 height=79 xoffset=-12 yoffset=2 xadvance=39\nid=1055 x=70 y=2 width=60 height=79 xoffset=-12 yoffset=2 xadvance=41\n';
class Font {
    letters = new Map();
    constructor(picture, table) {
        this.texture = { picture };
        for (const line of table.split('\n').filter(Boolean)) {
            const letter = Object.fromEntries(line.split(' ').map((pair) => [pair.split('=')[0], Number(pair.split('=')[1])]));
            assert.ok(Object.values(letter).every(Number.isInteger) && Object.keys(letter).length === 8, line);
            this.letters.set(String.fromCharCode(letter.id), letter);
        }
    }
}

test('each letter of a theme has a place of its own in its picture, under the game\'s letters, and the small letters are the same ones', () => {
    for (const name of hud.HUD_THEME_NAMES) {
        const [wide, high] = sizeOf(path.join(shipped(name), 'runes.png'));
        const { letters } = new Font(null, hud.runeLines(1264, themeOn(name).next));
        assert.equal([...letters.keys()].sort().join(''), '%+,-./0123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz');
        const runes = [...letters].filter(([letter]) => !/[a-z]/.test(letter)).map(([, rune]) => rune);
        for (const { x, y, width, height } of runes) assert.ok(x >= 0 && x + width <= wide && y >= 1264 && y + height <= 1264 + high);
        for (const a of runes) assert.equal(runes.filter((b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height).length, 1, name);
        for (const letter of 'aeqz') assert.deepEqual({ ...letters.get(letter), id: 0 }, { ...letters.get(letter.toUpperCase()), id: 0 });
        // the numbers are about as wide as the game's, so nothing beside them moves
        for (const number of '023456789') assert.ok(Math.abs(letters.get(number).xadvance - 39) <= 1, name);
        // the clock's are all as wide, the 1 in the middle of its room, and nothing else is another one
        const { letters: steady } = new Font(null, hud.runeLines(1264, themeOn(name).next, true));
        const [one, thin] = [steady.get('1'), letters.get('1')];
        assert.deepEqual(new Set([...'0123456789'].map((number) => steady.get(number).xadvance)).size, 1, name);
        assert.ok(Math.abs(one.xoffset - thin.xoffset - (one.xadvance - thin.xadvance) / 2) < 1, name);
        for (const [letter, rune] of letters) if (letter !== '1') assert.deepEqual(steady.get(letter), rune);
    }
});

test('the font for the figures has the runes and every other letter, on one picture with the game\'s own font', () => {
    asked.clear();
    const theme = hud.hudTheme('im', themeOn(), new Map(), null, warn, 'texture');
    Object.assign(asked.get(`${FOLDER}runes.png`), { width: 1258, height: 240 });
    const letters = new Loaded(new Held(1264, 1264));
    const plain = theme.font(letters, GAME_TABLE, 64, 32, open, (canvas) => new Loaded({ im: canvas }), (picture, table) => new Font(picture, table));
    const runes = theme.runes(plain);
    assert.ok(runes !== plain && runes instanceof Font);
    assert.equal(runes.texture, plain.texture);
    // the clock's own, on the same picture
    const steady = theme.runes(plain, true);
    assert.ok(steady !== runes && steady !== plain);
    assert.equal(steady.texture, plain.texture);
    assert.ok(steady.letters.get('1').xadvance > runes.letters.get('1').xadvance);
    const { im } = plain.texture.picture.of;
    assert.deepEqual([im.width, im.height], [1264, 1504]);
    assert.deepEqual(im.drawn, [[letters.of.im, 0, 0], [asked.get(`${FOLDER}runes.png`), 0, 1264]]);
    assert.deepEqual([plain.letters.size, plain.letters.get('0').y, runes.letters.get('0').y], [2, 2, 1264]);
    assert.deepEqual(runes.letters.get('П'), plain.letters.get('П'));
    // another font than the one it made has no runes
    const other = new Font(letters, GAME_TABLE);
    assert.equal(theme.runes(other), other);
    assert.deepEqual(said, []);
});

test("with anything not as it was, the game's font is made as the game makes it, said once", () => {
    const letters = new Loaded(new Held(1264, 1264));
    const load = (canvas) => new Loaded({ im: canvas });
    const make = (picture, table) => new Font(picture, table);
    const cases = [
        ['the file is not loaded', 'texture', (file) => (file.complete = false), 64, 32, load],
        ['made another way', 'texture', () => {}, 48, 32, load],
        ['code is another one', null, () => {}, 64, 32, load],
        ['is not where it was', 'drawing', () => {}, 64, 32, load],
        ['no such step', 'texture', () => {}, 64, 32, () => { throw new Error('no such step'); }],
    ];
    for (const [words, texture, before, size, reach, step] of cases) {
        asked.clear();
        said.length = 0;
        const theme = hud.hudTheme('im', themeOn(), new Map(), null, warn, texture);
        const file = asked.get(`${FOLDER}runes.png`);
        Object.assign(file, { width: 1258, height: 240 });
        before(file);
        const font = theme.font(letters, GAME_TABLE, size, reach, open, step, make);
        assert.equal(font.texture.picture, letters, words);
        assert.equal(theme.runes(font), font, words);
        assert.equal(said.length, 1, words);
        assert.ok(said[0].includes(words), said[0]);
    }
    said.length = 0;
});

// ---- what is painted out of the game's own pictures ----

// a picture of plain colours: one letter for each pixel
const pixels = (rows, colours) => new Uint8ClampedArray([...rows.join('')].flatMap((letter) => colours[letter]));
const solids = (data) => [...data].filter((_, i) => i % 4 === 3);

test('of a sign of the target warning only the white turret sign stays, how far down it is, and the one with the frame is told from the other', () => {
    const colours = { '.': [0, 0, 0, 0], r: [255, 50, 51, 255], w: [255, 255, 255, 255], f: [255, 50, 51, 128], m: [255, 152, 153, 255] };
    const plain = pixels(['......', '.rrrr.', '.rmwr.', '.rwwr.', '.mrrr.', '......'], colours);
    assert.deepEqual(hud.turretSign(plain, 6), { isFramed: false, middle: 3 });
    // (the pale one on the triangle's own edge is none of it)
    assert.deepEqual([solids(plain).slice(12, 24), solids(plain).filter((solid) => solid > 0).length], [[0, 0, 127, 255, 0, 0, 0, 0, 255, 255, 0, 0], 4]);
    assert.ok([...plain].every((n, i) => i % 4 === 3 || n === 255));
    const framed = pixels(['ffffff', 'frrrrf', 'frmwrf', 'frwwrf', 'fmrrrf', 'ffffff'], colours);
    assert.deepEqual(hud.turretSign(framed, 6), { isFramed: true, middle: 3 });
    assert.deepEqual(solids(framed), solids(plain));
});

test("a turret's sign stands in the middle of the red of each theme's warning, wherever the game has it on its own, and on the editor's photo too", () => {
    const { document } = globalThis;
    const style = fs.readFileSync(path.join(ROOT, 'extension', 'styles', 'hud_editor_themes.css'), 'utf8');
    // the game's picture, 144 by 144: red, the white sign from this row to that one
    let rows = [0, 0];
    const canvas = () => {
        const made = { width: 144, height: 144, drawn: [] };
        const data = () => new Uint8ClampedArray(144 * 144 * 4).map((_, i) => (i % 4 === 3 || i % 4 === 0 || (i >= rows[0] * 576 && i < rows[1] * 576) ? 255 : 50));
        const on = { canvas: made, getImageData: () => ({ data: data() }), putImageData: () => undefined, drawImage: (...what) => made.drawn.push(what) };
        made.getContext = () => on;
        return made;
    };
    globalThis.document = { createElement: canvas };
    try {
        for (const name of hud.HUD_THEME_NAMES) {
            const theme = themeOn(name);
            const { paints } = hud.hudTheme('im', theme, new Map(), null, warn);
            for (rows of [[40, 105], [52, 100]]) {
                const made = canvas();
                paints.alert(made.getContext(), 144, 144);
                const [, x, y] = made.drawn.at(-1);
                const middle = (rows[0] + rows[1]) / 2 + y;
                assert.ok(x === 0 && Math.abs(middle - theme.warning) <= 0.5, `${name}: ${middle}, not ${theme.warning}`);
            }
            const [, block] = new RegExp(`\\[data-hud-theme="${name}"\\] \\{([^}]+)\\}`).exec(style);
            assert.equal(Number(/--kasp-ht-warning: ([\d.]+);/.exec(block)[1]), theme.warning, name);
        }
    } finally {
        globalThis.document = document;
    }
    assert.deepEqual(said, []);
});

test("a warning's red face gets hot or dark, and the frame round it stays the same, a red eye in it too", () => {
    const colours = { r: [215, 16, 16, 255], s: [215, 16, 16, 90], g: [100, 100, 100, 255], c: [150, 90, 60, 255], '.': [0, 0, 0, 0] };
    const rows = ['ggggr', 'grrgg', 'grrsg', 'gccg.', 'rgg..'];
    const [hot, dark, game] = [0, 1, 2].map(() => pixels(rows, colours));
    hud.lightFace(hot, 5, 2, true);
    hud.lightFace(dark, 5, 2.4, false);
    const face = [6, 7, 11, 12, 13];
    for (let at = 0; at < 25; at++) {
        const [is, was] = [[hot, dark].map((data) => [...data.slice(at * 4, at * 4 + 4)]), [...game.slice(at * 4, at * 4 + 4)]];
        assert.deepEqual(is, face.includes(at) ? [[255, 66, 28, was[3]], [64, 8, 8, was[3]]] : [was, was], `pixel ${at}`);
    }
});

test('the horns stand on the top edge of a sign over the map, the same way in from its two sides', () => {
    const colours = { '.': [0, 0, 0, 0], '-': [255, 255, 255, 20], s: [80, 160, 255, 204] };
    const flag = pixels(['----------', '.....ss...', '...ssssss.', '.ssssssss.', '.ssssssss.', '..........'], colours);
    assert.deepEqual(hud.hornsOn(flag, 10, 0.25), { feet: [[3, 2], [6, 1]], solid: 0.8 });
    assert.equal(hud.hornsOn(pixels(['....', '----'], colours), 4, 0.2), null);
});

test('a sign over the map gets a bigger picture and a bigger place, together or not at all', () => {
    let works = true;
    const painted = [];
    const theme = { marker: (on, w, h) => { if (!works) throw new Error('no horn'); painted.push([w, h]); }, markerSize: 1.44 };
    class Size {
        constructor(w, h) {
            Object.assign(this, { w, h });
        }
    }
    const pictures = hud.hudPictures('im', new Map(), warn, theme);
    const [game, was] = [new Loaded(new Held(32, 36)), new Size(32, 36)];
    const ours = pictures.marker(game, open, make);
    assert.ok(ours instanceof Loaded && ours !== game);
    // the game makes a sign anew for each flag: the same picture, painted once
    assert.equal(pictures.marker(game, open, make), ours);
    assert.deepEqual(painted, [[32, 36]]);
    const more = pictures.markerSize(game, was, 'w', 'h');
    assert.ok(more instanceof Size);
    assert.deepEqual([more.w, more.h, was.w, was.h], [32 * 1.44, 36 * 1.44, 32, 36]);
    // one that could not be painted is the game's, at the game's size
    works = false;
    const other = new Loaded(new Held(64, 72));
    assert.equal(pictures.marker(other, open, make), other);
    assert.equal(pictures.markerSize(other, was, 'w', 'h'), was);
    assert.equal(said.length, 1);
    // and with no theme none is touched
    const none = hud.hudPictures('im', new Map(), warn);
    assert.deepEqual([none.marker(game, open, make) === game, none.markerSize(game, was, 'w', 'h') === was], [true, true]);
});

test('beside the score a theme has the points and the flags, and leaves every other sign the game\'s', () => {
    const { paints } = hud.hudTheme('im', themeOn(), new Map(), null, warn);
    for (const name of ['hudBattleScoreCPBlueA', 'hudBattleScoreCPRedH', 'hudBattleScoreCPNeutralC', 'hudBattleScoreCTFBlueIndicator', 'hudBattleScoreCTFLeftWhiteIndicator']) assert.equal(typeof paints.side(name), 'function', name);
    for (const name of ['hudCPBlueA', 'hudBattleScoreTDMBlueIndicator', 'hudBattleScoreCPBlueI', 'undefined']) assert.equal(paints.side(name), null, name);
});

test("a theme's own colours are on a point nobody holds and on the rim of a sign over the map", () => {
    const { document } = globalThis;
    // a canvas that keeps the colours it was filled with, and has the same grey everywhere
    const filled = [];
    const canvas = () => {
        const made = { width: 8, height: 8 };
        const on = { canvas: made, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(200) }), fillRect: () => filled.push(on.fillStyle) };
        for (const step of ['drawImage', 'putImageData', 'save', 'restore', 'translate', 'scale', 'beginPath', 'arc', 'fill']) on[step] = () => undefined;
        made.getContext = () => on;
        return made;
    };
    globalThis.document = { createElement: canvas };
    try {
        for (const name of hud.HUD_THEME_NAMES) {
            const theme = themeOn(name);
            const { paints } = hud.hudTheme('im', theme, new Map(), null, warn);
            filled.length = 0;
            paints.side('hudBattleScoreCPNeutralC')(canvas().getContext(), 8, 8);
            paints.marker(canvas().getContext(), 8, 8);
            assert.deepEqual(filled, [theme.neutral, ...theme.rims.map(([, colour]) => colour)], name);
        }
        assert.notDeepEqual(themeOn('demonic').rims, themeOn('ice').rims);
    } finally {
        globalThis.document = document;
    }
    assert.deepEqual(said, []);
});

const folder = path.join(ROOT, 'scripts', 'game-update-check', 'bundles');
const files = fs.existsSync(folder) ? fs.readdirSync(folder).filter((name) => name.endsWith('.js')) : [];
const skip = files.length === 0 ? 'no saved game file' : false;

test('every place is found in every saved game file, and only a picture or a size is changed there', { skip }, () => {
    const N = '[\\w$]+';
    const steps = `function\\(t\\)\\{return t\\.${N}\\(\\)\\},function\\(t\\)\\{return ${N}\\.${N}\\(t\\)\\}`;
    for (const file of files) {
        const code = fs.readFileSync(path.join(folder, file), 'utf8');
        const groups = [hud.patchThemeRadar(code, warn), hud.patchThemeOverdrive(code, warn), hud.patchThemeRow(code, warn), hud.patchThemeScore(code, warn)];
        // (the emoji button is in the game since December 2026)
        const withEmoji = code.includes('"emojiCooldownElement"');
        const wanted = [['radar', 'mark', 'mark-above', 'mark-below', 'mark-dead'], ['drive', 'drive-full'], withEmoji ? ['buttons', 'ground', 'key', 'emoji', 'ground', 'key'] : ['buttons', 'ground', 'key'], ['score-bar', 'score-box']];
        assert.deepEqual(groups.map((edits) => edits.flatMap(({ text }) => /\("([\w-]+)"/.exec(text)?.[1] ?? [])), wanted, file);
        for (const { at, length, text } of groups.flat()) {
            const game = code.slice(at, at + length);
            if (game === '=.8,') assert.equal(text, '=1,');
            else {
                assert.match(game, new RegExp(`^${N}\\(\\)(\\.${N}\\(t?\\))*$`), file);
                assert.ok(/[(=]/.test(code[at - 1]), `${file} ${game}`);
                const own = game.replace(/[$().]/g, '\\$&');
                assert.match(text, new RegExp(`^window\\.__kaspHudTheme\\.(held\\("[\\w-]+",${own}\\)|picture\\("[\\w-]+",${own},${steps}\\))$`), file);
            }
        }
        // the row of the free points: one number for each of the two kinds of clock, 18 more
        const rows = hud.patchThemePoints(code, warn);
        assert.deepEqual(rows.map(({ at, length, text }) => [code.slice(at, at + length), text]), [['+6,this}', '+24,this}'], ['+6,this}', '+24,this}']], file);
        assert.equal(new Set(rows.map(({ at }) => at)).size, 2, file);
        // the score's number 3 further from its sign, and the seconds on a button 18 high: a number each
        const numbers = hud.patchThemeNumbers(code, warn);
        assert.deepEqual(numbers.map(({ at, length, text }) => [code.slice(at, at + length), text]), [['/2-2;', '/2-2+3;'], [',22,', ',18,']], file);
        // the active effects: other numbers in the same words, and the ring of one with no time shown
        const rings = hud.patchHudEffectRings(code, warn).map(({ at, length, text }) => [code.slice(at, at + length), text]);
        assert.deepEqual(rings.map(([, text]) => text.replace(/,[\w$]+\(\),/, ',way(),')), ['40,40', '11.4', '16.2,', '48,way(),8,', 't+3.8,n+3.8', '(!0)', 'i=-15', 'i+=45', '(e<0?i<s?21:9:1)', rings.at(-1)[0].replace('37', '45')], file);
        // a sign over the map: its picture, and how big it is drawn, asked with the same picture
        const markers = hud.patchThemeMarkers(code, warn);
        const [picture, big] = markers.map(({ at, length }) => code.slice(at, at + length));
        assert.match(picture, new RegExp(`^i\\.${N}\\.${N}\\(\\)$`), file);
        assert.match(big, new RegExp(`^i\\.${N}$`), file);
        assert.ok(markers[0].text.startsWith(`window.__kaspHudPictures.marker(${picture},function(t){return t.`), file);
        const [, w, h] = new RegExp(`^window\\.__kaspHudPictures\\.markerSize\\(${picture.replace(/[$().]/g, '\\$&')},${big.replace(/[$.]/g, '\\$&')},"(${N})","(${N})"\\)$`).exec(markers[1].text);
        assert.match(code, new RegExp(`this\\.${w.replace(/\$/g, '\\$')}=t,this\\.${h.replace(/\$/g, '\\$')}=n\\}`), file);
        // the way to make a picture goes in between two functions of the same part of the game's code, by the names that part itself uses
        const [{ at, length, text }, ...none] = hud.patchThemeMaker(code, warn);
        assert.deepEqual([length, none, code[at - 1]], [0, [], '}'], file);
        const [, load, holder, loose, kind] = new RegExp(`maker\\(function\\(t\\)\\{var n=(${N}\\.${N})\\(new (${N})\\(t\\)\\);return function\\(\\)\\{return new (${N})\\(new (${N})\\(n\\)\\)\\}\\}\\);$`).exec(text);
        const has = (words) => assert.ok(code.includes(words), `${file} ${words}`);
        has(`=new ${holder}(`);
        has(`=${load}(`);
        has(`),new ${kind}(`);
        // (the same class makes the flash of the nuclear charge's ring)
        assert.match(code, new RegExp(`=new ${loose.replace(/\$/g, '\\$')}\\(this\\.${N}\\.${N}\\);${N}\\(`), file);
        const hooks = hud.findHudHooks(code, hud.findHudNames(code, warn), warn);
        for (const field of [hooks.fund, hooks.drive.holder, hooks.drive.box]) assert.match(field, new RegExp(`^${N}$`), file);
        assert.deepEqual(said, [], file);
    }
});

test("a theme's active effects are bigger with a thick ring, higher over the bars but not round the tank, and one with no time has a full ring", () => {
    const run = (edits) => {
        const page = {};
        page.window = page;
        const { code } = hud.joinEdits(GAME, [{ label: 'effects', edits }], warn);
        vm.runInNewContext(code, page);
        return page.game;
    };
    const [theirs, ours] = [run([]), run(hud.patchHudEffectRings(GAME, warn))];
    assert.deepEqual(said, []);
    const box = ({ x, y, w, h }) => ({ left: x, top: y, right: x + w, low: y + h });
    const numbers = (list) => list.map((n) => Math.round(n * 1000) / 1000);
    for (const shown of [[['over', 0]], [['over', 0], ['over', 1], ['under', 0]]]) {
        const [was, is] = [theirs, ours].map((game) => {
            const made = game.effects(false, 1920, 1080);
            const all = shown.map(([row, i]) => (made[row].l[i].begin(100), made[row].l[i]));
            made.frame();
            return all.sort((a, b) => a.icon.x - b.icon.x).map(({ icon, arc }) => ({ icon: box(icon), arc: box(arc), hole: arc.hole }));
        });
        assert.deepEqual([is[0].icon.left + is.at(-1).icon.right, is[0].icon.low], [1920, was[0].icon.low - 12]);
        for (const [i, { icon, arc, hole }] of is.entries()) {
            assert.deepEqual(numbers([icon.right - icon.left, icon.low - icon.top, icon.left - (is[i - 1]?.icon.right ?? icon.left - 5)]), [40, 40, 5]);
            // the ring's middle is the icon's
            assert.deepEqual(numbers([arc.left + arc.right, arc.top + arc.low, arc.right - arc.left, hole]), numbers([icon.left + icon.right, icon.top + icon.low, 32.4, 11.4]));
        }
    }
    // round the tank, the row over it keeps its lower side and the one under it its upper side
    const [was, is] = [theirs, ours].map((game) => {
        const made = game.effects(true, 1920, 1080);
        for (const row of ['over', 'under']) made[row].l[0].begin(100);
        made.go(700, 400);
        return [box(made.over.l[0].icon).low, box(made.under.l[0].icon).top];
    });
    assert.deepEqual(is, was);
    // the three kinds: one with a time, one that fills up, and one that lasts, whose ring the game hides
    const kinds = (game) => [0, 1, 2].map((kind) => {
        const one = game.effects(false, 1920, 1080).over.l[0];
        one.kind = kind;
        one.begin(40);
        return [one.arc.left, one.arc.seen()];
    });
    assert.deepEqual([kinds(theirs), kinds(ours)], [[[undefined, true], [0.4, true], [1, false]], [[undefined, true], [0.4, true], [1, true]]]);
    // the one with a disc over its sign keeps the disc
    assert.deepEqual([theirs, ours].map((game) => game.effects(false, 1920, 1080).under.l[2].arc).map(({ hole, pie }) => [hole, pie]), [[0, true], [0, true]]);
});

test("an effect's picture under a theme: the sign on the black round of its ring, over the theme's metal", () => {
    const done = [];
    const on = { canvas: { width: 64, height: 64 }, getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {}, beginPath() {}, arc: (...to) => done.push(['round', ...to.slice(0, 3)]), fill() {}, drawImage: (from, ...to) => done.push([from?.name ?? 'sign', ...to]) };
    hud.hudThemePaints(() => ({ name: 'file', naturalHeight: 64 }), new Map(), themeOn('ice')).effect(on, 64, 64);
    assert.deepEqual(done.map(([what, ...to]) => [what, ...to.map((n) => Math.round(n * 100) / 100)]), [['file', 0, 0, 64, 64, 0, 0, 80, 80], ['file', 64, 0, 64, 64, 0, 0, 80, 80], ['round', 40, 40, 33.2], ['sign', 12.4, 12.4, 55.2, 55.2]]);
    assert.equal(on.fillStyle, '#08090b');
});

test('the font is made and asked for in the same places in every saved game file', { skip }, () => {
    const N = '[\\w$]+';
    for (const file of files) {
        said.length = 0;
        const code = fs.readFileSync(path.join(folder, file), 'utf8');
        const [{ at, length, text }, ...none] = hud.patchThemeFont(code, warn);
        const game = code.slice(at, at + length);
        assert.deepEqual([none, code.slice(at - 7, at), code[at + length]], [[], 'return ', '}'], file);
        const [, size, reach] = new RegExp(`^new ${N}\\(t,i,n\\.(${N}),n\\.\\1,n\\.(${N})\\)$`).exec(game);
        assert.ok(text.startsWith(`window.__kaspHudTheme.font(t,i,n.${size},n.${reach},function(t){return t.`) && text.endsWith(`,function(t,i){return ${game}})`), `${file} ${text}`);
        assert.match(hud.findFontTexture(code), new RegExp(`^${N}$`), file);
        // the row's buttons, the two scores and the clock, the clock with no time limit, the fund, Magnum and the overdrive; the row as it is
        // since it has the emoji button
        const withEmoji = code.includes('"emojiCooldownElement"');
        const edits = hud.patchThemeRunes(code, warn);
        assert.equal(edits.length, withEmoji ? 8 : 7, file);
        const asks = edits.map((edit) => code.slice(edit.at, edit.at + edit.length));
        const [, face] = new RegExp(`(\\.${N}\\(${N}\\(\\)\\))$`).exec(asks[0]);
        for (const [n, ask] of asks.entries()) {
            assert.ok([`window.__kaspHudTheme.runes(${ask})`, `window.__kaspHudTheme.runes(${ask},!0)`].includes(edits[n].text), edits[n].text);
            assert.ok(ask.endsWith(face) && /[(=,]/.test(code[edits[n].at - 1]) && /[),]/.test(code[edits[n].at + ask.length]), `${file} ${ask}`);
        }
        // the clock's two alone, the one with its size after it and the number, ask for the steady figures
        const steady = edits.filter(({ text }) => text.endsWith(',!0)')).map(({ at, length }) => code.slice(at + length, at + length + 9));
        assert.ok(steady.length === 2 && steady[0] === ',24,16,2,' && steady[1].startsWith(',r,""+n'), `${file} ${steady}`);
        assert.equal(said.length, withEmoji ? 0 : 1, file);
    }
});

test("the theme he picked goes in beside everything he chose, and not at all with none picked or with the editor's switch off", { skip }, async () => {
    const colours = (...names) => ({ colours: Object.fromEntries(names.map((name) => [name, '#ff4fd8'])) });
    const parts = { radar: { place: { at: 'right', x: -24, y: 0, size: 70 } }, repair: colours('key', 'icon'), emoji: colours('key', 'icon'), overdrive: colours('ground', 'ring'), nuclear: colours('ground') };
    const code = fs.readFileSync(path.join(folder, files.at(-1)), 'utf8');
    const run = async (theme, storage = {}) => {
        const page = await openPage({ kasp_hud: JSON.stringify({ v: 1, parts: { ...parts, ...theme } }), ...storage });
        page.page.document.documentElement.setAttribute('data-kasp-hud-base', BASE);
        const { hooked, patchedCode, failed } = await page.giveBundle(files.at(-1), code);
        assert.equal(failed, null);
        new vm.Script(patchedCode);
        return { hooks: hooked.filter((name) => name.startsWith('hud-')), warnings: page.lines.warn.filter((line) => /hud|picture/i.test(line)) };
    };
    const [on, off, none] = [await run(picked('ice')), await run(picked('ice'), { kasp_hudedit: '0' }), await run({})];
    assert.deepEqual([...on.hooks].sort(), ['hud-alert-beat', 'hud-alert-pictures', 'hud-chat-colours', 'hud-destroy-pictures', 'hud-effects', 'hud-effects-ground', 'hud-emoji', 'hud-fund', 'hud-health-colour', 'hud-lock-marks', 'hud-lock-ring', 'hud-log-marks', 'hud-magnum', 'hud-magnum-colours', 'hud-magnum-design', 'hud-nuclear', 'hud-overdrive', 'hud-pictures', 'hud-radar', 'hud-reload', 'hud-reload-colour', 'hud-score', 'hud-supplies', 'hud-team-pictures', 'hud-theme-effects', 'hud-theme-font', 'hud-theme-maker', 'hud-theme-markers', 'hud-theme-numbers', 'hud-theme-overdrive', 'hud-theme-points', 'hud-theme-radar', 'hud-theme-row', 'hud-theme-runes', 'hud-theme-score']);
    assert.deepEqual(off.hooks, []);
    assert.ok(!none.hooks.some((name) => name.startsWith('hud-theme')) && none.hooks.includes('hud-pictures'));
    assert.deepEqual([on.warnings, off.warnings, none.warnings], [[], [], []]);
    // a colour theme puts in what his own colours would, and nothing of a full theme
    const neon = await run(picked('neon'));
    assert.ok(!neon.hooks.some((name) => name.startsWith('hud-theme')) && ['hud-health-colour', 'hud-reload-colour', 'hud-supplies', 'hud-score'].every((name) => neon.hooks.includes(name)), String(neon.hooks));
    assert.deepEqual(neon.warnings, []);
    // the radar he never moved is the game's, but with a small interface size it goes lower, under the rank's plate
    delete parts.radar;
    const [usual, small] = [await run(picked('ice')), await run(picked('ice'), { '17_settings.battle..battle_ui_scale': '0' })];
    assert.deepEqual(small.hooks.filter((name) => !usual.hooks.includes(name)), ['hud-radar']);
    assert.deepEqual([usual.warnings, small.warnings], [[], []]);
});
