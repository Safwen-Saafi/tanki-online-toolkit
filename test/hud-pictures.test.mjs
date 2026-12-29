// The pictures of the battle screen's buttons, effects, kill log, lock marks, self-destruct stripes and target warning in the player's colours (src/hud_pictures.ts, build-plan 52c, 52d and 52f), from the saved colours to what
// the game is given to draw. A small made-up game with the real one's shapes hands on small made-up pictures; the edits are the built ones.
// The saved game files are searched for these shapes in hud-parts.test.mjs.
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { LOCKS } from './hud-game.mjs';
import { ROOT, openPage } from './page.mjs';

let hud;
const said = [];
const warn = (line) => said.push(line);

// a canvas that keeps its pixels, enough for a copy of a picture; of lines and shapes it keeps what was asked, with the colours of then
class Canvas {
    #width = 0;
    height = 0;
    drawn = [];
    get width() {
        return this.#width;
    }
    // (another size empties it)
    set width(wide) {
        this.#width = wide;
        this.data = null;
        this.drawn = [];
    }
    getContext() {
        const at = (x, y) => (y * this.width + x) * 4;
        const keep = (kind, path, colour) => ({ lineWidth, shadowColor, shadowBlur, globalCompositeOperation }) => this.drawn.push([kind, path, colour, kind === 'stroke' ? lineWidth : 0, shadowColor, shadowBlur, globalCompositeOperation]);
        const on = {
            canvas: this,
            globalCompositeOperation: 'source-over',
            setTransform: (...by) => this.drawn.push(by),
            fill: ({ d }) => keep('fill', d, on.fillStyle)(on),
            stroke: ({ d }) => keep('stroke', d, on.strokeStyle)(on),
            fillRect: (...box) => keep('rect', box, on.fillStyle)(on),
            drawImage: (picture) => (this.data = new Uint8ClampedArray(picture.data)),
            getImageData: (x, y, w, h) => {
                const data = new Uint8ClampedArray(w * h * 4);
                for (let row = 0; row < h; row++) data.set(this.data.subarray(at(x, y + row), at(x + w, y + row)), row * w * 4);
                return { data, width: w };
            },
            putImageData: ({ data, width }, x, y) => {
                for (let row = 0; row * width * 4 < data.length; row++) this.data.set(data.subarray(row * width * 4, (row + 1) * width * 4), at(x, y + row));
            },
        };
        return on;
    }
}

before(async () => {
    const contents = "export * from './src/hud_pictures'; export { patchHudEffectsGround } from './src/hud_tank'; export { patchHudLogMarks } from './src/hud_log'; export { patchHudTeamPictures } from './src/hud_teams'; export { patchHudLockMarks } from './src/hud_aim'; export { LOCK_DESIGNS } from './src/hud_designs'; export { patchHudAlertPictures, patchHudDestroyPictures } from './src/hud_alarms'; export { readHudChoices } from './src/hud_choices';";
    const built = await build({ stdin: { contents, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'esm', write: false });
    hud = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
    globalThis.document = { createElement: () => new Canvas() };
    globalThis.Path2D = class {
        constructor(d) {
            this.d = d;
        }
    };
});
beforeEach(() => (said.length = 0));

// ---- small pictures: 12 by 12, a hole and a soft corner at the top left, a 4 by 4 icon in the middle with a soft right edge ----

const SIDE = 12;
const over = ([r, g, b, a], [R, G, B, A]) => {
    const all = a + A * (1 - a);
    return all === 0 ? [0, 0, 0, 0] : [...[[r, R], [g, G], [b, B]].map(([top, low]) => (top * a + low * A * (1 - a)) / all), all];
};
const faded = ([r, g, b, a], share) => [r, g, b, a * share];
const NONE = [0, 0, 0, 0];
function cell(ground, icon) {
    return (x, y) => {
        if (x === 0 && y === 0) return NONE;
        const covers = y < 4 || y > 7 || x < 4 || x > 8 ? 0 : x === 8 ? 0.5 : 1;
        return over(faded(icon, covers), faded(ground, x === 1 && y === 0 ? 0.5 : 1));
    };
}
// cells side by side, each row a list of them
function pictureOf(...rows) {
    const [width, height] = [rows[0].length * SIDE, rows.length * SIDE];
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const [r, g, b, a] = rows[Math.floor(y / SIDE)][Math.floor(x / SIDE)](x % SIDE, y % SIDE);
            data.set([r, g, b, a * 255], (y * width + x) * 4);
        }
    }
    return { width, height, data };
}
const HALF = 128 / 255;
const DARK = [26, 26, 26, HALF];
const RED = [170, 33, 33, 0.75];
const WHITE = [255, 255, 255, 1];
const INK = [0, 25, 38, 1];
const GAMES = [[191, 229, 0, 1], [234, 220, 153, 1], [255, 51, 51, 1], [255, 255, 0, 1], [54, 178, 74, 1], [255, 189, 0, 1], WHITE, WHITE, WHITE];
const CHARGE = [255, 204, 0, 1];
// a button's four cells as the game has them, or in other colours: ready, resting, blocked (red, but for the grenade's three), lit up
const cellsOf = (icon, i, ground = DARK, lit = icon, onLit = i < 6 ? WHITE : INK, blocked = i < 6 ? WHITE : icon) => [
    cell(ground, icon),
    cell(ground, faded(icon, 0.25)),
    cell(i < 6 ? RED : ground, faded(blocked, 0.25)),
    cell([...lit.slice(0, 3), 1], onLit),
];
const chargeOf = (icon) => [1, 0.25, 0.25, 1].map((share) => cell(NONE, faded(icon, share)));
const sheetOf = (changed = {}) => {
    const columns = [...GAMES.map((icon, i) => changed[i] ?? cellsOf(icon, i)), changed[9] ?? chargeOf(CHARGE)];
    return pictureOf(...[0, 1, 2, 3].map((row) => columns.map((column) => column[row])));
};
// the same picture: each colour as much as it is seen, within 4 of 255
function same(got, wanted, what, off = 4) {
    assert.deepEqual([got.width, got.height], [wanted.width, wanted.height], what);
    for (let i = 0; i < wanted.data.length; i += 4) {
        const seen = ({ data }) => [0, 1, 2].map((c) => (data[i + c] * data[i + 3]) / 255).concat(data[i + 3]);
        const [ours, theirs] = [seen(got), seen(wanted)];
        if (ours.some((n, c) => Math.abs(n - theirs[c]) > off)) assert.deepEqual(ours, theirs, `${what}, pixel ${(i / 4) % wanted.width},${Math.floor(i / 4 / wanted.width)}`);
    }
}

// ---- the small game ----

const GAME = [
    'function err(t){return Error(t)}function say(t){return t}function Held(t){this.im=t}Held.prototype.wide=function(){var t=this.im.width;if(null==t)throw err(say("Required value was null."));return t};',
    'function Tex(t){this.lv={none:function(){return!t},get:function(){return t}}}Tex.prototype.held=function(){if(this.lv.none())throw err(say("Empty texture data"));return this.lv.get(0)};',
    // each picture loaded once, as the game's own are
    'var kept={};function pic(t){return kept[t]=kept[t]||new Held(files[t])}function lazy(t){return{load:function(){return tex(t)}}}function tex(t){return kept["tex"+t]=kept["tex"+t]||new Tex(pic(t))}',
    'function sheet(){return tex("sheet")}function back(){return tex("back")}function sign(){return tex("sign")}function img(t){return lazy(t)}function size(){return{w:12,h:12}}function whole(t){return t}',
    'var mk={cut:function(t,n,i,r,e,u){return{sheet:t,turret:r,hull:e}}},puts=[];function World(){this.bat={put:function(t){return puts.push(t),{of:t}}}}function flash(t){return 0}function look(t,n,i,r,e){return{type:""+t,icons:i,ground:r,keys:e}}',
    'var TUR="turret",HUL="hull";function row(t,e){var v=img(TUR).load(),w=img(HUL).load(),d=mk.cut(sheet().held(),whole(size().w),whole(size().h),v.held(),w.held(),e),p=e.bat.put(back().held()),m=e.bat.put(sign().held()),all=[],C={v:function(){return t.shift()}};for(;t.length;){var T=C.v(),I=look(T,flash(T),d,p,m),J=all.push(I)}return all}',
    'function rdy(){}function use(t){return{drawn:t}}function ei(){return lazy("emoji")}function eg(){return lazy("emojiGround")}function ek(){return tex("emojiKey")}function emoji1(){return rdy(),use(ei().load())}function emoji2(){return rdy(),use(eg().load())}function emoji3(){return rdy(),use(ek())}',
    'var fac={make:function(t){return new Tex(t)}};function Own(t){this.t=t}function first(t,n){return n}function draws(u,t,r){u.fillStyle="white",u.fillText(t,4,18.5);var a=new Held(r),h=fac.make(a);return new Own(h)}',
    'function team(t){return t}function bp(){return lazy("bar")}function sp(){return lazy("score")}function Half(t,n,i,r,e,u,s){this.team=t,this.bar=u,this.score=s}function bl(){return"blue"}function rd(){return"red"}',
    'function Score(i,u,r,n){var o=u.bat.put(bp().load().held()),_=u.bat.put(sp().load().held());this.b=new Half(bl(),i,u,r.font(team()),n,o,_),this.r=new Half(rd(),i,u,r.font(team()),n,o,_),this.k=0}function score(t){return new Score(0,t,{font:team},0)}',
    // the effects' pictures, loaded for the player's own row and for the other tanks, and the kill log's sheet with the text that says what is where
    'var NO,loads=[];function Battle(){}Battle.prototype.world=function(){return{engine:function(){return{pics:{load:function(t,n,i){return loads.push([t,n,i]),t}}}}}};function fx(){return["shield","star","drop"].map(function(t){return[t,{val:function(){return tex(t)}}]})}',
    'function own(t){return function(t){for(var i=new Map,r=fx();r.length;){var e=r.shift(),u=e[0],s=e[0],o=e[1],_=t.load(o.val(),NO,"status "+s.toString());i.set(u,_)}return i}(t.world().engine().pics)}Battle.prototype.others=function(){return function(t){for(var i=new Map,r=fx();r.length;){var e=r.shift(),u=e[0],s=e[0],o=e[1],_=t.load(o.val(),NO,"status "+s.toString());i.set(u,_)}return i}(this.world().engine().pics)};',
    'var fil={text:function(t){return files[t]},picture:function(t){return tex(t)}};function fl(){return fil}function mp(){return"marksMap"}function sh(){return"marks"}var prs={parse:function(t){return t}};function en(t,n){return n}function pr(t,n){return n}function lst(t){return t}function w1(){}function w2(){}function Kind(t){this.t=t}function Signs(t,n,i,r){this.sheet=t}var X={};',
    'X.p9=function(){var t=fl().text(mp()),n=prs.parse(t),i=fl().picture(sh());return new Signs(new Kind(i),lst([pr(w1(),en(n,"railgun")),pr(w2(),en(n,"mine")),pr(w1(),en(n,"wasp")),pr(w2(),en(n,"mine")),pr(w1(),en(n,"boom"))]),lst([pr(w1(),en(n,"neutral-a"))]),lst([pr(1,en(n,"rank"))]))};',
    'function col(t){return t}function white(){return{is:1}}function Drive(t,n,i,r,e){this.ground=r}function dg(){return tex("drive")}function Word(t){}function lt(){}function drive(n){return rdy(),new Drive(16,col(-4608),white().is,n.bat.put(dg().held()),new Word(lt()),0)}',
    // all the pictures of the battle screen, loaded at once beside their names, by a module with names of its own
    'var BAT=function(){function List(t){this.a=t||[]}List.prototype.each=function(){var t=this.a,n=0;return{more:function(){return n<t.length},next:function(){if(n>=t.length)throw new Error("no more");return t[n++]}}},List.prototype.add=function(t){this.a.push(t)};function Name(t){this.t=t}Name.prototype.toString=function(){return this.t};',
    'var NM,none,Unit={},Fl={path:function(t){return""+t}},mine={form:function(t){return new Tex(t)}};function all(){return NM=NM||new List(names.map(function(t){return new Name(t)}))}function list(t){return new List}function count(t,n){return n}function Ask(t){this.p=t}function loose(t){return new Held(t)}function wait(){return Unit}function sizes(){}',
    'function made(t,n){return function(){var i=t?new Held(n):loose(n);return mine.form(i)}}var Ld={load:function(t,n,i){return new List(t.a.map(function(t){return made(!1,files[t.p])()}).concat((files.flash||[]).map(function(t){return made(!1,t)()})))}};function pairs(t,n){return t.a.map(function(t,i){return[""+t,n.a[i]]})}function map(t){return new Map(t)}',
    'function Job(t){this.hold=t,this.step=0}Job.prototype.go=function(){var t;t:for(;;)switch(this.step){case 0:for(var n=all(),i=list(count(n,10)),r=n.each();r.more();){var e=r.next();i.add(new Ask(Fl.path(e),none,e.packed))}var u=i;if(this.step=1,(t=Ld.load(u,sizes(),this))===wait())return t;continue t;case 1:var s=t;return this.hold.kept=map(pairs(all(),s)),Unit}};',
    'return function(){var t={};return new Job(t).go(),t.kept}}();',
    // the three marks: each loaded once, and given on with a battle's own step
    `var None;function shelf(){return{file:tex}}${LOCKS}var locks={striker:striker,gauss:gauss,terminator:terminator};`,
    // the two pictures of the self-destruct stripes, opened by one function
    'function stripeOf(t){var n=t.j1;if(null!=n)return n;gone("stripesTexture")}function burnt(t,n){var i=fl().picture(n);return t.world().engine().pics.load(i,!1,"suicide image")}function stripeFile(){return"stripe"}function shadeFile(){return"shade"}',
    // the signs of the target warning, one with a frame and one without for each kind of turret (one kind has none without), loaded in two loops
    'function Kd(t,n,i){this.kd=t,this.fr=n,this.pl=i}Kd.prototype.framed=function(){return new Res(this.fr)};function Res(t){this.t=t}Res.prototype.tex=function(){return tex(this.t)};function sure(t){if(null==t)throw err("none");return t}function two(t,n){return{a:t,b:n}}function walk(t){var n=0;return{more:function(){return n<t.length},next:function(){return t[n++]}}}function Keep(){this.m=new Map}Keep.prototype.put=function(t,n){this.m.set(t,n)};',
    'Battle.prototype.warn=function(t){for(var a=new Keep,h=walk(t);h.more();){var c=h.next(),l=two(c.kd,this.world().engine().pics.load(c.framed().tex()));a.put(l.a,l.b)}this.withFrame=a;for(var v=[],w=walk(t);w.more();){var d=w.next();null!=d.pl&&v.push(d)}for(var m=new Keep,g=walk(v);g.more();){var b=g.next(),z=two(b.kd,this.world().engine().pics.load(sure(b.pl).tex()));m.put(z.a,z.b)}this.noFrame=m;return[a.m,m.m]};function kinds(){return[new Kd("STRIKER","alertA",new Res("alertB")),new Kd("GAUSS","alertC",null)]}',
    'Battle.prototype.burn=function(){this.j1=burnt(this,stripeFile()),this.k1=burnt(this,shadeFile());return[this.j1,this.k1]};',
].join('');

// an effect: a round ground, fainter at its rim, with a bar for each colour of the sign, each with a soft left and lower edge; one of two
// colours also has a thin line in the second, far from its bar
const INKY = [26, 26, 26, 1];
function effectOf(colours, ground = INKY) {
    const side = 64;
    const data = new Uint8ClampedArray(side * side * 4);
    for (let y = 0; y < side; y++) {
        for (let x = 0; x < side; x++) {
            const out = Math.hypot(x - 31.5, y - 31.5);
            let seen = faded(ground, out > 32 ? 0 : out > 26 ? 0.75 : 1);
            colours.forEach((colour, i) => {
                const left = 14 + i * 14;
                const covers = x < left || x > left + 8 || y < 24 || y > 40 ? 0 : (x === left ? 0.4 : 1) * (y === 40 ? 0.7 : 1);
                seen = over(faded(colour, covers), seen);
            });
            if (colours.length === 2 && y > 27 && y < 37 && (x === 54 || x === 55)) seen = over(faded(colours[1], x === 54 ? 0.5 : 1), seen);
            data.set([...seen.slice(0, 3), seen[3] * 255], (y * side + x) * 4);
        }
    }
    return { width: side, height: side, data };
}
// a sign of the kill log's sheet, 12 by 12: whole in the middle, softer to its edge, on a dark blur
const YELLOW = [255, 230, 0, 1];
const BLACK = [0, 0, 0, 1];
const mark = (colour) => (x, y) => {
    const out = Math.max(Math.abs(x - 5.5), Math.abs(y - 5.5));
    const seen = over(faded([...colour.slice(0, 3), 1], out < 3 ? 1 : out < 4 ? 0.5 : 0), faded(BLACK, out < 5 ? 0.5 : 0));
    return faded(seen, colour[3]);
};

// a lock mark: lines of one red with a soft glow, which goes from half of it to nothing; one of them has a white line in it, as Gauss's has
const LOCK_RED = [255, 49, 49, 1];
const lockOf = (colour, white = false) => pictureOf([(x, y) => {
    if (white && y === 6 && x > 3 && x < 8) return faded(WHITE, 0.6 * colour[3]);
    return faded(colour, x < 2 || x > 9 ? 0 : y === 2 || y === 9 ? 1 : y < 6 ? 0.5 / (y + 1) : 0.08);
}]);

// the self-destruct's: slanted stripes with a soft edge that fade downwards, and the shade behind them, fainter to its end
const [BURN_RED, BURN_DARK] = [[254, 69, 70, 1], [98, 0, 0, 0.4]];
const stripesIn = (colour) => pictureOf([(x, y) => faded(colour, (1 - y / 12) * [1, 1, 1, 1, 1, 1, 0.5, 0, 0, 0, 0, 0][(x + y) % 12])]);
const shadeIn = (colour) => pictureOf([(x, y) => faded(colour, 1 - y / 12)]);

// a sign of the target warning: the turret's sign (a square with a soft edge) on a triangle (here a square too), in a half solid frame or in none
const [ALERT_RED, HOLE] = [[255, 50, 51, 1], [0, 0, 0, 0]];
const alertOf = (hasFrame, icon = WHITE, ground = ALERT_RED) => pictureOf([(x, y) => {
    const out = Math.max(Math.abs(x - 5.5), Math.abs(y - 5.5));
    // (the frame's faintest pixels are no clean red in the game's own pictures, and yet no part of the turret's sign)
    if (hasFrame && y === 0) return ground === ALERT_RED ? [206, 82, 82, 18 / 255] : faded(ground, 18 / 255);
    if (out > 4) return hasFrame ? faded(ground, 0.5) : HOLE;
    return over(faded(icon, out < 2 ? 1 : out < 3 ? 0.4 : 0), ground);
}]);

const FILES = () => ({
    alertA: alertOf(true), alertB: alertOf(false), alertC: alertOf(true),
    stripe: stripesIn(BURN_RED), shade: shadeIn(BURN_DARK),
    striker: lockOf(LOCK_RED), gauss: lockOf(LOCK_RED, true), terminator: lockOf(LOCK_RED),
    sheet: sheetOf(), turret: pictureOf([cell(NONE, WHITE)]), hull: pictureOf([cell(NONE, WHITE)]), back: pictureOf([cell(DARK, NONE)]), sign: pictureOf([cell(WHITE, NONE)]),
    emoji: pictureOf([cell(NONE, WHITE)]), emojiGround: pictureOf([cell(DARK, NONE)]), emojiKey: pictureOf([cell(WHITE, NONE)]), drive: pictureOf([cell([26, 26, 26, 0.25], NONE)]),
    shield: effectOf([[234, 220, 153, 1]]), star: effectOf([[255, 0, 0, 1], [128, 128, 128, 1], WHITE]), drop: effectOf([[255, 0, 0, 1], [0, 180, 255, 1]]),
    marks: pictureOf([mark(WHITE), mark(YELLOW), mark(WHITE)], [mark(WHITE), mark([200, 0, 0, 1]), mark(WHITE)]),
    marksMap: '# name x y width height\n\nrailgun 0 0 12 12 0 0 12 12\r\nwasp 12 0 12 12 0 0 12 12\nneutral-a 24 0 12 12 0 0 12 12\nmine 0 12 12 12 0 0 12 12\nboom 0 12 12 12 0 0 12 12\nrank 12 12 12 12 0 0 12 12\nrailgun-old 24 12 12 12 0 0 12 12\n',
    bar: pictureOf([cell(DARK, NONE)]), score: pictureOf([cell(DARK, NONE), cell(DARK, NONE)]),
});

const chosen = (parts) => hud.readHudChoices(JSON.stringify({ v: 1, parts }));
const PATCHES = ['patchHudRowPictures', 'patchHudEmojiPictures', 'patchHudOverdriveGround', 'patchHudScoreGrounds', 'patchHudEffectsGround', 'patchHudLogMarks', 'patchHudTeamPictures', 'patchHudLockMarks', 'patchHudDestroyPictures', 'patchHudAlertPictures'];

// the small game, edited for these colours and running
function start(parts, { code = GAME, files = FILES(), names = [] } = {}) {
    const choices = chosen(parts);
    const made = PATCHES.map((name) => hud[name](code, choices, warn));
    const edits = made.flatMap((one) => one ?? []).sort((a, b) => b.at - a.at);
    const edited = edits.reduce((text, { at, length, text: ours }) => text.slice(0, at) + ours + text.slice(at + length), code);
    const window = { __kaspHudPictures: hud.hudPictures(hud.findHudImage(code, warn), choices, warn) };
    const game = new Function('window', 'files', 'names', `${edited};return{row:row,World:World,puts:puts,emoji:[emoji1,emoji2,emoji3],drive:drive,score:score,pic:pic,Battle:Battle,own:own,loads:loads,signs:X.p9,fac:fac,battle:BAT,locks:locks,kinds:kinds}`)(window, files, names);
    const drawn = (held) => held.im;
    return { made, edited, files, game, drawn, window, row: (...types) => game.row(types, new game.World()) };
}

test('a button in two colours: ready, resting and lit up in them, a blocked one on the game\'s red, soft edges and all', () => {
    const { row, files, drawn } = start({ repair: { colours: { icon: '#ff4fd8', ground: '#003a7a' } } });
    const [{ icons }] = row('FIRST_AID');
    const pink = [255, 79, 216, 1];
    same(drawn(icons.sheet), sheetOf({ 0: cellsOf(pink, 0, [0, 58, 122, 1], pink, WHITE, pink) }), 'the sheet');
    // the game's own picture is another one, as it was
    same(files.sheet, sheetOf(), "the game's sheet");
    assert.deepEqual([drawn(icons.turret) === files.turret, drawn(icons.hull) === files.hull, said], [true, true, []]);
});

test('one colour alone leaves the other one, and see-through colours let what is under them through', () => {
    const { row, drawn } = start({ mine: { colours: { icon: '#0000ff' } }, gold: { colours: { ground: '#00ff0040' } }, armour: { colours: { ground: '#00000000' } }, speed: { colours: { icon: '#ff000080' } } });
    const [{ icons }] = row('MINE');
    const [blue, red] = [[0, 0, 255, 1], [255, 0, 0, HALF]];
    const wanted = sheetOf({
        4: cellsOf(blue, 4, DARK, blue, WHITE, blue),
        5: cellsOf(GAMES[5], 5, [0, 255, 0, 64 / 255]),
        1: cellsOf(GAMES[1], 1, NONE),
        // (lit up it is whole, its icon as see-through as it was picked)
        3: cellsOf(red, 3, DARK, red, faded(WHITE, HALF), red),
    });
    same(drawn(icons.sheet), wanted, 'the sheet');
});

test('the grenade is three buttons of the sheet, a white icon is lit up with a dark one on it, and the nuclear charge is its icon alone', () => {
    const { row, drawn } = start({ grenade: { colours: { icon: '#00ff00', ground: '#0000ff' } }, damage: { colours: { icon: '#ffffff' } }, nuclear: { colours: { icon: '#ff00ff80' } } });
    const [{ icons }] = row('GRENADE');
    const green = [0, 255, 0, 1];
    const all = cellsOf(green, 6, [0, 0, 255, 1], green, WHITE);
    same(drawn(icons.sheet), sheetOf({ 6: all, 7: all, 8: all, 2: cellsOf(WHITE, 2, DARK, WHITE, INK), 9: chargeOf([255, 0, 255, HALF]) }), 'the sheet');
});

test("the ground three buttons share is repainted for the ones he changed, and the game's own stays for the others", () => {
    const { row, game, files, drawn, made } = start({ nuclear: { colours: { ground: '#ff0000' } }, hull: { colours: { ground: '#0000ff80', icon: '#00ff00' } } });
    assert.deepEqual(made.map((one) => one?.length ?? null), [2, null, null, null, null, null, null, null, null, null]);
    const all = row('NUCLEAR', 'WEAPON_DEVICE', 'HULL_DEVICE', 'MINE');
    const [nuclear, turret, hull, mine] = all.map(({ ground }) => drawn(ground.of));
    same(nuclear, pictureOf([cell([255, 0, 0, 1], NONE)]), 'nuclear');
    same(hull, pictureOf([cell([0, 0, 255, HALF], NONE)]), 'hull');
    assert.deepEqual([turret === files.back, mine === files.back], [true, true]);
    // (what the game made ready itself, not made ready again)
    assert.equal(all[1].ground, all[3].ground);
    same(drawn(all[0].icons.hull), pictureOf([cell(NONE, [0, 255, 0, 1])]), "the hull's icon");
    assert.deepEqual([drawn(all[0].icons.sheet) === files.sheet, drawn(all[0].icons.turret) === files.turret], [true, true]);
    // the next battle gets the same copies: the game's canvas for them keeps one place for each picture
    const kept = new Set(game.puts);
    row('HULL_DEVICE', 'NUCLEAR', 'WEAPON_DEVICE');
    assert.equal(new Set(game.puts).size, kept.size);
    assert.equal(kept.size, 4);
});

test("the emoji button's three pictures and the overdrive's ground", () => {
    const { game, drawn, made } = start({ emoji: { colours: { icon: '#ff0000', ground: '#00ff0080', key: '#0000ff' } }, overdrive: { colours: { ground: '#ff00ff' } } });
    assert.deepEqual(made.map((one) => one?.length ?? null), [null, 3, 1, null, null, null, null, null, null, null]);
    const [icon, ground, key] = game.emoji.map((draw) => drawn(draw().drawn.held()));
    same(icon, pictureOf([cell(NONE, [255, 0, 0, 1])]), 'icon');
    same(ground, pictureOf([cell([0, 255, 0, HALF], NONE)]), 'ground');
    same(key, pictureOf([cell([0, 0, 255, 1], NONE)]), 'key');
    same(drawn(game.drive(new game.World()).ground.of), pictureOf([cell([255, 0, 255, 1], NONE)]), 'overdrive');
    // one of the three alone
    const one = start({ emoji: { colours: { key: '#0000ff', letter: '#ffffff' } } });
    assert.equal(one.made[1].length, 1);
    assert.deepEqual(one.game.emoji.slice(0, 2).map((draw) => drawn(draw().drawn.held())), [one.files.emoji, one.files.emojiGround]);
});

test("the score's grounds: two pictures that both sides share, repainted for the parts he changed alone", () => {
    const { game, files, drawn, made } = start({ scoreBlue: { colours: { ground: '#ff0000' } }, barRed: { colours: { ground: '#0000ff80' } } });
    assert.deepEqual(made.map((one) => one?.length ?? null), [null, null, null, 2, null, null, null, null, null, null]);
    const { b: blue, r: red } = game.score(new game.World());
    same(drawn(blue.score.of), pictureOf([cell([255, 0, 0, 1], NONE), cell([255, 0, 0, 1], NONE)]), "the blue score's");
    same(drawn(red.bar.of), pictureOf([cell([0, 0, 255, HALF], NONE)]), "the red bar's");
    assert.deepEqual([drawn(blue.bar.of) === files.bar, drawn(red.score.of) === files.score, said], [true, true, []]);
    // the next battle gets the same copies
    const kept = new Set(game.puts).size;
    game.score(new game.World());
    assert.equal(new Set(game.puts).size, kept);
    // all four, one colour each
    const colours = { scoreBlue: [255, 0, 0, 1], barBlue: [0, 255, 0, 1], barRed: [0, 0, 255, 1], scoreRed: [255, 0, 255, 1] };
    const four = start({ scoreBlue: { colours: { ground: '#ff0000' } }, barBlue: { colours: { ground: '#00ff00' } }, barRed: { colours: { ground: '#0000ff' } }, scoreRed: { colours: { ground: '#ff00ff' } } });
    const halves = four.game.score(new four.game.World());
    for (const [name, colour] of Object.entries(colours)) {
        const half = name.endsWith('Blue') ? halves.b : halves.r;
        const at = name.startsWith('bar') ? half.bar : half.score;
        same(four.drawn(at.of), pictureOf(name.startsWith('bar') ? [cell(colour, NONE)] : [cell(colour, NONE), cell(colour, NONE)]), name);
    }
});

test("what is behind the player's active effects: the sign keeps its colours, the rim stays fainter, and the other tanks' keep the game's", () => {
    for (const [colour, ground] of [['#003a7a', [0, 58, 122, 1]], ['#c800c880', [200, 0, 200, HALF]], ['#ffffff00', NONE], ['#1a1a1a', INKY]]) {
        const { game, files, drawn, made } = start({ effects: { colours: { ground: colour } } });
        assert.deepEqual(made.map((one) => one?.length ?? null), [null, null, null, null, 1, null, null, null, null, null]);
        const battle = new game.Battle();
        const own = game.own(battle);
        same(drawn(own.get('shield').held()), effectOf([[234, 220, 153, 1]], ground), `the shield on ${colour}`);
        same(drawn(own.get('star').held()), effectOf([[255, 0, 0, 1], [128, 128, 128, 1], WHITE], ground), `the star on ${colour}`);
        same(drawn(own.get('drop').held()), effectOf([[255, 0, 0, 1], [0, 180, 255, 1]], ground), `the drop on ${colour}`);
        const others = battle.others();
        assert.deepEqual(['shield', 'star'].map((name) => drawn(others.get(name).held()) === files[name]), [true, true]);
        // the next battle gets the same ones: the game keeps a picture for each it is given
        const next = game.own(new game.Battle());
        assert.deepEqual(['shield', 'star'].map((name) => next.get(name) === own.get(name)), [true, true]);
        assert.deepEqual([game.loads[0].slice(1), said], [[undefined, 'status shield'], []]);
    }
    // its own colour again is the same picture, byte for byte
    const { game, files, drawn } = start({ effects: { colours: { ground: '#1a1a1a' } } });
    assert.deepEqual(drawn(game.own(new game.Battle()).get('star').held()).data, files.star.data);
});

test("the kill log's weapon signs: the white ones take the colour, their dark edge stays, and nothing else of the sheet changes", () => {
    for (const [colour, wanted] of [['#ff4fd8', [255, 79, 216, 1]], ['#ff4fd840', [255, 79, 216, 64 / 255]], ['#80808080', [128, 128, 128, HALF]], ['#00000000', NONE]]) {
        const { game, files, drawn, made } = start({ log: { colours: { mark: colour } } });
        assert.deepEqual(made.map((one) => one?.length ?? null), [null, null, null, null, null, 1, null, null, null, null]);
        const sheet = game.signs().sheet.t;
        const [ours, theirs] = [drawn(sheet.held()), files.marks];
        // (the mine is in the list twice and has a second name, and is painted once)
        same(ours, pictureOf([mark(wanted), mark(YELLOW), mark(WHITE)], [mark(wanted), mark([200, 0, 0, 1]), mark(WHITE)]), colour);
        const at = (x, y) => (y * theirs.width + x) * 4;
        for (const [column, line] of [[1, 0], [2, 0], [1, 1], [2, 1]]) {
            for (let y = line * 12; y < line * 12 + 12; y++) assert.deepEqual(ours.data.slice(at(column * 12, y), at(column * 12 + 12, y)), theirs.data.slice(at(column * 12, y), at(column * 12 + 12, y)));
        }
        assert.deepEqual([game.signs().sheet.t === sheet, said], [true, []]);
    }
});

// a sign of a side: a mark on a flat ground, and the two sides' own colours
const [ALLY, ENEMY] = [[51, 187, 255, 1], [255, 102, 102, 1]];
const teamsOf = (allies, enemies) => ({ teams: { colours: { ...(allies === null ? {} : { allies }), ...(enemies === null ? {} : { enemies }) } } });

test("the signs of a side take its colour where the game loads them, the white and the dark on them stay, and no other picture changes", () => {
    const own = {
        ctfBlueBase: pictureOf([cell(ALLY, WHITE)]), hudBattleScoreCPRedA: pictureOf([cell(ENEMY, BLACK)]), flagBlueDelivering: pictureOf([cell(faded(ALLY, HALF), WHITE)]),
        // blue and red, but no sign of a side
        hudRadarBackground: pictureOf([cell(ALLY, ENEMY)]), hudRedirect: pictureOf([cell(ENEMY, ALLY)]),
        // a red one with a little blue on it is the enemies'
        tjrRedAlly: pictureOf([cell(ENEMY, ALLY)]),
    };
    const names = Object.keys(own);
    const wanted = (blue, red) => [pictureOf([cell(blue, WHITE)]), pictureOf([cell(red, BLACK)]), pictureOf([cell(faded(blue, HALF), WHITE)]), own.hudRadarBackground, own.hudRedirect];
    const [teal, pink] = [[32, 144, 144, 1], [255, 0, 200, 1]];
    for (const [parts, blue, red] of [[teamsOf('#209090', '#ff00c8'), teal, pink], [teamsOf('#209090', null), teal, ENEMY], [teamsOf(null, '#ff00c8'), ALLY, pink], [teamsOf('#ff6666', '#33bbff'), ENEMY, ALLY]]) {
        const { game, drawn, made } = start(parts, { files: { ...FILES(), ...own }, names });
        assert.deepEqual(made.map((one) => one?.length ?? null), [null, null, null, null, null, 1, 1, null, null, null]);
        const pictures = game.battle();
        assert.deepEqual([...pictures.keys()], names);
        for (const [i, one] of wanted(blue, red).entries()) same(drawn(pictures.get(names[i]).held()), one, `${names[i]} ${JSON.stringify(parts)}`);
        const { data } = drawn(pictures.get('tjrRedAlly').held());
        assert.deepEqual([[...data.slice((6 * SIDE + 1) * 4, (6 * SIDE + 1) * 4 + 3)], [...data.slice((6 * SIDE + 6) * 4, (6 * SIDE + 6) * 4 + 3)]], [red.slice(0, 3), ALLY.slice(0, 3)]);
        for (const name of ['hudRadarBackground', 'hudRedirect']) assert.equal(drawn(pictures.get(name).held()), own[name]);
        assert.deepEqual(said, []);
    }
});

test('a drawing that would not be seen on its side\'s colour turns dark or white, soft edges and all; the dark line round the sign stays', () => {
    const edged = (inside) => (x, y) => (x === 0 || y === 0 || x === SIDE - 1 || y === SIDE - 1 ? BLACK : inside(x, y));
    const both = (ground) => (x, y) => (y < 4 || y > 7 || x < 4 || x > 7 ? ground : x < 6 ? WHITE : BLACK);
    const own = {
        ctfBlueBase: pictureOf([cell(ALLY, WHITE)]), rgbRedBase: pictureOf([edged(cell(ENEMY, WHITE))]), hudCPBlueA: pictureOf([cell(ALLY, INK)]), hudCPRedB: pictureOf([edged(cell(ENEMY, INK))]),
        flagBlueDelivering: pictureOf([cell(faded(ALLY, HALF), WHITE)]),
        // one with both tones in it can always be seen
        jgrRed: pictureOf([both(ENEMY)]),
    };
    const names = Object.keys(own);
    const [BRIGHT, NIGHT, MIDDLE] = [[255, 255, 0, 1], [0, 0, 96, 1], [32, 144, 144, 1]];
    // the game's dark has a little of the allies' blue in it: where it stays, that little is the player's colour too
    const kept = (colour) => INK.map((n, c) => (c === 3 ? 1 : Math.max(0, n + (38 / 204) * (colour[c] - ALLY[c]))));
    for (const [allies, enemies, blue, red, white, dark] of [['#ffff00', '#ffffff', BRIGHT, WHITE, INK, INK], ['#000060', '#000000', NIGHT, BLACK, WHITE, WHITE], ['#209090', '#209090', MIDDLE, MIDDLE, WHITE, INK]]) {
        const { game, drawn } = start(teamsOf(allies, enemies), { files: { ...FILES(), ...own }, names });
        const pictures = game.battle();
        const wanted = [cell(blue, white), edged(cell(red, white)), cell(blue, dark === INK ? kept(blue) : dark), edged(cell(red, dark)), cell(faded(blue, HALF), white), both(red)];
        // (the soft edge of a letter that stays dark is a little less exact)
        for (const [i, one] of wanted.entries()) same(drawn(pictures.get(names[i]).held()), pictureOf([one]), `${names[i]} ${allies}`, names[i].startsWith('hudCP') && dark === INK ? 20 : 4);
        assert.deepEqual(said, []);
    }
    // the kill log's own signs too, each in its place on the sheet
    const files = { ...FILES(), marks: pictureOf([mark(WHITE), cell(ALLY, WHITE), cell(ENEMY, INK), cell(ENEMY, YELLOW)]), marksMap: 'railgun 0 0 12 12 0 0 12 12\nblue_flag 12 0 12 12 0 0 12 12\nred-a 24 0 12 12 0 0 12 12\n' };
    const { game, drawn } = start(teamsOf('#ffffff', '#000000'), { files });
    same(drawn(game.signs().sheet.t.held()), pictureOf([mark(WHITE), cell(WHITE, INK), cell(BLACK, WHITE), cell(ENEMY, YELLOW)]), 'the sheet');
});

test("the pictures the aim mark's flash loads after the game's own are left out, and the game gets its own list back when ours fails", () => {
    // (each has a side in no name: only the names say which picture is a sign)
    const own = { ctfBlueBase: pictureOf([cell(ALLY, WHITE)]), hudRedirect: pictureOf([cell(ENEMY, ALLY)]) };
    const names = Object.keys(own);
    const files = () => ({ ...FILES(), ...own, flash: [cell(ALLY, WHITE), cell(ENEMY, WHITE), cell(ALLY, ENEMY)].map((one) => pictureOf([one])) });
    const { game, drawn } = start(teamsOf('#209090', '#ff00c8'), { files: files(), names });
    const pictures = game.battle();
    assert.deepEqual([...pictures.keys()], names);
    same(drawn(pictures.get('ctfBlueBase').held()), pictureOf([cell([32, 144, 144, 1], WHITE)]), 'ctfBlueBase');
    assert.equal(drawn(pictures.get('hudRedirect').held()), own.hudRedirect);
    // no battle opens with this list missing
    const { warn: say } = console;
    const lines = [];
    console.warn = (...line) => lines.push(line.join(' '));
    try {
        for (const change of [(window) => delete window.__kaspHudPictures, (window) => (window.__kaspHudPictures.team = () => assert.fail('no'))]) {
            const lost = start(teamsOf('#209090', '#ff00c8'), { files: files(), names });
            change(lost.window);
            const theirs = lost.game.battle();
            assert.deepEqual(names.map((name) => lost.drawn(theirs.get(name).held()) === own[name]), [true, true]);
        }
    } finally {
        console.warn = say;
    }
    assert.deepEqual([lines.length, said], [2, []]);
});

test("the kill log's flags and letters take their side's colour, with the weapons' own beside it or not", () => {
    const files = () => ({
        ...FILES(),
        marks: pictureOf([mark(WHITE), cell(ALLY, WHITE), cell(ENEMY, WHITE), cell(ENEMY, YELLOW)]),
        marksMap: 'railgun 0 0 12 12 0 0 12 12\nblue_flag 12 0 12 12 0 0 12 12\nred-a 24 0 12 12 0 0 12 12\nrank 36 0 12 12 0 0 12 12\n',
    });
    const teams = teamsOf('#209090', '#ff00c8');
    for (const [parts, weapon] of [[teams, WHITE], [{ ...teams, log: { colours: { mark: '#00ff00' } } }, [0, 255, 0, 1]]]) {
        const { game, drawn } = start(parts, { files: files() });
        same(drawn(game.signs().sheet.t.held()), pictureOf([mark(weapon), cell([32, 144, 144, 1], WHITE), cell([255, 0, 200, 1], WHITE), cell(ENEMY, YELLOW)]), 'the sheet');
        assert.deepEqual(said, []);
    }
});

test("the three lock marks take the colour, their glow as soft as it was and a white line white, and in the game's own colour they are the same pictures", () => {
    const loaded = [];
    const world = { load: (picture, none, name) => (loaded.push(name), picture) };
    for (const [colour, own] of [['#40e0d0', [64, 224, 208, 1]], ['#ff4fd880', [255, 79, 216, HALF]], ['#000000', [0, 0, 0, 1]], ['#ffffff', WHITE], ['#ffffff00', NONE]]) {
        const { game, drawn, made } = start({ lock: { colours: { target: colour, ring: '#123456' } } });
        assert.deepEqual(made.map((one) => one?.length ?? null), [null, null, null, null, null, null, null, 3, null, null]);
        for (const name of ['striker', 'gauss', 'terminator']) {
            const look = game.locks[name](world);
            same(drawn(look.pic.held()), lockOf(own, name === 'gauss'), `${name} in ${colour}`);
            assert.equal(game.locks[name](world).pic, look.pic, 'painted again for the next battle');
            // the sizes and the ring are not the pictures' business
            assert.deepEqual([look.side, look.across, look.thick, look.full.g.toFixed(2), look.rest.o], [100, 50, 3, '0.74', 0.5]);
        }
        assert.deepEqual(said, []);
    }
    assert.deepEqual(loaded.slice(0, 2), ['striker aim hud', 'striker aim hud']);
    const { game, files, drawn } = start({ lock: { colours: { target: '#ff3131' } } });
    for (const name of ['striker', 'gauss', 'terminator']) assert.deepEqual(drawn(game.locks[name](world).pic.held()).data, files[name].data, name);
    // one that cannot be painted stays the game's, said once for the three of them
    const { createElement } = document;
    document.createElement = () => assert.fail('no canvas');
    const lost = start({ lock: { colours: { target: '#40e0d0' } } });
    for (const name of ['striker', 'gauss', 'striker']) assert.equal(lost.drawn(lost.game.locks[name](world).pic.held()), lost.files[name]);
    document.createElement = createElement;
    assert.equal(said.length, 1);
});

test("the self-destruct stripes and the shade behind them take a colour each and keep how they fade, and in the game's own they are the same pictures", () => {
    const burn = (colours) => {
        const { game, drawn, made, files } = start({ destroy: { colours, solid: 50 } });
        assert.deepEqual(made.map((one) => one?.length ?? null), [null, null, null, null, null, null, null, null, 1, null]);
        const battle = new game.Battle();
        const both = battle.burn();
        assert.deepEqual(game.loads.map(([, ...rest]) => rest), [[false, 'suicide image'], [false, 'suicide image']]);
        both.forEach((one, i) => assert.equal(battle.burn()[i], one, 'painted again for the next battle'));
        return { stripe: drawn(both[0].held()), shade: drawn(both[1].held()), files };
    };
    for (const [colour, own] of [['#40e0d0', [64, 224, 208, 1]], ['#ff4fd880', [255, 79, 216, HALF]], ['#000000', [0, 0, 0, 1]], ['#ffffff', WHITE], ['#ffffff00', NONE]]) {
        const { stripe, shade } = burn({ stripes: colour, glow: colour });
        same(stripe, stripesIn(own), `the stripes in ${colour}`);
        same(shade, shadeIn(own), `the shade in ${colour}`);
        // one alone leaves the other as it is
        const [first, second] = [burn({ stripes: colour }), burn({ glow: colour })];
        assert.deepEqual([first.shade === first.files.shade, second.stripe === second.files.stripe], [true, true]);
        same(first.stripe, stripesIn(own), `the stripes alone in ${colour}`);
        same(second.shade, shadeIn(own), `the shade alone in ${colour}`);
    }
    const plain = burn({ stripes: '#fe4546', glow: '#62000066' });
    same(plain.stripe, plain.files.stripe, 'the stripes in their own colour', 1);
    same(plain.shade, plain.files.shade, 'the shade in its own colour', 1);
    assert.deepEqual(said, []);
    // what cannot be painted stays the game's
    const { createElement } = document;
    document.createElement = () => assert.fail('no canvas');
    const lost = burn({ stripes: '#40e0d0', glow: '#40e0d0' });
    document.createElement = createElement;
    assert.deepEqual([lost.stripe === lost.files.stripe, lost.shade === lost.files.shade, said.length], [true, true, 2]);
});

test("the target warning's signs take a colour for the turret's sign and one for the triangle, its frame half as solid, and in the game's own they are the same pictures", () => {
    const warned = (colours, code = GAME) => {
        const { game, drawn, made, files } = start({ alert: { colours, solid: 50 } }, { code });
        assert.deepEqual(made.map((one) => one?.length ?? null), [null, null, null, null, null, null, null, null, null, 2]);
        const battle = new game.Battle();
        const [framed, plain] = battle.warn(game.kinds());
        // each kind keeps its own sign, a kind with none without a frame has none, and the next battle paints nothing again
        assert.deepEqual([[...framed.keys()], [...plain.keys()]], [['STRIKER', 'GAUSS'], ['STRIKER']]);
        assert.equal(battle.warn(game.kinds())[0].get('GAUSS'), framed.get('GAUSS'), 'painted again for the next battle');
        return { signs: [framed.get('STRIKER'), plain.get('STRIKER'), framed.get('GAUSS')].map((one) => drawn(one.held())), files };
    };
    const wanted = (icon, ground) => [alertOf(true, icon, ground), alertOf(false, icon, ground), alertOf(true, icon, ground)];
    const looks = [
        [{ icon: '#2b1052', ground: '#ff4fd8' }, [43, 16, 82, 1], [255, 79, 216, 1]], [{ ground: '#40e0d0' }, WHITE, [64, 224, 208, 1]], [{ icon: '#ffe600' }, [255, 230, 0, 1], ALERT_RED],
        [{ icon: '#ffffff', ground: '#000000' }, WHITE, [0, 0, 0, 1]], [{ icon: '#000000', ground: '#ffffff' }, [0, 0, 0, 1], WHITE],
        [{ ground: '#ff4fd880' }, WHITE, [255, 79, 216, HALF]], [{ icon: '#ffffff80' }, [255, 255, 255, HALF], ALERT_RED], [{ icon: '#ffffff00', ground: '#40e0d0' }, NONE, [64, 224, 208, 1]], [{ ground: '#ff000000' }, WHITE, NONE],
    ];
    for (const [colours, icon, ground] of looks) warned(colours).signs.forEach((sign, i) => same(sign, wanted(icon, ground)[i], `${JSON.stringify(colours)}, sign ${i}`));
    const { signs, files } = warned({ icon: '#ffffff', ground: '#ff3233' });
    signs.forEach((sign, i) => same(sign, [files.alertA, files.alertB, files.alertC][i], `the game's own colours, sign ${i}`));
    assert.deepEqual(said, []);
    // one that cannot be painted stays the game's, said once for all of them
    const { createElement } = document;
    document.createElement = () => assert.fail('no canvas');
    const lost = warned({ ground: '#40e0d0' });
    document.createElement = createElement;
    assert.deepEqual([lost.signs.map((sign, i) => sign === [lost.files.alertA, lost.files.alertB, lost.files.alertC][i]), said.length], [[true, true, true], 1]);
});

test("an effect or a sheet that cannot be painted, or not handed back, stays the game's, said once for all of them", () => {
    const parts = { effects: { colours: { ground: '#ff0000' } }, log: { colours: { mark: '#ff0000' } } };
    const lost = (change, files) => {
        said.length = 0;
        const { game, drawn, files: own } = start(parts, { files: { ...FILES(), ...files } });
        change(game);
        for (let i = 0; i < 2; i++) {
            const effects = game.own(new game.Battle());
            for (const name of ['shield', 'star']) assert.equal(drawn(effects.get(name).held()), own[name]);
        }
        return [drawn(game.signs().sheet.t.held()) === own.marks, said.length];
    };
    assert.deepEqual(lost((game) => (game.fac.make = () => assert.fail('no'))), [true, 2]);
    const { createElement } = document;
    document.createElement = () => assert.fail('no canvas');
    assert.deepEqual(lost(() => undefined), [true, 2]);
    document.createElement = createElement;
    // a text beside the sheet that names none of the weapons
    said.length = 0;
    const { game, files, drawn } = start(parts, { files: { ...FILES(), marksMap: 'other 0 0 12 12' } });
    assert.deepEqual([drawn(game.signs().sheet.t.held()) === files.marks, said.length], [true, 1]);
});

test("a turret's lock mark in a design of ours: drawn in the mark's red or his colour with its glow, finer when it is big, and the other turrets keep the game's", () => {
    const world = { load: (picture) => picture };
    const TURRETS = ['striker', 'gauss', 'terminator'];
    // all that is drawn of a design: its lines with a glow, the same lines alone, then all of it as solid as the colour is
    const drawing = (design, [red, green, blue], solid, side) => {
        const [colour, scale] = [`rgb(${red} ${green} ${blue})`, side / 108];
        const lines = (glow) => hud.LOCK_DESIGNS[design].map(([path, wide]) => [wide === 0 ? 'fill' : 'stroke', path, colour, wide, `rgb(${red} ${green} ${blue} / ${glow})`, 7 * scale, 'source-over']);
        const all = lines(0);
        return [[scale, 0, 0, scale, side / 2, side / 2], ...lines(0.7), ...all, ['rect', [-54, -54, 108, 108], `rgb(0 0 0 / ${solid})`, 0, `rgb(${red} ${green} ${blue} / 0)`, 7 * scale, 'destination-in']];
    };
    const names = Object.keys(hud.LOCK_DESIGNS);
    assert.equal(names.length, 8);
    names.forEach((design, i) => {
        // room for the glow: nothing goes further out than the game's own picture
        for (const [path, wide] of hud.LOCK_DESIGNS[design]) assert.ok(Math.max(...path.match(/[\d.]+/g).map(Number)) + wide / 2 <= 50, design);
        const turret = TURRETS[i % 3];
        for (const [part, colour, solid, side] of [
            [{}, [255, 49, 49], 1, 128],
            [{ place: { at: 'middle', x: 0, y: 0, size: 128 }, colours: { target: '#40e0d080' } }, [64, 224, 208], HALF, 128],
            [{ place: { at: 'middle', x: 0, y: 0, size: 200 }, colours: { target: '#000000' } }, [0, 0, 0], 1, 256],
        ]) {
            const { game, files, drawn, made } = start({ lock: { ...part, designs: { [turret]: design } } });
            assert.equal(made[7].length, part.colours === undefined ? 1 : 3);
            for (const name of TURRETS) {
                const pic = game.locks[name](world).pic;
                const picture = drawn(pic.held());
                if (name === turret) {
                    assert.deepEqual([picture.width, picture.height, picture.data, picture.drawn], [side, side, null, drawing(design, colour, solid, side)], `${design} on ${name}`);
                    assert.equal(game.locks[name](world).pic, pic, 'drawn again for the next battle');
                } else if (part.colours === undefined) assert.equal(picture, files[name], name);
                else same(picture, lockOf([...colour, solid], name === 'gauss'), `${name} beside ${design}`);
            }
            assert.deepEqual(said, []);
        }
    });
    // each turret a mark of its own, and one that is off none
    const parts = { designs: { striker: 'sight', gauss: 'rings', terminator: 'arrows' } };
    const { game, drawn } = start({ lock: parts });
    const paths = TURRETS.map((name) => drawn(game.locks[name](world).pic.held()).drawn[1][1]);
    assert.deepEqual(paths, ['sight', 'rings', 'arrows'].map((design) => hud.LOCK_DESIGNS[design][0][0]));
    assert.equal(start({ lock: { ...parts, off: true } }).made[7], null);
    // one that cannot be drawn: the game's own, said once
    const { Path2D } = globalThis;
    globalThis.Path2D = undefined;
    const lost = start({ lock: parts });
    for (const name of [...TURRETS, 'striker']) assert.equal(lost.drawn(lost.game.locks[name](world).pic.held()), lost.files[name]);
    globalThis.Path2D = Path2D;
    assert.equal(said.length, 1);
});

test('nothing recoloured, or a part that is off: not one edit, and no picture is looked for', () => {
    const colours = { icon: '#ff0000', ground: '#ff0000', key: '#ff0000', mark: '#ff0000', target: '#ff0000', stripes: '#ff0000', glow: '#ff0000' };
    for (const parts of [{}, { lock: { solid: 50, colours: { ring: '#ff0000', rest: '#ff0000' } } }, { mine: { colours: { key: '#ff0000', count: '#ff0000' } }, overdrive: { colours: { ring: '#ff0000' } }, effects: { colours: { harm: '#ff0000' } }, log: { solid: 50 } }, Object.fromEntries(['mine', 'nuclear', 'turret', 'emoji', 'overdrive', 'scoreBlue', 'barRed', 'effects', 'log', 'lock', 'destroy', 'alert'].map((name) => [name, { off: true, colours }]))]) {
        const { made, edited } = start(parts, { code: GAME });
        assert.deepEqual([made, edited === GAME], [PATCHES.map(() => null), true]);
        for (const name of PATCHES) assert.equal(hud[name]('other code', chosen(parts), warn), null);
    }
    assert.deepEqual(said, []);
});

test("game code that changed, or a picture that cannot be painted, leaves the game's own there, said once", () => {
    const parts = { mine: { colours: { icon: '#ff0000' } }, turret: { colours: { icon: '#ff0000', ground: '#0000ff' } }, emoji: { colours: { icon: '#ff0000' } }, overdrive: { colours: { ground: '#ff0000' } }, barBlue: { colours: { ground: '#ff0000' } }, effects: { colours: { ground: '#ff0000' } }, log: { colours: { mark: '#ff0000' } }, teams: { colours: { allies: '#ff0000' } }, lock: { colours: { target: '#ff0000' } }, destroy: { colours: { stripes: '#ff0000' } }, alert: { colours: { ground: '#ff0000' } } };
    for (const [from, to, ...lost] of [['flash(T),d,p,m)', 'flash(T),p,d,m)', 0], ['rdy(),use(ek())', 'use(ek())', 1], ['"Empty texture data"', '"other"', 1, 4, 5, 6, 7, 8, 9], ['new Held(r),h=', 'new Held(r,1),h=', 1, 4, 5, 6, 7, 8, 9], ['.load(sure(b.pl)', '.load(!0,sure(b.pl)', 9], ['.load(c.framed()', '.load(!0,c.framed()', 9], ['load(i,!1,"suicide', 'load(i,!0,"suicide', 8], ['=burnt(this,stripeFile()),', '=burnt(this,stripeFile(),1),', 8], ['"gauss aim hud"),100,50,3', '"gauss aim hud"),100,50,4', 7], ['pairs(all(),s)', 'pairs(s,all())', 6], ['?new Held(n):loose(n)', '?loose(n):new Held(n)', 6], ['col(-4608)', 'col(-4609)', 2], ['n,o,_),this.k=0', 'n,_,o),this.k=0', 3], ['return i}(t.world()', 'return i}(n.world()', 4], ['en(n,"railgun")', 'en(n,"rail")', 5]]) {
        said.length = 0;
        assert.ok(GAME.includes(from), from);
        const { made } = start(parts, { code: GAME.replace(from, to) });
        assert.deepEqual([made.map((one) => one === null), said.length], [PATCHES.map((_, i) => lost.includes(i)), lost.length], from);
    }
    said.length = 0;
    // a sheet of another shape: the devices beside it still take theirs
    const files = { ...FILES(), sheet: pictureOf([cell(DARK, WHITE)], [cell(DARK, WHITE)], [cell(DARK, WHITE)]) };
    const { row, drawn, game } = start(parts, { files });
    for (let i = 0; i < 2; i++) {
        const [{ icons }] = row('WEAPON_DEVICE');
        assert.equal(drawn(icons.sheet), files.sheet);
        same(drawn(icons.turret), pictureOf([cell(NONE, [255, 0, 0, 1])]), "the turret's icon");
    }
    assert.equal(said.length, 1);
    // no room left on the game's canvas
    said.length = 0;
    const full = new game.World();
    const { put } = full.bat;
    full.bat.put = (held) => {
        if (held !== game.pic('back') && held !== game.pic('sign')) throw Error('full');
        return put(held);
    };
    assert.deepEqual([drawn(game.row(['WEAPON_DEVICE'], full)[0].ground.of) === files.back, said.length], [true, 1]);
});

test('the built injector puts the edits in for a recoloured picture only', async () => {
    const given = async (parts) => {
        const page = await openPage({ kasp_hud: JSON.stringify({ v: 1, parts }) });
        const { hooked, patchedCode } = await page.giveBundle('main.5afe7e57.js', GAME);
        return [hooked.filter((name) => name.startsWith('hud-')), patchedCode.split('window.__kaspHudPictures.').length - 1, page.lines.warn.filter((line) => /the row's pictures|emoji button|overdrive's ground|score's grounds|effects' pictures|kill log's signs|picture is held/.test(line)).length];
    };
    const paint = { colours: { icon: '#ff0000', ground: '#ff0000' } };
    assert.deepEqual(await given({ mine: paint }), [['hud-pictures'], 1, 0]);
    assert.deepEqual(await given({ nuclear: paint, emoji: paint, overdrive: { colours: { ground: '#ff000080' } } }), [['hud-pictures', 'hud-emoji-pictures', 'hud-overdrive-ground'], 5, 0]);
    assert.deepEqual(await given({ emoji: { colours: { key: '#ff0000' } } }), [['hud-emoji-pictures'], 1, 0]);
    assert.deepEqual(await given({ scoreRed: { colours: { ground: '#ff000080' } }, clock: { solid: 50 } }), [['hud-score-grounds'], 1, 0]);
    assert.deepEqual(await given({ effects: { colours: { ground: '#ff000080' } }, log: { colours: { mark: '#ff0000' } } }), [['hud-effects-ground', 'hud-log-marks'], 2, 0]);
    assert.deepEqual(await given({ teams: { colours: { allies: '#ff0000' } } }), [['hud-log-marks', 'hud-team-pictures'], 2, 0]);
    assert.deepEqual(await given({ lock: { colours: { target: '#ff000080' } } }), [['hud-lock-marks'], 3, 0]);
    assert.deepEqual(await given({ destroy: { colours: { glow: '#ff000080' } } }), [['hud-destroy-pictures'], 1, 0]);
    assert.deepEqual(await given({ alert: { colours: { icon: '#ff000080' } } }), [['hud-alert-pictures'], 2, 0]);
    assert.deepEqual(await given({ health: { colours: { fill: '#ff0000' } } }), [[], 0, 0]);
});
