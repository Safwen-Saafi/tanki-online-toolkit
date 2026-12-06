// The battle speed-ups that edit the game's code (build-plan 36, record in blueprint/context/battle-performance.md) must give the
// game's exact numbers. The injector patches the saved game file in the stand-in page; each speed-up keeps the game's own code beside
// ours behind its switch (window.__kaspTrailFast, window.__kaspSceneFast). This test cuts both out of the patched code, finding them
// by the kasp names our edits add (so no copy of the injector's search shapes lives here, and shipped code has no test hook), runs
// them in Node on the same random inputs (a fixed seed) with the switch off (the game's path) and on (ours), and compares every
// number with Object.is. Each test also plants a small mistake in our code and checks that the comparison catches it.
// The game file is never committed, so on a fresh copy of the repo (and on GitHub's machines) these tests are skipped.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { knownGood, runInjector } from '../scripts/game-update-check/lib.mjs';
import { INJECTOR, ROOT } from './page.mjs';

const saved = knownGood(path.join(ROOT, 'scripts', 'game-update-check', 'bundles'));
const skip = saved === null ? 'no saved game file: save one with the game update check (scripts/game-update-check/start.cmd)' : false;
const NAME = String.raw`[\w$]+`;

let code = '';

before(async () => {
    if (saved === null) return;
    const run = await runInjector(INJECTOR, fs.readFileSync(saved.file, 'utf8'), saved.name);
    assert.equal(run.failed, null, `the stand-in run went wrong: ${run.failed}`);
    code = run.patchedCode;
});

// ---- cutting code out ----

// The index just after the bracket that closes the one at `open` ((, { or [), skipping strings.
function closeOf(text, open) {
    const pairs = { '(': ')', '{': '}', '[': ']' };
    const stack = [];
    for (let i = open; i < text.length; i++) {
        const ch = text[i];
        if (ch === '"' || ch === "'" || ch === '`') {
            for (i++; i < text.length && text[i] !== ch; i++) if (text[i] === '\\') i++;
        } else if (pairs[ch] !== undefined) stack.push(pairs[ch]);
        else if (ch === ')' || ch === '}' || ch === ']') {
            assert.equal(ch, stack.pop(), `brackets do not match at ${i}`);
            if (stack.length === 0) return i + 1;
        }
    }
    throw new Error('no closing bracket');
}

function onlyAt(text, piece) {
    const at = text.indexOf(piece);
    assert.ok(at >= 0, `not found: ${piece}`);
    assert.equal(text.indexOf(piece, at + 1), -1, `found more than once: ${piece}`);
    return at;
}

// `function(...){...}` given to a property: the piece starts with `.name=`
function methodAfter(text, piece) {
    const start = onlyAt(text, piece) + piece.length;
    assert.ok(text.startsWith('function(', start), `${piece} is not a function`);
    return text.slice(start, closeOf(text, text.indexOf('{', start)));
}

function names(text, pattern, what) {
    const found = new RegExp(pattern).exec(text);
    assert.ok(found !== null, `could not read ${what}`);
    return found.slice(1);
}

// The game's code is many modules, and the same short name is used in several: a module's own name is the one defined nearest.
function nearest(pattern, near) {
    const re = new RegExp(pattern, 'g');
    let best = null;
    for (let m = re.exec(code); m !== null; m = re.exec(code)) if (best === null || Math.abs(m.index - near) < Math.abs(best.index - near)) best = m;
    assert.ok(best !== null, `not found: ${pattern}`);
    return best;
}

function functionNamed(name, near) {
    const found = nearest(String.raw`function ${name.replace(/\$/g, '\\$')}\(`, near);
    return code.slice(found.index, closeOf(code, code.indexOf('{', found.index)));
}

// a module's short name for a Math function (`Cs=Math.imul`)
function mathAlias(name, near) {
    const [, fn] = nearest(String.raw`[,\s]${name.replace(/\$/g, '\\$')}=Math\.(\w+)[,;]`, near);
    assert.equal(typeof Math[fn], 'function');
    return Math[fn];
}

// A function both paths call with the same values, in the same order: any function gives the same answers to both, so where the
// game's own lives in another module (its power function does), a plain one stands in.
function sameCallIn(name, near, standIn) {
    const re = new RegExp(String.raw`[,\s]${name.replace(/\$/g, '\\$')}=Math\.(\w+)[,;]`);
    return re.test(code) ? mathAlias(name, near) : standIn;
}

// Each `(window.<flag>?ours:game's)` our edits put in, as text.
function switchedAt(flag) {
    const all = [];
    const piece = `(window.${flag}?`;
    for (let at = code.indexOf(piece); at >= 0; at = code.indexOf(piece, at + 1)) all.push(code.slice(at, closeOf(code, at)));
    return all;
}

// The names a piece of code reads or assigns, so two pieces put in one scope cannot hide each other's.
function noClash(groups) {
    const seen = new Map();
    for (const [what, list] of Object.entries(groups)) {
        for (const name of list) {
            assert.ok(!seen.has(name), `the name ${name} is used by both ${seen.get(name)} and ${what}`);
            seen.set(name, what);
        }
    }
}

// ---- random numbers (a fixed seed, so a failure can be run again) ----

function randomFrom(seed) {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// a number as the game's data has them: plain ones, and now and then 0, -0, a whole number or a repeat
function numberFrom(random, low, high) {
    const roll = random();
    if (roll < 0.05) return 0;
    if (roll < 0.08) return -0;
    if (roll < 0.15) return Math.round(low + random() * (high - low));
    return low + random() * (high - low);
}

function sameNumbers(a, b, what) {
    assert.equal(a.length, b.length, `${what}: not the same length`);
    for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return `${what}[${i}]: ${a[i]} against ${b[i]}`;
    return null;
}

// ---- effect tails ----

// The trail code of the patched file, ready to run: the game's trail class methods (its point walk, and our two methods added
// beside it), the game's ageing and ribbon passes with our switch in them, and the names needed to make trails and gradients.
function trailCode(plant = (text) => text) {
    const ageFn = methodAfter(code, '.__kaspAge=');
    const ribbonFn = methodAfter(code, '.__kaspRibbon=');
    const ribbonEnd = onlyAt(code, '.__kaspRibbon=') + '.__kaspRibbon='.length + methodAfter(code, '.__kaspRibbon=').length;
    // the game's own walk comes right after our two methods
    const [walkName] = names(code.slice(ribbonEnd, ribbonEnd + 200), String.raw`^,${NAME}\(${NAME}\)\.(${NAME})=function\(`, 'the walk');
    const walkFn = methodAfter(code.slice(ribbonEnd, ribbonEnd + 4000), `.${walkName}=`);
    const near = ribbonEnd;

    const [data, head, count, cap] = names(ageFn, String.raw`kaspX=this\.(${NAME}),kaspN=this\.(${NAME}),kaspFull=this\.(${NAME})===this\.(${NAME})`, 'the trail fields');
    const [tail] = names(ageFn, String.raw`kaspN!==this\.(${NAME})`, 'the trail end');
    const [trailGrad, lifeGrad, keyed, oneColour] = names(ribbonFn, String.raw`kaspTG=kaspV\.(${NAME}),kaspLG=kaspV\.(${NAME}),kaspPure=kaspTG instanceof (${NAME})&&kaspTG!==kaspLG&&\(kaspLG instanceof ${NAME}\|\|kaspLG instanceof (${NAME})\)`, 'the gradients');
    const [evaluate, cr, cg, cb, ca] = names(
        ribbonFn,
        String.raw`kaspE=kaspTG\.(${NAME})\(kaspC\),kaspR1=kaspE\.(${NAME}),kaspG1=kaspE\.(${NAME}),kaspB1=kaspE\.(${NAME}),kaspA1=kaspE\.(${NAME})`,
        'the colour',
    );
    const [mul] = names(ribbonFn, String.raw`kaspE\.(${NAME})\(kaspU\)`, 'the colour multiply');
    const [sign] = names(ribbonFn, String.raw`kaspWd=(${NAME})\(`, 'the sign');
    const [part, partAlpha] = names(ribbonFn, String.raw`kaspB\.(${NAME})\.(${NAME})`, "the emitter's alpha");
    const [pow] = names(ribbonFn, String.raw`kaspWd\*(${NAME})\(1\+`, 'the power');
    const [scratchMaker, scratchField] = names(walkFn, String.raw`^function\(${NAME}\)\{for\(var ${NAME}=this\.${NAME},${NAME}=(${NAME})\(\)\.(${NAME}),`, 'the spare point');
    const [imul] = names(walkFn, String.raw`var ${NAME}=(${NAME})\(${NAME},48\)`, 'the multiply');
    const [readerName] = names(walkFn, String.raw`\|0;(${NAME})\(this,`, 'the point reader');
    const reader = functionNamed(readerName, near);

    const [ageSwitch] = switchedAt('__kaspTrailFast').filter((s) => s.includes('.__kaspAge('));
    const [ribbonSwitch] = switchedAt('__kaspTrailFast').filter((s) => s.includes('.__kaspRibbon('));
    assert.ok(ageSwitch !== undefined && ribbonSwitch !== undefined, 'the two switched calls');
    const [list, ageIndex, ageTime] = names(ageSwitch, String.raw`this\.(${NAME})\(\)\[(${NAME})\]\.__kaspAge\((${NAME})\)`, 'the ageing call');
    const [ager] = names(ageSwitch, String.raw`:this\.${NAME}\(\)\[${NAME}\]\.${NAME}\((${NAME})\(`, "the game's ageing function");
    const ageing = functionNamed(ager, near);
    const [trailVar, argText] = names(ribbonSwitch, String.raw`\?(${NAME})\.__kaspRibbon\(([^)]*)\):`, 'the ribbon call');
    const args = argText.split(',');
    assert.equal(args[2], 'this', 'the effect is the third value');
    const gamePart = ribbonSwitch.slice(ribbonSwitch.indexOf('):') + 2);
    const declared = [...gamePart.slice(0, gamePart.indexOf('function(')).matchAll(new RegExp(String.raw`[(,](${NAME})=(?!=)`, 'g'))].map((m) => m[1]);
    const [copy] = names(gamePart, String.raw`\.${mul.replace(/\$/g, '\\$')}\(${NAME}\),${NAME}\.${NAME}\.(${NAME})\(`, 'the colour copy');
    const [colourField] = names(reader, String.raw`${NAME}\.(${NAME})\.${cr.replace(/\$/g, '\\$')}=`, "the point's colour");

    const scopeNames = ['window', keyed, oneColour, imul, sign, pow, scratchMaker];
    const ribbonParams = [trailVar, ...args.filter((a) => a !== 'this')];
    // the two calls are separate functions: each must not hide a name of the scope they share
    const shared = { scope: scopeNames, functions: [readerName, ager, 'kaspProto', 'kaspRibbonCall', 'kaspAgeCall'] };
    noClash({ ...shared, ribbon: [...ribbonParams, ...declared.filter((d) => !ribbonParams.includes(d))] });
    noClash({ ...shared, age: [ageIndex, ageTime] });
    const make = new Function(
        ...scopeNames,
        `${reader}\n${ageing}\nvar kaspProto={};kaspProto.__kaspAge=${plant(ageFn)};kaspProto.__kaspRibbon=${plant(ribbonFn)};kaspProto[${JSON.stringify(walkName)}]=${walkFn};` +
            `function kaspRibbonCall(${ribbonParams.join(',')}){var ${declared.filter((d) => !ribbonParams.includes(d)).join(',')};return ${ribbonSwitch}}` +
            `function kaspAgeCall(${ageIndex},${ageTime}){return ${ageSwitch}}` +
            'return {proto:kaspProto,ribbon:kaspRibbonCall,age:kaspAgeCall};',
    );
    const pathsRead = [...reader.matchAll(new RegExp(String.raw`${NAME}\.(${NAME})(?:\.(${NAME}))?=${NAME}\.${NAME}\[${NAME}\+(\d+)\|0\]`, 'g'))].map((m) => [m[1], m[2], Number(m[3])]);
    assert.equal(pathsRead.length, 12, 'a point is 12 numbers');
    return {
        make, keyed, list, data, head, tail, count, cap, trailGrad, lifeGrad, evaluate, cr, cg, cb, ca, mul, copy, part, partAlpha,
        imul: mathAlias(imul, near), sign: sameCallIn(sign, near, Math.sign), pow: sameCallIn(pow, near, Math.pow), scratchMaker, scratchField, pathsRead, colourField,
    };
}

// One world: our stand-ins for the game's colour and gradients, made from the names read, with its own random numbers. The two
// worlds of a comparison are made from the same seed, so they get the same trails, gradients and particles.
function trailWorld(t, seed, fast, built = t.make) {
    const random = randomFrom(seed);
    const flag = { __kaspTrailFast: fast };
    function Colour(r = 0, g = 0, b = 0, a = 0) {
        this[t.cr] = r;
        this[t.cg] = g;
        this[t.cb] = b;
        this[t.ca] = a;
    }
    Colour.prototype[t.mul] = function (o) {
        this[t.cr] = this[t.cr] * o[t.cr];
        this[t.cg] = this[t.cg] * o[t.cg];
        this[t.cb] = this[t.cb] * o[t.cb];
        this[t.ca] = this[t.ca] * o[t.ca];
    };
    Colour.prototype[t.copy] = function (o) {
        this[t.cr] = o[t.cr];
        this[t.cg] = o[t.cg];
        this[t.cb] = o[t.cb];
        this[t.ca] = o[t.ca];
    };
    const tone = (key, x) => (Math.sin(x * key) + 1) / 2;
    const fill = (colour, key, x) => {
        colour[t.cr] = tone(key, x);
        colour[t.cg] = tone(key + 1, x);
        colour[t.cb] = tone(key + 2, x);
        colour[t.ca] = tone(key + 3, x);
        return colour;
    };
    // the plain gradient (colour keys): the same colour for the same place, in its own spare colour, which it gives back
    function Keyed(key) {
        this.key = key;
        this.spare = new Colour();
    }
    Keyed.prototype[t.evaluate] = function (x) {
        return fill(this.spare, this.key, x);
    };
    // one colour, always the same object (the game's multiply then changes it, in both paths alike)
    function OneColour(key) {
        this.colour = fill(new Colour(), key, 1);
    }
    OneColour.prototype[t.evaluate] = function () {
        return this.colour;
    };
    // a random pick at each call (no particle given)
    function RandomEach() {
        this.spare = new Colour();
    }
    RandomEach.prototype[t.evaluate] = function () {
        return fill(this.spare, random() * 10, random());
    };
    // a pick kept per particle (the particle given)
    function PerParticle() {
        this.spare = new Colour();
    }
    PerParticle.prototype[t.evaluate] = function (x, particle) {
        return fill(this.spare, particle.pick, x);
    };
    // a random pick whose pick is the trail's own gradient: it hands back that gradient's spare colour
    function PicksFrom(gradient) {
        this.gradient = gradient;
    }
    PicksFrom.prototype[t.evaluate] = function (x) {
        return this.gradient[t.evaluate](x);
    };
    const { proto, ribbon, age } = built(flag, Keyed, OneColour, t.imul, t.sign, t.pow, () => ({ [t.scratchField]: scratch }));
    // the game's spare point, as its reader fills it
    const scratch = {};
    for (const [a, b] of t.pathsRead) {
        if (b === undefined) continue;
        scratch[a] ??= a === t.colourField ? new Colour() : {};
    }
    return { random, Colour, Keyed, OneColour, RandomEach, PerParticle, PicksFrom, proto, ribbon, age };
}

// Runs one random case in a world and gives back every number it ends with.
function trailCase(t, world) {
    const { random } = world;
    const effectFrom = () => {
        const kinds = [
            () => new world.Keyed(1 + random() * 5),
            () => new world.OneColour(1 + random() * 5),
            // the trail's gradient is asked with no particle: a random kind picks again at each call
            () => new world.RandomEach(),
        ];
        const trail = kinds[Math.floor(random() * kinds.length)]();
        const lifeKinds = [() => new world.Keyed(1 + random() * 5), () => new world.OneColour(1 + random() * 5), () => new world.PerParticle(), () => new world.PicksFrom(trail)];
        const life = random() < 0.1 ? trail : lifeKinds[Math.floor(random() * lifeKinds.length)]();
        return { [t.trailGrad]: trail, [t.lifeGrad]: life, trail, life };
    };
    const trails = [];
    for (let n = 1 + Math.floor(random() * 3); n > 0; n--) {
        const capacity = 1 + Math.floor(random() * 8);
        const trail = Object.create(world.proto);
        trail[t.cap] = capacity;
        trail[t.data] = new Float32Array(capacity * 48);
        for (let point = 0; point < capacity; point++) {
            const life = numberFrom(random, -0.5, 2);
            for (let corner = 0; corner < 4; corner++) {
                const at = point * 48 + corner * 12;
                for (let i = 0; i < 12; i++) trail[t.data][at + i] = numberFrom(random, -3, 3);
                // the four corners of a point usually share an age
                trail[t.data][at + 6] = random() < 0.85 ? life : numberFrom(random, -0.5, 2);
            }
        }
        trail[t.head] = Math.floor(random() * capacity);
        trail[t.tail] = Math.floor(random() * capacity);
        trail[t.count] = random() < 0.4 ? capacity : Math.floor(random() * capacity);
        trails.push(trail);
    }
    const holder = { [t.list]: () => trails };
    const out = [];
    for (let frame = 0; frame < 3; frame++) {
        for (const trail of trails) {
            const effect = effectFrom();
            const flagObject = { _v: false };
            const particle = { pick: 1 + random() * 5 };
            const emitter = { [t.part]: { [t.partAlpha]: numberFrom(random, 0, 1) } };
            world.ribbon.call(effect, trail, flagObject, trail[t.count], particle, numberFrom(random, -2, 2), numberFrom(random, 0, 1), random() < 0.5, numberFrom(random, 0.1, 3), emitter);
            out.push(flagObject._v ? 1 : 0);
            for (const gradient of [effect.trail, effect.life]) {
                if (gradient.colour !== undefined) out.push(gradient.colour[t.cr], gradient.colour[t.cg], gradient.colour[t.cb], gradient.colour[t.ca]);
            }
        }
        for (let i = 0; i < trails.length; i++) world.age.call(holder, i, numberFrom(random, 0, 0.1));
    }
    for (const trail of trails) out.push(...trail[t.data]);
    out.push(random());
    return out;
}

function compareTrails(t, plant, cases) {
    const built = plant === undefined ? t.make : trailCode(plant).make;
    for (let seed = 1; seed <= cases; seed++) {
        const runs = [false, true].map((fast) => trailCase(t, trailWorld(t, seed, fast, built)));
        const difference = sameNumbers(runs[0], runs[1], `case ${seed}`);
        if (difference !== null) return difference;
    }
    return null;
}

test('faster effect tails give exactly the numbers of the game\'s own code', { skip }, () => {
    const t = trailCode();
    assert.equal(compareTrails(t, undefined, 3000), null);
});

test('the effect tails comparison catches a planted mistake', { skip }, () => {
    const t = trailCode();
    // the fade near the trail's end a little off
    assert.notEqual(compareTrails(t, (text) => text.replace('kaspAl=kaspC>.95?1+(.95-kaspC)/(1-.95)', 'kaspAl=kaspC>.95?1+(.95-kaspC)/(1-.951)'), 3000), null);
    // the plain gradient's reused colour: red times the trail's red instead of the age's
    assert.notEqual(compareTrails(t, (text) => text.replace('kaspX[kaspO+7]=kaspR1*kaspR2', 'kaspX[kaspO+7]=kaspR1*kaspR1'), 3000), null);
    // the reuse also for an age gradient that can hand back the trail's own gradient (the first version's condition)
    assert.notEqual(compareTrails(t, (text) => text.replace(/&&\(kaspLG instanceof [\w$]+\|\|kaspLG instanceof [\w$]+\)/, ''), 3000), null);
    // one corner not aged
    assert.notEqual(compareTrails(t, (text) => text.replace('kaspX[kaspO+42]=kaspX[kaspO+42]-kaspT', 'kaspX[kaspO+42]=kaspX[kaspO+42]'), 3000), null);
});

// ---- scene update ----

// The scene walk of the patched file, ready to run: the game's walk (with our switch at its start), ours, the matrix product and
// the matrix maker, the object's own matrix method, and the names needed to make scene objects.
function sceneCode(plant = (text) => text) {
    const fastAt = onlyAt(code, 'function kaspSceneWalk(');
    const fast = plant(code.slice(fastAt, closeOf(code, code.indexOf('{', fastAt))));
    const head = [...code.matchAll(new RegExp(String.raw`function (${NAME})\((${NAME})\)\{if\(window\.__kaspSceneFast\)return kaspSceneWalk\(\2\);`, 'g'))];
    assert.equal(head.length, 1, "the game's walk, once");
    const [{ index: gameAt, 1: gameName }] = head;
    const game = code.slice(gameAt, closeOf(code, code.indexOf('{', gameAt)));
    const [seen] = names(fast, String.raw`if\(!kaspT\.(${NAME})\(\)\)return;`, 'the seen check');
    const [parent] = names(fast, String.raw`kaspN=kaspT\.(${NAME}),`, 'the parent');
    const [local, world] = names(fast, String.raw`kaspT\.(${NAME})\(kaspT\.(${NAME})\)`, 'the own matrix and the world matrix');
    const [rot, scale, pos] = names(fast, String.raw`kaspR=kaspT\.(${NAME}),kaspS=kaspT\.(${NAME}),kaspP=kaspT\.(${NAME})`, 'the turn, size and place');
    const [cx, cy, cz] = names(fast, String.raw`Object\.is\(kaspD\[0\],kaspR\.(${NAME})\)&&Object\.is\(kaspD\[1\],kaspR\.(${NAME})\)&&Object\.is\(kaspD\[2\],kaspR\.(${NAME})\)`, 'the three axes');
    const [single, spare] = names(fast, String.raw`kaspLocal=(${NAME})\(\)\.(${NAME})\.slice\(\)`, 'the spare matrix');
    const [product] = names(fast, String.raw`(${NAME})\(kaspN\.${NAME},kaspL,kaspT\.${NAME}\)`, 'the matrix product');
    const [kids, size] = names(fast, String.raw`kaspC=kaspT\.(${NAME}),kaspI=0,kaspE=kaspC\.(${NAME})\(\)`, 'the children');
    const [get] = names(fast, String.raw`kaspC\.(${NAME})\(kaspI\)`, 'a child');
    const [unit] = names(game, String.raw`return (${NAME});`, "the game's nothing");
    const productText = functionNamed(product, fastAt);
    const [maker] = names(code.slice(nearest(String.raw`\.${spare.replace(/\$/g, '\\$')}=${NAME}\(\)`, fastAt).index), String.raw`^\.${spare.replace(/\$/g, '\\$')}=(${NAME})\(\)`, 'the matrix maker');
    const makerText = functionNamed(maker, fastAt);
    const localFn = methodAfter(code, `.${local}=`);
    noClash({ scope: ['window', unit, single, 'kaspSpare'], functions: [product, maker, gameName, 'kaspSceneWalk'] });
    const make = new Function(
        'window',
        `var ${unit}={};${makerText}${productText}var kaspSpare={${JSON.stringify(spare)}:${maker}()};function ${single}(){return kaspSpare}` +
            `${game}${fast}return {walk:${gameName},matrix:${maker},local:${localFn}};`,
    );
    return { make, seen, parent, local, world, rot, scale, pos, cx, cy, cz, kids, size, get };
}

// One random scene, run for some frames in one world; gives back every world matrix after every frame.
function sceneCase(s, seed, fast, made = s.make) {
    const random = randomFrom(seed);
    const window = { __kaspSceneFast: fast };
    const { walk, matrix, local } = made(window);
    const vector = () => ({ [s.cx]: numberFrom(random, -4, 4), [s.cy]: numberFrom(random, -4, 4), [s.cz]: numberFrom(random, -4, 4) });
    const list = () => {
        const items = [];
        return { items, [s.size]: () => items.length, [s.get]: (i) => items[i] };
    };
    const objects = [];
    for (let n = 2 + Math.floor(random() * 14); n > 0; n--) {
        const object = {
            [s.rot]: vector(), [s.scale]: vector(), [s.pos]: vector(), [s.world]: matrix(), [s.parent]: null, [s.kids]: list(),
            [s.local]: local, kaspIn: null, kaspLocal: null, visible: random() < 0.9,
        };
        object[s.seen] = function () {
            return this.visible;
        };
        objects.push(object);
    }
    // a tree: each object under one made before it, or at the top
    const attach = (child, parent) => {
        if (child[s.parent] !== null) {
            const items = child[s.parent][s.kids].items;
            items.splice(items.indexOf(child), 1);
        }
        child[s.parent] = parent;
        if (parent !== null) parent[s.kids].items.push(child);
    };
    for (let i = 1; i < objects.length; i++) if (random() < 0.8) attach(objects[i], objects[Math.floor(random() * i)]);
    const roots = () => objects.filter((o) => o[s.parent] === null);
    const out = [];
    for (let frame = 0; frame < 8; frame++) {
        for (const object of objects) {
            const roll = random();
            // most objects stay still; some turn, grow or move a little, or by the same value again
            if (roll < 0.08) object[s.rot][[s.cx, s.cy, s.cz][Math.floor(random() * 3)]] = numberFrom(random, -4, 4);
            else if (roll < 0.12) object[s.scale][[s.cx, s.cy, s.cz][Math.floor(random() * 3)]] = numberFrom(random, -4, 4);
            else if (roll < 0.16) object[s.pos][[s.cx, s.cy, s.cz][Math.floor(random() * 3)]] = numberFrom(random, -4, 4);
            else if (roll < 0.17) object[s.rot] = vector();
            else if (roll < 0.18) object.visible = !object.visible;
            // something else of the game's writes a world matrix
            else if (roll < 0.2) object[s.world].fill(numberFrom(random, -9, 9));
        }
        // now and then an object goes under another one (never under itself or its own child)
        if (random() < 0.3) {
            const child = objects[1 + Math.floor(random() * (objects.length - 1))];
            const parent = objects[Math.floor(random() * objects.indexOf(child))];
            attach(child, random() < 0.2 ? null : parent);
        }
        for (const root of roots()) walk(root);
        for (const object of objects) out.push(...object[s.world]);
    }
    return out;
}

function compareScenes(s, plant, cases) {
    const made = plant === undefined ? s.make : sceneCode(plant).make;
    for (let seed = 1; seed <= cases; seed++) {
        const difference = sameNumbers(sceneCase(s, seed, false, made), sceneCase(s, seed, true, made), `case ${seed}`);
        if (difference !== null) return difference;
    }
    return null;
}

test("the faster scene update gives exactly the world matrices of the game's own walk", { skip }, () => {
    const s = sceneCode();
    assert.equal(compareScenes(s, undefined, 3000), null);
});

test('the scene update comparison catches a planted mistake', { skip }, () => {
    const s = sceneCode();
    // the last of the nine numbers no longer checked: a change of the place's last axis keeps an old matrix
    assert.notEqual(compareScenes(s, (text) => text.replace(/&&Object\.is\(kaspD\[8\],[^)]*\)/, ''), 3000), null);
});

// ---- shot marks ----

const CALL = /(?<![.\w$])([A-Za-z_$][\w$]*)\(/g;
const KEYWORDS = new Set(['function', 'if', 'for', 'while', 'return', 'switch', 'catch', 'typeof', 'new', 'void', 'do', 'throw', 'in', 'of', 'var']);
// the names a piece of code calls as plain functions (a module's own, or its imports)
const freeCalls = (text) => [...new Set([...text.matchAll(CALL)].map((m) => m[1]).filter((n) => !KEYWORDS.has(n)))];
const escaped = (name) => name.replace(/\$/g, '\\$');

// The decal pass of the patched file, ready to run: the pass's loop (with our switch in it), our helpers, the game's mesh surface
// item draw, decal material draw and setup, renderer draw, vertex array binding, uniform setters and matrix functions, and the
// raw-context wrapper's methods they call. What the game takes from elsewhere (texture units, fog, its "nothing" value) has
// stand-ins: both paths call them with the same values.
function decalCode(plant = (text) => text) {
    const helpersAt = onlyAt(code, 'var kaspDecalTwins=');
    const decalsAt = onlyAt(code, 'function kaspDecals(');
    const helpers = plant(code.slice(helpersAt, closeOf(code, code.indexOf('{', decalsAt))));
    const read = (pattern, what) => names(helpers, pattern, what);
    const near = helpersAt;

    const [vl] = read(String.raw`function kaspDecalVao\(kaspR,kaspS,kaspG\)\{(${NAME})\(kaspR,kaspS\)`, 'the vertex array binding');
    const [material, surface, gl, raw, tmp] = read(String.raw`kaspM=kaspX\.(${NAME}),kaspS=kaspX\.(${NAME}),kaspE=kaspR\.(${NAME}),kaspG=kaspE\.(${NAME}),kaspU=kaspR\.(${NAME})`, 'the run');
    const [use, half, aspect] = read(String.raw`kaspR\.(${NAME})\(kaspT\);var kaspQ=2\*kaspN\.(${NAME}),kaspZ=kaspN\.(${NAME})\(\)`, 'the camera');
    const [fovSetter, fov] = read(String.raw`(${NAME})\(kaspT\.(${NAME}),kaspE,kaspZ,kaspQ\)`, 'the fov');
    const [texAt, unitMain, main, texture, sampler] = read(String.raw`kaspR\.(${NAME})\((${NAME})\(\),kaspT\.(${NAME}),kaspM\.(${NAME}),kaspM\.(${NAME})\)`, 'the main texture');
    const [texRt, depth, unitDepth] = read(String.raw`kaspR\.(${NAME})\(kaspT\.(${NAME}),(${NAME})\(\)\)`, 'the depth texture');
    const [cfg, fog, fogHolder, setFog, fogColor, fogParams] = read(String.raw`kaspT\.(${NAME})\.(${NAME})&&(${NAME})\.(${NAME})\(kaspR,kaspT\.(${NAME}),kaspT\.(${NAME})\)`, 'the fog');
    const [shadow, shadowM, setM, i3s, u38] = read(String.raw`kaspT\.${NAME}\.(${NAME})&&kaspT\.(${NAME})\.(${NAME})\(kaspE,kaspR\.(${NAME})\(\)\.(${NAME})\(\)\)`, 'the shadow');
    const [light, dyn, unitDyn] = read(String.raw`kaspT\.${NAME}\.(${NAME})&&kaspR\.${NAME}\(kaspT\.(${NAME}),(${NAME})\(\)\)`, 'the light');
    const [mesh] = read(String.raw`kaspO=kaspL\.${NAME}\(kaspB\)\.(${NAME})`, 'the mesh');
    const [wf, viewProj, world] = read(String.raw`(${NAME})\(kaspN\.(${NAME}),kaspO\.(${NAME}),kaspU\),kaspDecalData\.set\(kaspU,kaspA\)`, 'the screen matrix');
    const [view, bf] = read(String.raw`${NAME}\(kaspN\.(${NAME}),kaspO\.${NAME},kaspU\),(${NAME})\(kaspU,kaspU\)`, 'the box matrix');
    const [fade] = read(String.raw`kaspDecalData\[kaspA\+32\|0\]=kaspO\.(${NAME})\(\)`, 'the fade');
    const [mode, count, draws, tris, imul, twoSided, cullOff, bindVao, cE, noVao, cullOn] = read(
        String.raw`var kaspW=kaspX\.(${NAME}),kaspY=kaspS\.(${NAME})\(\);kaspR\.(${NAME})=kaspR\.\3\+1\|0,4===kaspW&&\(kaspR\.(${NAME})=kaspR\.\4\+(${NAME})\(kaspY/3\|0,kaspK\)\|0\),` +
            String.raw`kaspM\.(${NAME})&&kaspE\.(${NAME})\(2884\),kaspG\.drawElementsInstanced\(kaspW,kaspY,5123,0,kaspK\),kaspE\.(${NAME})\((${NAME})\(\)\.(${NAME})\),kaspM\.\6&&kaspE\.(${NAME})\(2884\)`,
        'the instanced draw',
    );
    const [draw, itemClass, materialClass, meshClass] = read(String.raw`kaspX\.(${NAME})===(${NAME})\.prototype\.\1&&null!=kaspM&&Object\.getPrototypeOf\(kaspM\)===(${NAME})\.prototype&&kaspX\.${NAME} instanceof (${NAME})`, 'a mark');
    const [holder, prog] = read(String.raw`kaspP=kaspM\.(${NAME})\.(${NAME})\(\)`, 'the program');
    const [size] = read(String.raw`kaspE=kaspL\.(${NAME})\(\)`, 'the list size');
    const [get] = read(String.raw`kaspX=kaspL\.(${NAME})\(kaspI\)`, 'a list item');
    const [vsrc, fsrc] = read(String.raw`kaspV=kaspP\.(${NAME})\(\),kaspF=kaspP\.(${NAME})\(\)`, 'the shader texts');
    const [makeProgram] = read(String.raw`kaspT=kaspP\.${NAME}\.(${NAME})\(\);`, 'the program maker');
    const [list, iter, has, next] = read(String.raw`kaspI=kaspT\.(${NAME})\.(${NAME})\(\);kaspI\.(${NAME})\(\);\)\{var kaspH=kaspI\.(${NAME})\(\)`, 'the uniform list');
    const [mvp, vtm, alpha] = read(String.raw`kaspH!==kaspT\.(${NAME})&&kaspH!==kaspT\.(${NAME})&&kaspH!==kaspT\.(${NAME})`, 'the three numbers of a mark');

    // the game's side: the pass's loop, the item's draw, the material's draw and setup, the renderer's draw, the binding
    const switchAt = onlyAt(code, 'if(window.__kaspDecalsFast&&kaspDecals(');
    const loopStart = code.lastIndexOf(';var ', switchAt) + 1;
    const loopEnd = code.indexOf(';', code.indexOf('}while(', switchAt)) + 1;
    const loop = code.slice(loopStart, loopEnd);
    const [lists, passGetter, ordinal] = names(loop, String.raw`^var ${NAME}=this\.(${NAME})\[(${NAME})\(\)\.(${NAME})\]`, 'the pass list');
    const [camera] = names(loop, String.raw`kaspDecals\(this,${NAME},(${NAME})\)`, 'the camera');
    const ms = names(code.slice(nearest(String.raw`${NAME}\(${escaped(itemClass)}\)\.${escaped(draw)}=function\(`, near).index), String.raw`^(${NAME})\(`, "the game's class helper")[0];
    const method = (cls, name) => {
        const found = nearest(String.raw`${escaped(ms)}\(${escaped(cls)}\)\.${escaped(name)}=function\(`, near);
        const start = code.indexOf('function(', found.index);
        return code.slice(start, closeOf(code, code.indexOf('{', start)));
    };
    const itemDraw = method(itemClass, draw);
    const [v42, drawGeom] = names(itemDraw, String.raw`this\.${escaped(material)}\.(${NAME})\(.*?,${NAME}\.(${NAME})\(this\.${escaped(surface)},this\.${escaped(mode)}\)`, 'the item draw');
    const v42Fn = method(materialClass, v42);
    const [setup] = names(v42Fn, String.raw`return this\.(${NAME})\(`, 'the setup');
    const setupFn = method(materialClass, setup);
    const rendererClass = names(code.slice(nearest(String.raw`${escaped(ms)}\(${NAME}\)\.${escaped(drawGeom)}=function\(`, near).index), String.raw`^${escaped(ms)}\((${NAME})\)`, 'the renderer')[0];
    const drawGeomFn = method(rendererClass, drawGeom);
    const [nothingArg] = names(drawGeomFn, String.raw`===(${NAME})\?`, "the game's missing-value marker");
    const [unit] = names(drawGeomFn, String.raw`${NAME}=(${NAME})\):`, "the game's nothing");
    const [rawDraw] = names(drawGeomFn, String.raw`\(this\.(${NAME})\(`, 'the raw draw');
    const rawDrawFn = method(rendererClass, rawDraw);
    const [drawEl] = names(rawDrawFn, String.raw`this\.${escaped(gl)}\.(${NAME})\(`, 'the wrapper draw');
    const hc = names(code.slice(nearest(String.raw`${escaped(ms)}\(${NAME}\)\.${escaped(drawEl)}=function\(t,n,i,r\)\{return this\.${escaped(raw)}\.drawElements`, near).index), String.raw`^${escaped(ms)}\((${NAME})\)`, 'the context wrapper')[0];
    const vlFn = functionNamed(vl, near);
    const surfaceFields = [
        names(vlFn, String.raw`for\(var ${NAME}=${NAME}\.(${NAME}),`, "the surface's buffers")[0],
        names(vlFn, String.raw`\(${NAME}\.(${NAME}),${escaped(cE)}\(\)\.${escaped(noVao)}\)`, "the surface's vertex array")[0],
    ];
    const setterNames = freeCalls(setupFn).filter((n) => ![unitMain, unitDepth, unitDyn, wf, bf].includes(n));
    const setters = setterNames.map((n) => functionNamed(n, near));
    const hcMethods = new Set([bindVao, cullOff, cullOn, drawEl]);
    for (const setter of setters) for (const m of setter.matchAll(new RegExp(String.raw`${NAME}\.(${NAME})\(${NAME}\.(${NAME})\(\)`, 'g'))) hcMethods.add(m[1]);
    const [locate] = names(setters[0], String.raw`${NAME}\.${NAME}\(${NAME}\.(${NAME})\(\)`, 'the uniform location');
    // ff's calls: the per-buffer binding (extracted), then stand-ins (an equality check, the error makers, the no-array marker)
    const vlCalls = freeCalls(vlFn).filter((n) => n !== vl);
    const bindBuffers = functionNamed(vlCalls[0], near);
    // its buffers are up to date when their version is the renderer's frame (so nothing is uploaded here)
    const [frameField, versionMethod] = names(bindBuffers, String.raw`^function ${NAME}\(${NAME},${NAME}\)\{${NAME}\.(${NAME})!==${NAME}\.(${NAME})\(\)&&`, 'the buffer version');
    const standIns = vlCalls.slice(1).filter((n) => n !== cE);
    const wrapper = [...hcMethods].map((n) => `kaspHc[${JSON.stringify(n)}]=${method(hc, n)};`).join('');
    const [vaoField] = names(method(hc, bindVao), String.raw`bindVertexArray\(t\.(${NAME})\)`, "the vertex array's raw array");
    const [locField] = names(method(hc, [...hcMethods].find((n) => ![bindVao, cullOff, cullOn, drawEl].includes(n))), String.raw`\(t\.(${NAME})`, "the uniform's raw location");

    const scope = ['window', itemClass, materialClass, meshClass, unitMain, unitDepth, unitDyn, fogHolder, imul, cE, passGetter, nothingArg, unit, ...standIns];
    noClash({ scope, functions: [vl, wf, bf, vlCalls[0], ...setterNames, 'kaspHc', 'kaspRenderer', 'kaspPass'] });
    const make = new Function(
        ...scope,
        `${functionNamed(wf, near)}${functionNamed(bf, near)}${setters.join('')}${vlFn}${bindBuffers}${helpers}` +
            `${itemClass}.prototype[${JSON.stringify(draw)}]=${itemDraw};${materialClass}.prototype[${JSON.stringify(v42)}]=${v42Fn};` +
            `${materialClass}.prototype[${JSON.stringify(setup)}]=${setupFn};var kaspHc={};${wrapper}` +
            `var kaspRenderer={${JSON.stringify(drawGeom)}:${drawGeomFn},${JSON.stringify(rawDraw)}:${rawDrawFn}};` +
            `function kaspPass(${camera}){${loop}}return {hc:kaspHc,renderer:kaspRenderer,pass:kaspPass};`,
    );
    return {
        make, standIns, material, surface, gl, raw, tmp, use, half, aspect, fov, texAt, main, texture, sampler, texRt, depth, cfg, fog, setFog,
        fogColor, fogParams, shadow, shadowM, setM, i3s, u38, light, dyn, mesh, viewProj, view, world, fade, mode, count, draws, tris,
        twoSided, cE, noVao, holder, prog, size, get, vsrc, fsrc, makeProgram, surfaceFields, frameField, versionMethod,
        list, iter, has, next, mvp, vtm, alpha, lists, ordinal, locate, vaoField, locField, draw,
    };
}

// The graphics side as far as the decal pass uses it: vertex arrays with their first attribute and index buffer, buffers with
// what was sent to them, the bound program's uniforms and textures, face culling, and every draw written down as one entry per
// mark drawn: the program, the draw's settings, the box's attribute and index buffer, the shared uniforms and textures, and the
// mark's own three numbers (from the uniforms for a plain draw, from the instance buffer for an instanced one).
function graphicsSide() {
    let made = 0;
    const id = (thing) => (thing.id ??= ++made);
    const state = { vao: null, arrayBuffer: null, program: null, cull: true, slowReads: 0, instancedDraws: 0 };
    const vaoOf = () => state.vao ?? (state.defaultVao ??= { attribs: {}, element: null });
    const drawn = [];
    const uniformsOf = (program) => (program.uniforms ??= {});
    const shared = (program) => {
        const u = uniformsOf(program);
        return ['fovScale', 'mainTexture', 'depthAndNormalTexture', 'dynamicLightTexture', 'fog', 'shadow'].map((name) => JSON.stringify(u[name] ?? null));
    };
    const box = () => {
        const a = vaoOf().attribs[0] ?? {};
        return [a.buffer === undefined ? 0 : id(a.buffer), a.size, a.type, a.normalized, a.stride, a.offset, a.enabled, vaoOf().element === null ? 0 : id(vaoOf().element)];
    };
    const record = (mode, count, type, offset, mark) => {
        const program = state.program;
        drawn.push([id(program.twinOf ?? program), mode, count, type, offset, state.cull, ...box(), ...shared(program), ...mark]);
    };
    const raw = {
        getParameter(name) {
            if (name === 34229) return state.vao;
            if (name === 34964) return state.arrayBuffer;
            if (name === 34965) return vaoOf().element;
            throw new Error(`getParameter ${name}`);
        },
        getVertexAttrib(index, name) {
            state.slowReads++;
            const a = vaoOf().attribs[index] ?? {};
            return { 34975: a.buffer ?? null, 34338: a.enabled ?? false, 35069: false, 35070: a.divisor ?? 0, 34339: a.size, 34341: a.type, 34922: a.normalized, 34340: a.stride }[name];
        },
        getVertexAttribOffset(index) {
            state.slowReads++;
            return vaoOf().attribs[index]?.offset ?? 0;
        },
        isContextLost: () => false,
        createVertexArray: () => ({ attribs: {}, element: null }),
        createBuffer: () => ({ data: null }),
        deleteVertexArray() {},
        deleteBuffer() {},
        bindVertexArray(vao) {
            state.vao = vao;
        },
        bindBuffer(target, buffer) {
            if (target === 34962) state.arrayBuffer = buffer;
            else vaoOf().element = buffer;
        },
        enableVertexAttribArray(index) {
            (vaoOf().attribs[index] ??= {}).enabled = true;
        },
        vertexAttribPointer(index, size, type, normalized, stride, offset) {
            Object.assign((vaoOf().attribs[index] ??= {}), { buffer: state.arrayBuffer, size, type, normalized, stride, offset });
        },
        vertexAttribDivisor(index, divisor) {
            (vaoOf().attribs[index] ??= {}).divisor = divisor;
        },
        bufferData(target, data) {
            state.arrayBuffer.data = new Float32Array(data);
        },
        enable(what) {
            if (what === 2884) state.cull = true;
        },
        disable(what) {
            if (what === 2884) state.cull = false;
        },
        uniformMatrix4fv(location, transpose, data) {
            uniformsOf(state.program)[location.name] = [...data];
        },
        uniform2f(location, a, b) {
            uniformsOf(state.program)[location.name] = [a, b];
        },
        uniform1f(location, a) {
            uniformsOf(state.program)[location.name] = [Math.fround(a)];
        },
        drawElements(mode, count, type, offset) {
            const u = uniformsOf(state.program);
            record(mode, count, type, offset, [...u.mvp, ...u.viewToModelMatrix, ...u.alpha]);
        },
        drawElementsInstanced(mode, count, type, offset, instances) {
            state.instancedDraws++;
            // each copy's numbers, read through the attributes as the graphics card reads them
            const attribs = vaoOf().attribs;
            for (let k = 0; k < instances; k++) {
                const mark = [];
                for (let index = 1; index <= 9; index++) {
                    const a = attribs[index];
                    assert.equal(a.divisor, 1, `attribute ${index} is read per copy`);
                    const at = (a.stride * k + a.offset) / 4;
                    mark.push(...a.buffer.data.subarray(at, at + a.size));
                }
                record(mode, count, type, offset, mark);
            }
        },
    };
    return { raw, state, drawn, id };
}

// One random decal list, drawn for two frames in one world.
function decalCase(d, seed, fast, made = d.make) {
    const random = randomFrom(seed);
    const graphics = graphicsSide();
    const { raw, state } = graphics;
    const window = { __kaspDecalsFast: fast };
    function Item(m, s, mat, mode) {
        this[d.mesh] = m;
        this[d.surface] = s;
        this[d.material] = mat;
        this[d.mode] = mode;
    }
    function Material(tex, samp, hold, two) {
        this[d.texture] = tex;
        this[d.sampler] = samp;
        this[d.holder] = hold;
        this[d.twoSided] = two;
    }
    function Mesh() {}
    const location = (name) => ({ [d.locate]: () => ({ [d.locField]: { name } }) });
    const NAMES = { mvp: 'mvp', vtm: 'viewToModelMatrix', depth: 'depthAndNormalTexture', main: 'mainTexture', fov: 'fovScale', alpha: 'alpha', dyn: 'dynamicLightTexture', fogColor: 'fogColor', fogParams: 'fogParams' };
    const program = (config, twinOf) => {
        const p = { twinOf };
        for (const [role, name] of Object.entries(NAMES)) p[d[role]] = location(name);
        p[d.cfg] = config;
        p[d.shadowM] = { [d.setM]: (_gl, m) => (uniformsOf(p).shadow = [m]) };
        p[d.vsrc] = () => '#version 300 es\n\t\tlayout(location=0) in vec3 position;\n\t\tuniform mat4 mvp;\n\t\tvoid main() {\n\t\t\tgl_Position = mvp * vec4(position, 1.0);\n\t\t}';
        p[d.fsrc] = () => '#version 300 es\n\t\tuniform mat4 viewToModelMatrix;\n\t\tuniform float alpha;\n\t\tvoid main() {}';
        const items = Object.keys(NAMES).map((role) => p[d[role]]);
        p[d.list] = { [d.iter]: () => { let n = 0; return { [d.has]: () => n < items.length, [d.next]: () => items[n++] }; } };
        return p;
    };
    const uniformsOf = (p) => (p.uniforms ??= {});
    const programs = [0, 1].map(() => {
        const config = { [d.fog]: random() < 0.5, [d.shadow]: random() < 0.5, [d.light]: random() < 0.5 };
        const p = program(config);
        config[d.makeProgram] = () => program(config, p);
        return p;
    });
    const textures = [{ name: 'tex A' }, { name: 'tex B' }];
    const samplers = [{ name: 'sampler A' }, { name: 'sampler B' }];
    const materials = [];
    for (let i = 0; i < 6; i++) {
        const p = programs[Math.floor(random() * 2)];
        materials.push(new Material(textures[Math.floor(random() * 2)], samplers[Math.floor(random() * 2)], { [d.prog]: () => p }, random() < 0.3));
    }
    // a material of another class (drawn one by one by its own code)
    function OtherMaterial() {}
    OtherMaterial.prototype = Object.create(Material.prototype);
    const surfaces = [0, 1].map((k) => {
        const position = { data: null };
        const element = { data: null };
        const vao = { attribs: { 0: { buffer: position, size: 3, type: 5126, normalized: false, stride: 12 + 4 * k, offset: 4 * k, enabled: true, divisor: 0 } }, element };
        return { surface: { [d.count]: () => 36 + 6 * k }, vao };
    });
    const items = [];
    for (let n = Math.floor(random() * 40); n > 0; n--) {
        const roll = random();
        const mesh = new Mesh();
        mesh[d.world] = Float32Array.from({ length: 16 }, () => numberFrom(random, -5, 5));
        const fadeValue = numberFrom(random, 0, 1);
        mesh[d.fade] = () => fadeValue;
        const s = surfaces[random() < 0.8 ? 0 : 1];
        if (roll < 0.05) items.push({ [d.draw]: () => graphics.drawn.push(['another item']) });
        else if (roll < 0.1) {
            const other = Object.assign(Object.create(OtherMaterial.prototype), materials[0]);
            items.push(new Item(mesh, s.surface, other, 4));
        } else {
            // marks of the same kind next to each other are common: the last material again, most of the time
            const mat = items.length > 0 && random() < 0.7 && items.at(-1)[d.material] instanceof Material ? items.at(-1)[d.material] : materials[Math.floor(random() * materials.length)];
            items.push(new Item(mesh, s.surface, mat, random() < 0.9 ? 4 : 5));
        }
    }
    const built = made(window, Item, Material, Mesh, () => 'unit main', () => 'unit depth', () => 'unit light',
        { [d.setFog]: (_r, c, p) => (uniformsOf(state.program).fog = [c[d.locate]()[d.locField].name, p[d.locate]()[d.locField].name]) },
        // the game's "no vertex array" (its raw array: none, the default one)
        Math.imul, () => ({ [d.noVao]: { [d.vaoField]: null } }), () => ({ [d.ordinal]: 0 }), undefined, {}, ...d.standIns.map(() => (a, b) => a === b));
    // the game's surfaces: their buffers (none to upload here) and their vertex array, bound by its raw array
    const [buffersField, vaoField] = d.surfaceFields;
    for (const s of surfaces) Object.assign(s.surface, { [buffersField]: [], [vaoField]: { [d.vaoField]: s.vao }, [d.versionMethod]: () => 1 });
    const hc = Object.assign(Object.create(built.hc), { [d.raw]: raw });
    const textureName = (u) => u[d.locate]()[d.locField].name;
    const renderer = Object.assign(Object.create(built.renderer), {
        [d.gl]: hc, [d.tmp]: new Float32Array(16), [d.draws]: 0, [d.frameField]: 1, [d.tris]: 0, [d.lists]: [{ [d.size]: () => items.length, [d.get]: (i) => items[i] }],
        [d.use]: (p) => (state.program = p),
        [d.texAt]: (unitName, u, tex, samp) => (uniformsOf(state.program)[textureName(u)] = [unitName, tex.name, samp.name]),
        [d.texRt]: (u, unitName) => (uniformsOf(state.program)[textureName(u)] = [unitName]),
        [d.i3s]: () => ({ [d.u38]: () => 'shadow matrix' }),
    });
    const camera = {
        [d.viewProj]: Float32Array.from({ length: 16 }, () => numberFrom(random, -2, 2)),
        [d.view]: Float32Array.from({ length: 16 }, () => numberFrom(random, -2, 2)),
        [d.half]: numberFrom(random, 0.1, 1),
        [d.aspect]: () => 1.7,
    };
    const frames = [];
    for (let frame = 0; frame < 2; frame++) {
        state.slowReads = 0;
        built.pass.call(renderer, camera);
        frames.push({ slowReads: state.slowReads });
    }
    graphics.drawn.push([renderer[d.tris]]);
    return { drawn: graphics.drawn, frames, instancedDraws: state.instancedDraws };
}

function sameDraws(a, b, what) {
    if (a.length !== b.length) return `${what}: ${a.length} marks drawn against ${b.length}`;
    for (let i = 0; i < a.length; i++) {
        if (a[i].length !== b[i].length) return `${what}, draw ${i}: not the same shape`;
        for (let j = 0; j < a[i].length; j++) if (!Object.is(a[i][j], b[i][j])) return `${what}, draw ${i}, value ${j}: ${a[i][j]} against ${b[i][j]}`;
    }
    return null;
}

function compareDecals(d, plant, cases) {
    const made = plant === undefined ? d.make : decalCode(plant).make;
    let instancedDraws = 0;
    for (let seed = 1; seed <= cases; seed++) {
        const game = decalCase(d, seed, false, made);
        const ours = decalCase(d, seed, true, made);
        const difference = sameDraws(game.drawn, ours.drawn, `case ${seed}`);
        if (difference !== null) return { difference, instancedDraws };
        assert.equal(game.instancedDraws, 0);
        // the copy's vertex arrays are made on the first frame; the next frames ask the graphics process nothing
        assert.equal(ours.frames[1].slowReads, 0, `case ${seed}: the second frame waited for the graphics process`);
        instancedDraws += ours.instancedDraws;
    }
    return { difference: null, instancedDraws };
}

test("shot marks in one go draw exactly the marks of the game's own draws", { skip }, () => {
    const d = decalCode();
    const { difference, instancedDraws } = compareDecals(d, undefined, 2000);
    assert.equal(difference, null);
    assert.ok(instancedDraws > 1000, `runs of marks were drawn in one go (${instancedDraws} draws)`);
});

test('the shot marks comparison catches a planted mistake', { skip }, () => {
    const d = decalCode();
    // the box matrices written one place too early
    assert.notEqual(compareDecals(d, (text) => text.replace('kaspDecalData.set(kaspU,kaspA+16|0)', 'kaspDecalData.set(kaspU,kaspA+15|0)'), 2000).difference, null);
    // marks with different textures taken as one kind
    assert.notEqual(compareDecals(d, (text) => text.replace(/kaspQ\.[\w$]+===kaspM\.[\w$]+&&/, ''), 2000).difference, null);
});

test('the shot marks comparison catches a graphics process wait on every frame', { skip }, () => {
    const d = decalCode();
    // the copy's vertex array made again on every frame, as in the first live check
    assert.throws(() => compareDecals(d, (text) => text.replace('if(void 0!==kaspO&&kaspO.g===kaspG&&kaspO.y===kaspY)return', 'if(!1)return'), 50), /second frame waited/);
});
