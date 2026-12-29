// The lock mark and Magnum's angle and power as the player wants them (src/hud_aim.ts, build-plan 52f), from the saved choices to what is drawn: in the
// small made-up game (hud-game.mjs) with the two of them in it, and by the searches in the saved game files (skipped with none saved, as on
// GitHub's machines). The marks' pictures are painted in hud-pictures.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { build } from 'esbuild';
import { GAME, LOCKS, own, startGame } from './hud-game.mjs';
import { ROOT } from './page.mjs';

const WITH_BOTH = [
    GAME,
    // a part of a ring: from its inner to its outer radius, its two colours, how many steps, and which way it fills
    'function Quarter(t,n,i,r,e,u,s,o){Pic.call(this),this.inner=t,this.w=this.h=2*n,this.from=i,this.full=e,this.rest=u,this.back=o}Q(Quarter,Pic);var None;function hang(t,n,i,r){t.sc=n.sc,t.ax=i,t.ay=r}function square(t,n,i){t.w=n,t.h=i}function shelf(){return{file:function(t){return t}}}',
    LOCKS,
    // the mark and its ring, put on an enemy by their middles at each frame
    'function markOf(t){var n=t.mark;if(null!=n)return n;miss("targetMark")}function ringOf(t){var n=t.ring;if(null!=n)return n;miss("progressArc")}function Sprite(t){Pic.call(this),this.pic=t}Q(Sprite,Pic);function ways(){return 7}function Lock(){}',
    'P(Lock).take=function(t){var n=service(looks()).at(Zb),i=new Sprite(t.pic);hang(i,n,.5,.5),this.mark=i,square(markOf(this),t.side,t.side);var r=t.across/2;this.ring=new Quarter(r-t.thick,r,0,0,t.full,t.rest,20),hang(ringOf(this),n,.5,.5),ringOf(this).way=ways()};',
    'function onto(t,n,i){t.x=n-.5*t.wide(),t.y=i-.5*t.tall()}P(Lock).frame=function(t,n){onto(markOf(this),t,n),onto(ringOf(this),t,n)};function lock(t){var n=new Lock;return n.take({striker:striker,gauss:gauss,terminator:terminator}[t]({load:function(t){return t}})),n}',
    // Magnum's two numbers and two quarters, round the middle of the screen, on a picture with no size of its own
    'function Num(t,n,i,r,e,u,s,o,_,a,h,c){Text.call(this,40,n,new Col(1,1,1,1)),this.side=r,this.line=h,this.edge=c}Q(Num,Text);function startSide(){return"start"}function endSide(){return"end"}function turned(){return!0}function bytes(t,n,i,r){return new Col(t/255,n/255,i/255,r/255)}var dims={inner:50,outer:55,pad:20,far:150,steps:20};',
    'function Dial(t,n){Pic.call(this);var i=new Num(n,22,Os,startSide(),Os,Os,.024999999,Os,Os,Os,2,new Col(0,0,0,.5));pin(i,t),this.deg=i;var r=new Num(n,22,Os,endSide(),Os,Os,.024999999,Os,Os,Os,2,new Col(0,0,0,.5));pin(r,t),this.pow=r;var e=new Quarter(dims.inner,dims.outer,1.57079635,3.1415927,bytes(162,255,106,255),new Col(0,0,0,.5),dims.steps);pin(e,t),this.up=e;',
    'var u=new Quarter(dims.inner,dims.outer,-3.1415927,-1.57079635,bytes(255,221,44,255),new Col(0,0,0,.5),dims.steps,turned());pin(u,t),this.hit=u,pin(this,t),this.add(this.up),this.add(this.deg),this.add(this.hit),this.add(this.pow)}Q(Dial,Pic);',
    'P(Dial).see=function(t){this.up.setSeen(t),this.deg.setSeen(t),this.hit.setSeen(t),this.pow.setSeen(t)},P(Dial).fit=function(t){var n=t.c/2,i=t.d/2;onto(this.up,n-150,i),onto(this.hit,n+150,i),this.deg.x=this.up.x+20,this.pow.x=this.hit.x+110-20-this.pow.w,this.deg.y=this.pow.y=i-22};',
    'function face(){return 1}function Shell(){}P(Shell).font=function(t){return t},P(Shell).start=function(){this.hud=new Hud;var t,n=(t=this,new Dial(service(L(Qb)).at(Qb,.5,.5),t.font(face())));n.see(!1),hudOf(this).show(n),this.dial=n;var i;this.on=1};function magnum(){var t=new Shell;return t.start(),t.dial.see(!0),t.dial}',
    'Object.assign(window.game,{lock:lock,magnum:magnum});',
].join('');
// (service(t).at(kind) with a kind alone hangs on nothing: hang() says where)
const start = (parts) => startGame(parts, WITH_BOTH);

const TURRETS = ['striker', 'gauss', 'terminator'];
const WINDOWS = [[1920, 1080], [1280, 720], [2560, 1080], [1920, 953]].flatMap((window) => [0.75, 1, 1.5].map((unit) => [...window, unit]));
const near = (is, wanted, what) => is.forEach((n, i) => assert.ok(Math.abs(n - wanted[i]) < 0.01, `${what}, number ${i}: ${n} for ${wanted[i]}`));
const rgba = ({ r, g, b, o }) => [r, g, b, o].map((n) => Math.round(n * 1000) / 1000);
const middle = ([x, y, w, h]) => [x + w / 2, y + h / 2];

test("the lock mark and its ring grow round the enemy: their middle stays on it, at every size, for each of the three turrets", async () => {
    const plain = await start({ radar: { solid: 50 } });
    for (const size of [50, 115, 200]) {
        const { game, screen, where, hooked, warnings } = await start({ lock: { place: { at: 'middle', x: 0, y: 0, size } } });
        assert.deepEqual(hooked, ['hud-lock']);
        for (const turret of TURRETS) {
            const [theirs, ours] = [plain.game.lock(turret), game.lock(turret)];
            assert.deepEqual([own(ours.mark), own(ours.ring), ours.mark.pic], [[], [], turret], 'a method of ours for a size alone');
            near([ours.mark.w, ours.ring.w, ours.ring.h, ours.ring.w / 2 - ours.ring.inner], [100, 50, 50, 3].map((n) => (n * size) / 100), `${turret} ${size}`);
            assert.deepEqual([rgba(ours.ring.full), rgba(ours.ring.rest)], [rgba(theirs.ring.full), rgba(theirs.ring.rest)]);
            for (const unit of [0.75, 1, 1.5]) {
                game.size.now = plain.game.size.now = unit;
                for (const [x, y] of [[960, 540], [12, 900], [1700.5, 33]]) {
                    for (const one of [ours, theirs]) one.frame(x, y);
                    for (const what of ['mark', 'ring']) {
                        const [is, was] = [where(ours[what]), plain.where(theirs[what])];
                        near(middle(is), middle(was), `${turret} ${what} ${size} ${unit}`);
                        near(is.slice(2), was.slice(2).map((n) => (n * size) / 100), `${turret} ${what} ${size} ${unit}`);
                    }
                }
            }
        }
        assert.deepEqual([screen.c, warnings()], [1920, []]);
    }
});

test("a lock mark that is fainter keeps the game's own place, also with a place saved by hand, and one that is off is not drawn", async () => {
    const plain = await start({ radar: { solid: 50 } });
    const at = (run, one) => (one.frame(700, 300), [run.where(one.mark), run.where(one.ring)]);
    const solid = await start({ lock: { place: { at: 'right', x: -300, y: 80, size: 100 }, solid: 40 } });
    const faint = solid.game.lock('gauss');
    assert.deepEqual(at(solid, faint), at(plain, plain.game.lock('gauss')));
    assert.deepEqual([solid.draw(faint.mark), solid.draw(faint.ring)], [[[faint.mark, 0.4]], [[faint.ring, 0.4]]]);
    const off = await start({ lock: { off: true, place: { at: 'middle', x: 0, y: 0, size: 150 }, colours: { ring: '#ff4fd8', target: '#ff4fd8' } } });
    assert.deepEqual(off.hooked, ['hud-lock']);
    const gone = off.game.lock('striker');
    assert.deepEqual([off.draw(gone.mark), off.draw(gone.ring), gone.mark.w], [[], [], 100]);
    assert.deepEqual([...solid.warnings(), ...off.warnings()], []);
});

test("the lock mark's ring and its empty part take a colour each, see-through too, and nothing beside them changes", async () => {
    const [GOLD, DARK] = [[1, 0.737, 0.035, 1], [0, 0, 0, 0.5]];
    for (const [colours, full, rest] of [
        [{ ring: '#ff4fd8' }, [1, 0.31, 0.847, 1], DARK],
        [{ rest: '#ffffff80' }, GOLD, [1, 1, 1, 0.502]],
        [{ ring: '#00000000', rest: '#40e0d0' }, [0, 0, 0, 0], [0.251, 0.878, 0.816, 1]],
    ]) {
        const { game, hooked } = await start({ lock: { colours } });
        assert.deepEqual(hooked, ['hud-lock-ring']);
        for (const turret of TURRETS) {
            const { ring, mark } = game.lock(turret);
            assert.deepEqual([rgba(ring.full), rgba(ring.rest), ring.w, mark.w, own(mark), own(ring)], [full, rest, 50, 100, [], []], turret);
        }
        const dial = game.magnum();
        assert.deepEqual([rgba(dial.up.rest), rgba(dial.hit.rest)], [DARK, DARK]);
    }
});

// where the game has Magnum's four pictures, and all of them together: 410 by 56 over the middle of the screen
const FOUR = ['up', 'deg', 'hit', 'pow'];
function dialOn({ game, screen, where }, wide, high, unit) {
    Object.assign(screen, { c: wide, d: high });
    game.size.now = unit;
    const dial = game.magnum();
    dial.fit(screen);
    return { dial, boxes: FOUR.map((name) => where(dial[name])) };
}

test("Magnum's angle and power hang on their point at their size, all four pictures as one, in every window and at every interface size", async () => {
    const plain = await start({ radar: { solid: 50 } });
    for (const [at, across, down] of [['top-left', 0, 0], ['middle', 0.5, 0.5], ['bottom', 0.5, 1], ['right', 1, 0.5]]) {
        for (const size of [50, 100, 200]) {
            const moved = await start({ magnum: { place: { at, x: 30, y: -20, size } } });
            assert.deepEqual(moved.hooked, ['hud-magnum']);
            for (const [wide, high, unit] of WINDOWS) {
                const [game, ours] = [dialOn(plain, wide, high, unit), dialOn(moved, wide, high, unit)];
                const [share, side] = [size / 100, Math.max(0, (wide - (high * 16) / 9) / 2)];
                const from = [wide / 2 - 205 * unit, high / 2 - 56 * unit];
                const to = [side + (wide - 2 * side) * across + 30 * unit - 410 * unit * share * across, high * down - 20 * unit - 56 * unit * share * down];
                ours.boxes.forEach((box, i) => {
                    const [x, y, w, h] = game.boxes[i];
                    near(box, [to[0] + (x - from[0]) * share, to[1] + (y - from[1]) * share, w * share, h * share], `${FOUR[i]}, ${at}, ${size}%, ${wide} by ${high}, ${unit}`);
                });
            }
            assert.deepEqual(moved.warnings(), []);
        }
    }
    // the game's own place, as the page has it, changes nothing
    const home = await start({ magnum: { place: { at: 'middle', x: 0, y: -28, size: 100 } } });
    for (const window of WINDOWS) dialOn(home, ...window).boxes.forEach((box, i) => near(box, dialOn(plain, ...window).boxes[i], `${FOUR[i]} at home, ${window}`));
});

test("Magnum's angle and power: fainter, off, and hidden by the game itself", async () => {
    const solid = await start({ magnum: { solid: 30 } });
    const dial = solid.game.magnum();
    assert.deepEqual(solid.draw(dial).slice(1), FOUR.map((name) => [dial[name], 0.3]));
    dial.see(false);
    assert.deepEqual(solid.draw(dial).slice(1), []);
    const off = await start({ magnum: { off: true, colours: { angle: '#ff4fd8', text: '#ff4fd8' } } });
    assert.deepEqual([off.hooked, off.draw(off.game.magnum())], [['hud-magnum'], []]);
    assert.deepEqual([...solid.warnings(), ...off.warnings()], []);
});

test("Magnum's angle, power, their empty parts and their numbers take a colour each, see-through too, and nothing beside them changes", async () => {
    const [GREEN, YELLOW, DARK, WHITE] = [[0.635, 1, 0.416, 1], [1, 0.867, 0.173, 1], [0, 0, 0, 0.5], [1, 1, 1, 1]];
    const PINK = [1, 0.31, 0.847, 1];
    for (const [colours, hooks, up, hit, rest, text, edge] of [
        [{ angle: '#ff4fd8' }, ['hud-magnum-colours'], PINK, YELLOW, DARK, WHITE, 0.5],
        [{ power: '#ff4fd880' }, ['hud-magnum-colours'], GREEN, [...PINK.slice(0, 3), 0.502], DARK, WHITE, 0.5],
        [{ rest: '#ffffff00' }, ['hud-magnum-colours'], GREEN, YELLOW, [1, 1, 1, 0], WHITE, 0.5],
        [{ text: '#ff4fd880' }, ['hud-magnum'], GREEN, YELLOW, DARK, [...PINK.slice(0, 3), 0.502], 0.251],
        [{ angle: '#000000', power: '#ffffff', rest: '#ff4fd8', text: '#000000' }, ['hud-magnum', 'hud-magnum-colours'], [0, 0, 0, 1], WHITE, PINK, [0, 0, 0, 1], 0.5],
    ]) {
        const run = await start({ magnum: { colours } });
        assert.deepEqual(run.hooked, hooks);
        const dial = run.game.magnum();
        const what = JSON.stringify(colours);
        assert.deepEqual([rgba(dial.up.full), rgba(dial.hit.full), rgba(dial.up.rest), rgba(dial.hit.rest)], [up, hit, rest, rest], what);
        for (const one of [dial.deg, dial.pow]) assert.deepEqual([rgba(one.col), rgba(one.edge)[3]], [text, edge], what);
        assert.deepEqual([run.draw(dial).length, FOUR.flatMap((name) => own(dial[name]))], [5, []], what);
        const { ring } = run.game.lock('striker');
        assert.deepEqual([rgba(ring.rest), rgba(run.game.blue)[3]], [DARK, 1], what);
        assert.deepEqual([run.warnings(), run.page.lines.warn.filter((line) => /Magnum|magnum|the battle screen's/.test(line))], [[], []], what);
    }
});

test('parts nobody changed get no edit, no method and no search that warns', async () => {
    const { game, hooked, page } = await start({ clock: { solid: 50 } });
    assert.deepEqual(hooked.filter((name) => /lock-|hud-lock|magnum/.test(name)), []);
    const [{ mark, ring }, dial] = [game.lock('striker'), game.magnum()];
    assert.deepEqual([mark, ring, dial, ...FOUR.map((name) => dial[name])].flatMap(own), []);
    assert.deepEqual([mark.w, ring.w, page.lines.warn.filter((line) => /lock mark|Magnum/.test(line))], [100, 50, []]);
});

test("a lock mark and a Magnum that are written another way: what cannot be changed stays the game's, said once each", async () => {
    const parts = { lock: { place: { at: 'middle', x: 0, y: 0, size: 150 }, solid: 50, colours: { ring: '#ff4fd8' } }, magnum: { solid: 50, colours: { angle: '#ff4fd8', text: '#ff4fd8' } } };
    const lost = async (from, to) => {
        assert.ok(WITH_BOTH.includes(from), from);
        const run = await startGame(parts, WITH_BOTH.replace(from, to));
        run.game.lock('gauss').frame(5, 5);
        run.draw(run.game.magnum());
        return [['hud-lock', 'hud-lock-ring', 'hud-magnum', 'hud-magnum-colours'].filter((name) => !run.hooked.includes(name)), run.page.lines.warn.filter((line) => /lock mark|Magnum/.test(line)).length];
    };
    assert.deepEqual(await lost('"gauss aim hud"),100,50,3', '"gauss aim hud"),100,50,4'), [['hud-lock', 'hud-lock-ring'], 2]);
    assert.deepEqual(await lost('tint(-17399)', 'tint(-17398)'), [['hud-lock', 'hud-lock-ring'], 2]);
    assert.deepEqual(await lost('t.across/2;this.ring', 't.across/2;this.kept=1;this.ring'), [['hud-lock'], 1]);
    assert.deepEqual(await lost('bytes(255,221,44,255)', 'bytes(255,221,45,255)'), [['hud-magnum', 'hud-magnum-colours'], 2]);
    assert.deepEqual(await lost('this.dial=n;', 'this.dial=n,this.x=1;'), [['hud-magnum'], 1]);
});

const folder = path.join(ROOT, 'scripts', 'game-update-check', 'bundles');
const files = fs.existsSync(folder) ? fs.readdirSync(folder).filter((name) => name.endsWith('.js')) : [];
const skip = files.length === 0 ? 'no saved game file' : false;
test('every number of the lock mark and of Magnum is found in every saved game file, nothing else changes, and the code still reads', { skip }, async () => {
    const contents = "export * from './src/hud_aim'; export { readHudChoices } from './src/hud_choices'; export { joinEdits } from './src/patch_edits';";
    const built = await build({ stdin: { contents, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'esm', write: false });
    const hud = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
    const parts = {
        lock: { place: { at: 'middle', x: 0, y: 0, size: 115 }, solid: 50, colours: { target: '#40e0d0', ring: '#ff4fd8', rest: '#00000000' } },
        magnum: { solid: 50, colours: { angle: '#ff4fd8', power: '#40e0d080', rest: '#ffffff', text: '#ff4fd8' } },
    };
    const choices = hud.readHudChoices(JSON.stringify({ v: 1, parts }));
    const [lock, magnum] = [choices.get('lock'), choices.get('magnum')];
    const N = '[\\w$]+';
    files.forEach((file, nth) => {
        const code = fs.readFileSync(path.join(folder, file), 'utf8');
        const warned = [];
        const warn = (line) => warned.push(line);
        const groups = {
            lock: hud.patchHudLock(code, lock, warn),
            ring: hud.patchHudLockRing(code, lock, warn),
            marks: hud.patchHudLockMarks(code, choices, warn),
            magnum: hud.patchHudMagnum(code, magnum, warn),
            colours: hud.patchHudMagnumColours(code, magnum, warn),
        };
        assert.deepEqual(warned, [], file);
        // what stands before each edit, what it takes away and what it puts there
        const edits = (name) => groups[name].map(({ at, length, text }) => [code.slice(at - 60, at), code.slice(at, at + length), text]);
        const [first, second, third, [, none, calls]] = edits('lock');
        [first, second, third].forEach(([before, game, ours], i) => {
            assert.ok(before.endsWith(`"${TURRETS[i]} aim hud"),`), file);
            assert.deepEqual([game, ours], ['100,50,3', '115,57.5,3.45'], file);
        });
        assert.match(`${none}${calls}`, new RegExp(`^,window\\.__kaspHud\\.part\\("lock",${N}\\(this\\)\\),window\\.__kaspHud\\.part\\("lock",${N}\\(this\\)\\)$`), file);
        assert.match(edits('ring').map(([, ...one]) => one.join(' ')).join(' '), new RegExp(`^${N}\\(-17399\\) new (${N})\\(1,0\\.3098,0\\.8471,1\\) new \\1\\(0,0,0,\\.5\\) new \\1\\(0,0,0,0\\)$`), file);
        // three different places, each the picture that goes to the game's own loader
        assert.equal(new Set(groups.marks.map(({ at }) => at)).size, 3, file);
        groups.marks.forEach(({ at, length, text }, i) => {
            assert.ok(code.slice(at + length).startsWith(',') && code.slice(at, at + 60).includes(`"${TURRETS[i]} aim hud"`), file);
            assert.match(text, new RegExp(`^window\\.__kaspHudPictures\\.lock\\(${N},function\\(t\\)\\{return t\\.${N}\\(\\)\\},function\\(t\\)\\{return ${N}\\.${N}\\(t\\)\\}\\)$`), file);
        });
        assert.match(edits('magnum').map(([, ...one]) => one.join(' ')).join(' '), new RegExp(`^(${N}) window\\.__kaspHud\\.part\\("magnum",\\1,!1,\\[\\1\\.${N},\\1\\.${N}\\]\\)$`), file);
        assert.match(
            edits('colours').map(([, ...one]) => one.join(' ')).join(' '),
            new RegExp(`^(${N})\\(162,255,106,255\\) new (${N})\\(1,0\\.3098,0\\.8471,1\\) new \\2\\(0,0,0,\\.5\\) new \\2\\(1,1,1,1\\) \\1\\(255,221,44,255\\) new \\2\\(0\\.251,0\\.8784,0\\.8157,0\\.502\\) new \\2\\(0,0,0,\\.5\\) new \\2\\(1,1,1,1\\)$`),
            file,
        );
        const joined = hud.joinEdits(code, Object.entries(groups).map(([label, one]) => ({ label, edits: one })), warn);
        const grown = Object.values(groups).flat().reduce((sum, { length, text }) => sum + text.length - length, 0);
        assert.deepEqual([joined.went.length, joined.code.length - code.length, warned], [5, grown, []], file);
        // (reading all of the file again is slow: the newest and one more are enough)
        if (nth < 2) assert.doesNotThrow(() => new vm.Script(joined.code), file);
    });
});
