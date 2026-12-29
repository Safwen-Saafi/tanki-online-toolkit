// One colour for the allies and one for the enemies, on everything of the battle that shows a side (src/hud_teams.ts, build-plan 52d): the
// numbers in the game's code. The signs, which are pictures, are in hud-pictures.test.mjs. The saved game files are only searched (skipped
// with none saved, as on GitHub's machines).
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT, openPage } from './page.mjs';

let hud;
const said = [];
const warn = (line) => said.push(line);
before(async () => {
    const contents = "export * from './src/hud_teams'; export * from './src/hud_choices'; export * from './src/hud_tank'; export { patchHudLogMarks } from './src/hud_log'; export { findHudSteps, patchHudEmojiPictures } from './src/hud_pictures';";
    const built = await build({ stdin: { contents, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'esm', write: false });
    hud = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
});
beforeEach(() => (said.length = 0));

const teamsOf = (colours) => ({ teams: { colours } });
const chosen = (parts) => hud.readHudChoices(JSON.stringify({ v: 1, parts }));

// each way the game writes the two, the player's own health bar with its blue, and numbers that only look like them
const CHAT = 'function chat(){return new function(){this.en=A(255,102,102),this.al=A(51,187,255)}}';
const NAME = 'function W(t,n){return t.toString(n)}function over(t){var e={};e.fillStyle="#"+W(t.m,16);var x=0;return e.fillStyle}';
// the two other pairs: the words of the battle messages and of the box one types in, that box's frame and the round button in it, whose
// colour is one of the whole site's
const WORDS = 'function styles(){return new function(){this.vv=A(255,124,124),this.ww=A(80,182,255),this.xx=A(251,188,9);}}';
const FRAMES = 'var Un=1;function bo(t,n){t.push(n)}function Li(t,n,i){this.c=i.c}function px(t){return t}function so(){return 0}function He(t){this.c=t}' +
    'function Rv(t){return bo(t,new Li(px(2),so(),new He("#00D4FF"))),Un}function Pv(t){return bo(t,new Li(px(2),so(),new He("#FE6666"))),Un}function Mv(t){return bo(t,new Li(px(2),so(),new He("#FFCC00"))),Un}';
const BUTTONS = 'function fade(c){return{c:c,ep:function(n){return[c,n]}}}var site={k1:fade("site blue"),k11:fade("site red"),u1:fade("site yellow"),e1:fade("site white")};function vi(){return site}function ke(t,n){t.push(n)}' +
    'function Lv(t){return ke(t,vi().k1.ep(.15)),Un}function Bv(t){return ke(t,vi().k11.ep(.15)),Un}function Uv(t){return ke(t,vi().u1.ep(.15)),Un}function Fv(t){return ke(t,vi().e1.ep(.15)),Un}';
// the rings round the points beside the score
const RINGS = 'function rings(){return new function(){this.oo=A(0,215,255),this.pp=A(255,124,124),this.qq=24}}';
const GAME = [
    NAME,
    'function C(t){return t}function A(t,n,i){return Object.defineProperty([t,n,i],"ep",{value:function(n){return[this.join(),n]}})}function L(t){return t}function Lazy(t){return t}function P(){}',
    'function bars(){return new function(){this.a=C(3390463),this.b=C(3158064),this.d=C(16737894)}}function name(t){return t?16737894:3390463}',
    'var k$=null;function Looks(){k$=this,this.s=new Lazy(L(P),null),this.fi=C(3390463),this.re=C(3158064),this.on=1,this.tw=2}function looks(){return null==k$&&new Looks,k$}',
    CHAT,
    WORDS,
    FRAMES,
    BUTTONS,
    RINGS,
    'var other=[33904630,13390463,1.3390463,{n16737894:1}.n16737894,A(51,187,254)];',
].join('');
const shows = (code) => {
    const { bars, name, looks, chat, other } = new Function(`${code};return{bars:bars(),name:name,looks:looks(),chat:chat(),other:other}`)();
    return { allies: [bars.a, name(false), chat.al], enemies: [bars.d, name(true), chat.en], own: looks.fi, rest: [bars.b, looks.re, other] };
};
// ... and the box's and the messages', the third kind of news and the frames and buttons of no side last
const second = (code) => {
    const { made, looks } = new Function(`${code};var looks=function(f){var t=[];f(t);return t[0]};return{made:styles(),looks:{frames:[Rv,Pv,Mv].map(looks).map(function(l){return l.c}),buttons:[Lv,Bv,Uv,Fv].map(looks).map(function(l){return l.join("|")})}}`)();
    return { allies: [made.ww.join(), looks.frames[0], looks.buttons[0]], enemies: [made.vv.join(), looks.frames[1], looks.buttons[1]], rest: [made.xx.join(), looks.frames[2], ...looks.buttons.slice(2)] };
};
const ringsOf = (code) => new Function(`${code};var t=rings();return[t.oo.join(),t.pp.join(),t.qq]`)();
const REST = [3158064, 3158064, [33904630, 13390463, 1.3390463, 1, [51, 187, 254]]];
const edited = (code, edits) => [...edits].sort((a, b) => b.at - a.at).reduce((text, { at, length, text: ours }) => text.slice(0, at) + ours + text.slice(at + length), code);
const BLUE = [0x33bbff, 0x33bbff, [51, 187, 255]];
const RED = [0xff6666, 0xff6666, [255, 102, 102]];

test("a side's colour goes everywhere the game writes it, and the player's own health bar keeps its blue", () => {
    const [teal, pink] = [[0x40e0d0, 0x40e0d0, [64, 224, 208]], [0xff00c8, 0xff00c8, [255, 0, 200]]];
    for (const [colours, allies, enemies] of [
        [{ allies: '#40e0d0', enemies: '#ff00c8' }, teal, pink],
        [{ allies: '#40e0d0' }, teal, RED],
        [{ enemies: '#ff00c8' }, BLUE, pink],
        // changed about, and one that says how solid it is
        [{ allies: '#ff6666', enemies: '#33bbff' }, RED, BLUE],
        [{ allies: '#00000080' }, [0, 0, [0, 0, 0]], RED],
    ]) {
        const code = edited(GAME, hud.patchHudTeams(GAME, chosen(teamsOf(colours)), warn));
        assert.deepEqual(shows(code), { allies, enemies, own: 0x33bbff, rest: REST }, JSON.stringify(colours));
    }
    assert.deepEqual(said, []);
});

test("the battle messages, the frame of the box one types in and its button take the side's colour too, and nothing else of the site", () => {
    const [blue, red] = [['80,182,255', '#00D4FF', 'site blue|0.15'], ['255,124,124', '#FE6666', 'site red|0.15']];
    const rest = ['251,188,9', '#FFCC00', 'site yellow|0.15', 'site white|0.15'];
    assert.deepEqual(second(GAME), { allies: blue, enemies: red, rest });
    for (const [colours, allies, enemies] of [
        [{ allies: '#40e0d0', enemies: '#ff00c8' }, ['64,224,208', '#40e0d0', '64,224,208|0.15'], ['255,0,200', '#ff00c8', '255,0,200|0.15']],
        [{ allies: '#ffffff' }, ['255,255,255', '#ffffff', '255,255,255|0.15'], red],
        [{ enemies: '#000000' }, blue, ['0,0,0', '#000000', '0,0,0|0.15']],
    ]) {
        assert.deepEqual(second(edited(GAME, hud.patchHudTeams(GAME, chosen(teamsOf(colours)), warn))), { allies, enemies, rest }, JSON.stringify(colours));
    }
    assert.deepEqual(said.splice(0), []);
    // written another way in a new game file: said once, and the others still take it
    const both = chosen(teamsOf({ allies: '#40e0d0', enemies: '#ff00c8' }));
    const frames = GAME.replace('px(2),so(),new He("#00D4FF")', 'px(3),so(),new He("#00D4FF")');
    assert.deepEqual(second(edited(frames, hud.patchHudTeams(frames, both, warn))).allies, ['64,224,208', '#00D4FF', '64,224,208|0.15']);
    assert.equal(said.splice(0).length, 1);
    // (the button's needs the way the words' colour is made)
    const words = GAME.replace('A(251,188,9)', 'A(251,188,8)');
    assert.deepEqual(second(edited(words, hud.patchHudTeams(words, both, warn))).allies, ['80,182,255', '#40e0d0', 'site blue|0.15']);
    assert.equal(said.length, 1);
});

test("the rings round the points beside the score take the side's colour too", () => {
    assert.deepEqual(ringsOf(GAME), ['0,215,255', '255,124,124', 24]);
    const after = (colours, game = GAME) => ringsOf(edited(game, hud.patchHudTeams(game, chosen(teamsOf(colours)), warn)));
    assert.deepEqual(after({ allies: '#40e0d0', enemies: '#ff00c8' }), ['64,224,208', '255,0,200', 24]);
    assert.deepEqual(after({ enemies: '#000000' }), ['0,215,255', '0,0,0', 24]);
    assert.deepEqual(said, []);
    // written another way in a new game file: said once, and the others still take it
    const other = GAME.replace('this.qq=24}', 'this.qq=25}');
    assert.deepEqual(after({ allies: '#40e0d0' }, other), ['0,215,255', '255,124,124', 25]);
    assert.equal(said.length, 1);
    assert.deepEqual(second(edited(other, hud.patchHudTeams(other, chosen(teamsOf({ allies: '#40e0d0' })), warn))).allies, ['64,224,208', '#40e0d0', '64,224,208|0.15']);
});

test('the names over the tanks, written as a text, keep the zeros a colour starts with', () => {
    const written = (colours, number, game = GAME) => {
        const code = edited(game, hud.patchHudTeams(game, chosen(teamsOf(colours)), warn));
        return new Function(`${code};return over({m:${number}})`)();
    };
    assert.equal(written({ allies: '#00ff00' }, 0x00ff00), '#00ff00');
    assert.equal(written({ enemies: '#000000' }, 0), '#000000');
    // no picked colour starts with one: the game's own words stay
    assert.equal(written({ allies: '#40e0d0' }, 0x40e0d0), '#40e0d0');
    assert.ok(!edited(GAME, hud.patchHudTeams(GAME, chosen(teamsOf({ allies: '#40e0d0' })), warn)).includes('padStart'));
    assert.deepEqual(said, []);
    assert.equal(written({ allies: '#00ff00' }, 0x00ff00, GAME.replace('W(t.m,16)', 'W(t.m,16|0)')), '#ff00');
    assert.equal(said.length, 1);
});

test('with no colour for a side nothing is looked for', () => {
    for (const parts of [{}, { radar: { solid: 50 }, health: { colours: { fill: '#ff0000' } } }, teamsOf({ allies: 'red' })]) {
        for (const patch of ['patchHudTeams', 'patchHudTeamPictures']) assert.equal(hud[patch]('other code', chosen(parts), warn), null);
    }
    assert.deepEqual(said, []);
});

test('what is written another way in a new game file stays as it is there, said once', () => {
    const both = chosen(teamsOf({ allies: '#40e0d0', enemies: '#ff00c8' }));
    // only the chat's
    const code = GAME.replace(CHAT, CHAT.replace('255,102,102', '255,102,103'));
    assert.deepEqual(shows(edited(code, hud.patchHudTeams(code, both, warn))).allies, [0x40e0d0, 0x40e0d0, [51, 187, 255]]);
    assert.deepEqual(said.splice(0).length, 1);
    // a side's own number: neither side, or one would look like the other
    assert.equal(hud.patchHudTeams(GAME.replaceAll('16737894', '16737895'), both, warn), null);
    assert.equal(said.splice(0).length, 1);
    assert.equal(hud.patchHudTeamPictures(GAME, both, warn), null);
    assert.equal(said.length, 1);
});

test('the built injector puts them in beside the health bar\'s own colour, and nothing with no colour picked', async () => {
    const given = async (parts) => {
        const page = await openPage({ kasp_hud: JSON.stringify({ v: 1, parts }) });
        const { hooked, patchedCode } = await page.giveBundle('main.5afe7e57.js', GAME);
        return [hooked.filter((name) => name.startsWith('hud-')), /k\$=this,.*?this\.fi=C\((\d+)\)/.exec(patchedCode)[1], patchedCode.split('3390463').length - 1];
    };
    // (three that only look like it stay in the text)
    const none = GAME.split('3390463').length - 1;
    assert.deepEqual(await given({}), [[], '3390463', none]);
    assert.deepEqual(await given(teamsOf({ allies: '#40e0d0' })), [['hud-teams'], '3390463', none - 2]);
    assert.deepEqual(await given({ ...teamsOf({ allies: '#40e0d0' }), health: { colours: { fill: '#ff4fd8' } } }), [['hud-teams', 'hud-health-colour'], String(0xff4fd8), none - 3]);
});

const folder = path.join(ROOT, 'scripts', 'game-update-check', 'bundles');
const files = fs.existsSync(folder) ? fs.readdirSync(folder).filter((name) => name.endsWith('.js')) : [];
test('every place of both colours, and where the signs are loaded, is found in every saved game file', { skip: files.length === 0 ? 'no saved game file' : false }, () => {
    const paint = { colours: { mark: '#ff0000', ground: '#ff0000', icon: '#ff0000', key: '#ff0000' } };
    const choices = chosen({ ...teamsOf({ allies: '#40e0d0', enemies: '#ff00c8' }), log: paint, effects: paint, emoji: paint });
    for (const file of files) {
        const code = fs.readFileSync(path.join(folder, file), 'utf8');
        const was = hud.patchHudTeams(code, choices, warn).map(({ at, length }) => code.slice(at, at + length));
        const count = (text) => was.filter((one) => one === text).length;
        // the score, the kill log, the radar, the names (two places), the health bars and the chat of the battle; a red more, for a battle with no teams; the chat's
        assert.deepEqual([count('3390463'), count('16737894'), count('(51,187,255)'), count('(255,102,102)'), was.length], [7, 8, 1, 1, 25], file);
        // the rings' round the points, the battle messages', the frame's, and the two of the site's that the box's button is painted with
        assert.deepEqual([count('(0,215,255)'), count('(80,182,255)'), count('(255,124,124)'), count('"#00D4FF"'), count('"#FE6666"'), was.filter((one) => /^[\w$]+\(\)\.[\w$]+\.$/.test(one)).length], [1, 1, 2, 1, 1, 2], file);
        // a colour that starts with a zero has one place more, the names over the tanks
        assert.equal(hud.patchHudTeams(code, chosen(teamsOf({ allies: '#00ff00', enemies: '#ff00c8' })), warn).filter(({ text }) => text === '.padStart(6,"0")').length, 1, file);
        const [loaded, ...more] = hud.patchHudTeamPictures(code, choices, warn);
        assert.equal(more.length, 0, file);
        assert.match(loaded.text, /^function\(n,s\)\{try\{for\(var i=[\w$]+\([\w$]+\(n,10\)\),r=n\.[\w$]+\(\),e=s\.[\w$]+\(\);r\.([\w$]+)\(\)&&e\.\1\(\);\)i\.[\w$]+\(window\.__kaspHudPictures\.team\(e\.[\w$]+\(\),.*,r\.[\w$]+\(\)\)\);return i\}catch\(x\)\{return console\.warn\([^()]*\),s\}\}\([\w$]+\(\),[\w$]+\)$/, file);
        // The names of the signs are the ones ours are told by.
        for (const name of ['ctfBlueBase', 'flagRedDelivering', 'hudBattleScoreTDMBlueIndicator', 'hudBattleScoreCPRedA', 'hudCPBlueA', 'rgbBlueBase']) assert.ok(code.includes(`"${name}"`), `${file} ${name}`);
        // A short name of the game's is there in its own module only: each step back to a picture that an edit writes is one of the module it is written in.
        const heads = [...code.matchAll(/[,{]\d+:(?:\(\w(?:,\w)*\)|\w)=>\{/g)].map((one) => one.index);
        const calls = [loaded, ...hud.patchHudLogMarks(code, choices, warn), ...hud.patchHudEffectsGround(code, choices, warn), ...(code.includes('"emojiCooldownElement"') ? hud.patchHudEmojiPictures(code, choices, warn) : [])];
        for (const { at, text } of calls) {
            const [from, to] = [heads.filter((one) => one < at).at(-1), heads.find((one) => one > at) ?? code.length];
            const maker = (/function\(t\)\{return ([\w$]+)\.[\w$]+\(t\)\}/.exec(text) ?? /^([\w$]+)\.[\w$]+\(window/.exec(text))[1].replaceAll('$', '\\$');
            assert.match(code.slice(from, to), new RegExp(`(?<![\\w$.])(?:${maker}=|function ${maker}\\()`), `${file} ${maker}`);
        }
        assert.deepEqual(said, [], file);
    }
});

// No battle opens without this list (2026-12-29: ours asked for a name for each of the flash's pictures too, and every battle ended in the
// game's red box). The game's own line, as our edits leave it, run with lists that throw past their end like the game's.
test("the battle's pictures are filled in the newest saved game file, with the aim mark and its flash or without", { skip: files.length === 0 ? 'no saved game file' : false }, async () => {
    const newest = files.map((name) => [fs.statSync(path.join(folder, name)).mtimeMs, name]).sort(([a], [b]) => b - a)[0][1];
    const code = fs.readFileSync(path.join(folder, newest), 'utf8');
    for (const [saved, flash] of [[{}, true], [{ kasp_aimmark: '0' }, false]]) {
        const page = await openPage({ ...saved, kasp_hud: JSON.stringify({ v: 1, parts: teamsOf({ allies: '#40e0d0', enemies: '#ff00c8' }) }) });
        const { hooked, patchedCode } = await page.giveBundle(newest, code);
        assert.deepEqual(['hud-team-pictures', 'aim-flash'].map((name) => hooked.includes(name)), [true, flash]);
        const ours = patchedCode.indexOf('window.__kaspHudPictures.team(');
        const line = patchedCode.slice(patchedCode.lastIndexOf('case 1:var ', ours) + 'case 1:'.length, patchedCode.indexOf(';case 2:', ours));
        // the names the line uses: what came in, what it is kept in and made with, and a list's own methods
        const [, came] = /^var [\w$]+=([\w$]+);/.exec(line);
        const [, holder, kept, map, pairs, all] = /return this\.([\w$]+)\.([\w$]+)=([\w$]+)\(([\w$]+)\(([\w$]+)\(\),function\(n,s\)/.exec(line);
        const [, list, count, each, more, add, next] = /for\(var i=([\w$]+)\(([\w$]+)\(n,10\)\),r=n\.([\w$]+)\(\),e=.*?;r\.([\w$]+)\(\)&&.*?\)i\.([\w$]+)\(window.*?\.team\(e\.([\w$]+)\(\)/.exec(line);
        const [unit] = /[\w$]+$/.exec(line);
        const listOf = (items) => ({
            [each]: () => {
                let at = 0;
                return { [more]: () => at < items.length, [next]: () => (at < items.length ? items[at++] : assert.fail('past the end')) };
            },
            [add]: (item) => items.push(item) > 0,
            items,
        });
        // the game's own pictures, one name each
        const first = code.indexOf('("hudAimHelperDot",0');
        const many = [...code.slice(first, code.indexOf('}', first)).matchAll(/\("\w+",\d+/g)].length;
        const names = listOf(Array.from({ length: many }, (_, i) => `name ${i}`));
        const pictures = listOf(Array.from({ length: many + (flash ? 3 : 0) }, (_, i) => `picture ${i}`));
        const window = { __kaspHudPictures: { team: (game, _open, _make, name) => `${name}: ${game}` } };
        const filled = { [holder]: {} };
        new Function(came, 'window', all, list, count, pairs, map, unit, line).call(filled, pictures, window, () => names, () => listOf([]), () => 10, (one, two) => [one, two], (both) => both, null);
        const [theirs, painted] = filled[holder][kept];
        assert.equal(theirs, names);
        assert.deepEqual(painted.items, names.items.map((name, i) => `${name}: picture ${i}`));
        assert.equal(window.__kaspAimTextures?.length, flash ? 3 : undefined);
    }
});
