// The chat's messages and a valuable battle's fund as the player wants them (src/hud_moments.ts, build-plan 52f), from the saved choices to what is drawn: in the small made-up game (hud-game.mjs) with the two of them in it,
// and by the searches in the saved game files (skipped with none saved, as on GitHub's machines).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { build } from 'esbuild';
import { GAME, NAME, inFrom, layout, own, startGame } from './hud-game.mjs';
import { ROOT, openPage } from './page.mjs';

const WITH_BOTH = [
    GAME,
    // the chat: 480 by 184, its left side at a share of the width and its lower one at 65% down, grown from its lower left corner; its words go
    // letter by letter into a list of numbers, 8 for each: the colour is the fifth to the seventh
    'P(Rect).wide=function(){return this.c},P(Rect).tall=function(){return this.d};var CORNER={put:function(t,n,i){if(n.bad)throw Error("bad");var u=size.now;i.sa(n.x-n.w*(u-1)*n.ax),i.sb(n.y-n.h*(u-1)*n.ay),i.sc(n.w*u),i.sd(n.h*u)}};',
    'function Mine(){this.box=new Rect}var kept=new Mine;function mine(){return kept}function tone(t){return new Col((t>>16&255)/255,(t>>8&255)/255,(255&t)/255,1)}var tones={white:new Col(1,1,1,1),blue:tone(3390463),red:tone(16737894)};function game_(){return tones}',
    'function letter(t,n,i,r,e,u,s,o,_){return n[i]=r,n[i+1|0]=e,n[i+2|0]=u,n[i+3|0]=s,n[i+4|0]=o.r,n[i+5|0]=o.g,n[i+6|0]=o.b,n[i+7|0]=_,8}',
    'function Signs(){this.l=[]}P(Signs).each=function(){var t=this.l,n=0;return{more:function(){return n<t.length},next:function(){return t[n++]}}};function Chat(){Pic.call(this),this.w=480,this.h=184,this.ay=1,this.low=.65,this.down=3,this.sc=CORNER,this.signs=new Signs,this.said=[]}Q(Chat,Pic),P(Chat).fit=function(t){this.x=18/1920*t.c,this.y=.65*t.d-184};',
    'function begin(t){t.said.push([])}function write(t,n,i){var r=new Float32Array(8);letter(0,r,0,0,0,0,0,i,0),t.said[t.said.length-1].push([n,[r[4],r[5],r[6]]])}function done(t){}function sideOf(t,n){return n?tones.red:tones.blue}',
    'P(Chat).team=function(t){begin(this);var n=sideOf(0,t.enemy);write(this,t.name,n),write(this,": ",n),write(this,t.words,n),done(this)},P(Chat).all=function(t){begin(this);var n=sideOf(0,t.enemy);write(this,t.name,n),write(this,": ",n),write(this,t.words,game_().white),done(this)},P(Chat).own=function(t){begin(this);var n=tone(16759817);write(this,t.words,n),done(this)};',
    'function inScreen(){}function inBox(t,n,i,r,e){t.push(i,r,e)}function unit(){return 0}function num(t,n,i){t.push(i)}P(Chat).self=function(t,n){P(Pic).self.call(this,t,n),function(t,n,i){var r={at:[],pic:0},e=n;t.chat.where(i.screen,mine().box);for(var u=mine().box.d/t.chat.tall(),s=24*u,o=t.chat.px()-s,_=t.chat.low*i.screen.tall()+t.chat.down*u,a=t.chat.signs.each();a.more();){var h=a.next(),c=o+h.off*u,l=_-23*u*h.line;inScreen(r.at,e,i.screen.wide(),i.screen.tall()),inBox(r.at,e,c,l,s),n.picture(unit(),r.pic,h.sign,n.smooth),num(r.at,e,1),drawn.push(r.at),r.at=[]}}({chat:this},{picture:function(){}},t)};',
    'function Talk(){}function chatOf(t){var n=t.chat;if(null!=n)return n;miss("battleChatHudElement")}P(Talk).world=function(){return new Hud},P(Talk).start=function(){this.chat=new Chat;var n;keep(((n=function(t){}).callableName="onChatRebuild",n)),find(this.world()).show(chatOf(this));this.on=1};function keep(t){}',
    'function chat(){var t=new Talk;return t.start(),t.chat}var words=["void main() { outColor0 = vec4(texel.rgb * v_textColor, texel.a); }","void main() { outColor0 = texture(u_texture, v_uv); }"];',
    // the fund: its ground, its sign, ":", a crystal and the number, from the lower right corner; it is written again when the fund grows
    'function Look(t,n,i,r,e,u,s,o,_){this.lower=t,this.centred=n,this.side=i,this.high=r,this.grey=e,this.solid=u,this.round=s,this.pad=o,this.paint=_}function grey(t,n){var i=tone(t);return i.o=n/255,i}function Sum(t,n,i,r,e,u,s){Text.call(this,48,n,u)}Q(Sum,Text);function Ground(t,n){Pic.call(this),this.col=t,this.so=n}Q(Ground,Pic);',
    'function Fund(t,n,i,r,e){Pic.call(this),this.look=e,scaled(this,i);var o=new Ground(this.look.grey,this.look.solid);scaled(o,i),this.ground=o;var _=dot(0,0,20,20,i,1);this.sign=_;var a=new Sum(r,this.look.high,Os,Os,Os,this.look.paint,.049999997);scaled(a,i),this.number=a;this.add(this.ground),this.add(this.sign),this.add(this.number)}Q(Fund,Pic);',
    'P(Fund).write=function(t){this.number.says=t,this.w=36+this.number.w,this.h=28},P(Fund).fit=function(t){this.x=t.c-70-this.w,this.y=t.d-154-this.h;for(var n of[this.ground,this.sign,this.number])n.x=this.x+4,n.y=this.y+4;this.ground.x=this.x,this.ground.y=this.y,this.ground.w=this.w,this.ground.h=this.h,this.number.x=this.x+32};',
    'function Pot(){this.sum=25e3}function fundOf(t){var n=t.fund;if(null!=n)return n;miss("fundVisual")}function rich(t){return!0}P(Pot).world=function(){return new Hud},P(Pot).start=function(){this.hud=find(this.world()),this.fund=new Fund(0,0,1,0,function(t){return one(),new Look(154,32,70,16,grey(1710618,255),.75,6,4,new Col(0,.83,1,1),t)}(0)),hudOf(this).show(fundOf(this)),fundOf(this).setSeen(rich(this)),fundOf(this).write(this.sum);this.on=1};',
    'function fund(){var t=new Pot;return t.start(),t.fund}Object.assign(window.game,{chat:chat,fund:fund,tones:tones,words:words});',
].join('');
const start = (parts) => startGame(parts, WITH_BOTH);

const PLACE = { at: 'right', x: -24, y: 30, size: 150 };
const WINDOWS = [[1920, 1080], [1280, 720], [2560, 1080], [1920, 953]].flatMap((window) => [0.75, 1, 1.5].map((unit) => [...window, unit]));
const near = (is, wanted, what) => is.forEach((n, i) => assert.ok(Math.abs(n - wanted[i]) < 0.01, `${what}, number ${i}: ${n} for ${wanted[i]}`));

// the chat on the screen, and where its emojis are drawn: [x, y, side, how solid]
function seenChat({ game, screen, where, draw }, wide, high, unit, emojis = [[24, 0], [161, 3]]) {
    Object.assign(screen, { c: wide, d: high });
    game.size.now = unit;
    const chat = game.chat();
    chat.fit(screen);
    chat.signs.l.push(...emojis.map(([off, line]) => ({ off, line, sign: 1 })));
    const box = where(chat);
    draw(chat);
    return { box, emojis: [...game.drawn].filter((one) => typeof one[0] === 'number') };
}

test("the chat hangs on its point at its size, and an emoji stays in its line, as big as the words, in every window and at every interface size", async () => {
    const plain = await start({ radar: { solid: 50 } });
    for (const [at, across, down] of [['top-left', 0, 0], ['middle', 0.5, 0.5], ['bottom-right', 1, 1]]) {
        for (const size of [50, 100, 200]) {
            const moved = await start({ chat: { place: { at, x: 30, y: -20, size } } });
            assert.deepEqual(moved.hooked, ['hud-chat']);
            for (const [wide, high, unit] of WINDOWS) {
                const what = `${at}, ${size}%, ${wide} by ${high}, ${unit}`;
                const [game, ours] = [seenChat(plain, wide, high, unit), seenChat(moved, wide, high, unit)];
                near(game.box, [(18 / 1920) * wide, 0.65 * high - 184 * unit, 480 * unit, 184 * unit], `the game's own, ${what}`);
                const grown = (unit * size) / 100;
                const side = inFrom(wide, high, across);
                near(ours.box, [side + wide * across + 30 * unit - 480 * grown * across, high * down - 20 * unit - 184 * grown * down, 480 * grown, 184 * grown], what);
                // an emoji is as far from the chat's lower left corner as in the game, all of it grown with the chat
                assert.equal(ours.emojis.length, 2);
                ours.emojis.forEach(([x, y, big, solid], i) => {
                    const [gameX, gameY, gameBig] = game.emojis[i];
                    const by = size / 100;
                    const lower = ([, y, , h]) => y + h;
                    near([x - ours.box[0], y - lower(ours.box), big, solid], [(gameX - game.box[0]) * by, (gameY - lower(game.box)) * by, gameBig * by, 1], `emoji ${i}, ${what}`);
                });
            }
            assert.deepEqual(moved.warnings(), []);
        }
    }
});

// What the words' shader draws a letter in: its last lines run as they are, on a dot of the letter that is whole.
function lit(shader, colour) {
    const said = /main\(\) \{ (.*) \}$/.exec(shader)[1].replace(/vec3 (\w+) = (\w+);/, 'let $1 = { ...$2 };').replace(/float (\w+) =/, 'let $1 =').replace(/outColor0 = vec4\(texel\.rgb \* (\w+), (.*)\);/, 'return [$1.r, $1.g, $1.b, $2];');
    const [r, g, b] = colour;
    return new Function('v_textColor', 'texel', said)({ r, g, b }, { a: 1 }).map((n) => Math.round(n * 1000) / 1000);
}
// each line said in the chat: its words with the colour they are seen in
function lines({ game }) {
    const chat = game.chat();
    chat.all({ name: 'Ally', words: 'hello' });
    chat.all({ name: 'Enemy', enemy: true, words: 'hi' });
    chat.team({ name: 'Ally', words: 'cover me' });
    chat.own({ words: 'a new battle' });
    // (lists of the stand-in page's own kind: copied, to be compared with ours)
    return Array.from(chat.said, (line) => Array.from(line, ([words, colour]) => [words, ...lit(game.words[0], colour)]));
}
const BLUE = [0.2, 0.733, 1, 1];
const RED = [1, 0.4, 0.4, 1];
const LINES = (text, system) => [[['Ally', ...BLUE], [': ', ...BLUE], ['hello', ...text]], [['Enemy', ...RED], [': ', ...RED], ['hi', ...text]], [['Ally', ...BLUE], [': ', ...BLUE], ['cover me', ...BLUE]], [['a new battle', ...system]]];
const [WHITE, GOLD] = [[1, 1, 1, 1], [1, 0.737, 0.035, 1]];

test("the chat's two colours, see-through too: what is said to all and the game's own lines, and no name and no line to the team", async () => {
    assert.deepEqual(lines(await start({ radar: { solid: 50 } })), LINES(WHITE, GOLD));
    const cases = [
        [{ text: '#ff0000' }, [1, 0, 0, 1], GOLD],
        [{ system: '#00ff00' }, WHITE, [0, 1, 0, 1]],
        [{ text: '#ff000080' }, [1, 0, 0, 0.5], GOLD],
        [{ system: '#00336600' }, WHITE, [0, 0.2, 0.4, 0]],
        [{ text: '#ff00ff33', system: '#ffffffcc' }, [1, 0, 1, 0.2], [1, 1, 1, 0.8]],
        [{ text: '#000000cc', system: '#0000ff' }, [0, 0, 0, 0.8], [0, 0, 1, 1]],
    ];
    for (const [colours, text, system] of cases) {
        const run = await start({ chat: { colours } });
        assert.deepEqual([run.hooked, lines(run)], [['hud-chat-colours'], LINES(text, system)], JSON.stringify(colours));
        // (the white is shared by the whole game; and with a colour alone nothing of ours runs in battle)
        assert.deepEqual([Object.values(run.game.tones.white), own(run.game.chat()), run.run.patchedCode.includes('__kaspHud')], [[1, 1, 1, 1], [], false]);
    }
});

test('how solid the chat is goes into its words, its rank signs and its emojis, on top of its colours', async () => {
    const run = await start({ chat: { solid: 35, colours: { text: '#ff000080' } } });
    assert.deepEqual(run.hooked, ['hud-chat-solid', 'hud-chat-colours']);
    const [text, name] = [lines(run)[0][2], lines(run)[0][0]];
    assert.deepEqual([text, name], [['hello', 1, 0, 0, 0.175], ['Ally', ...BLUE.slice(0, 3), 0.35]]);
    assert.equal(run.game.words[1], 'void main() { outColor0 = texture(u_texture, v_uv) * vec4(1.0, 1.0, 1.0, 0.35); }');
    const { box, emojis } = seenChat(run, 1920, 1080, 1);
    assert.deepEqual([box, emojis.map((one) => one[3])], [[18, 518, 480, 184], [0.35, 0.35]]);
    // whole, or not there: nothing to paint
    const { hooked } = await start({ chat: { solid: 100 } });
    assert.deepEqual(hooked, []);
});

test('a chat that is off is not drawn, its emojis neither, and nothing else of it is changed', async () => {
    const run = await start({ chat: { off: true, place: PLACE, solid: 50, colours: { text: '#ff000080', system: '#00ff00' } } });
    assert.deepEqual(run.hooked, ['hud-chat']);
    const { box, emojis } = seenChat(run, 1920, 1080, 1);
    assert.deepEqual([box, emojis, run.game.drawn.length], [[-1, -1, 0, 0], [], 0]);
    assert.ok(run.run.patchedCode.includes('o=t.chat.px()-s,_=t.chat.low*i.screen.tall()'));
    assert.equal(run.game.words[0], 'void main() { outColor0 = vec4(texel.rgb * v_textColor, texel.a); }');
});

test("an error of ours in the chat puts it back at the game's place with its emojis, said once", async () => {
    const run = await start({ chat: { place: PLACE } });
    const { game, screen, draw, where, warnings } = run;
    const chat = game.chat();
    chat.fit(screen);
    chat.signs.l.push({ off: 24, line: 0, sign: 1 });
    // the chat's own place throws while that of something on it is asked
    const mark = game.dot(18, 518, 10, 10, 0, 0);
    chat.add(mark);
    chat.bad = true;
    where(mark);
    chat.bad = false;
    draw(chat);
    const emoji = [...game.drawn].find((one) => typeof one[0] === 'number');
    assert.deepEqual([where(chat), [...emoji], warnings().length], [[18, 518, 480, 184], [18, 705, 24, 1], 1]);
});

const fundOf = ({ game, screen }) => {
    const fund = game.fund();
    fund.fit(screen);
    return fund;
};
test('the fund: all of it moves, grows, fades and goes as one, and stays on its point when the number grows', async () => {
    const plain = await start({ radar: { solid: 50 } });
    assert.deepEqual(plain.where(fundOf(plain)), [1766, 898, 84, 28]);
    const run = await start({ fund: { place: PLACE, solid: 50 } });
    assert.deepEqual(run.hooked, ['hud-fund']);
    const fund = fundOf(run);
    const pictures = [fund, fund.ground, fund.sign, fund.number];
    const right = 1920 - 24;
    assert.deepEqual(pictures.map(run.where), [[right - 126, 549, 126, 42], [right - 126, 549, 126, 42], [right - 120, 555, 30, 30], [right - 78, 555, 72, 24]]);
    // its ground is fainter in the game itself
    assert.deepEqual(run.draw(fund).map(([, solid]) => solid), [0.5, 0.375, 0.5, 0.5]);
    fund.number.w = 88;
    fund.write(1e6);
    fund.fit(run.screen);
    assert.deepEqual(run.where(fund), [right - 186, 549, 186, 42]);
    const off = await start({ fund: { off: true, colours: { text: '#ff0000', ground: '#ff0000' } } });
    assert.deepEqual([off.hooked, off.draw(fundOf(off)), off.where(fundOf(off))], [['hud-fund'], [], [-1, -1, 0, 0]]);
    assert.deepEqual([run.warnings(), off.warnings()], [[], []]);
});

test("the fund's number and its background take a colour each, see-through too, and nothing beside them changes", async () => {
    const seen = (run) => {
        const { number, ground } = fundOf(run);
        return [Object.values(number.col), number.edge.o, Object.values(ground.col), ground.so].flat().map((n) => Math.round(n * 1000) / 1000);
    };
    const [text, edge, ground, solid] = [[0, 0.83, 1, 1], 0.6, [0.102, 0.102, 0.102, 1], 0.75];
    assert.deepEqual(seen(await start({ radar: { solid: 50 } })), [text, edge, ground, solid].flat());
    for (const [colours, hooked, wanted] of [
        [{ text: '#ff0000' }, ['hud-fund'], [1, 0, 0, 1, edge, ...ground, solid]],
        [{ text: '#00ff0080' }, ['hud-fund'], [0, 1, 0, 0.502, 0.301, ...ground, solid]],
        [{ ground: '#ff0000' }, ['hud-fund-ground'], [...text, edge, 1, 0, 0, 1, 1]],
        [{ ground: '#0000ff33' }, ['hud-fund-ground'], [...text, edge, 0, 0, 1, 1, 0.2]],
    ]) {
        const run = await start({ fund: { colours } });
        assert.deepEqual([run.hooked, seen(run)], [hooked, wanted], JSON.stringify(colours));
        assert.deepEqual([run.warnings(), Object.values(run.game.black)], [[], [0, 0, 0, 1]]);
    }
});

test("a chat and a fund that are written another way: what cannot be changed stays the game's, said once each", async () => {
    const colours = { text: '#ff000080', system: '#00ff00', ground: '#0000ff' };
    const parts = { chat: { place: PLACE, solid: 50, colours }, fund: { place: PLACE, colours } };
    const all = ['hud-chat', 'hud-fund', 'hud-chat-solid', 'hud-chat-colours', 'hud-fund-ground'];
    const lost = async (from, to) => {
        const page = await openPage({ kasp_hud: layout(parts) });
        assert.equal(WITH_BOTH.split(from).length, 2, from);
        const { hooked } = await page.giveBundle(NAME, WITH_BOTH.replace(from, to));
        return [all.filter((name) => !hooked.includes(name)), page.lines.warn.filter((line) => /could not find .*(chat of the battle|fund|supplies)/.test(line)).length];
    };
    assert.deepEqual(await lost('function keep(t){}', 'function keep(t){;}'), [[], 0]);
    // (the supplies' buttons are not even looked for)
    assert.deepEqual(await lost('mid(this.icon,this),mid(this.wait,this),under(this.count,this)', 'mid(this.wait,this),mid(this.icon,this),under(this.count,this)'), [[], 0]);
    assert.deepEqual(await lost('"battleChatHudElement"', '"other"'), [['hud-chat'], 1]);
    assert.deepEqual(await lost('="onChatRebuild"', '="other"'), [['hud-chat'], 1]);
    // the emojis' line is where two of the changes go: the chat must not leave them behind
    assert.deepEqual(await lost('l=_-23*u*h.line', 'l=_-24*u*h.line'), [['hud-chat', 'hud-chat-solid'], 2]);
    assert.deepEqual(await lost('vec4(texel.rgb * v_textColor, texel.a)', 'vec4(v_textColor * texel.rgb, texel.a)'), [['hud-chat-solid', 'hud-chat-colours'], 2]);
    assert.deepEqual(await lost('outColor0 = texture(u_texture, v_uv)', 'outColor0 = texture(u_other, v_uv)'), [['hud-chat-solid'], 1]);
    // the same line in a second shader: which one is the chat's cannot be told
    assert.deepEqual(await lost('var words=[', 'var words=["void main() { outColor0 = texture(u_texture, v_uv); }",'), [['hud-chat-solid'], 1]);
    assert.deepEqual(await lost('n=tone(16759817)', 'n=tone(16759818)'), [['hud-chat-colours'], 1]);
    assert.deepEqual(await lost('write(this,t.words,game_().white)', 'write(this,t.words,tones.white)'), [['hud-chat-colours'], 1]);
    assert.deepEqual(await lost('n[i+4|0]=o.r,n[i+5|0]=o.g', 'n[i+5|0]=o.g,n[i+4|0]=o.r'), [['hud-chat-colours'], 1]);
    assert.deepEqual(await lost('"fundVisual"', '"other"'), [['hud-fund'], 1]);
    // its number alone keeps the game's colour
    assert.deepEqual(await lost('this.look.paint,.049999997', 'this.look.paint,.05'), [[], 1]);
    assert.deepEqual(await lost('grey(1710618,255),.75', 'grey(1710618,255),.8'), [['hud-fund-ground'], 1]);
});

const folder = path.join(ROOT, 'scripts', 'game-update-check', 'bundles');
const files = fs.existsSync(folder) ? fs.readdirSync(folder).filter((name) => name.endsWith('.js')) : [];
const skip = files.length === 0 ? 'no saved game file' : false;
test('every place of the chat and of the fund is found once in every saved game file, and the code still reads', { skip }, async () => {
    const contents = "export { findHudNames } from './src/hud_parts'; export * from './src/hud_moments'; export { joinEdits } from './src/patch_edits';";
    const built = await build({ stdin: { contents, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'esm', write: false });
    const hud = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
    const chat = { place: PLACE, solid: 50, colours: { text: '#ff4fd880', system: '#40e0d000' } };
    const fund = { place: PLACE, colours: { text: '#ff4fd8', ground: '#40e0d080' } };
    const N = '[\\w$]+';
    let withEmojis = 0;
    for (const file of files) {
        const code = fs.readFileSync(path.join(folder, file), 'utf8');
        const warned = [];
        const warn = (line) => warned.push(line);
        const names = hud.findHudNames(code, warn);
        const groups = {
            chat: hud.patchHudChat(code, chat, names, warn),
            solid: hud.patchHudChatSolid(code, chat, warn),
            colours: hud.patchHudChatColours(code, chat, warn),
            fund: hud.patchHudFund(code, fund, warn),
            ground: hud.patchHudFundGround(code, fund, warn),
        };
        const edits = (name) => groups[name].map(({ at, length, text }) => [code.slice(at, at + length), text]);
        // (the chat has emojis since December 2026: in an older file they are not found, so it stays the game's there)
        const emojis = code.includes('"onUserEmoji"') && code.includes('EmojiDisplayData(');
        if (emojis) {
            withEmojis++;
            const [[call, ours], [left, x], [low, y]] = edits('chat');
            assert.deepEqual([ours, /^[\w$]+\(this\)$/.test(call)], [`window.__kaspHud.part("chat",${call})`, true], file);
            assert.match(`${left} ${x}`, new RegExp(`^t\\.${N}\\.${N}\\(\\)-(${N}) ${N}\\(\\)\\.${N}\\.${names.x}-\\1$`), file);
            assert.match(`${low} ${y}`, new RegExp(`^t\\.${N}\\.${N}\\*i\\.${N}\\.${N}\\(\\) \\((${N}\\(\\)\\.${N})\\.${names.y}\\+\\1\\.${names.height}\\)$`), file);
            assert.deepEqual(edits('solid'), [['', ' * 0.50'], ['', ' * vec4(1.0, 1.0, 1.0, 0.50)'], ['1', '0.50']], file);
        } else assert.deepEqual([groups.chat, groups.solid], [null, null], file);
        const [[gold, system], [white, text], , ...shader] = edits('colours');
        assert.match(`${gold} ${system}`, new RegExp(`^(${N})\\(16759817\\) Object\\.assign\\(\\1\\(${0x40e0d0}\\),\\{${N}:4\\.7510\\}\\)$`), file);
        assert.match(`${white} ${text}`, new RegExp(`^${N}\\(\\)\\.${N} Object\\.assign\\(${N}\\(${0xff4fd8}\\),\\{${N}:3\\.5000\\}\\)$`), file);
        assert.deepEqual(shader, [['v_textColor', 'own'], ['texel.a', 'texel.a * seen']], file);
        assert.match(edits('fund').flat().join(' '), new RegExp(`^(${N}\\(this\\)) window\\.__kaspHud\\.part\\("fund",\\1,!1,\\[\\1\\.${N}\\]\\)$`), file);
        assert.match(edits('ground').flat().join(' '), new RegExp(`^(${N})\\(1710618,255\\),\\.75 \\1\\(${0x40e0d0},255\\),0\\.50$`), file);
        assert.equal(warned.length, emojis ? 0 : 2, `${file}: ${warned.join('; ')}`);
        const joined = hud.joinEdits(code, Object.entries(groups).flatMap(([label, one]) => (one === null ? [] : [{ label, edits: one }])), warn);
        assert.equal(joined.went.length, emojis ? 5 : 3, file);
        if (emojis && withEmojis === 1) assert.doesNotThrow(() => new vm.Script(joined.code), file);
    }
    assert.ok(withEmojis > 0);
});

test("the chat's changes go in beside its translation in the newest saved game file", { skip }, async () => {
    const newest = files.filter((name) => name.startsWith('main.')).map((name) => ({ name, at: fs.statSync(path.join(folder, name)).mtimeMs })).toSorted((a, b) => b.at - a.at)[0].name;
    const page = await openPage({ kasp_hud: layout({ chat: { place: PLACE, solid: 50, colours: { text: '#ff4fd880', system: '#40e0d0' } } }) });
    const { hooked } = await page.giveBundle(newest, fs.readFileSync(path.join(folder, newest), 'utf8'));
    assert.deepEqual(['chat-translation', 'hud-chat', 'hud-chat-solid', 'hud-chat-colours'].filter((name) => !hooked.includes(name)), [], page.lines.warn.join('; '));
});
