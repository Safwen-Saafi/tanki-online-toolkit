// The battle screen's parts that are elements of the game's page (src/hud_page.ts, build-plan 52e): the style sheet made from the player's
// choices. Its sums are worked out here as a browser would and must give the box the editor's page shows (hud_editor_sums.ts); and the file
// that puts it on the page (src/modules/battle/hud_page_sheet.ts) does it once, and only when there is something to change.
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';

let hud;

const load = async (options) => (await build({ bundle: true, format: 'esm', write: false, ...options })).outputFiles[0].text;
const run = (text) => import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`);

before(async () => {
    const contents = "export * from './src/hud_page'; export * from './src/hud_choices'; export * from './src/modules/screens/hud_editor_sums';";
    hud = await run(await load({ stdin: { contents, resolveDir: ROOT, loader: 'ts' } }));
});

const BATTLE = '.BattleHudComponentStyle-hudContainer';
const BLOCK = `${BATTLE} .UserInfoContainerStyle-containerProgressMainScreen`;
// one rem is 16 pixels at 1080 high; the game works it out from the window
const WINDOWS = [[1920, 1080], [1920, 953], [2560, 1080], [1000, 900]].map(([w, h]) => ({ w, h, unit: Math.min((h * 1600) / 1080 / 100, w / 100) / 16, edge: true }));

// a sheet as rules: what they are on, and what they say
const rulesOf = (parts, folder) => {
    const sheet = hud.hudSheet(hud.readHudChoices(JSON.stringify({ v: 1, parts })), folder);
    return (sheet?.rules ?? []).map((text) => {
        const [, on, lines] = /^(.+?) \{ (.+) \}$/.exec(text);
        return { on, says: Object.fromEntries(lines.split(' !important;').map((line) => line.trim()).filter(Boolean).map((line) => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 2)])) };
    });
};

// Where the browser draws a part with these rules: it stands where the game has it, `translate` moves it, `scale` grows it from its origin.
function drawn(name, says, stage) {
    if (name === 'news') return drawnNews(says, stage);
    const { w, h, unit } = stage;
    const home = hud.HUD_PAGE_HOMES[name];
    const own = { w: home.w * unit, h: home.h * unit };
    const from = { x: home.at === 'top-right' ? w + home.x * unit - own.w : home.x * unit, y: (home.down ?? 0) * h + home.y * unit };
    const { translate = '', scale = '1', 'transform-origin': origin = '0% 0%' } = says;
    const moves = [...translate.matchAll(/calc\((-?[\d.]+) \* \(100v([wh]) - 100%\)(?: - ([\d.]+)vh)? \+ (-?[\d.]+)rem\)/g)].map(([, share, side, less = 0, rem]) => share * ({ w, h }[side] - own[side]) - (less * h) / 100 + rem * 16 * unit);
    const [dx, dy] = moves.length === 0 ? [0, 0] : moves;
    const [ox, oy] = origin.split(' ').map((share) => Number.parseFloat(share) / 100);
    const size = Number(scale);
    return { x: from.x + dx + own.w * ox * (1 - size), y: from.y + dy + own.h * oy * (1 - size), w: own.w * size, h: own.h * size };
}
// The battle messages' box is as big as the window and starts at 10% of its height (read in the game's code); its messages run down from its
// top, or up from its bottom, each with 8 under it. The two samples: 35 high each, one of them as wide as the part.
function drawnNews(says, { w, h, unit }) {
    const { translate = '0rem calc(0vh + 0rem)', scale = '1', 'transform-origin': origin = '0% 0%', 'align-items': side = 'center', 'flex-direction': way = 'column' } = says;
    const [, dx, share, dy] = /^(-?[\d.]+)rem calc\((-?[\d.]+)vh \+ (-?[\d.]+)rem\)$/.exec(translate).map(Number);
    const [ox, oy] = origin.split(' ').map((part) => Number.parseFloat(part) / 100);
    const size = Number(scale);
    const wide = hud.HUD_PAGE_HOMES.news.w * unit;
    const [high, gap] = [35 * unit, 8 * unit];
    // in the box, before it is moved and grown
    const x = { 'flex-start': 0, center: (w - wide) / 2, 'flex-end': w - wide }[side];
    const y = way === 'column' ? 0 : h - 2 * (high + gap);
    // (going up, the last gap is under the first message)
    const tall = 2 * high + gap;
    return { x: dx * 16 * unit + w * ox + (x - w * ox) * size, y: 0.1 * h + (share * h) / 100 + dy * 16 * unit + h * oy + (y - h * oy) * size, w: wide * size, h: tall * size };
}
const near = (a, b, what) => {
    for (const side of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(a[side] - b[side]) < 0.05, `${what}: ${side} ${a[side]} and ${b[side]}`);
};

test('the battle draws each part where and as big as the editor shows it, on every point, in every window', () => {
    for (const stage of WINDOWS) {
        for (const name of hud.HUD_PAGE_NAMES) {
            const shape = hud.shapeOf(new Map(), name, stage);
            near(drawn(name, {}, stage), hud.boxOf(shape, hud.homeOf(name, stage).place, stage), `${name}, not changed`);
            for (const at of Object.keys(hud.HUD_POINTS)) {
                for (const size of [50, 100, 175]) {
                    const place = { at, x: 37, y: -21, size, edge: true };
                    const [{ says }] = rulesOf({ [name]: { place } });
                    near(drawn(name, says, stage), hud.boxOf(shape, place, stage), `${name}, ${at}, ${size}%, ${stage.w} by ${stage.h}`);
                }
            }
        }
    }
});

test('a part of the page hangs on the window\'s own edges, so a moved one stays beside the others in any window', () => {
    const [full, normal, wide] = WINDOWS;
    const from = hud.membersOf(new Map(), ['xpBar'], full);
    const [moved] = hud.movedPlaces(from, 0, 40, full);
    assert.deepEqual(moved, { at: 'top-left', x: 95, y: 83, size: 100, edge: true });
    for (const stage of [normal, wide]) assert.ok(Math.abs(hud.boxOf(from[0].shape, moved, stage).x - 95 * stage.unit) < 0.001);
    // a spot of the window too: against its edge, not the canvas parts' side
    assert.equal(hud.spotPlaces(hud.membersOf(new Map(), ['xpBar'], wide), 'left', wide)[0].x, 24);
    // the rank and what stands beside it are moved and sized as one
    const names = hud.HUD_ROWS.you;
    assert.deepEqual(hud.namesOf({ name: 'name', whole: true }), names);
    const row = hud.sizedPlaces(hud.membersOf(new Map(), names, full), 150, full);
    assert.deepEqual(row.map(({ at, size, edge }) => [at, size, edge]), names.map(() => ['top-left', 150, true]));
});

test("the editor's measure of the player's name and numbers is their width", () => {
    const stage = { ...WINDOWS[0], wide: { name: 260, xpText: 150 } };
    assert.deepEqual(['name', 'xpText', 'xpBar', 'rank'].map((name) => hud.shapeOf(new Map(), name, stage).w), [260, 150, 200, 70]);
});

test('nothing changed is no sheet, and a part that is not changed has no rule', () => {
    assert.equal(hud.hudSheet(hud.readHudChoices(null)), null);
    assert.equal(hud.hudSheet(hud.readHudChoices(JSON.stringify({ v: 1, parts: { radar: { off: true }, teams: { colours: { allies: '#ffffff' } } } }))), null);
    for (const name of hud.HUD_PAGE_NAMES) {
        const on = rulesOf({ [name]: { solid: 50 } });
        const others = hud.HUD_PAGE_NAMES.filter((other) => other !== name).map((other) => rulesOf({ [other]: { solid: 50 } })[0].on);
        assert.ok(on.every((one) => !others.includes(one.on)), name);
    }
});

test("every rule is inside the battle's own box, so the lobby's top bar stays as it is", () => {
    const place = { at: 'middle', x: 0, y: 0, size: 120 };
    const all = rulesOf({ rank: { place, solid: 40 }, name: { place, colours: { text: '#ff4fd8' } }, xpBar: { place, colours: { fill: '#ff4fd8', rest: '#00000080' } }, xpText: { place, colours: { text: '#ff4fd8', next: '#123456', icon: '#00ff00' } },
        pause: { place, colours: { ground: '#ff4fd8', text: '#123456', icon: '#00ff00' } }, ping: { place } });
    assert.equal(all.length, 13);
    for (const { on } of all) for (const one of on.split(', ')) assert.ok(one.startsWith(`${BATTLE} `), one);
});

test('the bar and the name are found with the menu of the name open and closed', () => {
    const [bar] = rulesOf({ xpBar: { off: true } });
    const [name] = rulesOf({ name: { off: true } });
    const [numbers] = rulesOf({ xpText: { off: true } });
    assert.deepEqual([name.on, bar.on, numbers.on], [`${BLOCK} > :first-child`, `${BLOCK} > :nth-last-child(2)`, `${BLOCK} > .UserInfoContainerStyle-containerParameterProgress`]);
});

test('an off part is only hidden: it keeps its room, and the name can still be read by the kill sounds', () => {
    const off = (name) => rulesOf({ [name]: { off: true, solid: 50, place: { at: 'top', x: 0, y: 0, size: 100 } } }).map(({ says }) => says);
    for (const name of hud.HUD_PAGE_NAMES) if (name !== 'chatBox') assert.deepEqual(off(name), [{ visibility: 'hidden' }], name);
    // the box one types in is never off, whatever was saved: the player would type blind
    assert.deepEqual([off('chatBox').length, off('chatBox')[0].visibility, off('chatBox')[0].opacity], [1, undefined, '0.5']);
    assert.equal(hud.hudSheet(hud.readHudChoices(JSON.stringify({ v: 1, parts: { chatBox: { off: true } } }))), null);
});

test('the chat box and the battle messages: each in its own box of the battle screen, their background on the piece that has one', () => {
    const ground = { colours: { ground: '#ff4fd880' } };
    assert.deepEqual(rulesOf({ chatBox: { solid: 40, ...ground } }), [
        { on: `${BATTLE} .BattleChatComponentStyle-rootDesktop`, says: { opacity: '0.4' } },
        { on: `${BATTLE} .BattleChatComponentStyle-rootDesktop [class*="BattleChatComponentStyle-inputContainer"]`, says: { 'background-color': '#ff4fd880' } },
    ]);
    assert.deepEqual(rulesOf({ news: { solid: 40, ...ground } }), [
        { on: `${BATTLE} .BattleMessagesComponentStyle-container`, says: { opacity: '0.4' } },
        { on: `${BATTLE} .BattleMessagesComponentStyle-container .BattleMessagesComponentStyle-message`, says: { 'background-color': '#ff4fd880' } },
    ]);
});

test('the battle messages stand on the side they hang on, and go up only at the bottom of the window', () => {
    for (const [at, [across, down]] of Object.entries(hud.HUD_POINTS)) {
        const [{ says }] = rulesOf({ news: { place: { at, x: 0, y: 0, size: 100, edge: true } } });
        assert.deepEqual([says['align-items'], says['flex-direction']], [['flex-start', 'center', 'flex-end'][across * 2], down === 1 ? 'column-reverse' : undefined], at);
    }
});

test('each colour goes on its own piece, as solid as the player says, with the dark round the letters fading with them', () => {
    const [name] = rulesOf({ name: { colours: { text: '#ff4fd880' } } });
    assert.equal(name.on, `${BLOCK} > :first-child:not(:hover), ${BLOCK} > :first-child:not(:hover) *`);
    assert.deepEqual(name.says, { color: '#ff4fd880', 'text-shadow': '0 0 0.25em rgb(0 0 0 / 0.25098)' });

    const bar = rulesOf({ xpBar: { colours: { fill: '#ff4fd8' } } });
    assert.deepEqual(bar, [{ on: `${BLOCK} > :nth-last-child(2)::after`, says: { 'background-color': '#ff4fd8' } }]);
    assert.deepEqual(rulesOf({ xpBar: { colours: { rest: '#00000000' } } }), [{ on: `${BLOCK} > :nth-last-child(2)`, says: { 'background-color': '#00000000' } }]);

    // the numbers: the game fades the whole of them and the second one again. The fades go, and what is not picked keeps its look.
    const [box, has, next, sign] = rulesOf({ xpText: { colours: { text: '#ffffff' } } });
    assert.deepEqual([box.says, has.says.color, has.says['text-shadow'], next.says.color, next.says.opacity, sign.says], [{ opacity: '1' }, '#ffffff', '0 0 0.25em rgb(0 0 0 / 0.5)', '#76ff337a', '1', { opacity: '0.8' }]);
    assert.equal(rulesOf({ xpText: { solid: 30, colours: { text: '#ffffff' } } })[0].says.opacity, '0.3');
    // ... and see-through letters leave no dark behind
    assert.equal(rulesOf({ xpText: { colours: { text: '#ffffff00' } } })[1].says['text-shadow'], '0 0 0.25em rgb(0 0 0 / 0)');
});

test('the XP sign is painted by a filter only when it has a colour of its own', () => {
    const paints = (colours) => hud.hudSheet(hud.readHudChoices(JSON.stringify({ v: 1, parts: { xpText: { colours } } }))).paints;
    assert.deepEqual(paints({ text: '#ffffff' }), []);
    assert.deepEqual(paints({ icon: '#ff4fd8' }), [{ id: 'kasp-hud-paint-xpText', colour: '#ff4fd8', solid: 1 }]);
    assert.deepEqual(paints({ icon: '#ff4fd800' })[0].solid, 0);
    assert.equal(rulesOf({ xpText: { colours: { icon: '#ff4fd8' } } }).at(-1).says.filter, 'url("#kasp-hud-paint-xpText")');
});

const HUD = 'BattleHudComponentStyle';
const FPS = `${BATTLE} .BattleHudFpsComponentStyle-container`;

test('the three buttons: each colour on its own piece of its own button, the pictures by a filter each', () => {
    const places = { fullscreen: 'fullScreenButton', pause: 'pauseButton', table: 'tabButton' };
    for (const [name, look] of Object.entries(places)) {
        const on = `${BATTLE} .${HUD}-${look}`;
        assert.deepEqual(rulesOf({ [name]: { solid: 40 } }), [{ on, says: { opacity: '0.4' } }]);
        assert.deepEqual(rulesOf({ [name]: { colours: { ground: '#ff4fd880' } } }), [{ on, says: { 'background-color': '#ff4fd880' } }]);
        // (the key may not be there: the game's setting. The full screen button's picture is another one in full screen)
        assert.deepEqual(rulesOf({ [name]: { colours: { text: '#000000' } } }), [{ on: `${on} > :not(img)`, says: { color: '#000000' } }]);
        assert.deepEqual(rulesOf({ [name]: { colours: { icon: '#00ff0080' } } }), [{ on: `${on} > img`, says: { filter: `url("#kasp-hud-paint-${name}")` } }]);
    }
    const colours = { icon: '#ff4fd8' };
    const { paints } = hud.hudSheet(hud.readHudChoices(JSON.stringify({ v: 1, parts: { fullscreen: { colours }, pause: { colours: { icon: '#00ff0080' } }, table: { colours }, xpText: { colours } } })));
    assert.deepEqual(paints.map(({ id, colour }) => [id.slice('kasp-hud-paint-'.length), colour]).sort(), [['fullscreen', '#ff4fd8'], ['pause', '#00ff00'], ['table', '#ff4fd8'], ['xpText', '#ff4fd8']]);
});

test("FPS and ping: moved, sized, faded and off, and never a colour of ours, whatever was saved", () => {
    for (const [name, child] of [['fps', ':first-child'], ['ping', ':last-child']]) {
        assert.deepEqual(rulesOf({ [name]: { solid: 50, colours: { text: '#ff4fd8', number: '#00ffff' } } }), [{ on: `${FPS} > ${child}`, says: { opacity: '0.5' } }]);
        // (52e gave them colours for a day: one saved then is as if it were not there)
        assert.equal(hud.hudSheet(hud.readHudChoices(JSON.stringify({ v: 1, parts: { [name]: { colours: { number: '#00ffff' } } } }))), null);
    }
});

test('a moved row keeps the gaps the game has in it', () => {
    const [stage] = WINDOWS;
    for (const names of [hud.HUD_ROWS.you, hud.HUD_ROWS.screen, hud.HUD_ROWS.rates]) {
        for (const [dx, dy] of [[-333, 217], [0, 40], [-1700, 700]]) {
            const moves = hud.movedPlaces(hud.membersOf(new Map(), names, stage), names === hud.HUD_ROWS.you ? -dx : dx, dy, stage).map((place, i) => {
                const [{ says }] = rulesOf({ [names[i]]: { place } });
                const [was, is] = [drawn(names[i], {}, stage), drawn(names[i], says, stage)];
                return [is.x - was.x, is.y - was.y];
            });
            for (const move of moves) move.forEach((n, i) => assert.ok(Math.abs(n - moves[0][i]) <= 0.5, `${names}: ${JSON.stringify(moves)}`));
        }
    }
});

test('a moved, sized or hidden button leaves the others where they are: nothing in its rules changes the column', () => {
    const place = { at: 'bottom', x: 0, y: -200, size: 200, edge: true };
    for (const name of ['fullscreen', 'pause', 'table', 'fps', 'ping']) {
        const [{ says }] = rulesOf({ [name]: { place, solid: 70 } });
        assert.deepEqual(Object.keys(says).sort(), ['opacity', 'scale', 'transform-origin', 'translate'], name);
        assert.deepEqual(rulesOf({ [name]: { off: true } }).map((one) => one.says), [{ visibility: 'hidden' }]);
    }
});

// ---- a full theme's frames (build-plan 52h) ----

const BASE = `chrome-extension://${'a'.repeat(32)}/hud_editor/`;
const FOLDER = `${BASE}demonic/`;
// each frame's rule: its file, how much of its sides keeps its shape in the file's pixels and on the screen, and how far it goes out
const frameOf = (says) => {
    const [, file, ...numbers] = /^url\("chrome-extension:\/\/a+\/hud_editor\/demonic\/([\w-]+)\.png"\) 0 ([\d.]+) 0 ([\d.]+) fill \/ 0 ([\d.]+)(?:rem)? 0 ([\d.]+)(?:rem)? \/ ([\d.]+)(?:rem)? ([\d.]+)(?:rem)? ([\d.]+)(?:rem)? ([\d.]+)(?:rem)?$/.exec(says['border-image']);
    const [cutRight, cutLeft, right, left, ...out] = numbers.map(Number);
    return { file, cut: [cutRight, cutLeft], ends: [right, left].map((n) => n * 16), out: out.map((n) => n * 16) };
};

test('with a theme each framed part has one picture round it, that is as big as the file is, with nothing changed too', () => {
    const rules = rulesOf({}, FOLDER).filter(({ says }) => says['border-image'] !== undefined);
    const chat = '.BattleChatComponentStyle-rootDesktop:has([class*="BattleChatComponentStyle-inputContainer"])';
    assert.deepEqual(rules.map(({ on, says }) => [on.replace(`${BATTLE} `, ''), frameOf(says).file]), [
        ['.UserInfoContainerStyle-titleRankIcon', 'rank'],
        ['.UserInfoContainerStyle-containerProgressMainScreen > :nth-last-child(2)', 'xp'],
        [`.${HUD}-fullScreenButton`, 'top-button'],
        [`.${HUD}-pauseButton`, 'top-button'],
        [`.${HUD}-tabButton`, 'top-button'],
        // (while somebody types)
        [chat, 'chat-box'],
        // (... and the translation buttons are on)
        [`:root[data-kasp-chat-buttons] ${chat}`, 'chat-box-wide'],
        ['.BattleMessagesComponentStyle-container .BattleMessagesComponentStyle-message', 'news'],
    ]);
    const boxes = { rank: 'rank', xp: 'xpBar', 'top-button': 'pause', 'chat-box': 'chatBox', 'chat-box-wide': 'chatBox', news: null };
    for (const { file, cut, ends, out: [top, right, bottom, left] } of rules.map(({ says }) => frameOf(says))) {
        const png = fs.readFileSync(path.join(ROOT, 'extension', 'hud_editor', 'demonic', `${file}.png`));
        const [wide, high] = [png.readUInt32BE(16), png.readUInt32BE(20)];
        // (a battle message is 35 high and as wide as its words; a button of the corner is as wide as its words too, 33 high)
        const { w: usual, h } = boxes[file] === null ? { w: wide / 2 - left - right, h: 35 } : { ...hud.HUD_PAGE_HOMES[boxes[file]], ...(file === 'top-button' ? { w: wide / 2 - left - right } : {}) };
        const w = file === 'chat-box-wide' ? hud.HUD_CHAT_WIDE : usual;
        assert.deepEqual([(w + left + right) * 2, (h + top + bottom) * 2], [wide, high], file);
        // the ends are as big on the screen as in the file, two of its pixels for one
        assert.deepEqual(cut, ends.map((n) => n * 2), file);
        assert.ok(cut[0] + cut[1] < wide);
    }
    assert.deepEqual([...new Set(rules.map(({ says }) => frameOf(says).file))].sort(), [...hud.HUD_PAGE_FILES].sort());
});

test("with a theme the name, the bar and the numbers stand clear of the rank's plate, and the ends of a corner button beside its words", () => {
    const moved = (choices, folder) => rulesOf(choices, folder).filter(({ says }) => says.translate !== undefined).map(({ on, says }) => [on.replace(`${BATTLE} .UserInfoContainerStyle-containerProgressMainScreen > `, ''), says.translate]);
    assert.deepEqual(moved({}, FOLDER), [[':first-child', '0.4375rem'], [':nth-last-child(2)', '0.4375rem'], ['.UserInfoContainerStyle-containerParameterProgress', '0.4375rem']]);
    // not without a theme, and one he has moved stands where he put it
    assert.deepEqual(moved({ name: { solid: 50 }, xpBar: { solid: 50 }, xpText: { solid: 50 } }), []);
    const place = { at: 'top-left', x: 95, y: 17, size: 100 };
    assert.deepEqual(moved({ name: { place } }, FOLDER)[0], moved({ name: { place } })[0]);
    // (the words start 13 from the button's side)
    const { ends, out } = frameOf(rulesOf({}, FOLDER).find(({ on, says }) => on.endsWith('-pauseButton') && says['border-image'] !== undefined).says);
    assert.deepEqual([ends[1] - out[3], ends[0] - out[1]], [10, 18]);
});

test("with a theme the game's own chat box is gone, and what is in it stands in the frame's hole, with the translation buttons too", () => {
    const part = `${BATTLE} .BattleChatComponentStyle-rootDesktop`;
    const says = Object.fromEntries(rulesOf({ chatBox: { colours: { ground: '#00000000' } } }, FOLDER).filter(({ on, says: all }) => on.includes(part) && all['border-image'] === undefined).map(({ on, says: all }) => [on.replace(part, 'BOX'), all]));
    const field = 'BOX [class*="BattleChatComponentStyle-inputContainer"]';
    const buttons = ':root[data-kasp-chat-buttons] ';
    assert.deepEqual(Object.keys(says).sort(), ['BOX', field, `${field} ~ * > img`, 'BOX > .BattleChatComponentStyle-container', 'BOX > .BattleChatComponentStyle-container > *', `${buttons}BOX`, `${buttons}BOX > .BattleChatComponentStyle-container`].sort());
    const rems = (text) => text.split(' ').map((one) => Number.parseFloat(one) * 16);
    // the hole of the two pictures, two of their pixels for one: 38 to 1274 (or 1722) across and 42 to 144 down, and the frame starts 9 left of the
    // part and 11 over it
    const [top, right, bottom, left] = rems(says['BOX > .BattleChatComponentStyle-container'].padding);
    const { w, h } = hud.HUD_PAGE_HOMES.chatBox;
    const hole = (wide) => ({ left: 38 / 2 - 9, right: wide + 9 + 7 - 38 / 2 - 9, top: 42 / 2 - 11, bottom: 144 / 2 - 11 });
    assert.ok(left >= hole(w).left && w - right <= hole(w).right && top >= hole(w).top && h - bottom <= hole(w).bottom);
    // the button of the chat's history is no higher than it, nor are the translation buttons, which are as high as the box one types in
    assert.ok(rems(says[`${field} ~ * > img`].height)[0] <= h - top - bottom);
    // (its own box, drawn in the picture, is cut off: only the round sign is left)
    assert.equal(says[`${field} ~ * > img`]['clip-path'], 'circle(27%)');
    // three buttons of 44, 4 between two and 8 before them, and the same space right of them
    assert.deepEqual(rems(says[`${buttons}BOX`].width), [hud.HUD_CHAT_WIDE]);
    assert.equal(rems(says[`${buttons}BOX > .BattleChatComponentStyle-container`]['padding-right'])[0] - right, 8 + 3 * 44 + 2 * 4);
    assert.equal(hud.HUD_CHAT_WIDE - w, 8 + 3 * 44 + 2 * 4);
    // the longest frame ends well before the player's tank, which begins about 150 left of the window's middle
    assert.ok(hud.HUD_PAGE_HOMES.chatBox.x + hud.HUD_CHAT_WIDE + 7 < 960 - 140);
    // it is clear of the chat's newest line, which ends where the box begins; one the player has moved stands where he put it
    assert.ok(rems(says.BOX['margin-top'])[0] >= 11);
    assert.equal(rulesOf({ chatBox: { place: { at: 'top', x: 0, y: 0, size: 100 } } }, FOLDER).some(({ says: all }) => all['margin-top'] !== undefined), false);
    // without a theme the game's box is as it was
    assert.deepEqual(rulesOf({ chatBox: { solid: 40 } }).map(({ on }) => on), [part]);
});

test("a frame goes with the part's own changes, and an off part has none", () => {
    assert.deepEqual(rulesOf({ rank: { off: true } }, FOLDER)[0].says, { visibility: 'hidden' });
    assert.equal(rulesOf({ rank: { off: true } }, FOLDER).filter(({ on }) => on.endsWith('titleRankIcon')).length, 1);
    const [own, frame] = rulesOf({ rank: { solid: 40, place: { at: 'top', x: 0, y: 0, size: 150 } } }, FOLDER);
    assert.equal(own.on, frame.on);
    assert.deepEqual([own.says.opacity, own.says.scale, frameOf(frame.says).file], ['0.4', '1.5', 'rank']);
    // without a theme no rule asks for a picture
    assert.ok(rulesOf({ rank: { solid: 40 }, news: { colours: { ground: '#ff4fd8' } } }).every(({ says }) => says['border-image'] === undefined));
});

// ---- the file that puts it on the page ----

async function started(saved, on = () => true, { base = BASE, state = 'complete' } = {}) {
    const made = (tag) => ({ tag, about: {}, held: [], setAttribute(name, value) { this.about[name] = value; }, append(...more) { this.held.push(...more); } });
    const root = made('html');
    const page = globalThis;
    page.window = page;
    root.getAttribute = (name) => (name === 'data-kasp-hud-base' ? root.about[name] ?? null : null);
    if (state === 'complete' && base !== null) root.setAttribute('data-kasp-hud-base', base);
    const waits = [];
    page.document = { documentElement: root, readyState: state, createElement: made, createElementNS: (_, tag) => made(tag), addEventListener: (type, action) => waits.push([type, action]), removeEventListener: () => undefined };
    page.__kaspPage = { isOn: on, choice: (key) => (key === 'kasp_hud' ? saved : null) };
    // (a word of its own each time, or the second import would be the first one's)
    await run(`${await load({ entryPoints: [path.join(ROOT, 'src/modules/battle/hud_page_sheet.ts')] })}\n// ${Math.random()}`);
    if (state === 'loading') {
        assert.deepEqual([waits.map(([type]) => type), root.held], [on('kasp_hudedit') ? ['DOMContentLoaded'] : [], []]);
        // the extension's own world writes where its files are after this file has run
        if (base !== null) root.setAttribute('data-kasp-hud-base', base);
        for (const [, action] of waits) action({});
    }
    return root.held;
}

test("the theme's sheet waits until the page is read, for where its files are is written on the page later", async () => {
    for (const state of ['loading', 'complete']) {
        const [style, svg, ...more] = await started('{"v":1,"parts":{"rank":{"solid":40},"name":{"colours":{"text":"#ff4fd8"}},"theme":{"designs":{"screen":"ice"}}}}', () => true, { state });
        // (the translation buttons beside the chat box go by it)
        assert.equal(globalThis.document.documentElement.about['data-kasp-hud-theme'], 'ice', state);
        assert.deepEqual([style.tag, svg.tag, more], ['style', 'svg', []], state);
        const { textContent: text } = style;
        assert.ok(text.includes(`${BASE}ice/rank.png`) && text.includes('opacity: 0.4') && !text.includes('#ff4fd8'), state);
        // no theme, or nowhere to take its files from: his own colours, and no frame
        for (const [theme, base] of [['', BASE], [',"theme":{"designs":{"screen":"ice"}}', null]]) {
            const [plain] = await started(`{"v":1,"parts":{"name":{"colours":{"text":"#ff4fd8"}}${theme}}}`, () => true, { base, state });
            assert.ok(plain.textContent.includes('#ff4fd8') && !plain.textContent.includes('border-image'), state);
            assert.equal(globalThis.document.documentElement.about['data-kasp-hud-theme'], undefined, state);
        }
        // a colour theme: its colours over his own, no frame and no mark
        const [neon] = await started('{"v":1,"parts":{"name":{"colours":{"text":"#123456"}},"theme":{"designs":{"screen":"neon"}}}}', () => true, { base: BASE, state });
        assert.ok(neon.textContent.includes('#ffb8f1') && !/#123456|border-image/.test(neon.textContent), state);
        assert.equal(globalThis.document.documentElement.about['data-kasp-hud-theme'], undefined, state);
        assert.deepEqual(await started('{"v":1,"parts":{"theme":{"designs":{"screen":"ice"}}}}', (key) => key !== 'kasp_hudedit', { state }), [], state);
    }
});

test("with a theme on and a small interface size, the radar stands lower: the rank's plate keeps its size", () => {
    const theme = { theme: { designs: { screen: 'ice' } } };
    const radarOf = (parts, ...sliders) => hud.radarUnderRank(new Map(Object.entries(parts)), sliders).get('radar');
    const lower = (y, size = 100) => ({ place: { at: 'top-left', x: 24, y, size } });
    // its top in the window's own pixels is never less than the plate's end
    assert.deepEqual(radarOf(theme, '0'), lower(126));
    for (const slider of ['0', '10', '20', '30', '37']) assert.ok(radarOf(theme, slider).place.y * hud.interfaceScale([slider]) >= 94, slider);
    // two accounts, and it is not known which one plays: low enough for both
    assert.deepEqual(radarOf(theme, '100', '0'), lower(126));
    // a look that has it there, bigger: only lower; what else he changed stays
    assert.deepEqual(radarOf({ ...theme, radar: { ...lower(100, 140), solid: 75 } }, '0'), { ...lower(126, 140), solid: 75 });
    // not one of these moves it: the usual size or a bigger one, no size saved, no theme, no rank over it, a place of his own
    for (const sliders of [[], ['50'], ['100'], ['big'], ['45']]) assert.equal(radarOf(theme, ...sliders), undefined, JSON.stringify(sliders));
    assert.equal(radarOf({}, '0'), undefined);
    assert.equal(radarOf({ ...theme, rank: { off: true } }, '0'), undefined);
    assert.equal(radarOf({ ...theme, rank: { place: { at: 'top', x: 0, y: 0, size: 100 } } }, '0'), undefined);
    for (const place of [{ at: 'top-left', x: 24, y: 24, size: 100 }, { at: 'right', x: -24, y: 0, size: 70 }]) assert.deepEqual(radarOf({ ...theme, radar: { place } }, '0'), { place });
});

test('the sheet is put on the page once, with its filters, and not at all with nothing to change', async () => {
    assert.deepEqual(await started(null), []);
    assert.deepEqual(await started('{"v":1,"parts":{"radar":{"off":true}}}'), []);
    const plain = await started('{"v":1,"parts":{"rank":{"off":true}}}');
    assert.deepEqual(plain.map(({ tag, textContent }) => [tag, textContent]), [['style', `${BATTLE} .UserInfoContainerStyle-titleRankIcon { visibility: hidden !important; }`]]);
    const [, svg] = await started('{"v":1,"parts":{"xpText":{"colours":{"icon":"#ff4fd880"}}}}');
    const [filter] = svg.held;
    assert.deepEqual([svg.about.width, svg.about.height, svg.about.style], ['0', '0', 'position: absolute']);
    assert.equal(filter.about.id, 'kasp-hud-paint-xpText');
    assert.deepEqual(filter.held.map(({ tag, about }) => [tag, about]), [['feFlood', { 'flood-color': '#ff4fd8', 'flood-opacity': String(128 / 255) }], ['feComposite', { in2: 'SourceAlpha', operator: 'in' }]]);
});

test("with the editor's switch off no sheet is put on the page, and no other switch takes it away", async () => {
    const saved = '{"v":1,"parts":{"rank":{"off":true}}}';
    assert.deepEqual(await started(saved, (key) => key !== 'kasp_hudedit'), []);
    assert.equal((await started(saved, (key) => key === 'kasp_hudedit')).length, 1);
});
