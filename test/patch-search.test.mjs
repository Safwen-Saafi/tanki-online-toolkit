// The injector's searches through the game's code (src/patch_search.ts, build-plan 39): allOf reads a leading name backwards and
// findShape looks only around a shape's rarest plain text; both must give exactly what a plain search through the whole text
// gives. The source file is bundled here with esbuild (nothing written) and run in Node, on made-up text (the saved game file
// tests, which use them on the real game, are skipped where no game file is saved).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let search;

before(async () => {
    const built = await build({ entryPoints: [path.join(ROOT, 'src/patch_search.ts')], bundle: true, format: 'esm', write: false });
    search = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
});

// each match as what a hook reads from it: its place, its text, its kept parts and its named parts
const plain = (matches) => matches.map((m) => ({ at: m.index, text: m[0], kept: [...m].slice(1), named: m.groups }));

const CODE =
    'var ab=function(t){x.foo$1=function(t){return Kc(ab)}};q.bar(1,2,3),new E$(0,0,80),x.n23(0,0,75),Zz(9,8,7);' +
    'ab.cd(ab),abc.cd(ab);y.$k=function(t){return Kc($k)};Hm$(Q).walk=function(t){return this.h1+1|0}';

test('allOf gives the same matches as a plain search, for every kind of leading name it reads backwards', () => {
    const patterns = [
        // a kept name, then plain text
        /([\w$]+)\(([\w$]+)\)/g,
        // a name not kept, then a dot
        /[\w$]+\.([\w$]+)=function/g,
        // plain text before the name (a dot is everywhere in the game's file)
        /\.([\w$]+)=function\(t\)/g,
        // look-behinds before the name
        /(?<![\w$.])(?<!new )([\w$]+)\((\d{1,3}),(\d{1,3}),(\d{1,3})\)/g,
        // the name again later
        /([\w$]+)\.cd\(\1\)/g,
        // a name kept by role
        /(?<role>[\w$]+)=function/g,
    ];
    for (const pattern of patterns) {
        assert.ok(search.NAME_LEAD.test(pattern.source), `${pattern} should be read backwards`);
        const expected = plain([...CODE.matchAll(pattern)]);
        assert.ok(expected.length > 0, `${pattern} should match the made-up text`);
        assert.deepEqual(plain(search.allOf(CODE, pattern)), expected, String(pattern));
    }
});

test('allOf leaves a pattern that starts with plain text, or with a name followed by more name, as it is', () => {
    for (const pattern of [/function\(t\)\{return ([\w$]+)/g, /([\w$]+)([\w$])=function/g]) {
        assert.ok(!search.NAME_LEAD.test(pattern.source), String(pattern));
        assert.deepEqual(plain(search.allOf(CODE, pattern)), plain([...CODE.matchAll(pattern)]), String(pattern));
    }
    assert.equal(search.exactlyOne(CODE, /Kc\(([\w$]+)\)/g), null, 'two matches are not one');
    assert.equal(search.exactlyOne(CODE, /([\w$]+)\(Q\)\.walk=/g)?.[1], 'Hm$');
});

const SHAPE = '«cls»(«obj»).walk=function(«t»){return this.«head»+1|0}';
// the whole text searched with the shape's own pattern: the one match, or null
const whole = (code, known) => {
    const found = [...code.matchAll(search.shapePattern(SHAPE, known).pattern)];
    return found.length === 1 ? { at: found[0].index, text: found[0][0], names: { ...found[0].groups } } : null;
};
const shaped = (code, known) => {
    const found = search.findShape(code, SHAPE, known);
    return found === null ? null : { at: found.at, text: found.text, names: { ...found.names } };
};

test('findShape finds a shape around its rarest plain text, as the whole text search does', () => {
    const anchor = search.shapePattern(SHAPE).anchor;
    assert.equal(anchor?.text, ').walk=function(', 'the longest plain text is the anchor');
    const code = 'x'.repeat(500) + ';' + CODE + ';' + 'y'.repeat(500);
    const found = shaped(code);
    assert.deepEqual(found?.names, { cls: 'Hm$', obj: 'Q', t: 't', head: 'h1' });
    assert.deepEqual(found, whole(code));
    // a known name joins the plain text around it
    assert.deepEqual(shaped(code, { cls: 'Hm$' }), whole(code, { cls: 'Hm$' }));
    assert.equal(shaped(code, { cls: 'Other' }), null);
    // a long name right at the start of the match is read whole
    const long = code.replace('Hm$(Q)', `${'L'.repeat(100)}(Q)`);
    assert.deepEqual(shaped(long), whole(long));
    assert.equal(shaped(long)?.names.cls, 'L'.repeat(100));
});

test('findShape: two matches give none, and an anchor found too often falls back to the whole text, with the same answer', () => {
    const twice = CODE + ';' + CODE;
    assert.equal(shaped(twice), null);
    assert.equal(whole(twice), null);
    const crowded = ').walk=function(;'.repeat(search.SHAPE_ANCHOR_HITS + 5) + CODE;
    const found = shaped(crowded);
    assert.ok(found !== null);
    assert.deepEqual(found, whole(crowded));
    assert.equal(shaped('nothing like it here'), null);
});

test('findShape searches a file once for each shape, until it is told to let go or gets another file', () => {
    const first = search.findShape(CODE, SHAPE);
    assert.ok(first !== null && search.findShape(CODE, SHAPE) === first);
    // the names it was given count too, and nothing found is an answer as well
    assert.equal(search.findShape(CODE, SHAPE, { cls: 'other' }), null);
    assert.equal(search.findShape(CODE, SHAPE), first);
    // another file has its own answers
    const moved = search.findShape(`;;${CODE}`, SHAPE);
    assert.deepEqual([moved.at, moved.text], [first.at + 2, first.text]);
    const again = search.findShape(CODE, SHAPE);
    search.forgetShapes();
    assert.notEqual(search.findShape(CODE, SHAPE), again);
    assert.deepEqual(search.findShape(CODE, SHAPE), again);
});

test('onlyPlace gives where a text stands only when it is there once', () => {
    assert.deepEqual(['one two', 'two two', 'none'].map((code) => search.onlyPlace(code, 'two')), [4, null, null]);
    assert.equal(search.onlyPlace('two', 'two'), 0);
});
