// Idea page for the battle HUD editor (2026-12-28). Only a mockup: nothing here is the extension's code.
// The parts stand where the game has them on a 1920 x 1080 screen (measured on the owner's own battle photos). The parts marked
// `some` show only now and then in a battle; their places marked "guess" were not measured.

const BLUE = '#33bbff';
const RED = '#ff6666';
const glass = (hex, share) => `color-mix(in srgb, ${hex} ${share}%, transparent)`;
const at = (x, y, w, h, css, inside = '') => `<i style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${css}">${inside}</i>`;
const words = (x, y, w, size, colour, align, text, weight = 500) =>
    at(x, y, w, Math.round(size * 1.3), `font:${weight} ${size}px/${Math.round(size * 1.3)}px Rubik,sans-serif;color:${colour};text-align:${align};text-shadow:0 1px 3px rgb(0 0 0/.75)`, text);
const svg = (size, inside) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}">${inside}</svg>`;

// ---------- the pictures on the buttons, each in one colour ----------
const ICON = {
    repair: (c) => `<path fill="${c}" d="M21.7 7.2l-3.6 3.5-3.4-.9-.9-3.4L17.300 2.800A6.200 6.200 0 0 0 9.500 10.700L2.700 17.500a2.700 2.700 0 0 0 3.800 3.800l6.800-6.800a6.200 6.200 0 0 0 8.400-7.300z"/>`,
    armour: (c) => `<path fill="none" stroke="${c}" stroke-width="2.200" stroke-linejoin="round" d="M12 2l8.500 3v7c0 5-3.900 8.300-8.500 10-4.600-1.700-8.500-5-8.500-10V5z"/><path fill="${c}" d="M12 7l5 1.500V13c0 3-2 5-5 6.500z"/>`,
    damage: (c) => `<path fill="${c}" d="M3 3l4.500 6.500L22.500 1l-6 11 5 10-8.500-1.500-6 2.500 2.500-6.500L1 17.500z"/>`,
    speed: (c) => `<path fill="${c}" d="M12 1.500l10 8v5l-10-8-10 8v-5zM12 11.500l10 8v3.500l-10-7.500L2 23v-3.500z"/>`,
    mine: (c) => `<path fill="none" stroke="${c}" stroke-width="2.600" d="M7.800 2h8.400L22 7.800v8.400L16.200 22H7.800L2 16.200V7.800z"/><circle cx="12" cy="12" r="5" fill="${c}"/>`,
    gold: (c) => `<rect x="1" y="1" width="22" height="22" rx="3.500" fill="${c}"/><path fill="#15191c" fill-opacity=".8" d="M8 6h8l4 4.500-8 8.500-8-8.500z"/><path fill="${c}" d="M9.500 11h5L12 15.500z"/>`,
    nuclear: (c) => `<circle cx="12" cy="12" r="10.700" fill="none" stroke="${c}" stroke-width="1.700"/><circle cx="12" cy="12" r="2" fill="${c}"/><path fill="${c}" d="M10.200 8.900L6.700 2.800a10.600 10.600 0 0 1 10.600 0l-3.500 6.100a3.600 3.600 0 0 0-3.600 0zM8.400 12H1.400a10.600 10.600 0 0 0 5.300 9.200l3.500-6.100A3.600 3.600 0 0 1 8.400 12zM15.600 12h7a10.600 10.600 0 0 1-5.300 9.200l-3.500-6.100a3.600 3.600 0 0 0 1.800-3.100z"/>`,
    grenade: (c) => `<path fill="${c}" d="M12 1a11 11 0 0 1 10.900 9.500h-5l-3 3-5-5-4 4H1A11 11 0 0 1 12 1zM1.100 14.500h5.700l3.100-3.100 5 5 4-4h4A11 11 0 0 1 1.100 14.500z"/>`,
    turret: (c) => `<path fill="${c}" d="M2 3c6 3 14 3 20 0v5l-2 2-1.500-3L16 9l-2-1.500L12 9l-2-1.500L8 9 5.500 7 4 10 2 8zM2 21c6-3 14-3 20 0v-5l-2-2-1.500 3L16 15l-2 1.500-2-1.500-2 1.500L8 15l-2.500 2L4 14l-2 2z"/>`,
    hull: (c) => `<path fill="${c}" d="M6 3h12l5 6.500L12 22 1 9.500z"/><path fill="#15191c" fill-opacity=".28" d="M6 3l3 6.500L12 22 1 9.500zM12 3l3 6.500H9z"/>`,
    shield: (c) => `<path fill="none" stroke="${c}" stroke-width="2" d="M12 3l7.500 2.500v6c0 4.500-3.500 7.500-7.500 9-4-1.500-7.500-4.500-7.500-9v-6z"/><path fill="${c}" d="M12 7l4 1.300v3.500c0 2.500-2 4-4 5-2-1-4-2.500-4-5V8.300z"/>`,
};

// ---------- the parts ----------
// c: the colours the player can change: [name in the values, words, the game's own colour]
const PARTS = [];
const add = (group, id, name, x, y, w, h, c, html, more = {}) => PARTS.push({ group, id, name, x, y, w, h, c, html, bits: [], ...more });
// bits: the small signs on a part, each with its own size, colours and on or off
const KEYSIGN = { id: 'key', name: 'Key sign', c: ['key', 'keyText'] };
const NUMBER = { id: 'count', name: 'Number', c: ['count'] };
const grow = (bit, from) => `transform:scale(${bit.s});transform-origin:${from};`;

const buttonColours = (icon, letter, count) => [['icon', 'Picture', icon], ['tile', 'Button', '#1a1a1a'], ...(letter ? [['key', 'Box', '#ffffff'], ['keyText', 'Letter', '#101010']] : []), ...(count ? [['count', 'Text', '#ffffff']] : [])];
const buttonBits = (letter, count) => ({ bits: [...(letter ? [KEYSIGN] : []), ...(count ? [NUMBER] : [])] });
const button = (icon, letter, count) => (v, b) =>
    (letter && b.key.on ? at(10, 0, 24, 24, `${grow(b.key, '50% 100%')}border-radius:4px;background:${v.key};color:${v.keyText};font:500 17px/24px Rubik,sans-serif;text-align:center`, letter) : '') +
    at(0, 30, 44, 44, `border-radius:8px;background:${glass(v.tile, 62)};display:grid;place-items:center`, svg(25, ICON[icon](v.icon))) +
    (count && b.count.on ? at(-14, 78, 72, 22, grow(b.count, '50% 0'), words(0, 0, 72, 17, v.count, 'center', count)) : '');

add('You', 'rank', 'Rank picture', 12, 22, 72, 52, [], () =>
    `<svg viewBox="0 0 72 52" width="72" height="52"><path fill="#e8260d" d="M10 12h52v8h9v28H1V20h9z"/><path fill="#a81404" d="M1 48l14-9v9zM71 48l-14-9v9z"/><path fill="#cfd6da" d="M36 0l4 11 7-4-2 8 22 5-17 6 2 9-7-1 4 16-13-10-13 10 4-16-7 1 2-9-17-6 22-5-2-8 7 4z"/><path fill="#c1121c" stroke="#5d666c" stroke-width="1.500" d="M36 13l13 10-5 14H28l-5-14z"/><path fill="#ff5a55" fill-opacity=".55" d="M36 15l10 8-10 3-10-3z"/></svg>`);
add('You', 'name', 'Name', 94, 14, 204, 24, [['text', 'Text', '#ffffff']], (v) => words(0, 0, 204, 18, v.text, 'left', 'YourName'));
add('You', 'xpbar', 'XP bar', 94, 42, 202, 6, [['fill', 'Bar', '#76ff33'], ['rest', 'Empty part', '#3f8a1c']], (v) => at(0, 1, 202, 4, `border-radius:2px;background:linear-gradient(90deg,${v.fill} 68%,${v.rest} 68%)`));
add('You', 'xp', 'XP numbers', 94, 55, 202, 21, [['text', 'Text', '#6be02b'], ['rest', 'Next rank', '#46931d']], (v) =>
    at(1, 3, 16, 16, `border-radius:50%;background:${v.text};color:#0c1a05;font:900 9px/16px Rubik,sans-serif;text-align:center`, 'XP') + words(21, 0, 182, 15, v.text, 'left', `4 340 476 <span style="color:${v.rest}">/ 4 400 000</span>`));

add('Radar', 'radar', 'Radar', 24, 100, 150, 150, [['ground', 'Ground', '#262626'], ['rings', 'Rings', '#b9b9b9'], ['me', 'Your arrow', '#ffffff']], (v) => {
    const dot = (x, y, c) => `<path fill="${c}" d="M${x} ${y - 7}l7 7-7 7-7-7z"/>`;
    return `<svg viewBox="0 0 150 150" width="150" height="150"><circle cx="75" cy="75" r="75" fill="${v.ground}" fill-opacity=".68"/><g fill="none" stroke="${v.rings}" stroke-opacity=".6"><circle cx="75" cy="75" r="50"/><circle cx="75" cy="75" r="25"/></g>${dot(48, 24, RED)}${dot(108, 34, RED)}${dot(94, 52, RED)}${dot(66, 98, BLUE)}${dot(120, 82, BLUE)}<path fill="${v.me}" d="M75 66l5 16h-10z"/></svg>`;
});

const box = (v, w) => at(0, 0, w, 24, `border-radius:2px;background:${glass(v.ground, 55)}`);
const SCORE = [['ground', 'Ground', '#1a1a1a']];
add('Score and time', 'blue', 'Blue score', 752, 19, 62, 24, SCORE, (v) => box(v, 62) + at(8, 5, 14, 14, `border:3px solid ${BLUE};border-radius:50%`) + words(30, 1, 28, 17, BLUE, 'left', '3'));
add('Score and time', 'bluebar', 'Blue bar', 817, 19, 99, 24, SCORE, (v) => box(v, 99) + at(0, 0, 42, 24, `background:${glass(BLUE, 55)};border-radius:2px`));
add('Score and time', 'clock', 'Clock', 920, 15, 80, 32, [['text', 'Text', '#ffffff']], (v) => words(0, 0, 80, 24, v.text, 'center', '12:04'));
add('Score and time', 'redbar', 'Red bar', 1004, 19, 99, 24, SCORE, (v) => box(v, 99) + at(71, 0, 28, 24, `background:${glass(RED, 55)};border-radius:2px`));
add('Score and time', 'red', 'Red score', 1106, 19, 62, 24, SCORE, (v) => box(v, 62) + at(40, 5, 14, 14, `border:3px solid ${RED};border-radius:50%`) + words(4, 1, 30, 17, RED, 'right', '2'));

const TOP = [['text', 'Text', '#ffffff'], ['ground', 'Ground', '#26242c']];
const topButton = (text, icon) => (v) => at(0, 0, 92, 33, `border-radius:3px;background:${glass(v.ground, 55)};color:${v.text};font:700 14px/33px Rubik,sans-serif;display:flex;align-items:center;justify-content:center;gap:7px`, `${text}<svg viewBox="0 0 18 18" width="17" height="17" fill="none" stroke="${v.text}" stroke-width="2">${icon}</svg>`);
add('Buttons', 'f11', 'Full screen button', 1815, 13, 92, 33, TOP, topButton('[F11]', '<path d="M1 5V1h4M13 1h4v4M17 13v4h-4M5 17H1v-4"/>'));
add('Buttons', 'menu', 'Menu button', 1815, 52, 92, 33, TOP, topButton('[P]', '<path d="M2 3h15M2 9h9M14 9h2M2 15h10"/>'));
add('Buttons', 'tab', 'Battle tab button', 1815, 91, 92, 33, TOP, topButton('[TAB]', '<path d="M5 2h8v5a4 4 0 0 1-8 0zM5 3H2c0 3 1 5 4 5M13 3h3c0 3-1 5-4 5M9 11v5M6 16h6"/>'));
const LINE = [['text', 'Word', '#ffffff'], ['number', 'Number', '#76c832']];
add('Speed', 'fps', 'FPS', 1816, 146, 80, 20, LINE, (v) => words(1, 0, 80, 15, v.text, 'left', `FPS: <span style="color:${v.number}">180</span>`, 700));
add('Speed', 'ping', 'Ping', 1816, 166, 80, 20, LINE, (v) => words(1, 0, 80, 15, v.text, 'left', `Ping: <span style="color:${v.number}">53</span>`, 700));

add('Kill log', 'log', 'Kill log', 1590, 212, 290, 104, [['mark', 'Weapon picture', '#ffffff'], ['ground', 'Line ground', '#0b1218']], (v) => {
    const row = (y, a, ca, b, cb) => at(0, y, 290, 28, `display:flex;justify-content:flex-end;align-items:center;gap:8px;font:500 16px/28px Rubik,sans-serif;text-shadow:0 1px 3px #000;padding-right:5px;border-radius:4px;background:${v.ground === '#0b1218' ? 'none' : glass(v.ground, 55)}`,
        `<span style="color:${ca}">${a}</span><svg viewBox="0 0 18 18" width="17" height="17" fill="none" stroke="${v.mark}" stroke-width="1.800"><circle cx="9" cy="9" r="6.500"/><path d="M9 0v6M9 12v6M0 9h6M12 9h6"/></svg><span style="color:${cb}">${b}</span>`);
    return row(0, 'Player One', BLUE, 'Player Two', RED) + row(35, 'Player Three', RED, 'Player Four', BLUE) + row(70, 'YourName', BLUE, 'Player Five', RED);
});

add('Chat', 'chat', 'Chat messages', 18, 517, 480, 184, [['text', 'Text', '#ffffff']], (v) =>
    [['Player One', BLUE, 'go left'], ['Player Six', RED, 'gg'], ['Player Three', BLUE, 'help me at the flag']].map((m, i) => words(0, 108 + i * 25, 480, 16, v.text, 'left', `<span style="color:${m[1]}">${m[0]}:</span> ${m[2]}`)).join(''), { some: 1 });
add('Chat', 'chatbox', 'Chat box', 16, 706, 640, 62, [['ground', 'Ground', '#000a0f'], ['text', 'Text', '#ffffff']], (v) =>
    at(0, 0, 640, 62, `border-radius:6px;border:1px solid rgb(255 255 255/.25);background:${glass(v.ground, 55)}`) + words(18, 20, 500, 16, v.text, 'left', 'Write to your team...'), { some: 1 });

add('Overdrive', 'drive', 'Overdrive', 72, 922, 84, 118, [['ring', 'Ring', '#ffe600'], ['ground', 'Ground', '#2a2a12'], ['text', 'Number', '#ffffff'], ['key', 'Box', '#8d9499'], ['keyText', 'Letters', '#ffffff']], (v, b) =>
    (b.key.on ? at(8, 0, 68, 24, `${grow(b.key, '50% 100%')}border-radius:4px;background:${glass(v.key, 55)};color:${v.keyText};font:500 15px/24px Rubik,sans-serif;text-align:center`, 'L Shift') : '') +
    `<svg viewBox="0 0 84 84" width="84" height="84" style="position:absolute;left:0;top:33px"><circle cx="42" cy="42" r="40" fill="${v.ground}" fill-opacity=".55"/><circle cx="42" cy="42" r="35" fill="none" stroke="${v.ring}" stroke-opacity=".4" stroke-width="3.500"/><circle cx="42" cy="42" r="35" fill="none" stroke="${v.ring}" stroke-width="3.500" stroke-dasharray="154 220" transform="rotate(-90 42 42)"/></svg>` +
    words(0, 60, 84, 23, v.text, 'center', '70%'), { bits: [KEYSIGN] });

[['nuclear', 'Nuclear charge', '#ffbf1f', '', '103'], ['grenade', 'Grenade', '#ffffff', 'F', '63'], ['turret', 'Turret device', '#c9cdd1', '', ''], ['hull', 'Hull device', '#e6eaee', '', '']]
    .forEach(([id, name, colour, letter, count], i) => add('Left buttons', id, name, 162 + i * 50, 948, 44, 100, buttonColours(colour, letter, count), button(id, letter, count), buttonBits(letter, count)));
[['repair', 'Repair kit', '#b9e616', '63k'], ['armour', 'Double armour', '#ecd9a0', '28k'], ['damage', 'Double damage', '#ff2f2f', '27k'], ['speed', 'Speed boost', '#ffee00', '101k'], ['mine', 'Mine', '#36c74b', '140k'], ['gold', 'Gold box', '#d79b17', '0']]
    .forEach(([id, name, colour, count], i) => add('Supplies', id, name, 1556 + i * 50, 948, 44, 100, buttonColours(colour, String(i + 1), count), button(id, String(i + 1), count), buttonBits(String(i + 1), count)));

const BAR = (fill) => [['fill', 'Bar', fill], ['rest', 'Empty part', '#303030']];
const bar = (share) => (v) => at(0, 0, 302, 8, `border-radius:4px;background:#14181b`) + at(1, 1, 300, 6, `border-radius:3px;background:linear-gradient(90deg,${v.fill} ${share}%,${v.rest} ${share}%)`);
add('Your tank', 'health', 'Health bar', 809, 1004, 302, 8, BAR(BLUE), bar(82));
add('Your tank', 'reload', 'Reload bar', 809, 1013, 302, 8, BAR('#ffff00'), bar(60));
add('Your tank', 'effects', 'Active effects', 923, 966, 74, 34, [['ground', 'Ground', '#15181a'], ['icon', 'Ring', '#ffffff']], (v) =>
    [['damage', '#ff2f2f'], ['shield', '#25e0c0']].map(([icon, c], i) => at(i * 38, 0, 34, 34, `border-radius:50%;background:${glass(v.ground, 85)};border:2px solid ${v.icon};display:grid;place-items:center`, svg(17, ICON[icon](c)))).join(''));

add('Now and then', 'message', 'Battle message', 760, 110, 400, 40, [['ground', 'Ground', '#1a1a1a'], ['text', 'Text', '#ffffff']], (v) => at(0, 0, 400, 40, `border-radius:4px;background:${glass(v.ground, 60)};color:${v.text};font:500 17px/40px Rubik,sans-serif;text-align:center`, 'Gold box will be dropped soon'), { some: 1, guess: 1 });
add('Now and then', 'fund', 'Battle fund', 1760, 880, 136, 34, [['ground', 'Ground', '#1a1a1a'], ['text', 'Text', '#ffffff']], (v) => at(0, 0, 136, 34, `border-radius:6px;background:${glass(v.ground, 60)}`) + at(14, 9, 16, 16, 'background:#2ad3ff;transform:rotate(45deg) scale(.8)') + words(40, 6, 90, 17, v.text, 'left', '12 480'), { some: 1, guess: 1 });
add('Now and then', 'destroy', 'Self-destruct', 860, 420, 200, 96, [['text', 'Text', '#ff4a3d']], (v) => words(0, 0, 200, 20, v.text, 'center', 'SELF-DESTRUCT', 700) + words(0, 28, 200, 48, v.text, 'center', '5', 700), { some: 1, guess: 1 });

// ---------- the player's own values ----------
const $ = (q, from = document) => from.querySelector(q);
const $$ = (q, from = document) => [...from.querySelectorAll(q)];
const PART = Object.fromEntries(PARTS.map((p) => [p.id, p]));
const GROUPS = [...new Set(PARTS.map((p) => p.group))];
const inGroup = (group) => PARTS.filter((p) => p.group === group).map((p) => p.id);
const gameValue = (p) => ({ x: p.x, y: p.y, s: 1, o: 1, on: true, c: Object.fromEntries(p.c.map(([k, , hex]) => [k, hex])), b: Object.fromEntries(p.bits.map((bit) => [bit.id, { on: true, s: 1 }])) });
const gameValues = () => Object.fromEntries(PARTS.map((p) => [p.id, gameValue(p)]));

let now = gameValues();
let picked = 'armour';
let whole = false; // one part, or its whole group together
let some = false; // the now-and-then parts on the map
let map = 'sunny';
let view = 'dock';
let openTab = 'Supplies';
let menu = ''; // idea B: the open drop-down
let past = [];
let future = [];
const MAPS = [['sunny', 'Sunny'], ['snow', 'Snow'], ['city', 'City'], ['night', 'Night'], ['night-2', 'Night 2']];
const targets = () => (whole ? inGroup(PART[picked].group) : [picked]);
// the small signs of what is picked, each with the part its values are read from
function bitsNow() {
    const found = new Map();
    for (const id of [picked, ...targets()]) for (const bit of PART[id].bits) if (!found.has(bit.id)) found.set(bit.id, { bit, from: id });
    return [...found.values()];
}
const withBit = (bit) => targets().filter((id) => bit in now[id].b);
const keep = () => { past.push(JSON.stringify(now)); if (past.length > 60) past.shift(); future = []; };

const PRESETS = {
    game: ['The game', () => {}],
    clean: ['Clean', (v) => { for (const id of ['rank', 'xpbar', 'xp', 'f11', 'menu', 'tab', 'name']) v[id].on = false; for (const id of ['radar', 'fps', 'ping', 'log']) v[id].o = 0.75; Object.assign(v.radar, { y: 24 }); for (const p of PARTS) if (v[p.id].b.key) v[p.id].b.key.on = false; }],
    tank: ['Close to the tank', (v) => {
        inGroup('Left buttons').forEach((id, i) => { v[id].x = 590 + i * 50; });
        v.drive.x = 496;
        inGroup('Supplies').forEach((id, i) => { v[id].x = 1130 + i * 50; });
    }],
    big: ['Big', (v) => {
        inGroup('Supplies').forEach((id, i) => Object.assign(v[id], { s: 1.4, x: 1482 + i * 70, y: 914 }));
        inGroup('Left buttons').forEach((id, i) => Object.assign(v[id], { s: 1.4, x: 200 + i * 70, y: 914 }));
        Object.assign(v.drive, { s: 1.4, x: 60, y: 886 });
        Object.assign(v.radar, { s: 1.4 });
        Object.assign(v.health, { s: 1.3, x: 764, y: 1000 });
        Object.assign(v.reload, { s: 1.3, x: 764, y: 1013 });
        Object.assign(v.effects, { y: 956 });
    }],
    neon: ['Neon', (v) => {
        v.health.c.fill = '#ff4fd8'; v.reload.c.fill = '#8a5cff'; v.drive.c.ring = '#ff4fd8'; v.radar.c.rings = '#8a5cff'; v.radar.c.ground = '#1a0b33'; v.radar.c.me = '#ff4fd8'; v.clock.c.text = '#ff9cec';
        for (const id of [...inGroup('Supplies'), ...inGroup('Left buttons')]) { for (const [k, hex] of [['tile', '#2b1052'], ['key', '#ff4fd8'], ['count', '#ffb8f1']]) if (k in v[id].c) v[id].c[k] = hex; }
    }],
};

// ---------- drawing ----------
const box4 = (id) => { const v = now[id], p = PART[id]; return { x: v.x, y: v.y, w: p.w * v.s, h: p.h * v.s }; };
function around(ids) {
    const all = ids.map(box4);
    const x = Math.min(...all.map((b) => b.x)), y = Math.min(...all.map((b) => b.y));
    return { x, y, w: Math.max(...all.map((b) => b.x + b.w)) - x, h: Math.max(...all.map((b) => b.y + b.h)) - y };
}
const shows = (id) => now[id].on && (some || !PART[id].some || targets().includes(id));

function drawParts() {
    $('#hud').innerHTML = PARTS.map((p) => {
        const v = now[p.id];
        if (!shows(p.id) && !targets().includes(p.id)) return '';
        return `<div class="part${v.on ? '' : ' off'}" data-part="${p.id}" title="${p.name}" style="left:${v.x}px;top:${v.y}px;width:${p.w}px;height:${p.h}px;opacity:${v.on ? v.o : 0.22};transform:scale(${v.s})">${p.html(v.c, v.b)}</div>`;
    }).join('');
    const b = around(targets());
    $('#frame').style.cssText = `left:${b.x - 6}px;top:${b.y - 6}px;width:${b.w + 12}px;height:${b.h + 12}px`;
    $('#frame').classList.toggle('low', b.y < 40);
    $('#frame b').textContent = whole ? PART[picked].group : PART[picked].name;
    placeCard();
}

const thumbs = () => MAPS.map(([id, name]) => `<button class="map${id === map ? ' on' : ''}" data-map="${id}" title="${name}" style="background-image:url(maps/${id}.jpg)"><span>${name}</span></button>`).join('');
const presets = () => Object.entries(PRESETS).map(([id, [name]]) => `<button class="small" data-preset="${id}">${name}</button>`).join('');
const eye = (on) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7z"/><circle cx="12" cy="12" r="3"/>${on ? '' : '<path d="M4 20L20 4"/>'}</svg>`;
const row = (id) => `<div class="row${targets().includes(id) ? ' on' : ''}${now[id].on ? '' : ' gone'}" data-pick="${id}"><span>${PART[id].name}</span>${PART[id].some ? '<em>now and then</em>' : ''}<button class="eye" data-eye="${id}" title="Show or hide">${eye(now[id].on)}</button></div>`;
const list = () => GROUPS.map((g) => `<h4>${g}</h4>${inGroup(g).map(row).join('')}`).join('');
const tabs = () => GROUPS.map((g) => `<button class="tab${g === openTab ? ' on' : ''}" data-tab="${g}">${g}</button>`).join('');

function values() {
    const p = PART[picked], v = now[picked], many = inGroup(p.group).length > 1;
    const slider = (key, name, value, min, max) => `<label class="slide"><span>${name}</span><input type="range" data-slide="${key}" min="${min}" max="${max}" value="${value}"><output>${value}%</output></label>`;
    const colour = (id) => ([k, name]) => `<label class="colour"><input type="color" data-colour="${k}" value="${now[id].c[k]}"><span>${name}</span></label>`;
    const own = p.c.filter(([k]) => !p.bits.some((bit) => bit.c.includes(k)));
    const bits = bitsNow().map(({ bit, from }) => {
        const b = now[from].b[bit.id], size = Math.round(b.s * 100);
        return `<div class="bit${b.on ? '' : ' gone'}"><div class="who"><b>${bit.name}</b><button class="switch${b.on ? ' on' : ''}" data-bit="${bit.id}" title="On or off"><i></i></button></div>` +
            `<div class="sub"><label class="slide"><span>Size</span><input type="range" data-bitsize="${bit.id}" min="50" max="200" value="${size}"><output>${size}%</output></label>` +
            `<div class="colours">${PART[from].c.filter(([k]) => bit.c.includes(k)).map(colour(from)).join('')}</div></div></div>`;
    }).join('');
    const spots = ['Top left', 'Top', 'Top right', 'Left', 'Middle', 'Right', 'Bottom left', 'Bottom', 'Bottom right'];
    return `<div class="who"><b>${whole ? p.group : p.name}</b><button class="switch${v.on ? ' on' : ''}" data-eye="${picked}" title="On or off"><i></i></button></div>` +
        (many ? `<div class="two"><button class="small${whole ? '' : ' on'}" data-whole="0">This one</button><button class="small${whole ? ' on' : ''}" data-whole="1">Whole group</button></div>` : '') +
        slider('s', 'Size', Math.round(v.s * 100), 50, 200) + slider('o', 'Solid', Math.round(v.o * 100), 10, 100) +
        `<div class="place"><div class="grid" title="Stick it to an edge or a corner">${spots.map((name, i) => `<button data-spot="${i}" title="${name}"></button>`).join('')}</div><div class="xy"><label>X <input type="number" data-xy="x" value="${Math.round(v.x)}"></label><label>Y <input type="number" data-xy="y" value="${Math.round(v.y)}"></label></div></div>` +
        `<div class="colours">${p.c.length === 0 ? '<p>This part is one picture: size, place, solid and on or off.</p>' : own.map(colour(picked)).join('')}</div>` + bits +
        `<button class="small back" data-do="part">Back to the game's</button>`;
}

function drawPanels() {
    for (const el of $$('[data-fill]')) {
        const top = el.scrollTop;
        el.innerHTML = { thumbs, presets, list, tabs, values, rows: () => inGroup(openTab).map(row).join('') }[el.dataset.fill]();
        el.scrollTop = top;
    }
    for (const el of $$('[data-do="undo"]')) el.disabled = past.length === 0;
    for (const el of $$('[data-do="redo"]')) el.disabled = future.length === 0;
    for (const el of $$('[data-do="some"]')) el.classList.toggle('on', some);
    for (const el of $$('[data-menu]')) el.classList.toggle('on', el.dataset.menu === menu);
    $('#menu-list').hidden = menu !== 'list';
    $('#menu-presets').hidden = menu !== 'presets';
    $('#photo').src = `maps/${map}.jpg`;
}
function draw() { drawPanels(); drawParts(); }

// idea B: the card stands beside the picked part, on the side with room
function placeCard() {
    if (view !== 'b') return;
    const card = $('#card'), b = around(targets()), w = 330, h = card.offsetHeight || 470;
    let x = b.x + b.w + 24;
    if (x + w > 1908) x = b.x - w - 24;
    if (x < 12) x = Math.min(1908 - w, Math.max(12, b.x + b.w / 2 - w / 2));
    let y = b.y + b.h / 2 - h / 2;
    if (b.w > 1200) y = b.y > 540 ? b.y - h - 24 : b.y + b.h + 24;
    card.style.left = `${x}px`;
    card.style.top = `${Math.max(12, Math.min(1068 - h, y))}px`;
}

// ---------- changing ----------
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
function resize(ids, share, fixed) {
    const b = around(ids), cx = fixed ? b.x : b.x + b.w / 2, cy = fixed ? b.y : b.y + b.h / 2;
    for (const id of ids) {
        const v = now[id], s = clamp(v.s * share, 0.5, 2), k = s / v.s;
        v.x = cx + (v.x - cx) * k; v.y = cy + (v.y - cy) * k; v.s = s;
    }
}
function snap(ids, lines) {
    const b = around(ids), others = PARTS.filter((p) => !ids.includes(p.id) && shows(p.id)).map((p) => box4(p.id));
    const xs = [24, 960, 1896, ...others.flatMap((o) => [o.x, o.x + o.w / 2, o.x + o.w])];
    const ys = [24, 540, 1056, ...others.flatMap((o) => [o.y, o.y + o.h / 2, o.y + o.h])];
    const best = (marks, spots) => {
        let found = null;
        for (const m of marks) for (const s of spots) if (Math.abs(m - s) <= 6 && (found === null || Math.abs(m - s) < Math.abs(found.by))) found = { by: m - s, line: m };
        return found;
    };
    const x = best(xs, [b.x, b.x + b.w / 2, b.x + b.w]), y = best(ys, [b.y, b.y + b.h / 2, b.y + b.h]);
    for (const id of ids) { if (x) now[id].x += x.by; if (y) now[id].y += y.by; }
    lines(x?.line, y?.line);
}
function showLines(x, y) {
    $('#lineX').style.cssText = x === undefined ? 'display:none' : `display:block;left:${x}px`;
    $('#lineY').style.cssText = y === undefined ? 'display:none' : `display:block;top:${y}px`;
}

let drag = null;
const stageScale = () => $('#stage').getBoundingClientRect().width / 1920;
document.addEventListener('pointerdown', (event) => {
    const handle = event.target.closest('#handle');
    const part = event.target.closest('.part');
    const title = event.target.closest('#middle .head');
    if (title && !event.target.closest('button')) {
        const box = $('#middle');
        drag = { kind: 'window', x: event.clientX, y: event.clientY, left: box.offsetLeft, top: box.offsetTop };
    } else if (handle || part || event.target.closest('#frame')) {
        if (part && !targets().includes(part.dataset.part)) { picked = part.dataset.part; whole = false; openTab = PART[picked].group; draw(); }
        const ids = targets();
        drag = { kind: handle ? 'size' : 'move', x: event.clientX, y: event.clientY, ids, from: JSON.stringify(now), start: around(ids), moved: false };
    } else return;
    document.activeElement?.blur();
    event.preventDefault();
});
document.addEventListener('pointermove', (event) => {
    if (drag === null) return;
    const page = $('#page').getBoundingClientRect().width / 1920;
    if (drag.kind === 'window') {
        $('#middle').style.left = `${drag.left + (event.clientX - drag.x) / page}px`;
        $('#middle').style.top = `${drag.top + (event.clientY - drag.y) / page}px`;
        return;
    }
    const k = stageScale(), dx = (event.clientX - drag.x) / k, dy = (event.clientY - drag.y) / k;
    if (!drag.moved && Math.hypot(dx, dy) < 3) return;
    if (!drag.moved) { drag.moved = true; keep(); document.body.classList.add('moving'); }
    now = JSON.parse(drag.from);
    if (drag.kind === 'size') resize(drag.ids, Math.max(0.1, 1 + (dx * drag.start.w + dy * drag.start.h) / (drag.start.w ** 2 + drag.start.h ** 2)), true);
    else {
        for (const id of drag.ids) { now[id].x += dx; now[id].y += dy; }
        if (event.altKey) showLines(); else snap(drag.ids, showLines);
    }
    drawParts();
});
document.addEventListener('pointerup', () => {
    if (drag === null) return;
    const moved = drag.moved;
    drag = null;
    document.body.classList.remove('moving');
    showLines();
    if (moved) draw();
});

document.addEventListener('wheel', (event) => {
    if (!event.target.closest('#hud, #frame')) return;
    event.preventDefault();
    const id = event.target.closest('.part')?.dataset.part;
    if (!id || !targets().includes(id)) return;
    keep();
    resize(targets(), event.deltaY < 0 ? 1.05 : 1 / 1.05, false);
    draw();
}, { passive: false });

document.addEventListener('keydown', (event) => {
    const step = event.shiftKey ? 10 : 1;
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (event.ctrlKey && event.key.toLowerCase() === 'z') { undo(); event.preventDefault(); return; }
    if (by === undefined || view === 'dock' || event.target.closest('input')) return;
    keep();
    for (const id of targets()) { now[id].x += by[0]; now[id].y += by[1]; }
    draw();
    event.preventDefault();
});

function undo() { if (past.length > 0) { future.push(JSON.stringify(now)); now = JSON.parse(past.pop()); draw(); } }
function redo() { if (future.length > 0) { past.push(JSON.stringify(now)); now = JSON.parse(future.pop()); draw(); } }
function say(text) { const el = $('#say'); el.textContent = text; el.classList.add('on'); clearTimeout(say.timer); say.timer = setTimeout(() => el.classList.remove('on'), 3200); }

function go(next) {
    view = next;
    document.body.dataset.view = next;
    menu = '';
    for (const el of $$('#ideas [data-view]')) el.classList.toggle('on', el.dataset.view === next);
    draw();
}

document.addEventListener('click', (event) => {
    const el = event.target.closest('[data-eye],button[data-view],[data-map],[data-preset],[data-pick],[data-tab],[data-whole],[data-bit],[data-spot],[data-do],[data-menu],[data-icon]');
    if (el === null) return;
    const d = el.dataset;
    if (d.view) go(d.view);
    else if (d.icon) { for (const pic of $$('.hudicon')) pic.innerHTML = $(`[data-icon="${d.icon}"] svg`).outerHTML; for (const one of $$('[data-icon]')) one.classList.toggle('on', one === el); }
    else if (d.map) { map = d.map; drawPanels(); }
    else if (d.menu) { menu = menu === d.menu ? '' : d.menu; drawPanels(); }
    else if (d.preset) { keep(); now = gameValues(); PRESETS[d.preset][1](now); menu = ''; draw(); }
    else if (d.eye) {
        keep();
        const on = !now[d.eye].on;
        for (const id of d.eye === picked ? targets() : [d.eye]) now[id].on = on;
        draw();
    } else if (d.pick) { picked = d.pick; whole = false; openTab = PART[picked].group; draw(); }
    else if (d.tab) { openTab = d.tab; picked = inGroup(d.tab)[0]; whole = false; draw(); }
    else if (d.bit) {
        keep();
        const ids = withBit(d.bit), on = !now[bitsNow().find((one) => one.bit.id === d.bit).from].b[d.bit].on;
        for (const id of ids) now[id].b[d.bit].on = on;
        draw();
    } else if (d.whole) { whole = d.whole === '1'; draw(); }
    else if (d.spot) {
        keep();
        const ids = targets(), b = around(ids), i = Number(d.spot);
        const x = [24, 960 - b.w / 2, 1896 - b.w][i % 3], y = [24, 540 - b.h / 2, 1056 - b.h][Math.floor(i / 3)];
        for (const id of ids) { now[id].x += x - b.x; now[id].y += y - b.y; }
        draw();
    } else if (d.do === 'undo') undo();
    else if (d.do === 'redo') redo();
    else if (d.do === 'some') { some = !some; draw(); }
    else if (d.do === 'part') { keep(); for (const id of targets()) now[id] = gameValue(PART[id]); draw(); }
    else if (d.do === 'all') { keep(); now = gameValues(); draw(); }
    else if (d.do === 'save') say('Saved. You see it in battle from the next time the game loads.');
    else if (d.do === 'close') go('dock');
});

// a slider or a colour being dragged: one undo step for the whole drag, and the panel under the mouse is not drawn again
let holding = null;
document.addEventListener('input', (event) => {
    const { slide, colour, bitsize } = event.target.dataset;
    if (slide === undefined && colour === undefined && bitsize === undefined) return;
    if (holding !== event.target) { holding = event.target; keep(); }
    if (slide === 's') resize(targets(), Number(event.target.value) / 100 / now[picked].s, false);
    if (slide === 'o') for (const id of targets()) now[id].o = Number(event.target.value) / 100;
    if (bitsize !== undefined) for (const id of withBit(bitsize)) now[id].b[bitsize].s = Number(event.target.value) / 100;
    if (colour === undefined) event.target.nextElementSibling.textContent = `${event.target.value}%`;
    if (colour !== undefined) for (const id of targets()) if (colour in now[id].c) now[id].c[colour] = event.target.value;
    drawParts();
});
document.addEventListener('change', (event) => {
    if (event.target.dataset.xy !== undefined) {
        keep();
        const by = Number(event.target.value) - now[picked][event.target.dataset.xy];
        for (const id of targets()) now[id][event.target.dataset.xy] += by;
    }
    holding = null;
    draw();
});

function fit() {
    const k = Math.min(innerWidth / 1920, (innerHeight - 46) / 1080);
    $('#page').style.transform = `translateX(${(innerWidth - 1920 * k) / 2}px) scale(${k})`;
}
addEventListener('resize', fit);
fit();
go('dock');
