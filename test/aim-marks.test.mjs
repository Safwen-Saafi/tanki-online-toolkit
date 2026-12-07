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

// The saved game file patched with these saved keys: the hooks that went in and the patched code.
async function patched(storage) {
    const page = await openPage(storage);
    const run = await page.giveBundle(saved.name, fs.readFileSync(saved.file, 'utf8'));
    assert.equal(run.failed, null, `the stand-in run went wrong: ${run.failed}`);
    return run;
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
