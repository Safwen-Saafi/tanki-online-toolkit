// The battle screen's parts as the player wants them (src/hud_parts.ts, build-plan 52a), from the saved choices to what is drawn. A tiny made-up game (hud-game.mjs) runs in the stand-in page, edited by the built injector; the
// saved game files are only searched (skipped with none saved, as on GitHub's machines).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { GAME, NAME, child, inFrom, layout, own, startGame } from './hud-game.mjs';
import { ROOT, openPage } from './page.mjs';

const RADAR = { place: { at: 'right', x: -24, y: 0, size: 70 } };
const KIT = { place: { at: 'right', x: -24, y: 150, size: 150 } };

test("a part hangs on its point of the screen, at every point, interface size and window size: on the game's sides, or on the window's edges", async () => {
    const points = { 'top-left': [0, 0], top: [0.5, 0], 'top-right': [1, 0], left: [0, 0.5], middle: [0.5, 0.5], right: [1, 0.5], 'bottom-left': [0, 1], bottom: [0.5, 1], 'bottom-right': [1, 1] };
    for (const [at, [across, down]] of Object.entries(points)) {
        const place = { at, x: 30, y: -20, size: 60 };
        const { game, screen, where, row, radar } = await startGame({ radar: { place }, gold: { place: { ...place, edge: true } } });
        const [gold] = row('GOLD_BOX');
        for (const [wide, high, size] of [[1920, 1080, 1], [1920, 1080, 1.3], [1280, 720, 0.8], [1920, 953, 0.88], [900, 900, 0.8]]) {
            Object.assign(screen, { c: wide, d: high });
            game.size.now = size;
            for (const [picture, length, from] of [[radar, 150, inFrom(wide, high, across)], [gold, 44, 0]]) {
                const [x, y, w, h] = where(picture);
                assert.deepEqual([w, h], [length * 0.6 * size, length * 0.6 * size].map((n) => Math.round(n * 1000) / 1000), at);
                // from the screen's point to the same point of the part, in interface pixels
                assert.ok(Math.abs(x + w * across - wide * across - from - 30 * size) < 0.01, `${at}, across, ${size}`);
                assert.ok(Math.abs(y + h * down - high * down + 20 * size) < 0.01, `${at}, down, ${size}`);
            }
        }
    }
});

test("what is on a part goes along, at the part's size, and so does what is put on it later", async () => {
    const { game, where, row, radar } = await startGame({ radar: RADAR, repair: KIT });
    assert.deepEqual(where(radar), [1791, 487.5, 105, 105]);
    assert.deepEqual(where(child(radar)), [1791, 487.5, 105, 105]);
    // a tank's mark in the middle of the radar, which goes and comes back
    const mark = game.dot(94, 170, 10, 10, 0, 0);
    const dotOnMark = game.dot(98, 174, 2, 2, 0, 0);
    mark.add(dotOnMark);
    for (let i = 0; i < 3; i++) {
        radar.add(mark);
        assert.equal(mark.par, radar);
        assert.deepEqual(where(mark), [1840, 536.5, 7, 7]);
        assert.deepEqual(where(dotOnMark), [1842.8, 539.3, 1.4, 1.4]);
        radar.drop(mark);
    }
    const [kit] = row('FIRST_AID');
    assert.deepEqual(where(kit), [1830, 657, 66, 66]);
    assert.deepEqual(where(child(kit)), [1845, 745.5, 36, 18]);
});

test('every other picture has no method of ours and stays where the game puts it', async () => {
    const { game, where, row, radar } = await startGame({ radar: RADAR, repair: KIT });
    const [kit, armour, speed] = row('FIRST_AID', 'DOUBLE_ARMOR', 'NITRO');
    assert.deepEqual([own(radar).length, own(kit).length, own(child(kit)).length], [2, 2, 2]);
    assert.deepEqual([own(armour), own(child(armour)), own(speed), own(radar.par)], [[], [], [], []]);
    assert.deepEqual(where(armour), [1606, 978, 44, 44]);
    assert.deepEqual(where(child(armour)), [1616, 1037, 24, 12]);
    assert.deepEqual(where(game.dot(10, 20, 30, 40, 0, 0)), [10, 20, 30, 40]);
});

test("each button of the row is found by the game's name for it, the flag and the ball as the grenade, and an unknown one is left alone", async () => {
    const names = {
        repair: ['FIRST_AID'], armour: ['DOUBLE_ARMOR'], damage: ['DOUBLE_DAMAGE'], speed: ['NITRO'], mine: ['MINE'], gold: ['GOLD_BOX'],
        nuclear: ['NUCLEAR'], grenade: ['GRENADE', 'FLAG', 'BALL'], turret: ['WEAPON_DEVICE'], hull: ['HULL_DEVICE'],
    };
    const all = [...Object.values(names).flat(), 'ULTIMATE'];
    for (const [part, ours] of Object.entries(names)) {
        const { row, hooked } = await startGame({ [part]: KIT });
        assert.deepEqual(hooked, part === 'nuclear' ? ['hud-supplies', 'hud-nuclear'] : ['hud-supplies']);
        assert.deepEqual(row(...all).map((button) => own(button).length), all.map((one) => (ours.includes(one) ? 2 : 0)), part);
    }
});

test('the nuclear charge and the ring round it, two parts of the game, move, grow, fade and go as one', async () => {
    const middle = ([x, y, w, h]) => [x + w / 2, y + h / 2].map((n) => Math.round(n * 100) / 100);
    for (const at of ['top-left', 'top', 'right', 'middle', 'bottom-left']) {
        const { game, screen, where } = await startGame({ nuclear: { place: { at, x: 30, y: -20, size: 150 } } });
        // (the game places both from the bottom left corner)
        const button = game.row([{ kind: { n: 0 }, x: 162, toString: () => 'NUCLEAR' }]).values().next().value;
        Object.assign(button, { ax: 0 });
        const ring = game.ring();
        for (const [wide, high, size] of [[1920, 1080, 1], [1280, 720, 0.8], [2560, 1080, 1.5]]) {
            Object.assign(screen, { c: wide, d: high });
            game.size.now = size;
            assert.deepEqual(middle(where(ring)), middle(where(button)), `${at} ${size}`);
            assert.deepEqual(middle(where(ring.blink)), middle(where(button)), `${at} ${size}, its flash`);
            assert.deepEqual([where(ring)[2], where(ring.blink)[2], where(button)[2]], [24, 60, 44].map((n) => Math.round(n * 1.5 * size * 1000) / 1000));
        }
    }
    const faded = await startGame({ nuclear: { solid: 50 } });
    const ring = faded.game.ring();
    assert.deepEqual([faded.draw(ring).map(([, solid]) => solid), faded.where(ring)], [[0.5, 0.5, 0.5], [172, 988, 24, 24]]);
    const off = await startGame({ nuclear: { off: true } });
    assert.deepEqual([off.draw(off.game.ring()), off.where(off.game.ring())], [[], [-1, -1, 0, 0]]);
    // the ring alone would show the player a charge that is not where he clicks it
    const lost = await openPage({ kasp_hud: layout({ nuclear: { off: true }, repair: KIT }) }, { scripts: 'run' });
    const { hooked } = await lost.giveBundle(NAME, GAME.replace('n.wait(),n.setSeen', 'n.wait(1),n.setSeen'));
    assert.deepEqual(hooked.filter((name) => name.startsWith('hud-')), ['hud-supplies']);
    const [charge, kit] = ['NUCLEAR', 'FIRST_AID'].map((name) => lost.page.game.row([{ kind: { n: 0 }, x: 0, toString: () => name }]).values().next().value);
    assert.deepEqual([own(charge).length, own(kit).length], [0, 2]);
});

test('the emoji button and the overdrive, each made in a place of its own', async () => {
    const place = { at: 'top-left', x: 100, y: 200, size: 50 };
    const { game, hooked, where, draw } = await startGame({ emoji: { place, solid: 40 }, overdrive: { place, solid: 40 } });
    assert.deepEqual(hooked, ['hud-emoji', 'hud-overdrive']);
    const [emoji, drive] = [game.emoji(), game.drive()];
    assert.deepEqual(where(emoji), [100, 200, 22, 22]);
    assert.deepEqual(where(drive), [100, 200, 44, 44]);
    // its key sign, 30 over it
    assert.deepEqual(where(drive.keys.back), [105, 185, 34, 12]);
    for (const one of [emoji, drive]) assert.ok(draw(one).length > 4 && draw(one).every(([, solid]) => solid === 0.4));
    const off = await startGame({ overdrive: { off: true } });
    assert.deepEqual(off.hooked, ['hud-overdrive']);
    assert.deepEqual([off.draw(off.game.drive()), off.where(off.game.drive()), own(off.game.emoji())], [[], [-1, -1, 0, 0], []]);
    // the emoji button's sign box is a picture (src/hud_pictures.ts): the button itself is not touched for its colour
    assert.deepEqual((await startGame({ emoji: { colours: { key: '#ff0000' } } })).hooked, []);
});

// a button of the row, by its kind in the small game
const buttonOf = (game, name, x = 1556, n = { NUCLEAR: 2, FLAG: 3, BALL: 3 }[name] ?? 1) => game.row([{ kind: { n }, x, toString: () => name }]).values().next().value;
const pictures = (button) => [...button.kids.l];
const near = (one, two) => assert.deepEqual(one, two.map((n) => Math.round(n * 1000) / 1000));

test('a key sign or a number that is off is taken off its button, and the rest is the game\'s own', async () => {
    const { game, hooked, where } = await startGame({ mine: { signs: { key: { off: true } } }, grenade: { signs: { key: { off: true }, count: { off: true } } }, nuclear: { signs: { count: { off: true } } }, emoji: { signs: { key: { off: true } } }, overdrive: { signs: { key: { off: true } } } });
    assert.deepEqual(hooked, ['hud-supplies', 'hud-nuclear', 'hud-emoji', 'hud-overdrive']);
    const left = (button, gone) => {
        for (const one of gone) assert.deepEqual([one.par, pictures(button).includes(one)], [null, false]);
        assert.deepEqual([own(button), pictures(button).flatMap(own)], [[], []]);
        // the game still lays them out, on or off
        button.lay(0, new game.Rect());
        return pictures(button).length;
    };
    const mine = buttonOf(game, 'MINE');
    assert.equal(left(mine, [mine.box, mine.letter]), 3);
    assert.deepEqual(where(mine), [1556, 978, 44, 44]);
    const [grenade, flag, nuclear, emoji, drive] = [buttonOf(game, 'GRENADE'), buttonOf(game, 'BALL'), buttonOf(game, 'NUCLEAR'), game.emoji(), game.drive()];
    assert.equal(left(grenade, [grenade.box, grenade.letter, grenade.count]), 2);
    assert.equal(left(flag, [flag.sign, flag.key]), 1);
    assert.equal(left(nuclear, [nuclear.left]), 3);
    assert.equal(left(emoji, [emoji.box, emoji.letter]), 3);
    assert.equal(left(drive, [drive.keys]), 5);
    const gold = buttonOf(game, 'GOLD_BOX');
    assert.equal(left(gold, []), 5);
});

test('a sign grows from the middle of its lower edge with its letter, a number from its upper one, and the button\'s own place and size count on top', async () => {
    const signs = { key: { size: 150 }, count: { size: 200 } };
    const alone = await startGame({ mine: { signs }, overdrive: { signs: { key: { size: 50 } } } });
    const mine = buttonOf(alone.game, 'MINE');
    const plain = { box: [1560, 936, 36, 36], letter: [1570.5, 939, 15, 30], count: [1548, 1026, 60, 40], icon: [1556, 978, 44, 44], wait: [1568, 987, 20, 26] };
    for (const [name, box] of Object.entries(plain)) assert.deepEqual(alone.where(mine[name]), box, name);
    // only the signs have a method of ours
    assert.deepEqual([own(mine), pictures(mine).map((one) => own(one).length)], [[], [0, 1, 1, 1, 0]]);
    const drive = alone.game.drive();
    // (68 by 24 at 80,922)
    assert.deepEqual([alone.where(drive.keys.back), alone.where(drive.keys.word)], [[97, 934, 34, 12], [101.5, 935, 25, 10]]);

    const place = { at: 'middle', x: 100, y: 50, size: 150 };
    const both = await startGame({ mine: { signs, place, solid: 50 } });
    const moved = buttonOf(both.game, 'MINE');
    for (const size of [1, 1.3]) {
        both.game.size.now = size;
        const [x, y, w] = both.where(moved);
        near([w], [44 * 1.5 * size]);
        for (const [name, box] of Object.entries(plain)) near(both.where(moved[name]), [x + (box[0] - 1556) * 1.5 * size, y + (box[1] - 978) * 1.5 * size, box[2] * 1.5 * size, box[3] * 1.5 * size]);
    }
    assert.ok(pictures(moved).every((one) => one.solid() === 0.5));
});

test('the colours of the signs, the numbers, the countdown and the rings go on that button alone, never into a colour the game shares', async () => {
    const colours = { key: '#ff0000', letter: '#00ff00', count: '#0000ff', wait: '#ffff00' };
    const { game, screen } = await startGame({ mine: { colours, solid: 50 }, grenade: { colours }, nuclear: { colours: { count: '#0000ff', wait: '#ffff00', ring: '#ff0000' } }, emoji: { colours }, overdrive: { colours: { key: '#ff0000', letter: '#00ff00', ring: '#ff0000', percent: '#0000ff' } } });
    const rgb = ({ r, g, b, o }) => [r, g, b, o];
    const [red, green, blue, yellow] = [[1, 0, 0, 1], [0, 1, 0, 1], [0, 0, 1, 1], [1, 1, 0, 1]];
    const mine = buttonOf(game, 'MINE');
    assert.deepEqual([mine.letter, mine.count, mine.wait].map((text) => rgb(text.col)), [green, blue, yellow]);
    assert.deepEqual([rgb(game.black), rgb(game.blue)], [[0, 0, 0, 1], [0.75, 0.84, 1, 1]]);
    assert.ok(mine.letter.col instanceof game.black.constructor);
    // the box: the game's own batch gets the call, in our colour; its other pictures stay white, and so does another button
    const calls = (button) => {
        game.batch.calls.length = 0;
        button.draw(screen, null);
        return [...game.batch.calls].map((call) => [...call].slice(4));
    };
    assert.deepEqual(calls(mine), [[1, 1, 1, 0.5], [1, 0, 0, 0.5]]);
    game.batch.calls.length = 0;
    mine.box.draw(screen, null);
    assert.deepEqual([...game.batch.calls[0]].slice(0, 4), [1566, 948, 24, 24]);
    const gold = buttonOf(game, 'GOLD_BOX');
    assert.deepEqual([calls(gold), gold.letter.col === game.black], [[[1, 1, 1, 1], [1, 1, 1, 1]], true]);
    const flag = buttonOf(game, 'FLAG');
    assert.deepEqual([rgb(flag.key.col), calls(flag)], [green, [[1, 1, 1, 1], red]]);

    const [nuclear, ring] = [buttonOf(game, 'NUCLEAR'), game.ring()];
    assert.deepEqual([rgb(nuclear.left.col), rgb(nuclear.secs.col), rgb(ring.arc.full), rgb(ring.arc.empty)], [blue, yellow, red, [0, 0, 0, 0]]);
    const drive = game.drive();
    // the ring's empty part keeps the game's colour until it is given its own
    assert.deepEqual([drive.number.col, drive.keys.word.col, drive.keys.back.inside, drive.arc.full, drive.arc.empty].map(rgb), [blue, green, red, red, [0.5, 0.465, 0, 0.5]]);
    // the emoji button's box is a picture of its own, not of the batch: its colour comes with the pictures' (src/hud_pictures.ts)
    const emoji = game.emoji();
    assert.deepEqual([rgb(emoji.letter.col), rgb(emoji.wait.col), emoji.box.batch], [green, yellow, null]);
});

test("the overdrive's ring: its empty part has a colour of its own, alone or with the charged part's", async () => {
    const ring = async (colours) => {
        const { game } = await startGame({ overdrive: { colours } });
        return ['full', 'empty'].map((part) => Object.values(game.drive().arc[part]));
    };
    assert.deepEqual(await ring({ rest: '#0000ff' }), [[1, 0.93, 0, 1], [0, 0, 1, 1]]);
    assert.deepEqual(await ring({ ring: '#ff0000', rest: '#0000ff00' }), [[1, 0, 0, 1], [0, 0, 1, 0]]);
});

test("a see-through colour: each picture takes it, fades with its part, and a number's dark edge goes with it", async () => {
    const half = Object.fromEntries(['key', 'letter', 'count', 'wait'].map((name) => [name, '#ff000033']));
    const { game, screen } = await startGame({ mine: { colours: half, solid: 50 }, gold: { colours: { count: '#ff0000' } }, overdrive: { colours: { ring: '#ff000033', key: '#ff000000', percent: '#ff000033' } } });
    const solid = (colour) => Math.round(colour.o * 1000) / 1000;
    const [mine, gold, drive] = [buttonOf(game, 'MINE'), buttonOf(game, 'GOLD_BOX'), game.drive()];
    assert.deepEqual([mine.letter.col, mine.count.col, mine.wait.col, drive.number.col, drive.arc.full, drive.keys.back.inside].map(solid), [0.2, 0.2, 0.2, 0.2, 0.2, 0]);
    // the edge, 60% in the game: this number's alone, never the one the game's texts share
    assert.deepEqual([mine.count.edge, mine.letter.edge, gold.count.edge, buttonOf(game, 'NITRO').count.edge].map(solid), [0.12, 0.6, 0.6, 0.6]);
    assert.equal(mine.letter.edge, gold.count.edge);
    // the box: as solid as the part and the colour together
    game.batch.calls.length = 0;
    mine.box.draw(screen, null);
    assert.deepEqual([...game.batch.calls[0]].slice(4).map((n) => Math.round(n * 1000) / 1000), [1, 0, 0, 0.1]);
});

test('signs and colours that cannot be found or done are left out alone, each said once', async () => {
    const full = { mine: { signs: { key: { off: true } }, colours: { count: '#0000ff', key: '#ff0000' }, place: KIT.place } };
    const start = async (from, to, parts = full) => {
        const page = await openPage({ kasp_hud: layout(parts) }, { scripts: 'run' });
        assert.ok(GAME.includes(from), from);
        await page.giveBundle(NAME, GAME.replace(from, to));
        return { game: page.page.game, said: () => page.lines.warn.filter((line) => /that stays the game's|signs and colours could not/.test(line)).length };
    };
    const inside = (game) => {
        const mine = buttonOf(game, 'MINE');
        return [own(mine).length, pictures(mine).length, mine.count.col.r];
    };
    const whole = await start('', '');
    assert.deepEqual([inside(whole.game), whole.said()], [[2, 3, 0], 0]);
    const noLayout = await start('mid(this.letter,this.box),this.where(n', 'mid(this.box,this.letter),this.where(n');
    assert.deepEqual([inside(noLayout.game), noLayout.said()], [[2, 5, 1], 1]);
    const noText = await start('this.me.quads.go(t)}', 'this.me.quads.go()}');
    assert.deepEqual([inside(noText.game), noText.said()], [[2, 3, 1], 1]);
    const noBatch = await start('new Col(1,1,1,this.solid())', 'new Col(1,1,0,this.solid())');
    assert.deepEqual([inside(noBatch.game), noBatch.said()], [[2, 3, 0], 1]);
    // an error while a button is made: its place still counts, and the next one is not tried
    const broken = await start('', '');
    Object.getPrototypeOf(broken.game.Pic.prototype).drop = () => {
        throw Error('no');
    };
    for (let i = 0; i < 3; i++) assert.deepEqual(inside(broken.game), [2, 5, 1]);
    assert.equal(broken.said(), 1);
});

test("a part's own see-through: every picture on it, also a later one and one of another kind, and the game's fading still shows", async () => {
    const { game, where, draw, row, radar } = await startGame({ radar: { solid: 50 }, gold: { place: KIT.place, solid: 10 } });
    const [mark, odd] = [game.dot(94, 170, 10, 10, 0, 0), new game.Kind()];
    mark.setSolid(0.5);
    odd.level = 0.8;
    for (const one of [mark, odd]) radar.add(one);
    const levels = () => draw(radar).map(([, solid]) => solid);
    assert.deepEqual(levels(), [0.5, 0.5, 0.25, 0.4]);
    // the game fades the radar out, and a mark that comes back is not made fainter a second time
    radar.setSolid(0.2);
    radar.drop(mark);
    radar.add(mark);
    assert.deepEqual(levels(), [0.1, 0.5, 0.4, 0.25]);
    // no place chosen: the game's own place, and no method of ours for it
    assert.deepEqual([where(radar), where(mark)], [[24, 100, 150, 150], [94, 170, 10, 10]]);
    assert.deepEqual(own(radar).sort(), ['add', 'solid']);
    const [gold, speed] = row('GOLD_BOX', 'NITRO');
    assert.deepEqual([where(gold), draw(gold).map(([, solid]) => solid)], [[1830, 657, 66, 66], [0.1, 0.1]]);
    assert.deepEqual(draw(speed).map(([, solid]) => solid), [1, 1]);
});

test('a part that is off draws none of its pictures and takes no click, and the parts beside it keep their places', async () => {
    const { game, where, draw, row } = await startGame({ mine: { off: true, solid: 50, place: KIT.place } });
    const [speed, mine, gold] = row('NITRO', 'MINE', 'GOLD_BOX');
    const added = game.dot(0, 0, 10, 10, 0, 0);
    mine.add(added);
    assert.deepEqual([mine.seen(), added.par, draw(mine)], [true, mine, []]);
    // the rectangle the game copies to know where the button is clicked
    assert.deepEqual(where(mine), [-1, -1, 0, 0]);
    // the row still lays it out as any other
    assert.deepEqual([mine.x, mine.y, mine.w, mine.h], [1606, 978, 44, 44]);
    assert.deepEqual([where(speed), where(gold)], [[1556, 978, 44, 44], [1656, 978, 44, 44]]);
    assert.deepEqual([draw(speed).length, draw(gold).length], [2, 2]);
    // in the middle of others, as on the battle screen
    const all = new game.Pic();
    for (const button of [speed, mine, gold]) all.add(button);
    assert.deepEqual(draw(all).map(([one]) => one), [all, speed, child(speed), gold, child(gold)]);
});

test("the player's own health bar: its place in the normal layout only, its size, solid and off in both", async () => {
    const place = { at: 'bottom', x: 0, y: -140, size: 130 };
    const { game, hooked, where, draw } = await startGame({ health: { place, solid: 50 } });
    assert.deepEqual(hooked, ['hud-health']);
    const [bar, centred] = [game.health(false), game.health(true)];
    // from the middle of the bottom edge, 140 up
    assert.deepEqual(where(bar), [763.7, 929.6, 392.6, 10.4]);
    game.size.now = 1.5;
    assert.deepEqual(where(bar), [665.55, 854.4, 588.9, 15.6]);
    game.size.now = 1;
    // here it follows the tank, 12 over it: the game's own place, wherever that is now, and its size grows from the tank's point
    Object.assign(centred, { x: 700, y: 388, ax: 800, ay: 400 });
    assert.deepEqual([where(centred), own(centred).sort()], [[670, 384.4, 260, 7.8], ['add', 'solid', 'where']]);
    Object.assign(centred, { x: 100, y: 188, ax: 200, ay: 200 });
    game.size.now = 1.5;
    assert.deepEqual(where(centred), [5, 176.6, 390, 11.7]);
    // at the game's size the bar has no place of ours there
    const same = await startGame({ health: { place: { ...place, size: 100 }, solid: 50 } });
    assert.deepEqual(own(same.game.health(true)).sort(), ['add', 'solid']);
    // ... also when another part that goes with the tank has another size
    const beside = await startGame({ health: { place: { ...place, size: 100 }, solid: 50 }, reload: { place } });
    assert.deepEqual([own(beside.game.health(true)).sort(), own(beside.game.reload(1)).sort()], [['add', 'solid'], ['add', 'where']]);
    for (const one of [bar, centred]) assert.deepEqual(draw(one).map(([, solid]) => solid), [0.5]);
    // the game hides the bar until its tank is there, and that is still the game's
    assert.deepEqual([bar.seen(), bar.par.kids.l.length, child(bar.par) === bar], [false, 1, true]);
    const off = await startGame({ health: { off: true } });
    for (const centredToo of [false, true]) assert.deepEqual(off.draw(off.game.health(centredToo)), []);
});

test('the reload bar: moved, sized, faded and off as the health bar, in both layouts', async () => {
    const place = { at: 'bottom', x: 0, y: -140, size: 130 };
    const { game, hooked, where, draw, warnings } = await startGame({ reload: { place, solid: 50 } });
    assert.deepEqual(hooked, ['hud-reload']);
    // (0 and 2 are the normal layout, 1 the centred one)
    for (const sort of [0, 2]) assert.deepEqual(where(game.reload(sort)), [763.7, 929.6, 392.6, 10.4]);
    const centred = game.reload(1);
    Object.assign(centred, { x: 700, y: 400, ax: 800, ay: 400 });
    assert.deepEqual(where(centred), [670, 400, 260, 7.8]);
    for (const one of [game.reload(0), centred]) assert.deepEqual([draw(one).map(([, solid]) => solid), one.now], [[0.5], 0.6]);
    assert.deepEqual([own(game.health(false)), where(game.health(false)), warnings()], [[], [809, 1004, 302, 8], []]);
    const off = await startGame({ reload: { off: true } });
    for (const sort of [0, 1]) assert.deepEqual(off.draw(off.game.reload(sort)), []);
});

test("the reload bar's colours are its own: the yellow the game shares and the health bar's keep theirs", async () => {
    const colours = async (chosen) => {
        const { game, hooked, run, page } = await startGame({ reload: { colours: chosen } });
        assert.deepEqual([hooked, page.lines.warn.filter((line) => /reload bar/.test(line))], [['hud-reload-colour'], []]);
        assert.ok(!run.patchedCode.includes('__kaspHud'), 'nothing of ours runs for a colour');
        const [{ paint }, health] = [game.reload(0), game.health(false).paint];
        assert.deepEqual([game.shared().yel, health.fill, health.rest], ['#ffff00', '#33bbff', '#303030']);
        const engine = { gl: 1, use() {}, go() {} };
        const solids = [paint, health].map((one) => {
            game.drawn.length = 0;
            Object.assign(Object.create(Object.getPrototypeOf(one)), one).put.call(one, 1, 2, 3, 4, 5, 6, 0.5, engine, { scr: { w: () => 1, h: () => 1 } }, 7);
            return [...game.drawn].map((n) => Math.round(n * 1000) / 1000);
        });
        assert.deepEqual(solids[1], [0.5, 0.5]);
        // (its own method, when it has one, is on the paint itself)
        game.drawn.length = 0;
        paint.put(1, 2, 3, 4, 5, 6, 0.5, engine, { scr: { w: () => 1, h: () => 1 } }, 7);
        return [paint.fill, paint.rest, own(paint).length, [...game.drawn].map((n) => Math.round(n * 1000) / 1000)];
    };
    assert.deepEqual(await colours({ fill: '#ff4fd8', rest: '#2b1052' }), ['#ff4fd8', '#2b1052', 0, [0.5, 0.5]]);
    assert.deepEqual(await colours({ rest: '#2b1052' }), ['#ffff00', '#2b1052', 0, [0.5, 0.5]]);
    // (the empty part is drawn first)
    assert.deepEqual(await colours({ fill: '#ff4fd833' }), ['#ff4fd8', '#303030', 1, [0.5, 0.1]]);
    assert.deepEqual(await colours({ fill: '#ff4fd833', rest: '#2b105200' }), ['#ff4fd8', '#2b1052', 1, [0, 0.1]]);
});

const shownOf = (made, ...names) => names.map(([row, i]) => (made[row].l[i].setSeen(true), made[row].l[i]));
test('the active effects grow away from the side they are put on, however many run, in every window and at every interface size', async () => {
    const plain = await startGame(null);
    for (const [at, across, down] of [['bottom-left', 0, 1], ['left', 0, 0.5], ['top', 0.5, 0], ['right', 1, 0.5]]) {
        const { game, screen, where, hooked, warnings } = await startGame({ effects: { place: { at, x: across === 1 ? -24 : 24, y: -20, size: 150 } } });
        assert.deepEqual(hooked, ['hud-effects']);
        for (const [wide, high, size] of [[1920, 1080, 1], [1280, 720, 0.75], [2560, 1080, 1.5]]) {
            Object.assign(screen, { c: wide, d: high });
            game.size.now = size;
            for (const names of [[['over', 0]], [['over', 0], ['under', 0], ['under', 2]]]) {
                const made = game.effects(false, wide, high);
                const all = shownOf(made, ...names);
                made.frame();
                const boxes = all.map((one) => where(one.icon)).sort((a, b) => a[0] - b[0]);
                const share = 1.5 * size;
                const row = (37 * all.length - 5) * share;
                const left = (wide - row) * across + inFrom(wide, high, across) + (across === 1 ? -24 : 24) * size;
                const top = (high - 32 * share) * down - 20 * size;
                boxes.forEach((box, i) => {
                    const wanted = [left + 37 * i * share, top, 32 * share, 32 * share];
                    box.forEach((n, k) => assert.ok(Math.abs(n - wanted[k]) < 0.01, `${at}, ${wide}, ${size}, effect ${i} of ${all.length}: ${box} for ${wanted}`));
                });
                for (const { icon, arc } of all) assert.deepEqual(where(arc).map((n) => Math.round(n * 100)), [where(icon)[0] + share, where(icon)[1] + share, 30 * share, 30 * share].map((n) => Math.round(n * 100)));
            }
        }
        assert.deepEqual(warnings(), []);
    }
    // the game's own row
    const made = plain.game.effects(false, 1920, 1080);
    const all = shownOf(made, ['over', 0], ['over', 1], ['under', 0]);
    made.frame();
    assert.deepEqual(all.map((one) => plain.where(one.icon)).sort((a, b) => a[0] - b[0]), [[907, 967, 32, 32], [944, 967, 32, 32], [981, 967, 32, 32]]);
});

test("in the centred layout the effects' two rows stay the game's, and grow from the tank's point", async () => {
    const plain = await startGame(null);
    for (const at of ['left', 'bottom', 'right']) {
        const ours = await startGame({ effects: { place: { at, x: 24, y: -20, size: 150 } } });
        for (const size of [1, 1.25]) {
            const [made, theirs] = [ours, plain].map(({ game }) => {
                game.size.now = size;
                const one = game.effects(true, 1920, 1080);
                return { one, all: shownOf(one, ['over', 0], ['over', 1], ['under', 0]) };
            });
            for (const tank of [[700, 400], null]) {
                for (const { one } of [made, theirs]) {
                    one.tank = tank !== null;
                    one.frame();
                    if (tank !== null) one.go(...tank);
                }
                // (with no tank the game puts the lower row alone at the bottom)
                const [px, py] = tank ?? [960, 1080];
                const shown = tank === null ? [2] : [0, 1, 2];
                for (const i of shown) {
                    const [x, y, w, h] = plain.where(theirs.all[i].icon);
                    const wanted = [px + (x - px) * 1.5, py + (y - py) * 1.5, w * 1.5, h * 1.5];
                    ours.where(made.all[i].icon).forEach((n, k) => assert.ok(Math.abs(n - wanted[k]) < 0.01, `${at} ${size} ${i} ${tank}`));
                }
            }
        }
    }
    const same = await startGame({ effects: { place: { at: 'left', x: 24, y: 0, size: 100 } } });
    const [one] = shownOf(same.game.effects(true, 1920, 1080), ['over', 0]);
    assert.deepEqual([own(one.icon), own(one.arc)], [[], []]);
});

test('a fainter effect counts once while the game makes it blink, and one that is off draws nothing', async () => {
    const { game, draw } = await startGame({ effects: { solid: 50 } });
    const made = game.effects(false, 1920, 1080);
    const [one] = shownOf(made, ['over', 0]);
    made.frame();
    const solids = () => draw(made.box).filter(([picture]) => picture !== made.box && picture !== one).map(([, solid]) => solid);
    assert.deepEqual(solids(), [0.5, 0.5]);
    for (const share of [0.4, 0.8]) {
        one.share = share;
        one.tick();
        assert.deepEqual([solids(), one.solid()], [[share / 2, share / 2], 1]);
    }
    const off = await startGame({ effects: { off: true } });
    const gone = off.game.effects(false, 1920, 1080);
    const [hidden] = shownOf(gone, ['over', 0]);
    gone.frame();
    assert.deepEqual([off.hooked, off.draw(gone.box).map(([picture]) => picture)], [['hud-effects'], [gone.box].filter((box) => box !== hidden)]);
});

test("the rings of the effects that help and of those that harm, each in its colour, and a disc over a picture keeps the game's", async () => {
    const { game, hooked, warnings } = await startGame({ effects: { colours: { ring: '#00ff00', harm: '#0000ff80' } } });
    assert.deepEqual(hooked, ['hud-effects']);
    const made = game.effects(false, 1920, 1080);
    const rings = (list) => [...list.l].map(({ arc }) => Object.values(arc.full).map((n) => Math.round(n * 100) / 100));
    const [green, blue, white] = [[0, 1, 0, 1], [0, 0, 1, 0.5], [1, 1, 1, 1]];
    assert.deepEqual([rings(made.over), rings(made.under)], [[green, green], [blue, blue, white]]);
    // the two colours all the effects share are as they were, and a colour alone changes only its own
    assert.deepEqual([Object.values(game.white), Object.values(game.red)], [white, [1, 0.2, 0.314, 1]]);
    assert.deepEqual([own(made.over.l[0].icon), warnings()], [[], []]);
    const one = (await startGame({ effects: { colours: { harm: '#0000ff' } } })).game.effects(false, 1920, 1080);
    assert.deepEqual([rings(one.over), rings(one.under)[0]], [[white, white], [0, 0, 1, 1]]);
});

test("two bars and effects that are written another way: what cannot be changed stays the game's, said once each", async () => {
    const place = { at: 'left', x: 24, y: 0, size: 150 };
    const parts = { reload: { place, colours: { fill: '#ff4fd880' } }, effects: { place } };
    const lost = async (from, to) => {
        const page = await openPage({ kasp_hud: layout(parts) });
        assert.ok(GAME.includes(from), from);
        const { hooked, patchedCode } = await page.giveBundle(NAME, GAME.replace(from, to));
        return [hooked.filter((name) => name.startsWith('hud-')), page.lines.warn.filter((line) => /reload bar|active effects|goes with the tank/.test(line)).length, patchedCode.includes('Object.assign(new Paint')];
    };
    const all = ['hud-reload', 'hud-effects', 'hud-reload-colour'];
    assert.deepEqual(await lost('sortOf(t).order){case 0:case 2:', 'sortOf(t).order){case 2:case 0:'), [['hud-effects'], 2, false]);
    assert.deepEqual(await lost('u.load(n),top(t).show(u)', 'top(t).show(u),u.load(n)'), [['hud-effects', 'hud-reload-colour'], 1, true]);
    assert.deepEqual(await lost('_.go(a)}', '_.go(t)}'), [all, 1, false]);
    // the row's start, its call, the pictures of one, and where they are made: with one of them not there none is touched
    for (const [from, to] of [['return-i/2}(0,r)', 'return-i/3}(0,r)'], ['both(i.under,i.over)', 'both(i.over,i.under,1)'], ['this.arc.at(t+1,n+1,.5)', 'this.arc.at(t+2,n+2,.5)'], ['about(t,s).blinks);o.setSeen(!1);', 'about(t,s).blinks);o.setSeen(!0);']]) {
        assert.deepEqual(await lost(from, to), [['hud-reload', 'hud-reload-colour'], 1, true], from);
    }
    // the tank's point: only the size in the centred layout needs it
    const noPoint = ['n.px()+(this.u-1)', 'n.px()+(this.u-2)'];
    assert.deepEqual(await lost(...noPoint), [all, 1, true]);
    // ... so without such a size it is not even looked for, and a row that is not there does not start from a side
    const same = { place: { ...place, size: 100 } };
    for (const [chosen, hooks] of [[{ reload: same, effects: same }, ['hud-reload', 'hud-effects']], [{ reload: { place, off: true }, effects: { place, off: true } }, ['hud-reload', 'hud-effects']], [{ radar: { place } }, ['hud-radar']]]) {
        const page = await openPage({ kasp_hud: layout(chosen) });
        const { hooked, patchedCode } = await page.giveBundle(NAME, GAME.replace(...noPoint));
        assert.deepEqual([hooked.filter((name) => name.startsWith('hud-')), page.lines.warn.filter((line) => /goes with the tank/.test(line))], [hooks, []]);
        assert.equal(patchedCode.includes('return t?0:-i/2}(t,r)'), chosen.effects === same);
    }
});

test("the player's own health bar's colours are numbers in the game's code, never the team colours", async () => {
    const colours = async (chosen) => {
        const { game, hooked, run, where } = await startGame({ health: { colours: chosen } });
        assert.deepEqual(hooked, ['hud-health-colour']);
        assert.ok(!run.patchedCode.includes('__kaspHud'), 'nothing of ours runs for a colour');
        const [bar, team] = [game.health(false), new game.Team()];
        assert.deepEqual([own(bar), where(bar)], [[], [809, 1004, 302, 8]]);
        assert.deepEqual([team.a, team.b, team.d], ['#33bbff', '#303030', '#ff6666']);
        return [bar.paint.fill, bar.paint.rest, game.health(true).paint.fill];
    };
    assert.deepEqual(await colours({ fill: '#ff4fd8', rest: '#2B1052' }), ['#ff4fd8', '#2b1052', '#ff4fd8']);
    assert.deepEqual(await colours({ rest: '#2b1052' }), ['#33bbff', '#2b1052', '#33bbff']);
});

test("the player's own health bar's see-through colours: a paint of its own, and every other bar keeps the game's", async () => {
    const said = (page) => page.lines.warn.filter((line) => line.includes('health bar'));
    const painted = async (colours) => {
        const { game, hooked, run, page } = await startGame({ health: { colours } });
        assert.deepEqual([hooked, said(page)], [['hud-health-colour'], []]);
        assert.ok(!run.patchedCode.includes('__kaspHud'), 'nothing of ours runs for a colour');
        const { paint } = game.health(false);
        const engine = { gl: 1, use() {}, go() {} };
        const solids = (one) => {
            game.drawn.length = 0;
            one.put(1, 2, 3, 4, 5, 6, 0.5, engine, { scr: { w: () => 1, h: () => 1 } }, 7);
            return [...game.drawn].map((n) => Math.round(n * 1000) / 1000);
        };
        // (the empty part is drawn first, under the bar; the part is at 50%)
        return [solids(paint), own(paint), solids(Object.create(Object.getPrototypeOf(paint), { prog: { value: paint.prog }, fill: { value: {} }, rest: { value: {} } }))];
    };
    assert.deepEqual(await painted({ fill: '#ff4fd833', rest: '#2b105200' }), [[0, 0.1], ['put'], [0.5, 0.5]]);
    assert.deepEqual(await painted({ rest: '#30303033' }), [[0.1, 0.5], ['put'], [0.5, 0.5]]);
    assert.deepEqual(await painted({ fill: '#ff4fd8' }), [[0.5, 0.5], [], [0.5, 0.5]]);
    // painted another way in this build: its colours still go in, and it is said
    const page = await openPage({ kasp_hud: layout({ health: { colours: { fill: '#ff4fd833' } } }) });
    assert.ok(GAME.includes('_.go(a)}'));
    const { hooked, patchedCode } = await page.giveBundle(NAME, GAME.replace('_.go(a)}', '_.go(t)}'));
    assert.deepEqual([hooked.includes('hud-health-colour'), patchedCode.includes('Object.assign(new Paint'), patchedCode.includes(`this.fi=C(${0xff4fd8})`), said(page).length], [true, false, true, 1]);
});

// The score's pictures by our names for its parts, the one as big as the whole part first (the clock has a size of its own).
const piecesOf = ({ l, r, c }) => ({
    scoreBlue: [l.back, l.num, l.mode, l.blink], barBlue: [l.barBack, l.done], clock: [c.mm, c.ss, c.left].filter((one) => one !== undefined),
    barRed: [r.barBack, r.done], scoreRed: [r.back, r.num, r.mode, r.blink],
});
const SCORE_PARTS = ['scoreBlue', 'barBlue', 'clock', 'barRed', 'scoreRed'];

test("a part of the score: all its pictures move and grow as one, at every point and interface size, and the others stay the game's", async () => {
    const plain = await startGame(null);
    for (const part of SCORE_PARTS) {
        for (const [at, across, down] of [['top-left', 0, 0], ['top', 0.5, 0], ['middle', 0.5, 0.5], ['bottom-right', 1, 1]]) {
            const { game, screen, where, hooked, warnings } = await startGame({ [part]: { place: { at, x: 30, y: -20, size: 150 } } });
            assert.deepEqual(hooked, ['hud-score']);
            for (const [wide, high, size] of [[1920, 1080, 1], [1920, 1080, 1.3], [1280, 720, 0.8]]) {
                for (const one of [plain, { game, screen }]) {
                    Object.assign(one.screen, { c: wide, d: high });
                    one.game.size.now = size;
                }
                for (const timed of [true, false]) {
                    const [ours, theirs] = [game, plain.game].map((one) => piecesOf(one.score(timed, true, wide / 2)));
                    for (const other of SCORE_PARTS.filter((name) => name !== part)) {
                        assert.deepEqual([ours[other].flatMap(own), ours[other].map(where)], [[], theirs[other].map(plain.where)], other);
                    }
                    // the whole part as the game has it: its first picture, or the clock's own box round the middle
                    const [x, y, w, h] = part === 'clock' ? [wide / 2 - 32 * size, 16 * size, 64 * size, 30 * size] : plain.where(theirs[part][0]);
                    const [left, top] = [wide * across + 30 * size - w * 1.5 * across, high * down - 20 * size - h * 1.5 * down];
                    ours[part].forEach((picture, i) => {
                        const was = plain.where(theirs[part][i]);
                        const wanted = [left + (was[0] - x) * 1.5, top + (was[1] - y) * 1.5, was[2] * 1.5, was[3] * 1.5];
                        where(picture).forEach((n, k) => assert.ok(Math.abs(n - wanted[k]) < 0.01, `${part}, picture ${i}, ${at}, ${size}: ${where(picture)} for ${wanted}`));
                    });
                }
            }
            assert.deepEqual(warnings(), []);
        }
    }
});

test('the clock stands still while its digits change, with two texts and with one', async () => {
    const { game, where } = await startGame({ clock: { place: { at: 'bottom-right', x: -24, y: -24, size: 200 } } });
    const { c: time } = game.score(true, false, 960);
    // the colon ends the first text, 3 right of the middle; twice as big it is 6 from the box's middle, 1768 to 1896
    const colon = () => [where(time.mm), where(time.ss)].map(([x, y, w], i) => [i === 0 ? x + w : x, y]);
    assert.deepEqual(colon(), [[1838, 996], [1838, 996]]);
    // the game keeps their tops, a digit is thinner and lower than another
    for (const [text, w, h] of [[time.mm, 24, 29], [time.ss, 31, 27]]) Object.assign(text, { w, h });
    time.mm.x = 963 - 24;
    assert.deepEqual(colon(), [[1838, 996], [1838, 996]]);
    const { c: count } = game.score(false, false, 960);
    const middle = () => where(count.left)[0] + where(count.left)[2] / 2;
    assert.deepEqual([middle(), where(count.left)[1]], [1832, 996]);
    Object.assign(count.left, { w: 14, h: 29, x: 953 });
    assert.deepEqual([middle(), where(count.left)[1]], [1832, 996]);
});

test("a part of the score that is fainter keeps the game's own fading, and one that is off is not drawn at all", async () => {
    const { game, draw, where } = await startGame({ scoreBlue: { solid: 50 }, barRed: { off: true }, clock: { off: true } });
    const made = game.score(true, true, 960);
    const pieces = piecesOf(made);
    const levels = (name) => pieces[name].map((one) => one.solid());
    // the sign that blinks is written by the game at each frame
    assert.deepEqual(levels('scoreBlue'), [0.5, 0.5, 0.5, 0]);
    made.l.blink.setSolid(0.4);
    made.l.num.setSolid(0.5);
    assert.deepEqual([levels('scoreBlue'), levels('barBlue'), levels('scoreRed')], [[0.5, 0.25, 0.5, 0.2], [1, 1], [1, 1, 1, 0]]);
    // (a picture of the batch is drawn there, the rest here)
    game.batch.calls.length = 0;
    const seen = draw(made.hud.top).map(([one]) => one);
    assert.deepEqual([seen.includes(made.l.done), seen.includes(made.r.num), game.batch.calls.length], [true, true, 4]);
    for (const one of [...pieces.barRed, ...pieces.clock]) assert.deepEqual([seen.includes(one), where(one)], [false, [-1, -1, 0, 0]]);
    // a mode with no sign that blinks
    const calm = game.score(true, false, 960);
    assert.deepEqual([calm.l.blink, calm.l.back.solid(), calm.hud.top.kids.l.length], [null, 0.5, 12]);
});

test('only the parts of the score he changed are handed over, and one that cannot be found leaves the game its own', async () => {
    const { run } = await startGame({ barRed: { solid: 50 } });
    assert.equal(run.patchedCode.split('__kaspHud').length - 1, 1);
    assert.ok(run.patchedCode.includes('P(Score).put=function(t){window.__kaspHud.score("barRed",[this.r.barBack,this.r.done]);this.l.put(t)'));
    const lost = async (parts, from, to) => {
        const page = await openPage({ kasp_hud: layout(parts) });
        assert.ok(GAME.includes(from), from);
        const { hooked } = await page.giveBundle(NAME, GAME.replace(from, to));
        return [hooked.filter((name) => name.startsWith('hud-')), page.lines.warn.filter((line) => /hud-score hook/.test(line)).length];
    };
    const [bar, clock] = [{ barBlue: { solid: 50 } }, { clock: { solid: 50 } }];
    const [half, time, count] = [['null==n||t.show(n)', 'n&&t.show(n)'], ['t.hide(this.ss),this.end', 't.hide(this.ss);this.end'], ['P(Count).take=function(t){', 'P(Count).take=function(t,n){']];
    for (const [parts, change, went] of [[bar, half, false], [bar, time, true], [bar, count, true], [clock, half, true], [clock, time, false], [clock, count, false]]) {
        assert.deepEqual(await lost(parts, ...change), went ? [['hud-score'], 0] : [[], 1], `${Object.keys(parts)} ${change[0]}`);
    }
    assert.deepEqual(await lost({ ...bar, ...clock, radar: RADAR }, 'this.c.take(t)};', 'this.c.take(t,1)};'), [['hud-radar'], 1]);
});

// each row of the points by the part it goes with, the last one alone in a mode with one point at a time
const ROWS = { scoreBlue: 'br', scoreRed: 'rr', clock: 'fr' };
const LETTERS = 'abcdefgh';
const held = (count) => ({ blue: LETTERS.slice(0, count), red: LETTERS.slice(0, count), free: LETTERS.slice(0, count) });
// the signs of a row that show (the game's list is of the stand-in page's own kind)
const shown = (made, field) => Array.from(made[field].on);

test("the points beside the score and under the clock go along with their part, one to eight of them, and the others stay the game's", async () => {
    const plain = await startGame(null);
    // (as the real game: 24 from one to the next, 6 from the score; the last ally's and the first enemy's are the near ones)
    const three = plain.game.points(held(3), 960);
    const back = [three.l.back, three.r.back].map(plain.where);
    assert.deepEqual(Object.values(ROWS).map((field) => shown(three, field).map(plain.where)), [
        [78, 54, 30].map((n) => [back[0][0] - n, 19, 24, 24]), [68, 92, 116].map((n) => [back[1][0] + n, 19, 24, 24]), [924, 948, 972].map((n) => [n, 50, 24, 24]),
    ]);
    for (const [part, field] of Object.entries(ROWS)) {
        for (const [at, across, down, percent] of [['top', 0.5, 0, 200], ['middle', 0.5, 0.5, 100], ['bottom-right', 1, 1, 50]]) {
            const { game, screen, where, hooked, warnings } = await startGame({ [part]: { place: { at, x: 30, y: -20, size: percent } } });
            assert.deepEqual(hooked, ['hud-score']);
            const times = percent / 100;
            for (const [wide, high, size] of [[1920, 1080, 1], [1280, 720, 0.8]]) {
                for (const one of [plain, { game, screen }]) {
                    Object.assign(one.screen, { c: wide, d: high });
                    one.game.size.now = size;
                }
                for (let count = 1; count <= 8; count++) {
                    const [ours, theirs] = [game, plain.game].map((one) => one.points(held(count), wide / 2));
                    for (const other of Object.values(ROWS).filter((name) => name !== field)) {
                        assert.deepEqual(shown(ours, other).map((one) => [own(one), where(one)]), shown(theirs, other).map((one) => [[], plain.where(one)]), `${part} ${other}`);
                    }
                    const [x, y, w, h] = part === 'clock' ? [wide / 2 - 32 * size, 16 * size, 64 * size, 30 * size] : plain.where(theirs[part === 'scoreBlue' ? 'l' : 'r'].back);
                    const [left, top] = [wide * across + 30 * size - w * times * across, high * down - 20 * size - h * times * down];
                    assert.equal(shown(ours, field).length, count);
                    shown(ours, field).forEach((sign, i) => {
                        // the sign, its letter and its two rings
                        const was = shown(theirs, field)[i];
                        for (const [one, game] of [[sign, was], ...[0, 1, 2].map((k) => [child(sign, k), child(was, k)])]) {
                            const before = plain.where(game);
                            const wanted = [left + (before[0] - x) * times, top + (before[1] - y) * times, before[2] * times, before[3] * times];
                            where(one).forEach((n, k) => assert.ok(Math.abs(n - wanted[k]) < 0.01, `${part}, ${count} points, ${at}: ${where(one)} for ${wanted}`));
                        }
                    });
                }
            }
            assert.deepEqual(warnings(), []);
        }
    }
});

test('the points are as faint as their part and gone with it, also a point that changes sides later and the only one of a mode', async () => {
    const { game, draw, where, warnings } = await startGame({ scoreBlue: { solid: 50 }, scoreRed: { off: true }, clock: { solid: 20 } });
    const made = game.points({ blue: 'a', red: 'b', free: 'c' }, 960);
    // B goes from the enemies to nobody, then to the allies
    made.fr.show('b', made.hud);
    made.br.show('b', made.hud);
    made.lay(960, 58);
    const drawn = new Map(draw(made.hud.top));
    const solid = (sign) => [sign, ...sign.kids.l].map((one) => drawn.get(one));
    assert.deepEqual([...shown(made, 'br'), ...shown(made, 'fr')].map(solid), [Array(4).fill(0.5), Array(4).fill(0.5), Array(4).fill(0.2), Array(4).fill(0.2)]);
    assert.deepEqual(shown(made, 'rr').map((sign) => [solid(sign), where(sign)]), [[Array(4).fill(undefined), [-1, -1, 0, 0]]]);
    // hidden by the game with everything: as the game has it
    made.br.see(false);
    assert.equal(draw(made.hud.top).some(([one]) => one === made.br.on[0]), false);
    const [only] = shown(game.points({ one: 'd' }, 960), 'sole');
    assert.deepEqual([only.solid(), where(only)], [0.2, [948, 50, 24, 24]]);
    // a mode with no points
    game.score(true, true, 960);
    assert.deepEqual(warnings(), []);
});

test("the points get no method of ours with a part they do not go with, and stay the game's when they are not found", async () => {
    const rows = (made) => Object.values(ROWS).flatMap((field) => shown(made, field));
    for (const parts of [{ barBlue: { solid: 50 }, barRed: { place: RADAR.place } }, { clock: { colours: { text: '#ff0000' } } }, { radar: RADAR }]) {
        const { game, run, page } = await startGame(parts);
        const signs = rows(game.points(held(8), 960));
        // (they are no texts of the clock: its colour is not even tried on them)
        assert.deepEqual([signs.length, signs.flatMap(own), page.lines.warn.filter((line) => /could not be changed/.test(line))], [24, [], []]);
        assert.equal(run.patchedCode.includes('kaspSigns'), parts.clock !== undefined);
    }
    const both = { scoreBlue: { solid: 50 }, clock: { solid: 50 } };
    for (const [from, to] of [
        ['this.rr.lay(this.r.beside,n)', 'this.rr.lay(this.r.beside,n,1)'],
        ['this.sole.lay(this.c.under(),n)', 'this.sole.lay(this.c.under(),n,1)'],
        ['r.share=n,r.speed=i', 'r.share=n;r.speed=i'],
    ]) {
        assert.ok(GAME.includes(from), from);
        const { game, page, hooked } = await startGame(both, GAME.replace(from, to));
        const made = game.points(held(2), 960);
        assert.deepEqual([hooked, page.lines.warn.filter((line) => /signs of the points/.test(line)).length], [['hud-score'], 1], from);
        assert.deepEqual([rows(made).flatMap(own), made.l.back.solid(), made.c.mm.solid()], [[], 0.5, 0.5], from);
    }
});

test("the clock's texts in the player's colour, their dark edge as faint as they are, and no other text", async () => {
    for (const [colour, wanted, edge] of [['#ff0000', [1, 0, 0, 1], 0.6], ['#00ff0033', [0, 1, 0, 0.2], 0.12]]) {
        const { game, hooked, warnings } = await startGame({ clock: { colours: { text: colour } } });
        assert.deepEqual(hooked, ['hud-score']);
        for (const timed of [true, false]) {
            const pieces = piecesOf(game.score(timed, true, 960));
            assert.equal(pieces.clock.length, timed ? 2 : 1);
            for (const text of pieces.clock) assert.deepEqual([Object.values(text.col), Math.round(text.edge.o * 1000) / 1000], [wanted, edge], colour);
            assert.deepEqual([pieces.scoreBlue[1].col === game.blue, pieces.scoreRed[1].edge.o], [true, 0.6]);
        }
        assert.deepEqual([Object.values(game.blue), warnings()], [[0.75, 0.84, 1, 1], []]);
    }
});

test('the kill log hangs on its point at its size, as high as the lines that fit, in every window and at every interface size', async () => {
    const plain = await startGame(null);
    for (const [at, across, down] of [['top-left', 0, 0], ['middle', 0.5, 0.5], ['bottom-right', 1, 1]]) {
        const { game, screen, where, hooked, warnings } = await startGame({ log: { place: { at, x: 30, y: -20, size: 60 } } });
        assert.deepEqual(hooked, across === 1 ? ['hud-log'] : ['hud-log', 'hud-log-rows']);
        for (const [wide, high, size, lines] of [[1920, 1080, 1, 7], [1920, 1080, 1.5, 6], [1280, 720, 1, 6], [1280, 720, 0.75, 7], [2560, 1080, 1.25, 7], [400, 100, 1, 1]]) {
            Object.assign(screen, { c: wide, d: high });
            game.size.now = size;
            const log = game.log();
            // (the game does this at each new window size)
            log.fit(screen);
            const [w, h] = [0.28 * wide * 0.6, (lines * 35 - 13) * size * 0.6];
            const wanted = [(wide - w) * across + inFrom(wide, high, across) + 30 * size, (high - h) * down - 20 * size, w, 0.3 * high * 0.6];
            where(log).forEach((n, i) => assert.ok(Math.abs(n - wanted[i]) < 0.01, `${at}, ${wide}, ${size}, number ${i}: ${n} for ${wanted[i]}`));
        }
        assert.deepEqual(warnings(), []);
    }
    assert.deepEqual(plain.where(plain.game.log()), [1344, 216, 537.6, 324]);
});

test("the kill log's lines start at the left, stand in the middle or end at the right, by the point it hangs on", async () => {
    const starts = async (choice) => {
        const { game, draw } = await startGame({ log: choice });
        const log = game.log();
        for (const wide of [200, 320]) log.lines.ii({ wide });
        draw(log);
        return [...game.drawn].map(([, x, y]) => [x, y]);
    };
    const right = [[300, 0], [180, 35]];
    for (const [side, wanted] of [['left', [[0, 0], [0, 35]]], ['', [[150, 0], [90, 35]]], ['right', right]]) {
        for (const at of { left: ['top-left', 'left', 'bottom-left'], '': ['top', 'middle', 'bottom'], right: ['top-right', 'right', 'bottom-right'] }[side]) {
            assert.deepEqual(await starts({ place: { at, x: 0, y: 0, size: 100 } }), wanted, at);
        }
    }
    assert.deepEqual(await starts({ solid: 50 }), right);
    const off = { place: { at: 'left', x: 0, y: 0, size: 100 }, off: true };
    assert.deepEqual([await starts(off), (await startGame({ log: off })).hooked], [[], ['hud-log']]);
});

test('how solid the kill log is goes into its two shaders alone, and one that is off or whole has none of it', async () => {
    const lines = ['void main() { outColor0 = vec4(texel.rgb, v_fadeOutAlpha * texel.a); }', 'void main() { outColor0 = vec4(col.rgb, col.a * alpha * v_fadeOutAlpha); }'];
    const given = async (choice) => {
        const { game, hooked } = await startGame({ log: choice });
        return [hooked, [...game.shaders]];
    };
    assert.deepEqual(await given({ solid: 35 }), [['hud-log-solid'], lines.map((line) => line.replace('); }', ' * 0.35); }'))]);
    assert.deepEqual(await given({ solid: 100 }), [[], lines]);
    assert.deepEqual(await given({ solid: 35, off: true }), [['hud-log'], lines]);
    assert.deepEqual((await given({ solid: 35, place: { at: 'right', x: 0, y: 0, size: 100 } }))[0], ['hud-log', 'hud-log-solid']);
});

test("a kill log that is written another way: what cannot be changed stays the game's, said once each", async () => {
    const lost = async (from, to) => {
        const page = await openPage({ kasp_hud: layout({ log: { place: { at: 'left', x: 0, y: 0, size: 100 }, solid: 50 } }) });
        assert.ok(GAME.includes(from), from);
        const { hooked } = await page.giveBundle(NAME, GAME.replace(from, to));
        return [hooked.filter((name) => name.startsWith('hud-')), page.lines.warn.filter((line) => /hud-log[a-z-]* hook/.test(line)).length];
    };
    // (its lines stay at the right with it)
    assert.deepEqual(await lost('"logHudElement"', '"other"'), [['hud-log-solid'], 1]);
    assert.deepEqual(await lost('.024999999,!0),find', '.024999999,!1),find'), [['hud-log-solid'], 1]);
    assert.deepEqual(await lost('n+=35}while', 'n+=36}while'), [['hud-log', 'hud-log-solid'], 1]);
    assert.deepEqual(await lost('col.a * alpha * v_fadeOutAlpha', 'col.a * v_fadeOutAlpha'), [['hud-log', 'hud-log-rows'], 1]);
    // the same line in a second shader: which one is the log's cannot be told
    assert.deepEqual(await lost('var shaders=[', 'var shaders=["outColor0 = vec4(texel.rgb, v_fadeOutAlpha * texel.a);",'), [['hud-log', 'hud-log-rows'], 1]);
});

test('a part with no choice gets no edit, and a layout with none leaves the game file as it is', async () => {
    const one = await startGame({ radar: RADAR });
    assert.deepEqual(one.hooked, ['hud-radar']);
    // the same list as the status command prints
    assert.deepEqual([...one.page.page.__kaspInjector.hooks].filter((name) => name.startsWith('hud-')), ['hud-radar']);
    // the parts that are elements of the game's page are a style sheet's (hud-page.test.mjs): all of them changed is no edit either
    const place = { at: 'middle', x: 10, y: 20, size: 150, edge: true };
    const onPage = Object.fromEntries(['rank', 'name', 'xpBar', 'xpText', 'fullscreen', 'pause', 'table', 'fps', 'ping'].map((name) => [name, { place, solid: 40, colours: { text: '#ff4fd8', icon: '#ff4fd8', ground: '#ff4fd8', fill: '#ff4fd8' } }]));
    for (const text of [null, layout({}), layout(onPage), 'broken', '{"v":2,"parts":{"radar":{"off":true}}}']) {
        const { run, hooked, radar, where } = await startGame(text);
        assert.deepEqual(hooked, []);
        assert.ok(run.patchedCode.endsWith(GAME), text);
        assert.deepEqual(where(radar), [24, 100, 150, 150]);
    }
});

test('an error in one part puts it back at the game\'s place for good, says so once, and leaves the other parts alone', async () => {
    const { game, where, row, radar, warnings } = await startGame({ radar: RADAR, repair: KIT });
    // the whole part's place throws while its background is asked
    radar.bad = true;
    assert.deepEqual(where(child(radar)), [24, 100, 150, 150]);
    radar.bad = false;
    assert.deepEqual(where(radar), [24, 100, 150, 150]);
    const mark = game.dot(94, 170, 10, 10, 0, 0);
    radar.add(mark);
    assert.deepEqual([mark.par, own(mark)], [radar, []]);
    // the next battle's radar is not touched any more
    assert.deepEqual(own(game.radar().vis), []);
    assert.equal(warnings().length, 1);
    const [kit] = row('FIRST_AID');
    assert.deepEqual(where(kit), [1830, 657, 66, 66]);
    // a picture that cannot be walked is still added by the game
    const odd = game.dot(0, 0, 1, 1, 0, 0);
    odd.each = null;
    kit.add(odd);
    assert.deepEqual([odd.par, warnings().length], [kit, 2]);
});

test('a window of no size leaves the game its own numbers, and the part is moved again after it', async () => {
    const { game, screen, where, radar, warnings } = await startGame({ radar: RADAR });
    screen.c = NaN;
    assert.deepEqual(where(radar), [NaN, 100, 150, 150]);
    screen.c = 1920;
    game.size.now = 0;
    assert.deepEqual(where(radar).slice(2), [0, 0]);
    game.size.now = 1;
    assert.deepEqual(where(radar), [1791, 487.5, 105, 105]);
    assert.equal(warnings().length, 0);
});

test('game code that changed: that edit alone is left out, with one warning', async () => {
    const without = async (from, to) => {
        const page = await openPage({ kasp_hud: layout({ radar: RADAR, repair: KIT, health: { solid: 50, colours: { fill: '#ff4fd8' } } }) });
        assert.ok(GAME.includes(from), from);
        const { hooked } = await page.giveBundle(NAME, GAME.replace(from, to));
        return [hooked.filter((name) => name.startsWith('hud-')), page.lines.warn.filter((line) => /battle screen's|hud-[a-z-]+ hook/.test(line)).length];
    };
    for (const [from, to] of [['HudRectInfo(', 'Other('], ['.sc.put(t,this,n)', '.sc.put(this,t,n)'], ['n.drop(t),this', 'this'], ['.each(t)}while', '.each(n)}while'], ['s.seen()&&', ''], ['this.so=t', 'this.so=1*t']]) {
        assert.deepEqual(await without(from, to), [['hud-health-colour'], 1], from);
    }
    assert.deepEqual(await without('"radarVisual"', '"other"'), [['hud-supplies', 'hud-health', 'hud-health-colour'], 1]);
    assert.deepEqual(await without('Invalid supply type ', 'Other '), [['hud-radar', 'hud-health', 'hud-health-colour'], 1]);
    // the bar is made another way: its colours still go in
    assert.deepEqual(await without('.at(Qb,.5,1)', '.at(Qb,1,1)'), [['hud-radar', 'hud-supplies', 'hud-health-colour'], 1]);
    // each of the buttons made in a place of its own is left out alone
    const buttons = { nuclear: KIT, emoji: KIT, overdrive: KIT };
    const lost = async (from, to) => {
        const page = await openPage({ kasp_hud: layout(buttons) });
        assert.ok(GAME.includes(from), from);
        const { hooked } = await page.giveBundle(NAME, GAME.replace(from, to));
        return [hooked.filter((name) => name.startsWith('hud-')), page.lines.warn.filter((line) => /hud-[a-z-]+ hook/.test(line)).length];
    };
    assert.deepEqual(await lost('n.wait(),n.setSeen', 'n.wait(1),n.setSeen'), [['hud-supplies', 'hud-emoji', 'hud-overdrive'], 1]);
    assert.deepEqual(await lost('Invalid supply type ', 'Other '), [['hud-emoji', 'hud-overdrive'], 1]);
    assert.deepEqual(await lost('"emojiCooldownElement"', '"other"'), [['hud-supplies', 'hud-nuclear', 'hud-overdrive'], 1]);
    assert.deepEqual(await lost('new Row(t.centred,_,h,', 'new Row(t.centred,h,_,'), [['hud-supplies', 'hud-nuclear', 'hud-overdrive'], 1]);
    assert.deepEqual(await lost('this.st.on(1);', 'this.st.on(3);'), [['hud-supplies', 'hud-nuclear', 'hud-emoji'], 1]);
    // the bar has other colours: neither
    assert.deepEqual(await without('this.fi=C(3390463)', 'this.fi=C(3390464)'), [['hud-radar', 'hud-supplies'], 2]);
});

const folder = path.join(ROOT, 'scripts', 'game-update-check', 'bundles');
const files = fs.existsSync(folder) ? fs.readdirSync(folder).filter((name) => name.endsWith('.js')) : [];
test('every name and every place is found in every saved game file', { skip: files.length === 0 ? 'no saved game file' : false }, async () => {
    const contents = "export * from './src/hud_parts'; export * from './src/hud_score'; export * from './src/hud_log'; export * from './src/hud_tank'; export { findHudLooks } from './src/hud_buttons'; export * from './src/hud_pictures'; export { findShape } from './src/patch_search';";
    const built = await build({ stdin: { contents, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'esm', write: false });
    const hud = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
    for (const file of files) {
        const code = fs.readFileSync(path.join(folder, file), 'utf8');
        const warnings = [];
        const names = hud.findHudNames(code, (line) => warnings.push(line));
        const warn = (line) => warnings.push(line);
        const edits = [hud.patchHudRadar(code, warn), hud.patchHudSupplies(code, warn), hud.patchHudHealth(code, warn), hud.patchHudNuclear(code, warn), hud.patchHudOverdrive(code, warn)];
        // the score's five parts: 4 pictures, 2, the clock's 3 fields, 2 and 4, all the score's own, and the rows of the points: one with each
        // number, and one of two with the clock
        const [score, ...others] = hud.patchHudScore(code, new Set(hud.HUD_SCORE), warn);
        assert.deepEqual([others.length, score.length, /=function\(t\)\{$/.test(code.slice(0, score.at))], [0, 0, true], file);
        assert.deepEqual([...score.text.matchAll(/score\("(\w+)",\[((?:this(?:\.[\w$]+){2},?)+)\](,kaspSigns\((?:this\.[\w$]+(?:\|\|)?)+\))?\);/g)].map(([, name, fields, signs]) => [name, new Set(fields.split(',')).size, new Set(signs?.match(/this\.[\w$]+/g)).size]), [['scoreBlue', 4, 1], ['barBlue', 2, 0], ['clock', 3, 2], ['barRed', 2, 0], ['scoreRed', 4, 1]], file);
        assert.match(score.text, /^var kaspSigns=function\(t\)\{var n=\[\];if\(t\)for\(var i=t(?:\.[\w$]+(?:\(\))?){3};i\.[\w$]+\(\);\)n\.push\(i\.[\w$]+\(\)\);return n\};window\./, file);
        // the kill log: where it is added, its lines' start, its two shaders; the score's four grounds
        const log = { place: { at: 'left', x: 0, y: 0, size: 100 }, solid: 50 };
        const logs = [hud.patchHudLog(code, log, warn), hud.patchHudLogRows(code, log, warn), hud.patchHudLogSolid(code, log, warn)];
        assert.deepEqual(logs.map((one) => one?.length), [1, 1, 2], file);
        assert.deepEqual(logs.flat().map(({ at, length, text }) => text.replace(code.slice(at, at + length), '')), ['window.__kaspHud.part("log",)', '0*()', ' * 0.50', ' * 0.50'], file);
        const grounds = hud.patchHudScoreGrounds(code, new Map(['scoreBlue', 'barBlue', 'barRed', 'scoreRed'].map((name) => [name, { colours: { ground: '#ff4fd880' } }])), warn);
        assert.deepEqual(grounds.map(({ text }) => /ground\("(\w+)"/.exec(text)[1]), ['barBlue', 'scoreBlue', 'barRed', 'scoreRed'], file);
        // the reload bar and the effects, whose row starts from a side; the tank's point
        const tank = { place: { at: 'left', x: 0, y: 0, size: 150 } };
        edits.push(hud.patchHudReload(code, warn), hud.patchHudEffects(code, { place: { ...tank.place, at: 'bottom' } }, warn));
        const [call, one, start] = hud.patchHudEffects(code, tank, warn);
        assert.match(call.text, /^window\.__kaspHud\.effect\([\w$]+\.[\w$]+,[\w$]+\.[\w$]+,t\.[\w$]+,[\w$]+\.[\w$]+\(\)\);$/, file);
        assert.deepEqual([one, start].map(({ at, length, text }) => [code.slice(at, at + length), text]), [['0', '1'], ['return-i/2}(0,r)', 'return t?0:-i/2}(t,r)']], file);
        const [yellow] = hud.patchHudReloadColours(code, { fill: '#ff4fd8' }, warn);
        assert.match(yellow.text, /^new [\w$]+\(t\.[\w$]+\(\)\.[\w$]+\(\),[\w$]+\(16732120\),[\w$]+\(3158064\),[\w$]+\(\)\)$/, file);
        assert.match(hud.patchHudReloadColours(code, { rest: '#2b105280' }, warn)[0].text, /^Object\.assign\(new [\w$]+\(.*\),\{[\w$]+:function\(.*\}\}\)$/, file);
        const point = hud.findHudPoint(code, new Map([['reload', tank]]), warn);
        assert.ok(code.includes(`.${point.x}=this.${point.x},`) && code.includes(`.${point.y}=this.${point.y}`), file);
        // (not even looked for when no part needs it)
        const never = (line) => assert.fail(line);
        assert.equal(hud.findHudPoint('', new Map([['radar', tank], ['health', { solid: 50 }], ['effects', { place: { ...tank.place, size: 100 } }]]), never), null);
        assert.equal(hud.findHudPoint('', new Map([['reload', { ...tank, off: true }]]), never), null);
        // (a row that is not there starts nowhere)
        assert.equal(hud.patchHudEffects(code, { ...tank, off: true }, warn).length, 1);
        // (in the game since December 2026)
        if (code.includes('"emojiCooldownElement"')) edits.push(hud.patchHudEmoji(code, warn));
        // what hangs on the buttons, all of it asked for (the emoji button is not in the older files)
        const every = Object.fromEntries(['key', 'letter', 'count', 'wait', 'ring', 'rest', 'percent', 'icon', 'ground'].map((name) => [name, '#ff4fd880']));
        const asked = ['repair', 'nuclear', 'grenade', 'overdrive', ...(edits.length === 8 ? ['emoji'] : [])];
        const looks = hud.findHudLooks(code, new Map(asked.map((name) => [name, { colours: every }])), warn);
        assert.deepEqual([...looks.on.keys()].sort(), ['flag', 'nuclear', 'overdrive', 'ring', 'supply', ...(edits.length === 8 ? ['emoji'] : [])].sort(), file);
        for (const field of ['edge', 'arc', 'roundBox', 'batch']) assert.notEqual(looks.colours[field], null, `${file} ${field}`);
        // the pictures: the sheet, both devices' icons and the ground; the emoji button's three; the overdrive's ground
        const recoloured = new Map([...asked, 'turret', 'hull'].map((name) => [name, { colours: every }]));
        assert.match(hud.findHudImage(code, warn), /^[\w$]+$/, file);
        const painted = [hud.patchHudRowPictures(code, recoloured, warn), hud.patchHudEmojiPictures(code, recoloured, warn), hud.patchHudOverdriveGround(code, recoloured, warn)];
        assert.deepEqual(painted.map((one) => one?.length ?? 0), [4, edits.length === 8 ? 3 : 0, 1], file);
        for (const { at, length, text } of painted.flatMap((one) => one ?? [])) {
            const had = code.slice(at, at + length);
            assert.ok(/^[\w$]+(\(\))?(\.[\w$]+\(\))*$/.test(had) && text.includes(had) && text.includes('window.__kaspHudPictures.'), `${had} => ${text}`);
        }
        // the effects' pictures, the player's own row only, and the kill log's sheet with the weapons' names
        const signs = new Map([['effects', { colours: { ground: '#ff4fd8' } }], ['log', { colours: { mark: '#ff4fd8' } }]]);
        const [[behind], [marks]] = [hud.patchHudEffectsGround(code, signs, warn), hud.patchHudLogMarks(code, signs, warn)];
        const steps = 'function\\(t\\)\\{return t\\.[\\w$]+\\(\\)\\},function\\(t\\)\\{return [\\w$]+\\.[\\w$]+\\(t\\)\\}';
        assert.match(behind.text, new RegExp(`^window\\.__kaspHudPictures\\.effect\\([\\w$]+\\.[\\w$]+\\(\\),${steps}\\)$`), file);
        assert.match(marks.text, new RegExp(`^window\\.__kaspHudPictures\\.marks\\([\\w$]+\\(\\)\\.[\\w$]+\\([\\w$]+\\(\\)\\),${steps},t,\\["railgun","gauss",.*"demoman"\\]\\)$`), file);
        assert.ok(!/standart|premium|neutral|player_|blue|red_/.test(marks.text), file);
        // the remove method is written once, as the add one
        assert.equal(code.split(`.${names.remove}=`).length, 2, `${file} ${names.remove}`);
        assert.equal(hud.findHudLooks(code, new Map([['mine', { solid: 50 }], ['repair', { off: true, colours: every }], ['health', { colours: { fill: '#ff4fd8' } }]]), warn).on.size, 0);
        const colours = hud.patchHudHealthColours(code, { fill: '#ff4fd8', rest: '#2b1052' }, warn);
        const faint = hud.patchHudHealthColours(code, { rest: '#2b105280' }, warn);
        assert.match(faint[1].text, /^Object\.assign\(new [\w$]+\(.*\),\{[\w$]+:function\(.*\}\}\)$/, file);
        assert.deepEqual(faint.map(({ at, length }) => code.slice(at, at + length).slice(0, 4)), ['(315', 'new '], file);
        assert.deepEqual(warnings, [], file);
        // the game's own rule for the parts on its left and right sides (sideOf, src/hud_choices.ts): a new one would put a moved part beside its place
        assert.ok(hud.findShape(code, '«wide»=«high»*Math.min(«shape»,16/9),«rest»=«all»-«wide»,«side»=«rest»/2;i.«left»(«side»+«share»*«wide»+(«rest»+«more»)*«off»),'), `${file} sides`);
        // each of these methods is written once for all the battle's pictures, so a picture's own one hides the only one there is
        for (const method of [names.place, names.add, names.each, names.draw]) assert.equal(code.split(`.${method}=`).length, 2, `${file} ${method}`);
        // how solid a picture is has a few kinds of its own, and the drawing reads it by this name
        assert.ok(code.includes(`(1,1,1,this.${names.solid}())`), `${file} ${names.solid}`);
        assert.deepEqual(edits.map((one) => one.length), edits.map(() => 1), file);
        for (const [{ at, length, text }] of edits) if (length > 0) assert.ok([`,${code.slice(at, at + length)}`, `(${code.slice(at, at + length)})`].some((given) => text.includes(given)), text);
        assert.deepEqual(colours.map(({ at, length, text }) => [code.slice(at, at + length), text]), [['(3390463)', `(${0xff4fd8})`], ['(3158064)', `(${0x2b1052})`]], file);
    }
});

test("with the editor's switch off the battle is the game's own, whatever is saved, and on again it is the player's", async () => {
    const parts = { radar: RADAR, repair: KIT, health: { colours: { fill: '#ff4fd8' } } };
    const [off, never, on] = await Promise.all([startGame(parts, GAME, { kasp_hudedit: '0' }), startGame(null), startGame(parts, GAME, { kasp_hudedit: '1' })]);
    assert.deepEqual([off.hooked, off.warnings()], [[], []]);
    assert.equal(off.run.patchedCode, never.run.patchedCode);
    assert.deepEqual([off, never, on].map(({ page }) => Object.hasOwn(page.page, '__kaspHud')), [false, false, true]);
    assert.deepEqual([off.where(off.radar), on.where(on.radar)], [[24, 100, 150, 150], [1791, 487.5, 105, 105]]);
    assert.deepEqual(on.hooked, ['hud-radar', 'hud-supplies', 'hud-health-colour']);
});
