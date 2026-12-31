// The self-destruct stripes and the target warning as the player wants them (src/hud_alarms.ts, build-plan 52f), from the saved choices to what is
// drawn: in the small made-up game (hud-game.mjs) with the two of them in it, beside the page's own sums, and by the searches in the saved
// game files (skipped with none saved, as on GitHub's machines). The pictures of both are painted in hud-pictures.test.mjs.
import { test, before, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { build } from 'esbuild';
import { GAME, own, startGame } from './hud-game.mjs';
import { ROOT } from './page.mjs';

const part = (name, kept, words) => `function ${name}(t){var n=t.${kept};if(null!=n)return n;miss("${words}")}`;
const WITH_BOTH = [
    GAME,
    // the stripes: four pictures as wide as the window, the shades twice as high as the stripes, shown at once and faded in
    part('hudAt', 'top', 'hud') + part('shadeUp', 'p1', 'topGradient') + part('stripesUp', 'p2', 'topStripes') + part('shadeLow', 'p3', 'bottomGradient') + part('stripesLow', 'p4', 'bottomStripes'),
    'function stop(t){show4(t,!1),t.on=!1}function show4(t,n){shadeUp(t).setSeen(n),stripesUp(t).setSeen(n),shadeLow(t).setSeen(n),stripesLow(t).setSeen(n)}function fade4(t,n){shadeUp(t).setSolid(n),stripesUp(t).setSolid(n),shadeLow(t).setSolid(n),stripesLow(t).setSolid(n)}',
    'function Stripes(){this.on=!1,this.lit=0,this.quick=2,this.pace=1,this.run=0,this.high=.05,this.since=0;for(var t=1;t<5;t++)this["p"+t]=new Pic;show4(this,!1)}function toward(t,n,i){return Math.min(n,t+i)}function secs(t){return t/1e3}function slide(t,n,i,r,e){return i}',
    'P(Stripes).start=function(n){return function(t,n){t.since=n,show4(t,!0),fade4(t,0),t.lit=0,t.on=!0}(this,n),this},P(Stripes).frame=function(t,n){if(t.tune){var s=t;this.high=slide(s,"Stripes height",this.high,0,1),t.d3()}var _=t.c,a=t.d,h=this.high*a,c=2*h;',
    '[[shadeUp,c,0],[stripesUp,h,0],[shadeLow,c,a-c],[stripesLow,h,a-h]].forEach(([t,n,i])=>Object.assign(t(this),{x:0,y:i,w:_,h:n})),this.lit=toward(this.lit,1,this.quick*secs(n)),fade4(this,this.lit)};',
    // the warning: a sign for each enemy, drawn by its middle in the window's own pixels, laid out at each frame from the middle of the row
    'function Plate(t){Pic.call(this),this.pic=t}Q(Plate,Pic),P(Plate).setWide=function(t){this.w=t},P(Plate).midX=function(t){this.x=t},P(Plate).midY=function(t){this.y=t};function Alert(t,n){this.kind=t,this.sign=n,this.blinks=!1}',
    'function Bag(){this.all=new Map}P(Bag).put=function(t,n){this.all.set(t,n)},P(Bag).vals=function(){return this},P(Bag).many=function(){return this.all.size},P(Bag).walk=function(){var t=[...this.all.values()],n=0;return{more:function(){return n<t.length},next:function(){return t[n++]}}};',
    'function Window(t){this.c=t.c,this.d=t.d}P(Window).tall=function(){return this.d};function centre(t){return t.c/2}function num(t){return t}function windowOf(t){return t.win}function None(){}',
    'function Alarm(t){this.win=new Window(t),this.over=200,this.signs=new Bag,this.row=new Pic}P(Alarm).come=function(n){return function(t){return function(n){var r=new Plate(n.kind),e=r;e.setWide(72),e.setTall(72);var u=t.signs,s=n.who,o=new Alert(n.kind,e);return u.put(s,o),t.row.add(e),None}}(this)(n),this};',
    'P(Alarm).frame=function(){!function(t){for(var n=centre(windowOf(t)),i=windowOf(t).tall()-t.over,r=0,e=t.signs.vals().walk();e.more();){var u=e.next(),s=r;r=s+1|0;var o=num(s);u.sign.midX(n+82*o-82*(t.signs.vals().many()-1|0)*.5),u.sign.midY(i)}}(this)};',
    'Object.assign(window.game,{stripes:function(){return(new Stripes).start(5)},stop:stop,alarm:function(t){return new Alarm(t)}});',
].join('');
const start = (parts) => startGame(parts, WITH_BOTH);
const isOurs = (line) => /self-destruct|target warning/.test(line);

let hud;
before(async () => {
    const contents = "export * from './src/hud_alarms'; export * from './src/modules/screens/hud_editor_sums'; export { HUD_POINTS, readHudChoices } from './src/hud_choices'; export { joinEdits } from './src/patch_edits';";
    const built = await build({ stdin: { contents, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'esm', write: false });
    hud = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
});
const chosen = (parts) => hud.readHudChoices(JSON.stringify({ v: 1, parts }));

const WINDOWS = [[1920, 1080], [1280, 720], [2560, 1080], [1920, 953], [1000, 900]];
const near = (is, wanted, what) => is.forEach((n, i) => assert.ok(Math.abs(n - wanted[i]) < 0.01, `${what}, number ${i}: ${n} for ${wanted[i]}`));

// ---- the self-destruct stripes ----

const FOUR = ['p1', 'p2', 'p3', 'p4'];
// how the four stand after a frame of this many milliseconds
const stripesOf = (run, all, wide, high, ms) => (all.frame(run.game.screen(wide, high), ms), FOUR.map((one) => [all[one].x, all[one].y, all[one].w, all[one].h]));
const solids = (all) => FOUR.map((one) => Math.round(all[one].so * 1000) / 1000);

test("the self-destruct stripes take their height, in every window as high as on the page; they stay at the window's edges and as wide as it", async () => {
    const plain = await start({ radar: { solid: 50 } });
    for (const size of [50, 115, 200]) {
        const parts = { destroy: { place: { at: 'top', x: 0, y: 0, size } } };
        const run = await start(parts);
        assert.deepEqual([run.hooked, run.page.lines.warn.filter(isOurs)], [['hud-destroy'], []]);
        const [ours, theirs] = [run.game.stripes(), plain.game.stripes()];
        for (const [w, h] of WINDOWS) {
            const now = stripesOf(run, ours, w, h, 100);
            const high = (0.05 * h * size) / 100;
            [[0, 0, w, 2 * high], [0, 0, w, high], [0, h - 2 * high, w, 2 * high], [0, h - high, w, high]].forEach((wanted, i) => near(now[i], wanted, `${size} ${w} ${FOUR[i]}`));
            const stage = { w, h, unit: 1.3 };
            const choices = chosen(parts);
            const { x, y, w: wide, h: tall } = hud.boxOf(hud.shapeOf(choices, 'destroy', stage), hud.placeOf(choices, 'destroy', stage), stage);
            near(now[1], [x, y, wide, tall], `the page, ${size} ${w}`);
            near(stripesOf(plain, theirs, w, h, 100)[1], [0, 0, w, 0.05 * h], 'the game');
        }
        // they come and go as the game's do
        assert.deepEqual([solids(ours), FOUR.map((one) => own(ours[one])).flat()], [solids(theirs), []]);
    }
});

test('the self-destruct stripes come in as fast as before to how solid the player has them, and with it off they are never seen', async () => {
    const seen = (all) => FOUR.map((one) => all[one].sn);
    const plain = await start({ radar: { solid: 50 } });
    const faint = await start({ destroy: { solid: 40 } });
    assert.deepEqual(faint.hooked, ['hud-destroy']);
    const [ours, theirs] = [faint.game.stripes(), plain.game.stripes()];
    assert.deepEqual([solids(ours), seen(ours)], [[0, 0, 0, 0], [true, true, true, true]]);
    for (const ms of [100, 100, 200, 400]) {
        assert.deepEqual(stripesOf(faint, ours, 1920, 1080, ms), stripesOf(plain, theirs, 1920, 1080, ms));
        assert.deepEqual(solids(ours), solids(theirs).map((n) => Math.round(n * 400) / 1000));
    }
    assert.deepEqual(solids(ours), [0.4, 0.4, 0.4, 0.4]);
    faint.game.stop(ours);
    assert.deepEqual(seen(ours), [false, false, false, false]);

    const off = await start({ destroy: { off: true, solid: 40, place: { at: 'top', x: 0, y: 0, size: 150 }, colours: { stripes: '#ff4fd8' } } });
    assert.deepEqual(off.hooked, ['hud-destroy']);
    const gone = off.game.stripes();
    stripesOf(off, gone, 1920, 1080, 5000);
    assert.deepEqual(seen(gone), [false, false, false, false]);
});

// ---- the target warning ----

// the row of this many signs in a window: each as [left, top, width, height] in window pixels
function rowOf(run, many, wide, high) {
    const alarm = run.game.alarm(run.game.screen(wide, high));
    for (let i = 0; i < many; i++) alarm.come({ kind: `turret ${i}`, who: i });
    alarm.frame();
    const signs = [...alarm.row.kids.l];
    return { alarm, signs, boxes: signs.map(({ x, y, w, h }) => [x - w / 2, y - h / 2, w, h]) };
}

test('the target warning stands where the page shows it and as big, on every point and in every window, and its signs come from the side it is on', async () => {
    const plain = await start({ radar: { solid: 50 } });
    for (const at of Object.keys(hud.HUD_POINTS)) {
        for (const [size, edge] of [[50, false], [100, true], [140, false]]) {
            const parts = { alert: { place: { at, x: at.endsWith('left') ? 37 : -37, y: at.startsWith('top') ? 21 : -21, size, ...(edge ? { edge } : {}) } } };
            const run = await start(parts);
            assert.deepEqual([run.hooked, run.page.lines.warn.filter(isOurs)], [['hud-alert'], []]);
            const [from] = hud.HUD_POINTS[at];
            const [side, step] = [0.72 * size, 0.82 * size];
            for (const [w, h] of WINDOWS) {
                const stage = { w, h, unit: 1 };
                const choices = chosen(parts);
                const page = hud.boxOf(hud.shapeOf(choices, 'alert', stage), hud.placeOf(choices, 'alert', stage), stage);
                for (const many of [1, 2, 4, 6]) {
                    const { boxes } = rowOf(run, many, w, h);
                    const whole = side + step * (many - 1);
                    const first = page.x + (page.w - whole) * from;
                    assert.equal(boxes.length, many);
                    boxes.forEach((box, i) => near(box, [first + step * i, page.y, side, side], `${at} ${size} ${w}, sign ${i} of ${many}`));
                    // four of them are what the page draws
                    if (many === 4) near([boxes[0][0], boxes[3][0] + boxes[3][2]], [page.x, page.x + page.w], `${at} ${size} ${w}`);
                }
            }
        }
    }
    // the game's own row is the page's too, and a size alone keeps its place
    const sized = await start({ alert: { place: { at: 'bottom', x: 0, y: -164, size: 200 } } });
    for (const [w, h] of WINDOWS) {
        const stage = { w, h, unit: 1 };
        const page = hud.boxOf(hud.shapeOf(new Map(), 'alert', stage), hud.placeOf(new Map(), 'alert', stage), stage);
        const { boxes } = rowOf(plain, 4, w, h);
        near([boxes[0][0], boxes[0][1], boxes[3][0] + 72 - boxes[0][0], 72], [page.x, page.y, page.w, page.h], `the game's, ${w}`);
        near(rowOf(sized, 1, w, h).boxes[0], [w / 2 - 72, h - 164 - 144, 144, 144], `twice as big, ${w}`);
    }
});

test('the target warning takes how solid it is alone, or not to be there, and nothing of ours is on a sign', async () => {
    const plain = await start({ radar: { solid: 50 } });
    const faint = await start({ alert: { solid: 40 } });
    assert.deepEqual(faint.hooked, ['hud-alert']);
    const [ours, theirs] = [rowOf(faint, 3, 1920, 1080), rowOf(plain, 3, 1920, 1080)];
    assert.deepEqual(ours.boxes, theirs.boxes);
    assert.deepEqual([ours.signs.map((one) => one.so), theirs.signs.map((one) => one.so), ours.signs.flatMap(own)], [[0.4, 0.4, 0.4], [1, 1, 1], []]);
    assert.deepEqual(ours.signs.map((one) => one.pic), ['turret 0', 'turret 1', 'turret 2']);

    const off = await start({ alert: { off: true, solid: 40, place: { at: 'left', x: 5, y: 0, size: 150 } } });
    assert.deepEqual(off.hooked, ['hud-alert']);
    const gone = rowOf(off, 2, 1920, 1080);
    // they are still counted and told apart, so the rest of the game's code finds them
    assert.deepEqual([gone.signs.map((one) => one.sn), gone.alarm.signs.many()], [[false, false], 2]);
    assert.deepEqual(gone.boxes, rowOf(plain, 2, 1920, 1080).boxes);
});

test('nothing changed: not one edit; code that changed leaves the game\'s own there, said once for each', async () => {
    for (const parts of [null, {}, { destroy: { place: { at: 'left', x: 9, y: 9, size: 100 } }, alert: { solid: 100 } }, { destroy: { colours: { stripes: '#ff0000' } }, radar: { solid: 50 } }]) {
        const run = await start(parts);
        assert.deepEqual([run.hooked.filter((name) => /destroy$|alert/.test(name)), run.page.lines.warn.filter((line) => /hud-destroy hook|target warning/.test(line))], [[], []]);
        const { signs } = rowOf(run, 2, 1920, 1080);
        assert.deepEqual([signs.map((one) => one.w), solids(run.game.stripes())], [[72, 72], [0, 0, 0, 0]]);
    }
    const parts = { destroy: { solid: 50, place: { at: 'top', x: 0, y: 0, size: 150 } }, alert: { solid: 50, place: { at: 'left', x: 9, y: 0, size: 150 } } };
    const lost = async (from, to) => {
        assert.ok(WITH_BOTH.includes(from), from);
        const run = await startGame(parts, WITH_BOTH.replace(from, to));
        // the game goes on
        stripesOf(run, run.game.stripes(), 1920, 1080, 100);
        rowOf(run, 3, 1920, 1080);
        return [['hud-destroy', 'hud-alert'].filter((name) => !run.hooked.includes(name)), run.page.lines.warn.filter(isOurs).length];
    };
    assert.deepEqual(await lost('this.high=.05', 'this.high=.06'), [['hud-destroy'], 1]);
    assert.deepEqual(await lost('"Stripes height"', '"Stripe height"'), [['hud-destroy'], 1]);
    assert.deepEqual(await lost('t.since=n,show4(t,!0)', 't.since=n,t.on=!0,show4(t,!0)'), [['hud-destroy'], 1]);
    assert.deepEqual(await lost('e.setTall(72)', 'e.setTall(73)'), [['hud-alert'], 1]);
    assert.deepEqual(await lost('n+82*o-82*', 'n+84*o-84*'), [['hud-alert'], 1]);
    assert.deepEqual(await lost('"topStripes"', '"upperStripes"'), [['hud-destroy', 'hud-alert'], 2]);
});

// ---- the warning's beat with a theme ----

// The game's two systems of the warning in one battle: the signs, which blink once the lock is complete, and the beeps, faster and faster.
const BEEPS = [
    'function Bag(){this.m=new Map}Bag.prototype={put:function(t,n){this.m.set(t,n)},get:function(t){return this.m.has(t)?this.m.get(t):null},rows:function(){return this},walk:function(){var t=[...this.m],n=0;return{more:function(){return n<t.length},next:function(){var i=t[n++];return{key:function(){return i[0]},val:function(){return i[1]}}}}}};',
    'function bag(t){var n=new Bag;for(var i in t)n.put(i,t[i]);return n}function Plate(t){this.pic=t}function Alert(t,n){this.kind=t,this.sign=n,this.blinks=!1}function framed(t){return t.withFrame}function plain(t){return t.noFrame}function None(){}',
    'function Signs(t){this.b=t,this.withFrame=bag({gauss:"gauss hot",striker:"striker hot"}),this.noFrame=bag({gauss:"gauss dark"}),this.signs=new Bag,this.row={add:function(){}},this.turn=!0}Signs.prototype.battle=function(){return this.b};',
    'Signs.prototype.come=function(n){return function(t){return function(n){var r=new Plate(framed(t).get(n.kind)),e=r;var u=t.signs,s=n.who,o=new Alert(n.kind,e);return u.put(s,o),t.row.add(e),None}}(this)(n)};',
    'Signs.prototype.blink=function(){(function(t){for(var n=t.signs,i=new Bag,r=n.rows().walk();r.more();){var e=r.next();e.val().blinks&&i.put(e.key(),e.val())}for(var u=i.rows().walk();u.more();){var s=u.next().val(),o=(t.turn?framed(t):plain(t)).get(s.kind);null!=o&&(s.sign.pic=o)}t.turn=!t.turn}(this))};',
    'function Sounds(t){this.b=t,this.all=new Bag,this.gone=[]}function data(t){return{slowest:800,quickest:100}}function time(t){return 1e3*t}function plus(t,n){return t+n}function after(t,n){return t-n}Sounds.prototype.battle=function(){return this.b};',
    'Sounds.prototype.frame=function(t,n){for(var i=this.all.rows().walk();i.more();){var r=i.next(),e=r.val(),u=.001*data(this).slowest,s=u+(.001*data(this).quickest-u)*e.far,o=time(s);after(t,plus(e.last,o))>0&&(e.last=t,this.battle().play(e.pool.one())),after(t,e.end)>0&&(this.gone.push(r.key()),None())}};',
    'window.made={Signs:Signs,Sounds:Sounds};',
].join('');

test("with a theme the warning's sign is hot at each beep of its own enemy and dark until the next, and a complete lock blinks as the game does it", () => {
    const warned = [];
    const edits = hud.patchHudAlertBeat(BEEPS, (line) => warned.push(line));
    const { code } = hud.joinEdits(BEEPS, [{ label: 'beat', edits }], (line) => warned.push(line));
    const window = { __kaspHudBeat: hud.hudBeat((line) => warned.push(line)) };
    vm.runInNewContext(code, { window });
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const battle = { beeps: 0, play: () => battle.beeps++ };
        const [signs, sounds] = [new window.made.Signs(battle), new window.made.Sounds(battle)];
        const come = (who, kind) => (signs.come({ who, kind }), sounds.all.put(who, { far: 0, last: 0, end: 1e9, pool: { one: () => who } }));
        const seen = (who) => signs.signs.get(who).sign.pic;
        come('a', 'gauss');
        come('b', 'gauss');
        // (a turret with one picture alone keeps it)
        come('c', 'striker');
        assert.deepEqual(['a', 'b', 'c'].map(seen), ['gauss hot', 'gauss hot', 'striker hot']);
        mock.timers.tick(90);
        assert.deepEqual(['a', 'b', 'c'].map(seen), ['gauss dark', 'gauss dark', 'striker hot']);
        // a beep of one of them
        sounds.all.get('b').last = 700;
        sounds.frame(801);
        assert.deepEqual([battle.beeps, seen('a'), seen('b')], [2, 'gauss hot', 'gauss dark']);
        mock.timers.tick(89);
        assert.equal(seen('a'), 'gauss hot');
        mock.timers.tick(1);
        assert.equal(seen('a'), 'gauss dark');
        // near the end a beep comes each 100 ms: half of it hot
        for (const who of ['a', 'b', 'c']) sounds.all.get(who).far = 1;
        sounds.frame(950);
        mock.timers.tick(50);
        assert.deepEqual([battle.beeps, seen('a'), seen('b')], [5, 'gauss dark', 'gauss dark']);
        // locked: the game's own blink, whatever still beeps
        signs.signs.get('a').blinks = true;
        signs.blink();
        assert.equal(seen('a'), 'gauss hot');
        sounds.frame(1100);
        mock.timers.tick(90);
        assert.equal(seen('a'), 'gauss hot');
        signs.blink();
        assert.equal(seen('a'), 'gauss dark');
        // one that is gone, and a battle whose signs were never made: nothing happens
        signs.signs.m.clear();
        sounds.frame(1300);
        const other = new window.made.Sounds({ play: () => undefined });
        other.all.put('x', { far: 0, last: 0, end: 1e9, pool: { one: () => 'x' } });
        other.frame(900);
        mock.timers.tick(1000);
        assert.deepEqual(warned, []);
        // one that throws is said once, and the game goes on without the beat
        come('d', 'gauss');
        signs.withFrame = null;
        sounds.frame(3000);
        sounds.frame(4000);
        mock.timers.tick(1000);
        assert.deepEqual([warned.length, /no longer beats/.test(warned[0])], [1, true]);
    } finally {
        mock.timers.reset();
    }
});

test("a build with other code at the warning's beep, its blink or its signs gets no beat, said once", () => {
    for (const [from, to] of [['e.last=t,', 'e.last=t+1,'], ['t.turn=!t.turn', 't.turn=0'], ['return u.put(s,o),t.row', 'return t.row']]) {
        const warned = [];
        assert.ok(BEEPS.includes(from), from);
        assert.equal(hud.patchHudAlertBeat(BEEPS.replace(from, to), (line) => warned.push(line)), null);
        assert.deepEqual([warned.length, /beep/.test(warned[0])], [1, true]);
    }
});

// ---- the saved game files ----

const folder = path.join(ROOT, 'scripts', 'game-update-check', 'bundles');
const files = fs.existsSync(folder) ? fs.readdirSync(folder).filter((name) => name.endsWith('.js')) : [];
const skip = files.length === 0 ? 'no saved game file' : false;
test('every number and all pictures of the two alarms are found in every saved game file that has them, nothing else changes, and the code still reads', { skip }, () => {
    const choices = chosen({
        destroy: { place: { at: 'top', x: 0, y: 0, size: 115 }, solid: 50, colours: { stripes: '#40e0d0', glow: '#ff4fd880' } },
        alert: { place: { at: 'right', x: -24, y: 12, size: 150 }, solid: 50, colours: { icon: '#40e0d0' } },
    });
    const [destroy, alert] = [choices.get('destroy'), choices.get('alert')];
    const N = '[\\w$]+';
    let warnings = 0;
    files.forEach((file, nth) => {
        const code = fs.readFileSync(path.join(folder, file), 'utf8');
        const warned = [];
        const warn = (line) => warned.push(line);
        const groups = { destroy: hud.patchHudDestroy(code, destroy, warn), pictures: hud.patchHudDestroyPictures(code, choices, warn) };
        assert.deepEqual(warned, [], file);
        // (the game has the warning since December 2026)
        const has = code.includes('"AlertElement(type="');
        const [row, signs, beat] = [hud.patchHudAlert(code, alert, warn), hud.patchHudAlertPictures(code, choices, warn), hud.patchHudAlertBeat(code, warn)];
        assert.deepEqual([row !== null, signs !== null, beat !== null, warned.length], [has, has, has, has ? 0 : 3], file);
        if (has) Object.assign(groups, { alert: row, signs, beat }), warnings++;
        warned.length = 0;
        // what stands before each edit, what it takes away and what it puts there
        const edits = (name) => groups[name].map(({ at, length, text }) => [code.slice(at - 60, at), code.slice(at, at + length), text]);
        const [[before, ...height], [, ...solid], ...more] = edits('destroy');
        assert.match(before, new RegExp(`,this\\.${N}=0,this\\.${N}=$`), file);
        assert.deepEqual([height, more], [['.05', '0.0575'], []], file);
        assert.match(solid.join(' '), new RegExp(`^(${N}\\(this,this\\.${N}) \\1\\*0\\.5$`), file);
        assert.match(edits('pictures').map(([, ...one]) => one.join(' ')).join(' '), new RegExp(`^(${N}) window\\.__kaspHudPictures\\.destroy\\(\\1,function\\(t\\)\\{return t\\.${N}\\(\\)\\},function\\(t\\)\\{return ${N}\\.${N}\\(t\\)\\},n===${N}\\(\\)\\)$`), file);
        if (has) {
            const [sign, across, down, step, end, ...none] = edits('alert').map(([, ...one]) => one.join(' '));
            assert.match(sign, new RegExp(`^(${N})\\.(${N})\\(72\\),\\1\\.(${N})\\(72\\) \\1\\.\\2\\(108\\),\\1\\.\\3\\(108\\),\\1\\.${N}\\(0\\.5\\)$`), file);
            assert.match(across, new RegExp(`^(${N}\\(${N}\\(t\\)\\)) \\1\\*2-Math\\.max\\(0,\\1-(${N}\\(t\\)\\.${N}\\(\\))\\*8/9\\)\\+\\(-78\\)$`), file);
            assert.match(down, new RegExp(`^(${N}\\(t\\)\\.${N}\\(\\))-t\\.${N} \\1\\*0\\.5\\+\\(12\\)$`), file);
            assert.match(step, new RegExp(`^(${N})\\+82\\*(${N})-82\\*\\( \\1\\+123\\*\\2-123\\*\\($`), file);
            assert.deepEqual([end, none], ['-1|0)*.5 -1|0)*1', []], file);
            // the two pictures of each kind go to the game's loader through us
            const [framed, plain, ...others] = edits('signs');
            const ours = (picture) => new RegExp(`^(${picture}) window\\.__kaspHudPictures\\.alert\\(\\1,function\\(t\\)\\{return t\\.${N}\\(\\)\\},function\\(t\\)\\{return ${N}\\.${N}\\(t\\)\\}\\)$`);
            assert.match(framed.slice(1).join(' '), ours(`${N}\\.${N}\\(\\)\\.${N}\\(\\)`), file);
            assert.match(plain.slice(1).join(' '), ours(`${N}\\(${N}\\.${N}\\)\\.${N}\\(\\)`), file);
            // the beat: when a sign is made, and at each beep, each time with the battle and the enemy
            const [added, beeped, ...rest] = edits('beat').map(([, ...one]) => one);
            assert.match(added.join(' '), new RegExp(`^(${N}\\.${N}\\((${N}),${N}\\),) \\1window\\.__kaspHudBeat\\.made\\(t\\.${N}\\(\\),\\2,function\\(n,i\\)\\{var r=t\\.${N}\\.(${N})\\(n\\);if\\(null!=r&&!r\\.${N}\\)\\{var e=\\(i\\?${N}\\(t\\):${N}\\(t\\)\\)\\.\\3\\(r\\.${N}\\);null!=e&&\\(r\\.${N}\\.${N}=e\\)\\}\\}\\),$`), file);
            assert.match(beeped.join(' '), new RegExp(`^(${N}\\.${N}=t,) \\1window\\.__kaspHudBeat\\.beep\\(this\\.${N}\\(\\),${N}\\.${N}\\(\\),${N}\\),$`), file);
            assert.deepEqual(rest, [], file);
            assert.deepEqual([others, [framed, plain].every(([before]) => new RegExp(`${N}\\(${N}\\.${N},this\\.${N}\\(\\)\\.${N}\\(\\)\\.${N}\\.${N}\\($`).test(before))], [[], true], file);
        }
        const joined = hud.joinEdits(code, Object.entries(groups).map(([label, one]) => ({ label, edits: one })), warn);
        const grown = Object.values(groups).flat().reduce((sum, { length, text }) => sum + text.length - length, 0);
        assert.deepEqual([joined.went.length, joined.code.length - code.length, warned], [has ? 5 : 2, grown, []], file);
        // (reading all of the file again is slow: the newest and one more are enough)
        if (nth < 2) assert.doesNotThrow(() => new vm.Script(joined.code), file);
    });
    assert.ok(warnings > 0, 'no saved file has the target warning');
});
