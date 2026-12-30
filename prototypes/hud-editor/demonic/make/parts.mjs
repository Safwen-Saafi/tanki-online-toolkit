// Every picture of the Demonic theme (idea page). `node parts.mjs <out folder> [names...]` draws them: <name>.png is large (4 pixels for each
// of the game's), small/<name>.png is as the game would hold it (2 pixels).
import { Art, blur, rgb } from './sculpt.mjs';
import { ICON, sign, runes } from './icons.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

export const PARTS = {};
const P = (points) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('') + 'Z';
const at = (d) => `<path d="${d}"/>`;
const flip = (points, w) => points.map(([x, y]) => [w - x, y]);

// A claw as the skins have it: a fold of hide, and the nail coming out of it.
function claw(art, [a, b, c], w, { seed = 1, ribs = 0, warm = 0.5, cuff = 0.3, nail = 'bone' } = {}) {
    const q = cuff, l = (p, r, t) => [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t], ab = l(a, b, q), bc = l(b, c, q);
    art.lay(art.horn([a, b, c], w, { ribs }), nail, { seed, warm });
    art.lay(art.horn([a, ab, l(ab, bc, q)], w * 1.26, { w1: w * 1.06 }), 'hide', { seed: seed + 3, grain: 0.7, warm, lift: 0.5, tone: 1.1 });
}
// a row of teeth along a line, from this x to that one; dir 1 hangs down, -1 stands up
function teeth(art, x0, x1, y, step, long, dir, { seed = 1, lean = 0, warm = 0.4, thin = 0.9 } = {}) {
    const n = Math.round((x1 - x0) / step), s = (x1 - x0) / n;
    for (let i = 0; i < n; i++) { const r = Math.abs(Math.sin((i + 1) * 12.9898 * seed)) % 1, x = x0 + s * (i + 0.5), h = long * (0.62 + 0.5 * r); art.lay(art.horn([[x, y - dir * 0.6], [x + lean * 0.3, y + dir * h * 0.5], [x + lean * (r - 0.3), y + dir * h]], s * thin, { flat: true }), 'bone', { seed: seed + i, warm, lift: 0.5 }); }
}
// An eye of the skins: a lid of hide, the iris on fire, a black slit.
function eye(art, x, y, w, h, { turn = 0, seed = 1, open = 1 } = {}) {
    const put = (d) => `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="${d}"/></g>`;
    const almond = (a, b) => `M${-a} 0C${-a * 0.5} ${-b} ${a * 0.4} ${-b * 1.05} ${a} ${-b * 0.12}C${a * 0.5} ${b * 0.9} ${-a * 0.4} ${b} ${-a} 0Z`;
    art.lay(art.slab(put(almond(w / 2 + h * 0.42, h * 0.98)), { r: h * 0.36 }), 'hide', { seed, grain: 0.7, warm: 0.5, lift: 0.8 });
    art.hollow(put(almond(w / 2, h * 0.62 * open)), { colour: '#0a0202', deep: 1 });
    art.fire(put(almond(w / 2 - h * 0.06, h * 0.52 * open)), { hot: '#ffc552', mid: '#ff5a08', cold: '#b01000', wide: h * 0.34, spread: h * 0.32, much: 0.55, carved: false });
    art.flat(put(`M0 ${-h * 0.5 * open}C${h * 0.15} ${-h * 0.16} ${h * 0.15} ${h * 0.16} 0 ${h * 0.46 * open}C${-h * 0.15} ${h * 0.16} ${-h * 0.15} ${-h * 0.16} 0 ${-h * 0.5 * open}Z`), '#120202', 0.96);
}
const three = (art, x, y, w, h, gap, slant = 0) => art.fire([0, 1, 2].map((i) => `<path transform="translate(${x + i * (w + gap)} ${y - i * slant})" d="M${w * 0.2} 0H${w}V${h}H0V${h * 0.15}Z"/>`).join(''), { wide: w * 0.42, spread: 1.4, much: 0.7 });

// ---------- the buttons, 44 by 44 ----------
const BODY = 'M8.500 3.500C14 2.200 18 4.200 22 3.300C27 2.400 31 4 35.500 3.500C39.500 4.400 41.400 7 41 11C41.900 16 40.400 20 41.200 25C41.600 30 40.700 33 40.700 36C39.600 40 36 41.300 32 40.800C27 41.700 23 40.400 18 41.200C13 41.400 8 41.400 5 38.600C2.700 35 3.800 31 3.200 26C2.400 21 3.800 17 3 12C3.200 7.600 5.300 4.400 8.500 3.500Z';
const HOLE = 'M13 8.300H31L35.700 13V31L31 35.700H13L8.300 31V13Z', RIM = 'M12.200 6.600H31.800L37.400 12.200V31.800L31.800 37.400H12.200L6.600 31.800V12.200Z';
const TORN = 'M5 3L12 4.400L17 2.800L22 4.200L28 2.700L33 4.300L39 3L41.200 9L40 15L41.600 21L40.200 27L41.300 33L39.500 41L32 39.800L27 41.400L21 40L15 41.500L10 40L4.600 41L2.700 34L4 28L2.500 22L4 16L2.800 9Z';
function frame(kind, seed = 4) {
    const b = new Art(44, 44);
    if (kind === 'hide') {
        b.lay(b.slab(at(BODY), { r: 4.2 }), 'hide', { seed, grain: 1.05, warm: 0.5, lift: 0 });
        b.lay(b.slab(at(RIM), { r: 1.4 }), 'iron', { seed: 2, lift: 1 });
    } else {
        b.lay(b.slab(at(TORN), { r: 1.8 }), 'iron', { seed, grain: 2.4, warm: 0.5, lift: 0 });
        b.lay(b.slab(at(RIM), { r: 1.4 }), 'iron', { seed: 2, lift: 1, tone: 1.2 });
    }
    b.hollow(at(HOLE));
    return b;
}
function claws(b, kind) {
    if (kind === 'hide') { for (const [points, w, s] of [[[[4.600, 5.200], [10, 4.400], [14.200, 14.600]], 5.4, 1], [[[5, 39.600], [10, 39.800], [13.600, 31]], 4.8, 5]]) { claw(b, points, w, { seed: s }); claw(b, flip(points, 44), w, { seed: s + 7 }); } } else {
        for (const [x, y] of [[7, 7], [37, 7], [7, 37], [37, 37]]) b.rivet(x, y, 1.250);
        b.lay(b.horn([[22, 42.500], [22, 38], [22, 31.500]], 5), 'bone', { warm: 0.6 }); b.lay(b.horn([[16.500, 42.500], [16.700, 39], [17, 35]], 4), 'bone', { warm: 0.6, seed: 3 }); b.lay(b.horn([[27.500, 42.500], [27.300, 39], [27, 35]], 4), 'bone', { warm: 0.6, seed: 4 });
    }
}
// a chain across a blocked button, as on the Isida
function chain(b, x0, y0, x1, y1, n, size) {
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { if (i % 2 !== pass) continue; const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, turn = Math.atan2(y1 - y0, x1 - x0) * 57.3, w = size, h = i % 2 ? size * 0.3 : size * 0.62; b.lay(b.slab(`<g transform="translate(${x} ${y}) rotate(${turn})"><path fill-rule="evenodd" d="M${-w * 0.7} 0C${-w * 0.7} ${-h} ${w * 0.7} ${-h} ${w * 0.7} 0C${w * 0.7} ${h} ${-w * 0.7} ${h} ${-w * 0.7} 0Z${i % 2 ? '' : `M${-w * 0.38} 0C${-w * 0.36} ${h * 0.36} ${w * 0.36} ${h * 0.36} ${w * 0.38} 0C${w * 0.36} ${-h * 0.36} ${-w * 0.36} ${-h * 0.36} ${-w * 0.38} 0Z`}"/></g>`, { r: size * 0.17 }), 'bone', { seed: i + 1, tone: 0.85, lift: 0.9 }); }
}
const lighter = (hex, t) => '#' + rgb(hex).map((v) => Math.round(255 * (v + (1 - v) * t)).toString(16).padStart(2, '0')).join('');
const darker = (hex, t) => '#' + rgb(hex).map((v) => Math.round(255 * v * (1 - t)).toString(16).padStart(2, '0')).join('');
function button(name, kind, state = 'ready') {
    const b = frame(kind), hex = ICON[name][0], side = name === 'nuclear' ? 20 : 21, shape = sign(name, 22 - side / 2, 22 - side / 2, side);
    if (state === 'ready') b.fire(shape, { hot: lighter(hex, 0.3), mid: hex, cold: darker(hex, 0.35), halo: hex, wide: 1.1, spread: 2, much: 0.5 });
    if (state === 'rest') b.fire(shape, { hot: darker(hex, 0.12), mid: darker(hex, 0.25), cold: darker(hex, 0.7), halo: '#000000', much: 0, wide: 1 });
    if (state === 'lit') { b.fire(at(HOLE), { hot: lighter(hex, 0.25), mid: hex, cold: darker(hex, 0.3), halo: hex, wide: 9, spread: 3, much: 0.5, carved: false }); b.flat(shape, '#170404', 0.95); }
    if (state === 'block') { b.fire(at(HOLE), { hot: '#7a0f0c', mid: '#5a0a0a', cold: '#2a0405', halo: '#7a0000', wide: 8, much: 0.2, carved: false }); b.flat(shape, '#d9c9ae', 0.6); }
    claws(b, kind);
    if (state === 'rest') b.dead(0.22, 0.74);
    if (state === 'block') chain(b, 3, 38, 41, 6, 7, 7.5);
    return b.outline(0.7, 0.55);
}
const SUPPLIES = ['repair', 'armour', 'damage', 'speed', 'mine', 'gold'], LEFT = ['nuclear', 'grenade', 'turret', 'hull', 'emoji', 'flag', 'ball'];
for (const n of SUPPLIES) for (const s of ['ready', 'rest', 'lit', 'block']) PARTS[`${n}-${s}`] = () => button(n, 'hide', s);
for (const n of LEFT) for (const s of ['ready', 'rest', 'lit', 'block']) PARTS[`${n}-${s}`] = () => button(n, 'iron', s);

// the sign with the key: a piece of bone
function key(w, seed) {
    const b = new Art(w, 24), d = `M4 2.500L${w * 0.4} 1.600L${w - 5} 2.300L${w - 2} 5.500L${w - 1.500} 13L${w - 2.300} 19L${w - 5.500} 22L${w * 0.55} 22.600L4.500 21.800L2 18.500L1.500 10L2.200 5Z`;
    b.lay(b.slab(at(d), { r: 2.2 }), 'bone', { seed, grain: 0.7, tone: 1.62, lift: 0, wear: 0.7 });
    b.flat(`<path d="M${w - 9} 2.200L${w - 7.500} 5L${w - 8.300} 7.500M${w * 0.3} 22.400L${w * 0.3 + 1.500} 19.500" stroke="#fff" stroke-width=".5" fill="none"/>`, '#3a2414', 0.7);
    return b.outline(0.7, 0.6);
}
PARTS.key = () => key(24, 3);
PARTS['key-wide'] = () => key(68, 5);

// ---------- the overdrive, 88 by 88: a horned head whose mouth is the ring ----------
function drive(ready) {
    const b = new Art(88, 88), c = 44;
    for (const s of [1, -1]) { const m = (p) => (s === 1 ? p : flip(p, 88)); b.lay(b.horn(m([[20, 20], [3, 16], [6, 1]]), 13, { ribs: 6 }), 'bone', { seed: 2 + s, warm: 0.3, lift: 0 }); b.lay(b.horn(m([[10, 60], [2, 70], [7, 83]]), 9, { ribs: 4 }), 'bone', { seed: 5 + s, warm: 0.6, lift: 0 }); b.lay(b.horn(m([[30, 80], [28, 84], [23, 87.500]]), 6), 'bone', { seed: 8 + s, warm: 0.6, lift: 0 }); }
    b.lay(b.slab(`<circle cx="44" cy="44" r="42.300"/>`, { r: 5 }), 'hide', { seed: 12, grain: 1.2, warm: 0.6, lift: 1 });
    b.lay(b.slab(`<circle cx="44" cy="44" r="39.600"/>`, { r: 1.2 }), 'iron', { seed: 3, lift: 0.8, tone: 1.1 });
    b.hollow(`<circle cx="44" cy="44" r="38.600"/>`, { deep: 1.6, colour: '#160304' });
    b.lay(b.slab(`<circle cx="44" cy="44" r="33.600"/>`, { r: 1.6 }), 'iron', { seed: 9, grain: 2, lift: 0.6 });
    // the runes round the eye, as on the skins' plates
    const cut = '<g fill="none" stroke="#fff" stroke-width="1.100">' + [0, 90, 180, 270].map((r) => `<g transform="rotate(${r + 45} 44 44)"><path d="M37 15.500L40.500 18.500H47.500L51 15.500M44 18.500V22"/></g>`).join('') + '</g>';
    if (ready) b.fire(cut, { wide: 0.5, spread: 1.2, much: 0.6 }); else b.flat(cut, '#07060a', 0.8);
    const wide = 'M14.500 44.500C22 29 34 24.500 44 24.500C54 24.500 66 29 73.500 44.500C66 58 54 63.500 44 63.500C34 63.500 22 58 14.500 44.500Z';
    b.lay(b.slab(at('M11 44.500C19 26 33 21 44 21C55 21 69 26 77 44.500C69 61 55 67 44 67C33 67 19 61 11 44.500Z'), { r: 4 }), 'hide', { seed: 31, grain: 0.9, warm: ready ? 0.9 : 0.3, lift: 1.2 });
    b.hollow(at(wide), { colour: ready ? '#2a0503' : '#140304', deep: 3 });
    if (ready) {
        b.fire(at('M17 44.500C24 31.500 35 27 44 27C53 27 64 31.500 71 44.500C64 56 53 61 44 61C35 61 24 56 17 44.500Z'), { hot: '#ffb02e', mid: '#ff5206', cold: '#8a0c00', wide: 17, spread: 4, much: 0.6, carved: false });
        // the threads of the iris
        b.flat('<g stroke="#fff" stroke-width=".7" fill="none">' + Array.from({ length: 44 }, (_, i) => { const a = i / 44 * 6.283, r0 = 6.500 + (i % 3) * 1.500, r1 = 13 + (i * 7 % 5); return `<path d="M${c + Math.cos(a) * r0 * 0.8} ${44 + Math.sin(a) * r0}L${c + Math.cos(a + 0.06) * r1 * 1.15} ${44 + Math.sin(a + 0.06) * r1}"/>`; }).join('') + '</g>', '#7a0f00', 0.55);
        b.flat(at('M44 25.500C49.500 34 49.500 54 44 62.500C38.500 54 38.500 34 44 25.500Z'), '#0d0101', 1);
        b.flat(`<ellipse cx="36" cy="35.500" rx="3.200" ry="2" transform="rotate(-28 36 35.500)"/>`, '#ffe9c0', 0.32);
    }
    for (const s of [1, -1]) { const m = (p) => (s === 1 ? p : flip(p, 88)); b.lay(b.horn(m([[25, 25], [28, 29], [28.500, 35]]), 4.5), 'bone', { warm: 0.4, seed: 3 + s, lift: 0.8 }); b.lay(b.horn(m([[34, 20.500], [35.500, 25], [35, 30.500]]), 4.5), 'bone', { warm: 0.4, seed: 5 + s, lift: 0.8 }); b.lay(b.horn(m([[29, 64.500], [31.500, 60], [31.500, 54.500]]), 4.5), 'bone', { warm: 0.6, seed: 7 + s, lift: 0.8 }); }
    return b.outline(0.9, 0.5);
}
PARTS['drive-charge'] = () => drive(false);
PARTS['drive-ready'] = () => drive(true);

// ---------- the radar, 150 by 150 ----------
const radar = (own) => {
    const b = new Art(150, 150, 4, 1), ring = (r, w) => `<path fill-rule="evenodd" d="M75 ${75 - r}a${r} ${r} 0 1 1 0 ${2 * r}a${r} ${r} 0 1 1 0 ${-2 * r}ZM75 ${75 - r + w}a${r - w} ${r - w} 0 1 0 0 ${2 * (r - w)}a${r - w} ${r - w} 0 1 0 0 ${-2 * (r - w)}Z"/>`;
    // the glass: dark, a little lighter in the middle, never red: the enemies are red
    const { W, H, k } = b; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x / k - 75, y / k - 75) / 70; if (d > 1) continue; const o = y * W + x; b.a[o] = 0.52 + 0.3 * d ** 2; b.c[0][o] = 0.055; b.c[1][o] = 0.058; b.c[2][o] = 0.04; }
    b.flat(ring(50, 1), '#cdbd9b', 0.42); b.flat(ring(25, 1), '#cdbd9b', 0.42);
    b.flat('<path d="M75 8V20M75 130V142M8 75H20M130 75H142" stroke="#fff" stroke-width="1"/>', '#cdbd9b', 0.42);
    b.lay(b.slab(ring(72, 6.500), { r: 3 }), 'hide', { seed: 7, grain: 0.9, warm: 0.4, lift: 1.4 });
    b.lay(b.slab(ring(67.600, 1.800), { r: 0.9 }), 'iron', { seed: 7, lift: 0.6, tone: 1.25 });
    for (const turn of [0, 90, 180, 270]) { const a = turn * Math.PI / 180, p = (x, y) => { const dx = x - 75, dy = y - 75; return [75 + dx * Math.cos(a) - dy * Math.sin(a), 75 + dx * Math.sin(a) + dy * Math.cos(a)]; };
        // a riveted plate with a rune on each side
        const plate = [[63, 1.500], [70, 3], [80, 2.200], [87, 1.500], [89.500, 6.500], [86.500, 10.500], [75, 11.800], [63.500, 10.500], [60.500, 6.500]].map(([x, y]) => p(x, y)); b.lay(b.slab(at(P(plate)), { r: 1.3 }), 'iron', { seed: turn + 2, grain: 2, lift: 1 });
        b.fire(`<g transform="rotate(${turn} 75 75)"><path d="M67 5.800L70 8.200H80L83 5.800M75 8.200V4.600" stroke="#fff" stroke-width="1.100" fill="none"/></g>`, { wide: 0.5, spread: 1.1, much: 0.5 });
        // and a hand in each corner that holds the glass: its back grows out of the rim
        const r = (turned, d) => { const t = (turn + 45 + turned) * Math.PI / 180; return [75 + Math.sin(t) * d, 75 - Math.cos(t) * d]; };
        const palm = [r(-27, 71), r(-19, 77), r(-9, 82), r(0, 86), r(9, 82), r(19, 77), r(27, 71), r(20, 66.500), r(10, 65), r(0, 64), r(-10, 65), r(-20, 66.500)]; b.lay(b.slab(at(P(palm)), { r: 5 }), 'hide', { seed: turn + 5, grain: 1, warm: 0.3, lift: 1.2 });
        for (const [q, w, s] of [[-15, 6, 0], [0, 7.4, 1], [15, 6, 2]]) claw(b, [r(q * 1.05, q === 0 ? 78 : 74), r(q, 68), r(q * 0.9, q === 0 ? 53 : 57)], w, { seed: turn + s, cuff: 0.42 }); }
    // the game's own ground has the player's arrow on it
    if (own) { const put = (more) => `<path transform="translate(67 64)" d="M8 1L13.500 18L8 14.200L2.500 18Z"${more}/>`; b.flat(put(' stroke="#fff" stroke-width="2.200" stroke-linejoin="round"'), '#0b0706', 0.8); b.lay(b.slab(put(''), { r: 2.4, round: false }), 'bone', { tone: 1.5, lift: 0, wear: 0.4 }); }
    return b.outline(1.2, 0.45);
};
PARTS.radar = () => radar(false);
PARTS['game-radar'] = () => radar(true);
// tanks on it: the sides' own colours, with horns
const TANK = '<path d="M7 14.500L.8 7L3.600 6.200L2.500 1L5.600 3.700L7 2.600L8.400 3.700L11.500 1L10.400 6.200L13.200 7Z"/>';
for (const [n, c] of [['ally', '#33bbff'], ['enemy', '#ff6666']]) PARTS[`tank-${n}`] = () => { const b = new Art(14, 15, 6, 2); b.flat(TANK, c); b.flat('<path d="M4.200 7.200L6.400 8.600L5.200 9.600ZM9.800 7.200L7.600 8.600L8.800 9.600Z"/>', '#0c0a0a', 0.85); return b.outline(0.8, 0.75); };
// the same for the game, which puts the side's colour on them itself: white, and one each for a tank on the player's level, above it, below it, destroyed
const EYES = '<path d="M4.200 7.200L6.400 8.600L5.200 9.600ZM9.800 7.200L7.600 8.600L8.800 9.600Z"/>', DARK = '#0c0a0a';
const mark = (h, place, more) => () => { const b = new Art(15, h, 6, 2), g = (d) => `<g transform="${place}">${d}</g>`; b.flat(g(TANK), '#ffffff'); b.flat(g(EYES), DARK, 0.85); if (more) b.flat(more, '#ffffff'); return b.outline(0.8, 0.75); };
PARTS['game-mark'] = mark(15, 'translate(.5 0)');
PARTS['game-mark-above'] = mark(20, 'translate(1.300 6.900) scale(.88)', '<path d="M7.500 .8L12.600 5L11.400 6.200L7.500 3.100L3.600 6.200L2.400 5Z"/>');
PARTS['game-mark-below'] = mark(20, 'translate(1.300 -.5) scale(.88)', '<path d="M7.500 19.200L12.600 15L11.400 13.800L7.500 16.900L3.600 13.800L2.400 15Z"/>');
PARTS['game-mark-dead'] = () => { const b = new Art(15, 15, 6, 2), bone = (turn) => `<g transform="rotate(${turn} 7.500 7.500)"><path d="M2.600 6.500H12.400V8.500H2.600Z"/><circle cx="2.500" cy="6.300" r="1.500"/><circle cx="2.500" cy="8.700" r="1.500"/><circle cx="12.500" cy="6.300" r="1.500"/><circle cx="12.500" cy="8.700" r="1.500"/></g>`; b.flat(bone(45) + bone(-45), '#ffffff'); return b.outline(0.8, 0.75); };
PARTS.me = () => { const b = new Art(16, 20, 6, 2); b.lay(b.slab(at('M8 1L13.500 18L8 14.200L2.500 18Z'), { r: 2.4, round: false }), 'bone', { tone: 1.5, lift: 0, wear: 0.4 }); return b.outline(0.9, 0.75); };

// ---------- the score and the clock ----------
// a box for a side's number, and the trough of its bar; both plain in the middle, for the colour of the side
PARTS['score-box'] = () => {
    const b = new Art(62, 24), d = 'M3 2L16 1.200L30 2.300L46 1.200L59 2.200L61 8L60 15L61 21L56 22.800L40 21.800L24 23L8 22L1.500 22.500L1 14L2 8Z';
    b.lay(b.slab(at(d), { r: 1.7 }), 'iron', { seed: 5, grain: 2.2, lift: 0, warm: 0.3 });
    b.hollow(at('M6.500 4.500H55.500L57.500 6.500V17.500L55.500 19.500H6.500L4.500 17.500V6.500Z'), { deep: 1.4, colour: '#0d0c10', solid: 0.86 });
    for (const [x, y] of [[3.200, 4.200], [58.800, 4.200], [3.200, 20], [58.800, 20]]) b.rivet(x, y, 0.8);
    return b.outline(0.7, 0.5);
};
PARTS['score-bar'] = () => {
    const b = new Art(99, 24), d = 'M2 2.500L20 1.300L40 2.300L62 1.200L82 2.400L97 1.500L98.300 8L97.300 15L98.200 21L90 22.600L70 21.700L48 22.900L28 21.800L10 22.800L1.200 21.500L2 14L.8 8Z';
    b.lay(b.slab(at(d), { r: 1.7 }), 'iron', { seed: 8, grain: 2.2, lift: 0, warm: 0.3 });
    b.hollow(at('M4.500 4.500H94.500V19.500H4.500Z'), { deep: 1.4, colour: '#0d0c10', solid: 0.86 });
    return b.outline(0.7, 0.5);
};
// the teeth that lie over the filling
PARTS['score-teeth'] = () => { const b = new Art(99, 24); teeth(b, 5, 94, 3.500, 6.4, 5, 1, { seed: 2 }); teeth(b, 7.500, 91.500, 20.500, 6.4, 4, -1, { seed: 3 }); b.lay(b.slab(at('M3 1.800H96V4.400H3Z'), { r: 1.2 }), 'iron', { seed: 4, grain: 1.5, lift: 0.6 }); b.lay(b.slab(at('M3 19.800H96V22.400H3Z'), { r: 1.2 }), 'iron', { seed: 6, grain: 1.5, lift: 0.4 }); return b; };
// (the four figures are 69 wide and 18 high, their middle at 118, 28.700; the score bars begin 49 from the middle)
PARTS.clock = () => {
    const b = new Art(236, 64);
    for (const s of [1, -1]) { const m = (p) => (s === 1 ? p : flip(p, 236)); b.lay(b.horn(m([[88, 10.500], [55, 12], [28, 1.500]]), 13.500, { ribs: 9 }), 'bone', { seed: 3 + s, warm: 0.2, lift: 0 }); }
    b.lay(b.slab(at('M75 9.500L86 5L102 6.500L118 4L134 6.500L150 5L161 9.500L164.500 23L162 40L154.500 51L141 56L118 58.500L95 56L81.500 51L74 40L71.500 23Z'), { r: 4.6 }), 'hide', { seed: 21, grain: 1.2, warm: 0.6, lift: 1.4 });
    teeth(b, 94, 142, 44, 6.300, 13.500, 1, { seed: 4, warm: 0.5 });
    b.lay(b.slab(at('M78 11.500L98 9.500L118 10.800L138 9.500L158 11.500L160.500 25L158 43.500L138 47L118 46L98 47L78 43.500L75.500 25Z'), { r: 1.7 }), 'iron', { seed: 17, grain: 2.2, lift: 1 });
    b.hollow(at('M81.500 14.500H154.500L156.500 16.500V41L154.500 43H81.500L79.500 41V16.500Z'), { deep: 1.8, colour: '#120304', solid: 0.94 });
    // (their points stay beside the figures)
    for (const s of [1, -1]) { const m = (p) => (s === 1 ? p : flip(p, 236)); claw(b, m([[76.500, 49], [77, 43.500], [82.500, 38]]), 4.6, { seed: 3 + s }); }
    return b.outline(1, 0.5);
};

// ---------- the tank's own two bars: a jaw, with an eye at each end ----------
PARTS.jaw = () => {
    const b = new Art(396, 52, 4, 1), x0 = 47, x1 = 349;
    // one picture over both bars, with a hole where they are: 302 by 17 from (47, 18), 8 for each and 1 between them
    const top = `M${x0 - 38} 25C${x0 - 34} 13 ${x0 - 20} 7 ${x0 - 4} 8.500C${x0 + 30} 12.500 ${x0 + 70} 12.800 198 13.200C${x1 - 70} 12.800 ${x1 - 30} 12.500 ${x1 + 4} 8.500C${x1 + 20} 7 ${x1 + 34} 13 ${x1 + 38} 25C${x1 + 33} 38 ${x1 + 18} 45.500 ${x1 + 2} 43.500C${x1 - 40} 40.300 ${x1 - 80} 40 198 40C${x0 + 80} 40 ${x0 + 40} 40.300 ${x0 - 2} 43.500C${x0 - 18} 45.500 ${x0 - 33} 38 ${x0 - 38} 25Z`;
    const slot = `M${x0} 18H${x1}V35H${x0}Z`;
    // the bars have round ends and a dark rim, 2 wide: gums in the rim's own colour lie over half of it, so no map shows round a bar
    const bar = (y) => `M${x0 + 4} ${y + 1.200}H${x1 - 4}a2.800 2.800 0 0 1 0 5.600H${x0 + 4}a2.800 2.800 0 0 1 0 -5.600Z`;
    b.flat(`<path fill-rule="evenodd" d="M${x0 - 3} 15H${x1 + 3}V38H${x0 - 3}Z${bar(18)}${bar(27)}"/>`, '#1a0b08');
    teeth(b, 60, 336, 16, 9.200, 6, 1, { seed: 3, warm: 0.3, thin: 0.56 }); teeth(b, 54, 342, 36.400, 9.200, 5.700, -1, { seed: 5, warm: 0.5, thin: 0.56 });
    for (const s of [1, -1]) { const m = (p) => (s === 1 ? p : flip(p, 396)); b.lay(b.horn(m([[54, 15], [55, 21], [58, 27.500]]), 6.5), 'bone', { seed: 2 + s }); b.lay(b.horn(m([[24, 14], [10, 10], [5, 1]]), 9, { ribs: 4 }), 'bone', { seed: 3 + s, lift: 0 }); b.lay(b.horn(m([[24, 40], [12, 42], [4, 50]]), 7, { ribs: 3 }), 'bone', { seed: 5 + s, warm: 0.6, lift: 0 }); }
    b.lay(b.slab(`<path fill-rule="evenodd" d="${top}${slot}"/>`, { r: 3.6 }), 'hide', { seed: 41, grain: 1, warm: 0.7, lift: 0.7, shade: 0.5 });
    for (const s of [1, -1]) eye(b, s === 1 ? 26 : 370, 25.500, 21, 12.500, { turn: s * 14, seed: 11 + s });
    return b.outline(1, 0.5);
};
// an active effect, 32 by 32: a spiked stud; the ring round it is the game's
for (const n of ['damage', 'shield', 'speed', 'armour', 'stun']) PARTS[`effect-${n}`] = () => {
    const b = new Art(32, 32), hex = ICON[n][0]; b.lay(b.slab('<circle cx="16" cy="16" r="15"/>', { r: 2 }), 'iron', { seed: 4, grain: 1.6, lift: 0, warm: 0.4 }); b.hollow('<circle cx="16" cy="16" r="12.200"/>', { deep: 1.6 });
    b.fire(sign(n, 8, 8, 16), { hot: lighter(hex, 0.3), mid: hex, cold: darker(hex, 0.35), halo: hex, wide: 0.9, spread: 1.6, much: 0.5 });
    for (const t of [45, 135, 225, 315]) { const a = t * Math.PI / 180, r = (d) => [16 + Math.sin(a) * d, 16 - Math.cos(a) * d]; b.lay(b.horn([r(15.500), r(12.500), r(8.800)], 4), 'bone', { seed: t, lift: 0.5 }); }
    return b;
};

// ---------- the corners of the screen: rank, buttons ----------
PARTS['rank-plate'] = () => {
    const b = new Art(312, 84, 4, 1);
    b.lay(b.slab(at('M9 16L22 11L40 13.500L60 10.500L80 13L88 17L92 30L90 48L91 62L84 71L64 74L44 71.500L24 74.500L10 70L5 54L7.500 40L4.500 28Z'), { r: 5 }), 'hide', { seed: 51, grain: 1.2, warm: 0.5, lift: 0 });
    b.lay(b.slab(at('M14 20L48 17L82 20L86 42L82 64L48 67L14 64L10 42Z'), { r: 1.8 }), 'iron', { seed: 13, grain: 2, lift: 1 });
    b.hollow(at('M17 23L48 20.500L79 23L82.500 42L79 61L48 63.500L17 61L13.500 42Z'), { deep: 2.4 });
    for (const [p, w, s] of [[[[20, 14], [24, 19], [31, 29]], 7, 1], [[[37, 13], [38, 18], [42, 27]], 7, 2], [[[18, 71], [20, 66], [28, 57]], 7, 3], [[[74, 71], [74, 66], [67, 57]], 7, 4]]) claw(b, p, w, { seed: s });
    // the trough of the experience bar
    b.lay(b.slab(at('M94 33.500L130 32L190 33.300L250 32L300 33.500L308 38.500L300 44L250 45.500L190 44.300L130 45.500L94 44Z'), { r: 1.6 }), 'iron', { seed: 19, grain: 2, lift: 0.8 });
    b.hollow(at('M95 36H297V41.500H95Z'), { deep: 1, colour: '#120304' });
    b.lay(b.horn([[297, 38.500], [304, 38.500], [311, 34]], 9, { ribs: 3 }), 'bone', { seed: 3 });
    return b.outline(1, 0.5);
};
PARTS['top-button'] = () => {
    const b = new Art(92, 33), d = 'M4 4L18 2.500L34 4.200L52 2.300L70 4L88 2.800L90.300 10L89 18L90.500 25L87 30.500L70 29.500L52 31.200L34 29.500L16 31L4.500 29.800L2 22L3.300 15L1.800 9Z';
    b.lay(b.slab(at(d), { r: 2 }), 'iron', { seed: 23, grain: 2.4, lift: 0, warm: 0.4, tone: 0.92 });
    three(b, 79, 12.500, 1.9, 8, 1.5);
    for (const [p, s] of [[[[-1, 8], [7, 7], [12, 12.500]], 1], [[[-1, 17], [7, 16.500], [12.500, 18.500]], 2], [[[-1, 26], [7, 26], [12, 24]], 3]]) claw(b, p, 5, { seed: s });
    return b.outline(0.8, 0.5);
};

// ---------- the page's boxes ----------
PARTS.news = () => {
    const b = new Art(460, 46, 4, 1), d = 'M26 6L70 4L130 6L200 3.800L280 6L350 4L434 6L440 14L437 23L440.500 33L433 40.500L350 42.500L270 40.300L200 42.600L120 40.500L27 41L20 32L23 23L19.500 13Z';
    for (const s of [1, -1]) { const m = (p) => (s === 1 ? p : flip(p, 460)); b.lay(b.horn(m([[26, 23], [10, 23], [2, 8]]), 13, { ribs: 5 }), 'bone', { seed: 3 + s, lift: 0 }); b.lay(b.horn(m([[26, 34], [14, 38], [9, 45]]), 8, { ribs: 3 }), 'bone', { seed: 5 + s, lift: 0, warm: 0.5 }); }
    b.lay(b.slab(at(d), { r: 2.4 }), 'iron', { seed: 33, grain: 2.4, lift: 0.8, warm: 0.4, tone: 0.8 });
    b.hollow(at('M36 10H424L429 15V32L424 37H36L31 32V15Z'), { deep: 2, colour: '#0f0a0b', solid: 0.9 });
    for (const s of [1, -1]) for (const [p, w, q] of [[[[25, 3], [31, 6], [39, 15]], 5, 1], [[[25, 44], [31, 41], [38, 33]], 5, 2]]) claw(b, s === 1 ? p : flip(p, 460), w, { seed: q + s });
    return b.outline(1, 0.5);
};
// `more`: how much longer the box is with the three translation buttons in it, and the waves of its hide there
const chatBox = (more, top = '', under = '', lip = '') => () => {
    const w = 656 + more, b = new Art(w, 92, 4, 1), d = `M14 14L90 11L180 14L300 10.500L420 14L540 11${top}L${w - 16} 14L${w - 11} 30L${w - 15} 46L${w - 10.5} 64L${w - 18} 78${under}L540 81L420 78L300 81.500L180 78L90 81L15 78L10 62L14 46L9.500 30Z`, slot = `M24 21H${w - 24}L${w - 19} 26V67L${w - 24} 72H24L19 67V26Z`;
    b.lay(b.slab(`<path fill-rule="evenodd" d="${d}${slot}"/>`, { r: 3.6 }), 'hide', { seed: 61, grain: 1.2, warm: 0.5, lift: 0 });
    b.hollow(at(slot), { deep: 3, colour: '#0c0809', solid: 0.8 });
    teeth(b, 60, w - 60, 20.500, 13, 7, 1, { seed: 6 });
    b.lay(b.slab(at(`M22 13L90 12L180 15L300 11.500L420 15L540 12${lip}L${w - 22} 14V21.500H22Z`), { r: 2.4 }), 'hide', { seed: 61, grain: 1, lift: 0.8 });
    for (const s of [1, -1]) for (const [p, thick, q] of [[[[6, 8], [20, 9], [31, 28]], 9, 1], [[[8, 86], [20, 84], [30, 68]], 8, 2]]) claw(b, s === 1 ? p : flip(p, w), thick, { seed: q + s });
    return b.outline(1, 0.5);
};
PARTS['chat-box'] = chatBox(0);
PARTS['chat-box-wide'] = chatBox(148, 'L625 14L710 10.500', 'L710 81.500L625 78', 'L625 15L710 11.500');
// `own`: with a crystal of ours on it; the game draws its own
const fund = (own) => {
    const b = new Art(136, 36), d = 'M6 4L30 2.500L60 4.300L92 2.500L130 4L133.500 12L132 20L133.500 28L128 33.500L92 32.500L60 34L30 32.500L7 33.800L2.500 26L4 18L2 10Z';
    b.lay(b.slab(at(d), { r: 2 }), 'iron', { seed: 71, grain: 2.3, lift: 0, warm: 0.4 }); b.hollow(at('M12 7.500H124L127 10.500V26L124 29H12L9 26V10.500Z'), { deep: 1.8, solid: 0.9 });
    for (const [p, s] of [[[[4, 1], [10, 3], [15, 11]], 1], [[[132, 1], [126, 3], [121, 11]], 2]]) claw(b, p, 4.6, { seed: s });
    if (own) { b.fire('<path d="M26 10L33 14.500L31.500 22L26 27L20.500 22L19 14.500Z"/>', { hot: '#c9f7ff', mid: '#25ccf5', cold: '#0a6f96', halo: '#18c0ff', wide: 5, spread: 2, much: 0.5 }); b.flat(at('M19 14.500L26 16.500L33 14.500L26 27Z'), '#07506e', 0.35); }
    return b.outline(0.8, 0.5);
};
PARTS.fund = () => fund(true);
PARTS['game-fund'] = () => fund(false);

// ---------- marks and warnings ----------
const RED = { hot: '#ff6b48', mid: '#ff2a1e', cold: '#a30806', halo: '#ff1408' };
const lock = (draw) => () => { const b = new Art(108, 108, 4, 1); draw(b); return b.outline(0.9, 0.45); };
const around = (n, off, draw) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${off + 360 / n * i} 54 54)">${draw}</g>`).join('');
// Striker and Scorpion: four talons that close; Gauss: the slit eye; Juggernaut: the jaws
PARTS['lock-striker'] = lock((b) => { b.fire(around(4, 0, '<path d="M17 9C36 -1 58 8 58.500 31C52 19.500 42 14.500 28.500 16.500L20 25.500L21 17L9.500 24.500Z"/>'), { ...RED, wide: 3.4, spread: 2.2, much: 0.6, free: 0.6 }); });
PARTS['lock-gauss'] = lock((b) => { b.fire('<path fill-rule="evenodd" d="M4 54C16 28 34 14 54 14C74 14 92 28 104 54C92 80 74 94 54 94C34 94 16 80 4 54ZM13 54C24 34 38 21.500 54 21.500C70 21.500 84 34 95 54C84 74 70 86.500 54 86.500C38 86.500 24 74 13 54Z"/><path d="M54 24L57.500 33L54 36L50.500 33ZM54 84L57.500 75L54 72L50.500 75ZM35 14L37 3L43 11ZM73 14L71 3L65 11ZM35 94L37 105L43 97ZM73 94L71 105L65 97Z"/>', { ...RED, wide: 3, spread: 2.2, much: 0.6, free: 0.6 }); });
PARTS['lock-terminator'] = lock((b) => { const jaw = '<path d="M8 34C10 16 28 7 54 7C80 7 98 16 100 34L92 26L88 40L80 22L74 34L66 19L60 28L54 18L48 28L42 19L34 34L28 22L20 40L16 26Z"/><path d="M14 16L3 5L9 25ZM94 16L105 5L99 25Z"/>'; b.fire(jaw + `<g transform="rotate(180 54 54)">${jaw.split('/>')[0]}/></g>`, { ...RED, wide: 5, spread: 2.2, much: 0.6, free: 0.6 }); });
// the target warning, 72 by 72: a horned head on fire with the turret's own sign
PARTS.alert = () => {
    const b = new Art(72, 72);
    for (const s of [1, -1]) { const m = (p) => (s === 1 ? p : flip(p, 72)); b.lay(b.horn(m([[22, 22], [8, 18], [7, 1.500]]), 11, { ribs: 5 }), 'bone', { seed: 3 + s, lift: 0 }); }
    b.lay(b.slab(at('M36 8L46 13L58 16L63 26L60 38L52 52L44 61L36 69L28 61L20 52L12 38L9 26L14 16L26 13Z'), { r: 4 }), 'hide', { seed: 81, grain: 1.1, warm: 0.8, lift: 1 });
    b.fire(at('M36 14.500L45 18.500L54.500 21L57 27L54.500 36.500L47 48.500L36 61L25 48.500L17.500 36.500L15 27L17.500 21L27 18.500Z'), { hot: '#ff4a2a', mid: '#e81410', cold: '#7a0406', halo: '#ff1a00', wide: 13, spread: 2.6, much: 0.7, free: 0.5 });
    for (const s of [1, -1]) b.lay(b.horn(s === 1 ? [[24, 58], [27, 53], [32, 52]] : [[48, 58], [45, 53], [40, 52]], 5), 'bone', { seed: 6 + s, warm: 0.6 });
    return b.outline(1, 0.5);
};
// self-destruct: a tile of teeth, 128 by 64, that runs along the edge of the window
PARTS['destroy-teeth'] = () => {
    const b = new Art(128, 64, 4, 1), list = [[10, 15, 50], [27, 11, 32], [43, 14, 46], [59, 10, 28], [75, 16, 54], [92, 11, 34], [107, 13, 44], [121, 9, 26]];
    b.flat('<rect width="128" height="9"/>', '#1c0406'); for (const [x, w, h] of list) for (const o of [-128, 0, 128]) if (x + o > -20 && x + o < 148) b.lay(b.horn([[x + o, -2], [x + o + 1, h * 0.5], [x + o - 3, h]], w), 'bone', { seed: x, warm: 0.7, lift: 1.4 });
    b.flat('<rect width="128" height="7"/>', '#2a0508'); b.flat('<path d="M0 6.500H128" stroke="#fff" stroke-width="1.400"/>', '#8f140e', 0.8);
    return b.outline(1, 0.5);
};

// ---------- the sides' signs ----------
const SIDE = { ally: '#33bbff', enemy: '#ff6666' };
for (const [side, c] of Object.entries(SIDE)) {
    // over the map, 40 by 40: a horned shield
    for (const n of ['base', 'flag', 'ball']) PARTS[`map-${n}-${side}`] = () => {
        const b = new Art(40, 44); for (const s of [1, -1]) b.lay(b.horn(s === 1 ? [[11, 13], [3, 11], [3, 1]] : [[29, 13], [37, 11], [37, 1]], 7, { ribs: 4 }), 'bone', { seed: 2 + s, lift: 0 });
        const shield = 'M5 9L20 6L35 9L36 24L30 35L20 43L10 35L4 24Z'; b.lay(b.slab(at(shield), { r: 2 }), 'iron', { seed: 5, lift: 0.8 }); b.lay(b.slab(at('M8 11.500L20 9.200L32 11.500L32.800 23.500L27.500 33L20 39.200L12.500 33L7.200 23.500Z'), { r: 1.8 }), 'iron', { lift: 0, wear: 0.3 }); b.flat(at('M8 11.500L20 9.200L32 11.500L32.800 23.500L27.500 33L20 39.200L12.500 33L7.200 23.500Z'), c, 0.86);
        b.flat(n === 'base' ? at('M20 21.500L28.500 14.500V18.500L20 26L11.500 18.500V14.500ZM20 29.500L26.500 23.800V27.500L20 33.500L13.500 27.500V23.800Z') : sign(n, 11.500, 13, 17), '#ffffff'); return b.outline(0.9, 0.55); };
    // a taken point, 24 by 24
    for (const l of ['A', 'B', 'C', 'D']) PARTS[`point-${l}-${side}`] = () => { const b = new Art(24, 24); b.lay(b.slab('<circle cx="12" cy="12" r="11"/>', { r: 1.6 }), 'iron', { seed: 5, lift: 0, grain: 1.6 }); b.hollow('<circle cx="12" cy="12" r="8.800"/>', { deep: 1.2, colour: '#0d0c10' }); const t = runes(l, 10.500, 1.5); b.flat(`<g transform="translate(${12 - t.wide / 2} 6.700)" stroke="#fff">${t.inside}</g>`, c); return b.outline(0.6, 0.5); };
}
PARTS['point-D-free'] = () => { const b = new Art(24, 24); b.lay(b.slab('<circle cx="12" cy="12" r="11"/>', { r: 1.6 }), 'iron', { seed: 5, lift: 0, grain: 1.6 }); b.hollow('<circle cx="12" cy="12" r="8.800"/>', { deep: 1.2, colour: '#0d0c10' }); const t = runes('D', 10.500, 1.5); b.flat(`<g transform="translate(${12 - t.wide / 2} 6.700)" stroke="#fff">${t.inside}</g>`, '#e6d3ae'); return b.outline(0.6, 0.5); };

export { claw, frame, claws, teeth, flip, at, lighter, darker, three };

// ---------- drawing them ----------
// Shared out over a few workers, one picture at a time, so a full run takes seconds.
const draw = (out, name) => PARTS[name]().save(path.join(out, `${name}.png`)).small(path.join(out, 'small', `${name}.png`));
if (!isMainThread) parentPort.on('message', (name) => { draw(workerData, name); parentPort.postMessage(name); });
else if (process.argv[1] && path.basename(process.argv[1]) === 'parts.mjs') {
    const [, , out, ...only] = process.argv, start = Date.now(); fs.mkdirSync(path.join(out, 'small'), { recursive: true });
    const names = Object.keys(PARTS).filter((n) => !only.length || only.some((o) => n.startsWith(o))), all = names.length;
    const many = Math.min(all, Math.max(2, Math.floor(availableParallelism() / 2))); let left = many;
    for (let i = 0; i < many; i++) { const w = new Worker(new URL(import.meta.url), { workerData: out }); const next = () => { const n = names.shift(); if (n) w.postMessage(n); else { w.terminate(); if (--left === 0) console.log(all, 'pictures in', Date.now() - start, 'ms with', many, 'workers'); } }; w.on('message', next); w.on('error', (e) => { console.error(e); process.exitCode = 1; }); next(); }
}
