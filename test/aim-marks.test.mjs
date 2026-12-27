// The custom aim marks (src/aim_marks.ts, build-plan 39). The game loads its HUD pictures with no error handler, so a picture of ours
// that does not decode would leave the game loading for ever: every picture the injector can hand the game is drawn here with resvg
// and must have drawn pixels. The source file is bundled with esbuild (nothing written) and run in Node. The game's edits are
// checked on the saved game file (skipped with none saved, as on GitHub's machines).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { Resvg } from '@resvg/resvg-js';
import { knownGood } from '../scripts/game-update-check/lib.mjs';
import { ROOT, openPage } from './page.mjs';

const saved = knownGood(path.join(ROOT, 'scripts', 'game-update-check', 'bundles'));
const skip = saved === null ? 'no saved game file: save one with the game update check (scripts/game-update-check/start.cmd)' : false;

let marks;

before(async () => {
    const built = await build({ entryPoints: [path.join(ROOT, 'src/aim_marks.ts')], bundle: true, format: 'esm', write: false });
    marks = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
});

const PREFIX = 'data:image/svg+xml,';

// The pixels with any cover, and the picture's size, once the data address is drawn.
function draw(address) {
    assert.ok(address.startsWith(PREFIX), `not an SVG data address: ${address.slice(0, 40)}`);
    // no text in our pictures: loading the system fonts would take half a second a picture
    const image = new Resvg(decodeURIComponent(address.slice(PREFIX.length)), { font: { loadSystemFonts: false } }).render();
    // pixels is a copy made on each read
    const pixels = image.pixels;
    let covered = 0;
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 0) covered++;
    return { covered, width: image.width, height: image.height };
}

test('the nine picked marks, and a saved value we do not know reads as the gap cross', () => {
    assert.deepEqual([...marks.AIM_MARK_IDS], ['gap-cross', 'cross-dot', 'red-dot', 'holo', 'mil-dot', 'lock-box', 'diamond', 'gunner', 'micro-cross']);
    assert.equal(marks.aimMarkId('lock-box'), 'lock-box');
    for (const saved of [null, '', 'chevron', 'LOCK-BOX', 'constructor', '__proto__']) assert.equal(marks.aimMarkId(saved), 'gap-cross', String(saved));
});

test('the six colours, and a saved colour we do not know reads as white', () => {
    assert.deepEqual(Object.keys(marks.AIM_COLOURS), ['white', 'green', 'red', 'cyan', 'yellow', 'pink']);
    assert.equal(marks.aimColour('cyan'), 'cyan');
    for (const saved of [null, '', '#ff0000', 'Red', 'toString', 'constructor', '__proto__']) assert.equal(marks.aimColour(saved), 'white', String(saved));
});

test('every mark in every colour decodes at 128 pixels with drawn pixels', () => {
    for (const id of marks.AIM_MARK_IDS) {
        for (const colour of Object.keys(marks.AIM_COLOURS)) {
            const picture = draw(marks.aimMarkPicture(id, colour));
            assert.equal(picture.width, 128, `${id} ${colour}`);
            assert.equal(picture.height, 128, `${id} ${colour}`);
            assert.ok(picture.covered > 100, `${id} ${colour} draws only ${picture.covered} pixels`);
        }
    }
});

test('every flash decodes in its three colours, and the lock box flashes its own lines, not the X', () => {
    for (const id of marks.AIM_MARK_IDS) {
        for (const kind of [0, 1, 2]) {
            const picture = draw(marks.aimFlashPicture(id, kind));
            assert.equal(picture.width, 128, `${id} ${kind}`);
            assert.ok(picture.covered > 100, `${id} flash ${kind} draws only ${picture.covered} pixels`);
        }
    }
    assert.notEqual(marks.aimFlashPicture('lock-box', 0), marks.aimFlashPicture('gap-cross', 0));
    assert.equal(marks.aimFlashPicture('diamond', 2), marks.aimFlashPicture('gap-cross', 2));
    assert.ok(decodeURIComponent(marks.aimFlashPicture('gap-cross', 2)).includes('#ff3b3b'));
});

test('the four heat colour sets, a saved one we do not know reads as classic, and each dropdown picture decodes', () => {
    assert.deepEqual(marks.DAMAGE_HEAT_IDS, ['classic', 'ice', 'toxic', 'royal']);
    assert.equal(marks.damageHeatId('ice'), 'ice');
    for (const saved of [null, '', 'fire', 'ICE', 'constructor', '__proto__']) assert.equal(marks.damageHeatId(saved), 'classic', String(saved));
    for (const id of marks.DAMAGE_HEAT_IDS) assert.ok(draw(marks.damageHeatPicture(id)).covered > 100, id);
});

// The saved game file patched with these saved keys: the hooks that went in and the patched code. Patched once for each set of keys: the
// tests only read the result.
const runs = new Map();
function patched(storage) {
    const keys = JSON.stringify(storage);
    if (!runs.has(keys)) runs.set(keys, patch(storage));
    return runs.get(keys);
}
async function patch(storage) {
    const page = await openPage(storage);
    const run = await page.giveBundle(saved.name, fs.readFileSync(saved.file, 'utf8'));
    assert.equal(run.failed, null, `the stand-in run went wrong: ${run.failed}`);
    return Object.freeze({ ...run, hooked: Object.freeze([...run.hooked]) });
}

// The aim dot's case in the HUD picture switch gives this picture; the dot's params are made at this size.
function dotCase(code, picture) {
    const at = code.indexOf(`=${JSON.stringify(picture)};break;`);
    return at > 0 && /case 0:[\w$]+$/.test(code.slice(Math.max(0, at - 20), at));
}

// Every size the dot's params are made at, as "width,height".
function madeAt(code) {
    const made = `new ${/\(([\w$]+)\)\.toString=function\(\)\{return"AimHelperDotHudParams\(width="/.exec(code)[1]}(`;
    return code.split(made).slice(1).map((after) => /^(\d+),(\d+),/.exec(after)).filter((size) => size !== null).map((size) => `${size[1]},${size[2]}`);
}

test('the picked mark in the picked colour goes in place of the game dot, at 32 by 32', { skip }, async () => {
    const run = await patched({ kasp_aimmark_shape: 'lock-box', kasp_aimmark_colour: 'cyan' });
    assert.ok(run.hooked.some((hook) => hook.startsWith('aim-mark')), `aim-mark did not go in: ${run.warnings.join('; ')}`);
    assert.ok(dotCase(run.patchedCode, marks.aimMarkPicture('lock-box', 'cyan')), 'the dot case does not give the lock box in cyan');
    assert.deepEqual(madeAt(run.patchedCode), ['32,32']);
});

test('a saved mark or colour we do not know gives the white gap cross', { skip }, async () => {
    const run = await patched({ kasp_aimmark_shape: 'chevron', kasp_aimmark_colour: '#ff0000' });
    assert.ok(dotCase(run.patchedCode, marks.aimMarkPicture('gap-cross', 'white')));
});

test('with the custom aim mark off the game keeps its own dot, and no flash goes in', { skip }, async () => {
    const run = await patched({ kasp_aimmark: '0' });
    assert.ok(!run.hooked.some((hook) => hook.startsWith('aim-mark') || hook.startsWith('aim-flash')));
    assert.ok(!run.patchedCode.includes('data:image/svg+xml'));
    assert.ok(!run.patchedCode.includes('__kaspAim'));
    assert.deepEqual(madeAt(run.patchedCode), ['6,6']);
});

test('with the hit flash off the mark goes in alone', { skip }, async () => {
    const run = await patched({ kasp_aimflash: '0' });
    assert.ok(run.hooked.some((hook) => hook.startsWith('aim-mark')));
    assert.ok(!run.hooked.some((hook) => hook.startsWith('aim-flash')));
    assert.ok(!run.patchedCode.includes('__kaspAim'));
});

test('hit flash step 1: its three pictures load after the game HUD pictures, made like the game own requests, and are kept', { skip }, async () => {
    const run = await patched({ kasp_aimmark_shape: 'lock-box' });
    assert.ok(run.hooked.some((hook) => hook.startsWith('aim-flash')), `aim-flash did not go in: ${run.warnings.join('; ')}`);
    const code = run.patchedCode;
    const urls = JSON.stringify([0, 1, 2].map((kind) => marks.aimFlashPicture('lock-box', kind)));
    // right after the game's own loop, with its list, its request class, its size option and the first entry's atlas flag
    const load = new RegExp(
        String.raw`for\(var ([\w$]+)=[\w$]+\(\),([\w$]+)=[^{}]*?\{var ([\w$]+)=[\w$]+\.[\w$]+\(\);\2\.([\w$]+)\(new ([\w$]+)\(([\w$]+)\.([\w$]+)\(\3\),([\w$]+),\3\.([\w$]+)\)\)\}` +
            String.raw`for\(var kaspU=(\[[^\]]*\]),kaspD=\1\.[\w$]+\(\)\.[\w$]+\(\),kaspI=0;kaspI<3;kaspI=kaspI\+1\|0\)\2\.\4\(new \5\(kaspU\[kaspI\],\8,kaspD\.\9\)\);var [\w$]+=\2;`,
    ).exec(code);
    assert.ok(load !== null, 'the flash requests are not right after the HUD load loop');
    assert.equal(load[10], urls);
    // case 1 keeps the pictures past the game's own, then the game's own line, unchanged, maps its entries
    const kept = /case 1:var ([\w$]+)=[\w$]+;for\(var kaspL=\1\.[\w$]+\(\),kaspK=0,kaspT=\[\];[^{}]*?\{var kaspV=kaspL\.[\w$]+\(\);kaspK>=(\d+)&&kaspT\.push\(kaspV\)\}window\.__kaspAimTextures=kaspT;return this\.[\w$]+\.[\w$]+=[\w$]+\([\w$]+\([\w$]+\(\),\1\)\),[\w$]+;/.exec(code);
    assert.ok(kept !== null, 'case 1 does not keep the flash pictures before the game maps its own');
    assert.ok(Number(kept[2]) > 400, `the game's own picture count looks wrong: ${kept[2]}`);
});

test('hit flash step 2: the dot element makes and sizes its three flash pictures with the game own calls, and the size method sizes them', { skip }, async () => {
    const code = (await patched({})).patchedCode;
    for (const call of ['kaspAimFlashMake(this,', 'null!=this.kaspF&&kaspAimFlashSize(this,']) {
        assert.equal(code.split(call).length, 2, `${call} is not in the patched code once`);
    }
    // the make call ends the constructor, with its own anchor, and the helpers sit right before it in the same scope
    const build = /function kaspAimFlashFrame\([^)]*\)\{[^{}]*\}function ([\w$]+)\(([\w$]+),[\w$]+\)\{[^{}]*?var ([\w$]+)=new ([\w$]+)\([^;]*\);([\w$]+)\(\3,\2\),this\.([\w$]+)=\3,[^{}]*?this\.([\w$]+)\(this\.\6\),([\w$]+)\(this\.\6,[^{}]*\),kaspAimFlashMake\(this,\2\)\}/.exec(code);
    assert.ok(build !== null, 'the constructor does not end with the make call');
    const [, , , , sprite, pin, , addChild, setSize] = build;
    // the helpers use the constructor's own picture class, pin, add and size
    const text = code.slice(code.indexOf('function kaspAimFlashMake('), build.index + build[0].indexOf('}function ') + 1);
    assert.ok(text.includes(`kaspS=new ${sprite}(new `) && text.includes(`${pin}(kaspS,kaspA),kaspE.${addChild}(kaspS),${setSize}(kaspS,`));
});

test('hit flash step 3: the hit handler first calls __kaspAimHit with its own kill and crit flags, and the place method runs the flash', { skip }, async () => {
    const code = (await patched({})).patchedCode;
    // the hit call, with the same two flags the handler then reads for its kill and crit sounds
    const hit = /function\(([\w$]+)\)\{return window\.__kaspAimHit&&window\.__kaspAimHit\(\1\.([\w$]+)\?2:\1\.([\w$]+)\?1:0\),[\w$]+=[\w$]+,\(([\w$]+)=\1\)\.\2\?[^]{0,400}?"fragMarkEnemySound"[^]{0,200}?:\4\.\3\?[^]{0,400}?"critMarkEnemySound"/.exec(code);
    assert.ok(hit !== null, 'the hit handler does not call __kaspAimHit with its kill and crit flags');
    assert.ok(code.indexOf('callableName="hitMarkEnemy"') - hit.index < 1500, 'the hit call is not in the hitMarkEnemy handler');
    // the frame call ends the place method, with the height it just gave the dot's picture
    const place = /;this\.([\w$]+)\.[\w$]+\(([\w$]+)\);null!=this\.kaspF&&this\.kaspF\.at>0&&kaspAimFlashFrame\(this,\2\)\}/.exec(code);
    assert.ok(place !== null, 'the place method does not end with the flash frame call');
    assert.equal(code.split('kaspAimFlashFrame(this,').length, 2);
});

// The flash helpers as the injector wrote them into the saved game file, run on stand-ins for the game's picture class, its
// picture holder and its pin, size and move functions.
function flashHelpers(code) {
    const start = code.indexOf('function kaspAimFlashMake(');
    const frameAt = code.indexOf('function kaspAimFlashFrame(');
    const text = code.slice(start, code.indexOf('}function ', frameAt) + 1);
    const make = /kaspS=new ([\w$]+)\(new ([\w$]+)\(kaspT\[kaspI\]\)\),([\w$]+)\(kaspS,kaspA\),kaspE\.([\w$]+)\(kaspS\),([\w$]+)\(kaspS,kaspE\.([\w$]+)\.([\w$]+),kaspE\.\6\.([\w$]+)\),kaspS\.([\w$]+)\(!1\)/.exec(text);
    const frame = /\(([\w$]+)\(kaspS,kaspE\),kaspS\.([\w$]+)\(kaspY\),kaspS\.([\w$]+)\(/.exec(text);
    assert.ok(start > 0 && make !== null && frame !== null, 'the flash helpers are not in the patched code');
    const [, sprite, holder, pin, add, size, own, width, height, show] = make;
    const [, move, setY, fade] = frame;
    const clock = { now: 1000 };
    const window = { __kaspAimTextures: ['hit', 'crit', 'kill'] };
    class Sprite {
        constructor(held) {
            this.texture = held.texture;
            this.shown = null;
            this.alpha = 1;
        }
        [show](on) {
            this.shown = on;
        }
        [fade](alpha) {
            this.alpha = alpha;
        }
        [setY](y) {
            this.y = y;
        }
    }
    const names = {
        [sprite]: Sprite,
        [holder]: function (texture) {
            this.texture = texture;
        },
        [pin]: (s, anchor) => (s.anchor = anchor),
        [size]: (s, w, h) => (s.size = `${w},${h}`),
        [move]: (s, element) => (s.at = element.at),
    };
    const run = new Function('window', 'performance', ...Object.keys(names), `${text}return{make:kaspAimFlashMake,size:kaspAimFlashSize,frame:kaspAimFlashFrame}`);
    const helpers = run(window, { now: () => clock.now }, ...Object.values(names));
    const children = [];
    const element = { [own]: { [width]: 32, [height]: 32 }, [add]: (s) => children.push(s), at: 'centre' };
    return { helpers, element, children, window, clock };
}

test('hit flash step 3: a hit shows its own flash at full, which fades out over 0.3 s and hides; nothing shows before a hit', { skip }, async () => {
    const { helpers, element, children, window, clock } = flashHelpers((await patched({})).patchedCode);
    helpers.make(element, 'anchor');
    assert.equal(element.kaspF.at, 0, 'a flash is on before any hit');
    // a crit: only the orange one shows, at the dot's place and height
    window.__kaspAimHit(1);
    clock.now += 30;
    helpers.frame(element, 140);
    assert.deepEqual(children.map((s) => s.shown), [false, true, false]);
    assert.equal(children[1].alpha, 1);
    assert.equal(children[1].at, 'centre');
    assert.equal(children[1].y, 140);
    clock.now += 120;
    helpers.frame(element, 140);
    assert.ok(Math.abs(children[1].alpha - 0.625) < 1e-9, `alpha half way: ${children[1].alpha}`);
    // a kill in the middle switches to the red one at full
    window.__kaspAimHit(2);
    helpers.frame(element, 140);
    assert.deepEqual(children.map((s) => s.shown), [false, false, true]);
    assert.equal(children[2].alpha, 1);
    clock.now += 300;
    helpers.frame(element, 140);
    assert.deepEqual(children.map((s) => s.shown), [false, false, false]);
    assert.equal(element.kaspF.at, 0, 'the flash did not end');
});

test('hit flash step 2: three hidden pictures, one per kind, pinned and sized like the dot, resized with it', { skip }, async () => {
    const { helpers, element, children } = flashHelpers((await patched({})).patchedCode);
    helpers.make(element, 'anchor');
    assert.deepEqual(children.map((s) => [s.texture, s.anchor, s.size, s.shown]), [
        ['hit', 'anchor', '32,32', false],
        ['crit', 'anchor', '32,32', false],
        ['kill', 'anchor', '32,32', false],
    ]);
    helpers.size(element, 2);
    assert.deepEqual(children.map((s) => s.size), ['64,64', '64,64', '64,64']);
});

test('hit flash step 2: with no flash pictures loaded the dot element makes nothing', { skip }, async () => {
    const { helpers, element, children, window } = flashHelpers((await patched({})).patchedCode);
    delete window.__kaspAimTextures;
    helpers.make(element, 'anchor');
    assert.equal(children.length, 0);
    assert.equal(element.kaspF, undefined);
    assert.equal(window.__kaspAimHit, undefined);
});

// The damage total (part 2a): the showEffect handler asks kaspDmgHit before taking a number from its pools, starts and adds a
// new number only when none is given back, and our numbers stop drifting after the fast rise.
test('damage total: the game number handler asks for a live number first, and our numbers stop drifting', { skip }, async () => {
    const run = await patched({});
    assert.ok(run.hooked.some((hook) => hook.startsWith('damage-total')), `damage-total did not go in: ${run.warnings.join('; ')}`);
    const code = run.patchedCode;
    const handler = /function\(([\w$]+),([\w$]+)\)\{if\(!\1\.[\w$]+\)return [\w$]+;var ([\w$]+)=function[^]*?\),kaspR=kaspDmgHit\(\1,\2,\3\),([\w$]+)=null!=kaspR\?kaspR:function\([^]*?;null==kaspR&&\(\4\.[\w$]+\([^]*?\),kaspDmgNew\(\1,\2,\4,\3\),\1\.[\w$]+\(\)\.[\w$]+\(\4\)\)\}\([\w$]+,[\w$]+\),[\w$]+\}\)\.callableName="showEffect"/.exec(code);
    assert.ok(handler !== null, 'the showEffect handler is not edited as expected');
    assert.equal(code.split('(null!=this.kaspT?Math.min(this.').length, 3, 'both drifts should stop for our numbers');
});

test('damage total: off leaves the game numbers alone', { skip }, async () => {
    const run = await patched({ kasp_dmgtotal: '0' });
    assert.ok(!run.hooked.some((hook) => hook.startsWith('damage-total')));
    assert.ok(!run.patchedCode.includes('kaspDmg'));
});

// The helpers as the injector wrote them, run on stand-ins for the tank's handler, the event, the look, the number object and
// the game's colour.
function damageHelpers(code) {
    const start = code.indexOf('function kaspDmgKeep(');
    const text = code.slice(start, code.indexOf('}}', code.indexOf('function kaspDmgNew(')) + 2);
    const keep = /L\.([\w$]+)=Math\.max\(L\.([\w$]+),L\.([\w$]+)\)\+\(K\?1\.3:1\),L\.([\w$]+)=L\.\1\+\.3/.exec(text);
    const hit = /var O=N\.([\w$]+)\.([\w$]+);if\(0!==O(?:&&1!==O)?\)return null;var A=\+\(""\+N\.([\w$]+)\)[^]*?I\.([\w$]+)=20,null\}/.exec(text);
    // (the crit flash is one of the extras: with them off there is none, and no crit field)
    const set = /L\.kaspE=I\.([\w$]+)\.slice(?:[^]*?N\.([\w$]+)&&\(L\.kaspFlashTo=)?[^]*?if\(N\.([\w$]+)\)L\.kaspBase=I\.([\w$]+),L\.kaspSrc=null;else\{[^]*?C\.([\w$]+)=H<[^,]*,C\.([\w$]+)=[^,]*,C\.([\w$]+)=[^]*?\}L\.([\w$]+)\.([\w$]+)=W<L\.kaspFlashTo\?F:L\.kaspBase;/.exec(text);
    const world = /kaspDmgClose\(T\.([\w$]+)\(\),W\)/.exec(text);
    const glyphs = /var G=J\.([\w$]+)\.([\w$]+)\.([\w$]+);/.exec(text);
    const frame = /J\.([\w$]+)=L\.kaspJ\*K,J\.([\w$]+)=null[^]*?L\.kaspShown=S,J\.([\w$]+)\(""\+S\+L\.kaspX\)/.exec(text);
    const skin = /var G=T\.([\w$]+);[^]*?G\.([\w$]+)\(\)\.([\w$]+)/.exec(text);
    assert.ok(start > 0 && keep && hit && set && frame && skin && world && glyphs, 'the damage helpers are not in the patched code');
    const [, worldGetter] = world;
    const [, fontField, metrics, table] = glyphs;
    // the font's glyphs: every printable letter, unless a test takes some away
    const font = { [metrics]: { [table]: [] } };
    for (const code of [...Array(95).keys()].map((i) => i + 32).concat(0xd7)) font[metrics][table][code] = { width: 1 };
    const [, fadeFrom, age, rise, fadeTo] = keep;
    const [, kind, ordinal, amount, size] = hit;
    const [, lookText, crit, kill, colour, red, green, blue, label, colourField] = set;
    const [, scale, cached, setText] = frame;
    const [, skinField, root, position] = skin;
    const clock = { now: 1000 };
    const page = {};
    const logs = [];
    // the game's timers: run by wait(), which moves the clock on
    const timers = [];
    const helpers = new Function('performance', 'window', 'console', 'setTimeout', `${text}return{hit:kaspDmgHit,made:kaspDmgNew,frame:kaspDmgFrame,died:kaspDmgDied}`)(
        { now: () => clock.now },
        page,
        { log: (line) => logs.push(line) },
        (fn, ms) => timers.push({ fn, at: clock.now + ms }),
    );
    const wait = (ms) => {
        clock.now += ms;
        for (const t of timers.splice(0)) if (t.at <= clock.now) t.fn(); else timers.push(t);
    };
    class Colour {
        constructor(r, g, b) {
            Object.assign(this, { [red]: r, [green]: g, [blue]: b, alpha: 1 });
        }
    }
    // the game's text: lays out (and sizes its box) only when given a text it does not have
    class Text {
        constructor() {
            this[scale] = 0.5;
            this[cached] = '';
            this[fontField] = font;
            this.layouts = 0;
        }
        [setText](t) {
            if (t === this[cached]) return;
            this.text = t;
            this.box = this[scale] * t.length;
            this[cached] = t;
            this.layouts++;
        }
    }
    const game = { white: new Colour(1, 1, 1), orange: new Colour(1, 0.47, 0), red: new Colour(1, 0, 0) };
    const turret = { x: 0 };
    // the battle's World, which the game makes new for each battle
    const battle = { world: {} };
    const makeTank = () => ({ [skinField]: { [root]: () => ({ [position]: turret }) }, [worldGetter]: () => battle.world });
    const tank = makeTank();
    const number = () => ({ [age]: 0, [rise]: 0.33, [fadeFrom]: 1.7, [fadeTo]: 2, [label]: new Text() });
    const event = (value, opts = {}) => ({ [kind]: { [ordinal]: opts.kind ?? 0 }, [amount]: value, [crit]: !!opts.crit, [kill]: !!opts.kill });
    const look = (value, extra = '', paint = 'white') => ({ [lookText]: `${value}${extra}`, [colour]: game[paint], [size]: 14 });
    // a hit: the handler asks first, and when nothing comes back it makes a number (the game's start sets its text and colour)
    const shoot = (value, opts = {}, extra = '', paint = 'white', reuse = null) => {
        const e = event(value, opts), l = look(value, extra, paint);
        const target = opts.tank ?? tank;
        const live = helpers.hit(target, e, l);
        if (live !== null) return { live, look: l };
        const made = reuse ?? number();
        made[label][setText](l[lookText]);
        made[label][colourField] = l[colour];
        helpers.made(target, e, made, l);
        return { made, look: l };
    };
    // the number after the game's per-frame method ran at this time (it calls ours only while a roll or a pop is on)
    const shown = (n) => ((n.kaspRoll || n.kaspPop) && helpers.frame(n), n[label].text);
    const rgb = (n) => [red, green, blue].map((ch) => Math.round(n[label][colourField][ch] * 1000) / 1000);
    // the game's own number handler on a tank, which the game calls with an event alone: asks ours first, then makes a number
    const handled = [];
    const handlerOf = (target) => (e) => {
        const l = look(e[amount]);
        if (helpers.hit(target, e, l) !== null) return;
        const made = number();
        made[label][setText](l[lookText]);
        made[label][colourField] = l[colour];
        helpers.made(target, e, made, l);
        handled.push(made);
    };
    const died = (target, e) => helpers.died(target, handlerOf(target), e);
    // the player's scoreboard changed: his score went up with his kills unchanged (an assist), or not
    return { shoot, shown, rgb, clock, tank, makeTank, game, turret, battle, page, logs, died, wait, handled, font: font[metrics][table], fields: { age, fadeFrom, fadeTo, label, colourField, size, scale } };
}

test('damage total: hits within 1 s add up in one number; a pause of more starts a new one', { skip }, async () => {
    const { shoot, shown, clock, fields } = damageHelpers((await patched({})).patchedCode);
    const first = shoot(100);
    assert.ok(first.made, 'the first hit should make a number');
    assert.equal(first.look[fields.size], 20, 'our numbers come from the size 20 pool');
    assert.ok(Math.abs(first.made[fields.fadeFrom] - 1.33) < 1e-9, 'kept until 1 s after the fast rise');
    clock.now += 600;
    first.made[fields.age] = 0.9;
    const second = shoot(150);
    assert.equal(second.live, first.made, 'a hit within 1 s goes to the same number');
    clock.now += 200;
    assert.equal(shown(first.made), '250');
    assert.ok(Math.abs(first.made[fields.fadeFrom] - 1.9) < 1e-9 && Math.abs(first.made[fields.fadeTo] - 2.2) < 1e-9);
    clock.now += 1001;
    const third = shoot(40);
    assert.ok(third.made && third.made !== first.made, 'after more than 1 s a new number starts');
    clock.now += 200;
    assert.equal(shown(third.made), '40');
});

test('damage total: the number counts up to each new total in 0.2 s, from 0 on a new number', { skip }, async () => {
    const { shoot, shown, clock } = damageHelpers((await patched({})).patchedCode);
    const first = shoot(200);
    assert.equal(shown(first.made), '0', 'a new number starts its count at 0');
    clock.now += 100;
    assert.equal(shown(first.made), '100');
    clock.now += 100;
    assert.equal(shown(first.made), '200');
    assert.equal(first.made.kaspRoll, false, 'the roll ends at the total');
    shoot(100);
    clock.now += 50;
    assert.equal(shown(first.made), '225');
    // a hit in the middle of a roll goes on from where the count is
    shoot(100);
    assert.equal(shown(first.made), '225');
    clock.now += 200;
    assert.equal(shown(first.made), '400');
});

test('damage total: heat colour goes white, yellow, orange with the total; a kill is the game red', { skip }, async () => {
    const { shoot, shown, rgb, clock, game, fields } = damageHelpers((await patched({})).patchedCode);
    const first = shoot(0.0001);
    assert.deepEqual(rgb(first.made), [1, 1, 1]);
    clock.now += 100;
    shoot(1000, {}, '', 'orange');
    clock.now += 120;
    shown(first.made);
    assert.deepEqual(rgb(first.made), [1, 0.882, 0.302], 'yellow at 1000, once the milestone flash is over');
    clock.now += 100;
    shoot(1500);
    clock.now += 120;
    shown(first.made);
    assert.deepEqual(rgb(first.made), [1, 0.471, 0], 'orange from 2000 on');
    assert.notEqual(first.made[fields.label][fields.colourField], game.white, 'the game colour itself must not change');
    assert.deepEqual([game.white, game.orange].map((c) => Object.values(c)), [[1, 1, 1, 1], [1, 0.47, 0, 1]]);
    clock.now += 100;
    shoot(10, { kill: true }, '', 'red');
    assert.equal(first.made[fields.label][fields.colourField], game.red);
});

test('damage total: the picked heat colours go first, middle and last colour with the total', { skip }, async () => {
    const { shoot, shown, rgb, clock } = damageHelpers((await patched({ kasp_dmgheat: 'ice' })).patchedCode);
    const first = shoot(0.0001);
    assert.deepEqual(rgb(first.made), [1, 1, 1], 'white at 0');
    clock.now += 100;
    shoot(999.9998);
    assert.deepEqual(rgb(first.made), [0.498, 0.89, 1], 'light blue at 1000');
    clock.now += 100;
    shoot(1500);
    clock.now += 120;
    shown(first.made);
    assert.deepEqual(rgb(first.made), [0.184, 0.482, 1], 'blue from 2000 on');
});

test('damage total: the extra text stays after the total, and a kill ends the total', { skip }, async () => {
    const { shoot, shown, clock, fields } = damageHelpers((await patched({})).patchedCode);
    const first = shoot(100, {}, '  x2');
    clock.now += 200;
    shoot(55.4, {}, '  x2');
    clock.now += 200;
    assert.equal(shown(first.made), '155  x2');
    const killed = shoot(300, { kill: true }, '', 'red');
    assert.equal(killed.live, first.made);
    clock.now += 200;
    assert.equal(shown(first.made), '455');
    assert.ok(Math.abs(first.made[fields.fadeFrom] - 1.63) < 1e-9, 'a kill stays 1.3 s');
    clock.now += 100;
    const after = shoot(20);
    assert.ok(after.made, 'after a kill the next hit starts a new number');
});

test('damage total: other kinds stay the game own numbers', { skip }, async () => {
    const { shoot, clock, tank } = damageHelpers((await patched({})).patchedCode);
    shoot(100);
    clock.now += 100;
    const other = shoot(80, { kind: 2 });
    assert.ok(other.made, 'another kind makes its own number');
    assert.equal(other.made.kaspT, null, 'that number is not ours');
    assert.notEqual(tank.kaspL, other.made);
    assert.equal(other.made.kaspRoll, undefined, 'that number does not roll');
});

test('damage total: heals add up in the game heal green, a heal crit flashes its blue, no growth or milestone', { skip }, async () => {
    const { shoot, shown, rgb, clock, fields } = damageHelpers((await patched({ kasp_dmgheat: 'ice' })).patchedCode);
    const first = shoot(600, { kind: 1 }, '', 'white');
    assert.ok(first.made, 'a heal makes our number');
    assert.deepEqual(rgb(first.made), [0.02, 0.82, 0.094], 'heal green, whatever the heat colours');
    clock.now += 300;
    const second = shoot(600, { kind: 1, crit: true });
    assert.equal(second.live, first.made, 'a heal within 1 s adds to the same number');
    shown(first.made);
    assert.deepEqual(rgb(first.made), [0.357, 0.71, 0.965], 'a heal crit flashes the game heal crit blue');
    assert.ok(Math.abs(first.made[fields.label][fields.scale] - 0.5 * 1.5) < 1e-9, 'crit pop, no growth, no milestone at 1200');
    clock.now += 220;
    shown(first.made);
    assert.deepEqual(rgb(first.made), [0.02, 0.82, 0.094]);
    assert.equal(first.made[fields.label][fields.scale], 0.5, 'a heal total does not grow');
    assert.equal(shown(first.made), '1200');
    clock.now += 100;
    const hit = shoot(50);
    assert.ok(hit.made, 'damage on the same tank starts its own number');
});

test('damage total: the per-frame method follows, rolls and pops only our numbers', { skip }, async () => {
    const code = (await patched({})).patchedCode;
    assert.equal(code.split(/\{null!=this\.kaspT&&\(null!=this\.kaspSrc&&this\.[\w$]+\.[\w$]+\(this\.kaspSrc\),\(this\.kaspRoll\|\|this\.kaspPop\)&&kaspDmgFrame\(this\)\),/).length, 2);
    assert.equal(code.split('(this.kaspKill&&this.').length, 2, 'only the upward drift lifts a kill');
});

test('damage total: our number keeps the turret position to follow; a kill stops following', { skip }, async () => {
    const { shoot, clock, turret } = damageHelpers((await patched({})).patchedCode);
    const first = shoot(100);
    assert.equal(first.made.kaspSrc, turret, 'the number should follow the turret position object');
    clock.now += 100;
    shoot(50, { kill: true }, '', 'red');
    assert.equal(first.made.kaspSrc, null, 'after a kill the number stays where the tank died');
    assert.equal(first.made.kaspKill, true);
});

test('damage total: each hit pops the text 1.3 times and eases back in 170 ms, a kill 1.7 times in 380 ms, box with it', { skip }, async () => {
    const { shoot, shown, clock, fields } = damageHelpers((await patched({})).patchedCode);
    const first = shoot(100);
    const text = first.made[fields.label];
    const grow = 1.02;
    shown(first.made);
    assert.ok(Math.abs(text[fields.scale] - 0.65 * grow) < 1e-9, 'popped to 1.3 times its own scale, times the grow');
    assert.ok(Math.abs(text.box - 0.65 * grow) < 1e-9, 'the box is laid out at the popped scale');
    clock.now += 85;
    shown(first.made);
    assert.ok(Math.abs(text[fields.scale] - 0.5 * grow * (1 + 0.3 * 0.125)) < 1e-9, 'half way eased');
    clock.now += 85;
    shown(first.made);
    assert.ok(Math.abs(text[fields.scale] - 0.5 * grow) < 1e-12, 'back at exactly its own scale times the grow');
    assert.equal(first.made.kaspPop, false);
    const before = text.layouts;
    shown(first.made);
    assert.equal(text.layouts, before, 'nothing is laid out once the roll and the pop are over');
    shoot(300, { kill: true }, '', 'red');
    shown(first.made);
    assert.ok(Math.abs(text[fields.scale] - 0.85 * 1.08) < 1e-9, 'a kill pops 1.7 times');
    clock.now += 380;
    shown(first.made);
    assert.ok(Math.abs(text[fields.scale] - 0.5 * 1.08) < 1e-12);
});

test('damage total: a crit flashes the game crit orange for 0.15 s and pops 1.5 times in 220 ms', { skip }, async () => {
    const { shoot, shown, rgb, clock, fields } = damageHelpers((await patched({})).patchedCode);
    const first = shoot(300, { crit: true }, '', 'orange');
    const text = first.made[fields.label];
    shown(first.made);
    assert.deepEqual(rgb(first.made), [1, 0.471, 0], 'orange while the spark is on');
    assert.ok(Math.abs(text[fields.scale] - 0.5 * 1.5 * 1.06) < 1e-9, 'popped 1.5 times');
    clock.now += 150;
    shown(first.made);
    assert.deepEqual(rgb(first.made), [1, 0.965, 0.791], 'the heat colour back after 0.15 s');
    clock.now += 70;
    shown(first.made);
    assert.equal(first.made.kaspPop, false, 'the crit pop is over at 220 ms');
    assert.ok(Math.abs(text[fields.scale] - 0.5 * 1.06) < 1e-12);
});

test('damage total: passing each 1000 pops 1.6 times in 320 ms with a white flash, once per 1000', { skip }, async () => {
    const { shoot, shown, rgb, clock, fields } = damageHelpers((await patched({})).patchedCode);
    const first = shoot(900);
    clock.now += 200;
    shown(first.made);
    assert.equal(first.made.kaspPop, false);
    shoot(200);
    const text = first.made[fields.label];
    shown(first.made);
    assert.deepEqual(rgb(first.made), [1, 1, 1], 'white flash at 1100');
    assert.ok(Math.abs(text[fields.scale] - 0.5 * 1.6 * 1.22) < 1e-9, 'popped 1.6 times');
    clock.now += 120;
    shown(first.made);
    assert.notDeepEqual(rgb(first.made), [1, 1, 1], 'the flash ends after 0.12 s');
    clock.now += 200;
    shown(first.made);
    assert.equal(first.made.kaspPop, false, 'the milestone pop is over at 320 ms');
    shoot(100);
    shown(first.made);
    assert.ok(Math.abs(text[fields.scale] - 0.5 * 1.3 * 1.24) < 1e-9, 'no second milestone pop inside the same 1000');
});

test('damage total: the number grows with the total, up to 1.4 times from 2000 on', { skip }, async () => {
    const { shoot, shown, clock, fields } = damageHelpers((await patched({})).patchedCode);
    const first = shoot(1000);
    clock.now += 400;
    shown(first.made);
    assert.ok(Math.abs(first.made[fields.label][fields.scale] - 0.5 * 1.2) < 1e-12, '1.2 times at 1000');
    shoot(4000);
    clock.now += 400;
    shown(first.made);
    assert.ok(Math.abs(first.made[fields.label][fields.scale] - 0.5 * 1.4) < 1e-12, 'never more than 1.4 times');
});

test('damage total: a total that beats the battle best turns gold with BEST, and a new battle starts the best again', { skip }, async () => {
    const { shoot, shown, rgb, clock, battle, fields } = damageHelpers((await patched({})).patchedCode);
    const first = shoot(500);
    clock.now += 300;
    shown(first.made);
    assert.equal(first.made.kaspGold, false, 'the first total of a battle is never gold');
    clock.now += 1100;
    const second = shoot(300);
    assert.ok(second.made, 'a new total after the pause');
    clock.now += 300;
    assert.equal(shown(second.made), '300');
    shoot(300);
    const text = second.made[fields.label];
    shown(second.made);
    assert.equal(second.made.kaspGold, true, '600 beats the closed 500');
    assert.ok(Math.abs(text[fields.scale] - 0.5 * 1.6 * 1.12) < 1e-9, 'a best pops like a milestone');
    clock.now += 320;
    assert.equal(shown(second.made), '600  BEST');
    assert.deepEqual(rgb(second.made), [1, 0.784, 0.239], 'gold');
    shoot(100, { kill: true }, '', 'red');
    clock.now += 200;
    assert.equal(shown(second.made), '700  BEST', 'BEST stays on the kill');
    assert.equal(battle.world.kaspBest, 700, 'a kill closes the total at once');
    battle.world = {};
    clock.now += 100;
    const next = shoot(800);
    clock.now += 400;
    shown(next.made);
    assert.equal(next.made.kaspGold, false, 'a new battle has no best yet');
});

test('damage total: BEST shows only when the font has every letter of it', { skip }, async () => {
    const { shoot, shown, clock, font } = damageHelpers((await patched({})).patchedCode);
    delete font['S'.charCodeAt(0)];
    shoot(500);
    clock.now += 1100;
    const second = shoot(600);
    clock.now += 400;
    assert.equal(second.made.kaspGold, true);
    assert.equal(shown(second.made), '600', 'gold, but no BEST the game could not draw');
});

test('damage total: kills within 50 ms are one shot: only the last gets x2, x3, all pop together with a white flash', { skip }, async () => {
    const { shoot, shown, rgb, clock, makeTank, fields } = damageHelpers((await patched({})).patchedCode);
    const [a, b, c, d] = [makeTank(), makeTank(), makeTank(), makeTank()];
    const first = shoot(300, { kill: true, tank: a }, '', 'red');
    clock.now += 10;
    const second = shoot(250, { kill: true, tank: b }, '', 'red');
    shown(first.made);
    assert.ok(Math.abs(first.made[fields.label][fields.scale] - 0.5 * 1.06 * 2) < 1e-9, 'the first pops again, 2 times for x2');
    assert.deepEqual(rgb(first.made), [1, 1, 1], 'with a white flash');
    clock.now += 10;
    const third = shoot(200, { kill: true, tank: c }, '', 'red');
    shown(first.made);
    assert.ok(Math.abs(first.made[fields.label][fields.scale] - 0.5 * 1.06 * 2.3) < 1e-9, '2.3 times for x3');
    clock.now += 450;
    assert.deepEqual([first, second, third].map((k) => shown(k.made)), ['300', '250', '200  ×3'], 'one tag, on the last kill');
    assert.deepEqual(rgb(first.made), [1, 0, 0], 'red again after the flash');
    assert.equal(first.made[fields.label][fields.scale], 0.5 * 1.06, 'and back to its size');
    clock.now += 100;
    const later = shoot(100, { kill: true, tank: d }, '', 'red');
    clock.now += 200;
    assert.equal(shown(later.made), '100', 'a kill after the shot is on its own');
});

test('damage total: a plain x when the font has no times sign, nothing when it has neither', { skip }, async () => {
    const { shoot, shown, clock, makeTank, font } = damageHelpers((await patched({})).patchedCode);
    delete font[0xd7];
    const [a, b, c, d] = [makeTank(), makeTank(), makeTank(), makeTank()];
    shoot(300, { kill: true, tank: a }, '', 'red');
    const second = shoot(250, { kill: true, tank: b }, '', 'red');
    clock.now += 500;
    assert.equal(shown(second.made), '250  x2', 'the font stand-in has no times sign');
    delete font['x'.charCodeAt(0)];
    clock.now += 100;
    shoot(300, { kill: true, tank: c }, '', 'red');
    const fourth = shoot(250, { kill: true, tank: d }, '', 'red');
    clock.now += 500;
    assert.equal(shown(fourth.made), '250');
});

test('assist: each tank listens to its own death, right after the number handler, with that handler', { skip }, async () => {
    const code = (await patched({})).patchedCode;
    const hooked = /callableName="showEffect",[\w$]+\);([\w$]+)\.([\w$]+)\(([\w$]+)\([\w$]+\),0,!1,([\w$]+)\),\1\.\2\(\3\([\w$]+\),0,!1,function\(T,H\)\{return function\(E\)\{return kaspDmgDied\(T,H,E\),[\w$]+\}\}\(this,\4\)\);/;
    assert.ok(hooked.test(code), 'the death listener is not registered after the number handler');
    assert.equal(code.split('return kaspDmgDied(T,H,E)').length, 2, 'one listener');
});

const PURPLE = [0.718, 0.482, 1];

const by = (name) => ({ isCritical: false, damageType: { toString: () => name } });
// a team battle with this turret
const setUp = (page, plain = 'vulcan', team = true) => Object.assign(page, { __kaspTurret: { id: '1', plain }, __kaspTeam: team });

test('assist: a teammate kill within my turret time after my last hit turns my live number purple with ASSIST', { skip }, async () => {
    const { shoot, shown, rgb, clock, makeTank, died, wait, page, logs, fields } = damageHelpers((await patched({})).patchedCode);
    setUp(page);
    const a = makeTank();
    const first = shoot(300, { tank: a });
    clock.now += 200;
    shoot(100, { tank: a });
    clock.now += 400;
    shown(first.made);
    died(a, by('SMOKY'));
    wait(299);
    assert.notDeepEqual(rgb(first.made), PURPLE, 'nothing yet: my kill flag may still come');
    wait(1);
    shown(first.made);
    assert.deepEqual(rgb(first.made), PURPLE, 'purple');
    assert.equal(first.made.kaspSrc, null, 'stays where the tank died');
    assert.equal(first.made.kaspKill, true, 'floats up as it fades');
    assert.ok(Math.abs(first.made[fields.fadeFrom] - (first.made[fields.age] > 0.33 ? first.made[fields.age] : 0.33) - 1.3) < 1e-9, 'stays 1.3 s');
    wait(300);
    assert.equal(shown(first.made), '400  ASSIST');
    assert.deepEqual(logs, [], 'nothing in the console');
});

test('assist: a total that already faded comes back as a new number the game makes, counting my damage in that life', { skip }, async () => {
    const { shoot, shown, rgb, clock, makeTank, died, wait, page, handled } = damageHelpers((await patched({})).patchedCode);
    setUp(page, 'gauss');
    const a = makeTank();
    shoot(250, { tank: a });
    clock.now += 600;
    shoot(250, { tank: a });
    clock.now += 2000;
    died(a, by('RAILGUN'));
    wait(300);
    assert.equal(handled.length, 1, 'the game made one number for it');
    const made = handled[0];
    shown(made);
    assert.deepEqual(rgb(made), PURPLE);
    wait(300);
    assert.equal(shown(made), '500  ASSIST');
});

test('assist: none for my own kill, a hit older than my turret time, a deathmatch, a self-destruct or an unknown turret', { skip }, async () => {
    const { shoot, shown, rgb, clock, makeTank, died, wait, page, handled, logs } = damageHelpers((await patched({})).patchedCode);
    setUp(page);
    const tanks = [makeTank(), makeTank(), makeTank(), makeTank(), makeTank(), makeTank()];
    const numbers = [];
    const each = (i, then) => {
        numbers.push(shoot(300, { tank: tanks[i] }).made);
        clock.now += 100;
        then(tanks[i]);
        wait(300);
    };
    each(0, (t) => {
        died(t, by('MACHINE_GUN'));
        clock.now += 80;
        shoot(50, { kill: true, tank: t }, '', 'red');
    });
    each(1, (t) => {
        clock.now += 401;
        died(t, by('SMOKY'));
    });
    each(2, (t) => {
        page.__kaspTeam = false;
        died(t, by('SMOKY'));
        page.__kaspTeam = true;
    });
    each(3, (t) => died(t, {}));
    each(4, (t) => {
        page.__kaspTurret = { id: '9', plain: '' };
        died(t, by('SMOKY'));
    });
    each(5, (t) => died(t, by('SMOKY')));
    for (const n of numbers) {
        shown(n);
        assert.notDeepEqual(rgb(n), PURPLE);
    }
    assert.equal(handled.length, 0);
    assert.deepEqual(logs, [], 'nothing in the console');
});

test('assist: the scoreboard updates say whether the battle is a team one', { skip }, async () => {
    const code = (await patched({})).patchedCode;
    const spots = [...code.matchAll(/"(_changeUserStat_userStatCodec|_changeUserStat_usersStatCodec|_refreshUsersStat_usersStatCodec|_refreshUsersStat_userStatCodec)"\)\}\(this\)\.[^]{0,400}?;window\.__kaspTeam=(!0|!1);this\./g)];
    assert.deepEqual(
        Object.fromEntries(spots.map((m) => [m[1], m[2]])),
        { _changeUserStat_userStatCodec: '!1', _changeUserStat_usersStatCodec: '!0', _refreshUsersStat_usersStatCodec: '!1', _refreshUsersStat_userStatCodec: '!0' },
    );
});

test('damage total extras off: the plain total only, no assist listener, heat colours kept', { skip }, async () => {
    const run = await patched({ kasp_dmgextras: '0', kasp_dmgheat: 'ice' });
    assert.ok(run.hooked.some((hook) => hook.startsWith('damage-total')), `damage-total did not go in: ${run.warnings.join('; ')}`);
    assert.ok(!run.warnings.some((line) => line.includes('assist')), 'no assist warning while the extras are off');
    const code = run.patchedCode;
    assert.equal(code.split('return kaspDmgDied(T,H,E)').length, 1, 'no death listener');
    assert.ok(!code.includes('window.__kaspTeam='), 'no team spots');
    const { shoot, shown, rgb, clock, makeTank, fields } = damageHelpers(code);
    // a crit: a plain pop, no orange spark, no growth
    const first = shoot(300, { crit: true }, '', 'orange');
    shown(first.made);
    assert.ok(Math.abs(first.made[fields.label][fields.scale] - 0.5 * 1.3) < 1e-9, 'a plain 1.3 pop for a crit');
    assert.notDeepEqual(rgb(first.made), [1, 0.471, 0], 'no crit spark');
    // passing 1000: no milestone pop or flash, and the number does not grow
    clock.now += 300;
    shown(first.made);
    shoot(700);
    shown(first.made);
    assert.ok(Math.abs(first.made[fields.label][fields.scale] - 0.5 * 1.3) < 1e-9, 'no milestone pop at 1000');
    assert.notDeepEqual(rgb(first.made), [1, 1, 1], 'no milestone flash');
    clock.now += 400;
    shown(first.made);
    assert.equal(first.made[fields.label][fields.scale], 0.5, 'no growth');
    assert.deepEqual(rgb(first.made), [0.498, 0.89, 1], 'the picked heat colours still apply');
    // a bigger total later in the battle: no gold, no BEST
    clock.now += 1100;
    const second = shoot(1200);
    clock.now += 400;
    assert.equal(shown(second.made), '1200');
    assert.equal(second.made.kaspGold, false, 'no best');
    // two kills of one shot: no x2
    const [a, b] = [makeTank(), makeTank()];
    clock.now += 1100;
    shoot(300, { kill: true, tank: a }, '', 'red');
    const kill = shoot(250, { kill: true, tank: b }, '', 'red');
    clock.now += 500;
    assert.equal(shown(kill.made), '250', 'no multi-kill tag');
    // a heal stays the game's own number
    const heal = shoot(600, { kind: 1 });
    assert.equal(heal.made.kaspT, null, 'heals are not added up');
});

test('damage total: a number of ours reused by the game mid-pop gets its own scale back', { skip }, async () => {
    const { shoot, shown, clock, fields } = damageHelpers((await patched({})).patchedCode);
    const first = shoot(100);
    shown(first.made);
    clock.now += 2000;
    const heal = shoot(80, { kind: 2 }, '', 'white', first.made);
    assert.equal(heal.made, first.made);
    assert.equal(first.made[fields.label][fields.scale], 0.5);
    assert.equal(first.made[fields.label].text, '80');
});
