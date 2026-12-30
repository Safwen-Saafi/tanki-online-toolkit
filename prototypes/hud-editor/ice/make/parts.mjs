// Every picture of the Ice theme (idea page), at the sizes and with the holes of the Demonic one: `node parts.mjs <out folder> [names...]` draws
// them: <name>.png is large (4 pixels for each of the game's), small/<name>.png is as the game would hold it (2 pixels).
import { Ice, blob, rgb } from './ice.mjs';
import { ICON, sign, letters } from './signs.mjs';
import fs from 'node:fs'; import path from 'node:path'; import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

export const PARTS = {};
const P = (points) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('') + 'Z', at = (d) => `<path d="${d}"/>`;
const flip = (points, w) => points.map(([x, y]) => [w - x, y]), rnd = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
const lighter = (hex, t) => '#' + rgb(hex).map((v) => Math.round(255 * (v + (1 - v) * t)).toString(16).padStart(2, '0')).join('');
// the machine under the ice: steel with frost on it
const steel = (b, d, { r = 1.6, seed = 1, much = 0.8, far = 3, tone = 1.1, lift = 0, ...more } = {}) => { const m = d.startsWith('<') ? d : at(d); b.lay(b.slab(m, { r }), 'steel', { seed, lift, tone, ...more }); return b.frost(m, { seed, much, far }); };
// icicles along a line, from this x to that one
function icicles(b, x0, x1, y, step, long, { seed = 1, gap = 0.12, lean = 0.12, cold = 0.25, tone = 1 } = {}) { const n = Math.max(1, Math.round((x1 - x0) / step)), s = (x1 - x0) / n; for (let i = 0; i < n; i++) { const q = rnd(seed * 7 + i), h = long * (0.45 + 0.6 * q), w = s * (0.7 + 0.5 * rnd(seed * 3 + i + 40)), x = x0 + s * (i + 0.5); if (rnd(seed + i * 5) < gap) continue; b.shard([x - w / 2, y], [x + w / 2, y], [x + (rnd(seed + i + 9) - 0.5) * lean * h, y + h], { seed: seed + i, cold: cold * (rnd(i + seed * 2) + 0.4), tone, lift: 0.4, body: 0.3 }); } return b; }
// the three slanted vents of the skins
const vents = (x, y, w, h, gap, lean = 0.32) => [0, 1, 2].map((i) => `<path transform="translate(${x + i * (w + gap)} ${y})" d="M0 0H${w}L${w + h * lean} ${h * 0.62}L${w + h * lean * 0.55} ${h}H${h * lean * 0.55}L${h * lean} ${h * 0.62}Z"/>`).join('');

// ---------- the buttons, 44 by 44 ----------
const HOLE = 'M13 8.300H31L35.700 13V31L31 35.700H13L8.300 31V13Z', RIM = 'M12.200 6.600H31.800L37.400 12.200V31.800L31.800 37.400H12.200L6.600 31.800V12.200Z', BODY = 'M10 3.500H31L35 5.500L40.500 11V30L38.500 34L33 40.500H13L9 38.500L3.500 33V14L5.500 10Z';
function frame() { const b = new Ice(44, 44); steel(b, BODY, { r: 2, seed: 3, far: 2.2 }); b.lay(b.slab(at(RIM), { r: 1.2 }), 'steel', { seed: 2, lift: 0.8, tone: 1.35 }); return b.pit(at(HOLE)); }
function crust(b, kind) {
    if (kind === 'rock') { b.rocks([[20, 4.600, 5.200, 3.700, 6], [4.800, 19.500, 3.700, 5.600, 6], [9.400, 9.200, 8.200, 7.600, 6, 0.3]], { seed: 3 }); b.shard([1.600, 13], [9, 4.500], [15.500, 15.200], { seed: 5, high: 0.4 }); b.rocks([[25.500, 39.800, 5, 3.500, 6], [39.600, 26.500, 3.500, 5, 6], [35.600, 35.400, 7.600, 7.200, 6, 0.2]], { seed: 12 }); }
    else { for (const s of [1, -1]) { const m = (l) => (s === 1 ? l : flip(l, 44)), put = (a, c, t, o) => b.shard(...m([a, c, t]), { ...o, at: s === 1 ? 0.42 : 0.58 }); put([9.500, 43], [17, 43], [15.500, 33.500], { seed: 3 + s }); put([1.500, 35], [6.500, 42], [3.200, 20], { seed: 6 + s, cold: 0.4 }); put([2, 43.500], [11.500, 43.500], [7.200, 26.500], { seed: 9 + s }); } }
    return b;
}
function button(name, kind, state = 'ready') {
    const b = frame(), hex = ICON[name][0], side = name === 'nuclear' ? 21 : 20.500, shape = sign(name, 22 - side / 2, 22 - side / 2, side);
    if (state === 'ready') b.gem(shape, hex, { halo: 0.5 });
    if (state === 'rest') b.gem(shape, hex, { halo: 0 });
    if (state === 'lit') { b.fire(at(HOLE), { hot: lighter(hex, 0.45), mid: hex, cold: hex, halo: hex, wide: 9, spread: 3, much: 0.5, carved: false }); b.flat(shape, '#0a1620', 0.95); }
    // frozen: the sign is inside a block of ice, and the block has a big crack
    if (state === 'block') { b.gem(shape, hex, { halo: 0 }); b.chunk(at('M12.500 7.600H31.500L36.400 12.500V31.500L31.500 36.400H12.500L7.600 31.500V12.500Z'), { r: 3, size: 13, seed: 8, solid: 0.56, cracks: 0.2, wide: 0.34, lift: 0 }); b.flat('<path d="M29 7.500L24.500 14.500L27 18.500L20.500 25L22.500 29L16 36.400M27 18.500L34 22M20.500 25L11 23" fill="none" stroke="#fff" stroke-width="1.100"/>', '#06405f', 0.9); b.flat('<path d="M30 7.800L25.600 14.700L28.100 18.700L21.600 25.200L23.600 29.200L17.200 36.400" fill="none" stroke="#fff" stroke-width=".5"/>', '#ffffff', 0.9); }
    if (state === 'rest') b.dead(0.35, 0.62);
    crust(b, kind); if (state === 'rest') b.dead(0.2, 0.74);
    return b.outline(0.7, 0.5);
}
const SUPPLIES = ['repair', 'armour', 'damage', 'speed', 'mine', 'gold'], LEFT = ['nuclear', 'grenade', 'turret', 'hull', 'emoji', 'flag', 'ball'];
for (const [list, kind] of [[SUPPLIES, 'rock'], [LEFT, 'shard']]) for (const n of list) for (const s of ['ready', 'rest', 'lit', 'block']) PARTS[`${n}-${s}`] = () => button(n, kind, s);
// the sign with the key: a flat piece of ice
const key = (w, seed) => () => { const b = new Ice(w, 24); b.rock([[4.500, 2], [w * 0.55, 1.300], [w - 5, 2.400], [w - 1.500, 7], [w - 2, 17.500], [w - 6.500, 22.300], [w * 0.4, 22.800], [3.800, 21.500], [1.300, 16], [1.700, 6.500]], { slope: 2.6, rise: 0.75, seed, tone: 1.16, lift: 0, split: w > 30 }); return b.outline(0.8, 0.6); };
PARTS.key = key(24, 3); PARTS['key-wide'] = key(68, 6);

// ---------- the overdrive, 88 by 88: a ring of shards, and the beast's head inside ----------
// the head, looking at us: half of it, from the middle to the right
const H = { t0: [0, -25, 5], t1: [10, -24, 3], e: [19, -18, 1], b0: [0, -11, 16], b1: [8, -11.500, 13.500], b2: [21, -13.500, 6.500], i: [6, -3.500, 8], o: [18.500, -7.500, 4], m: [13, 1, 7.500], n0: [3.200, -8, 15.500], n1: [4.200, 6.500, 21], n2: [3, 12, 17], n3: [0, 13.500, 16.500], s: [9, 8.500, 12.500], c1: [24, 2.500, 0.500], c2: [18, 13, 2.500], l: [11.500, 17, 6], l0: [0, 16.500, 12], j0: [0, 25, 9], j1: [8.500, 24, 7], j2: [15.500, 17.500, 2.500], j3: [19, 19, 0], j4: [11.500, 29.500, 0.500], j5: [0, 31.500, 1] };
const HALF = ['t1 e b2 b1', 'b1 b2 o i', 'b1 i n0', 'n0 i s n1', 'i o m', 'i m s', 'm o c1', 'm c1 c2 s', 'n1 s n2', 'n2 s l', 's c2 l', 'j0 j1 j4 j5', 'j1 j2 j3 j4', 'o b2 e c1'];
function head(b, cx, cy, k, more) { const p = (n, s) => [cx + H[n][0] * k * s, cy + H[n][1] * k, H[n][2] * k], both = (l) => l.flatMap((f) => [1, -1].map((s) => f.split(' ').map((n) => p(n, s)))), mid = (l) => l.map((f) => f.map(([n, s]) => p(n, s))); return b.pieces([...both(HALF), ...mid([[['t0', 1], ['t1', 1], ['b1', 1], ['b0', 1]], [['t0', 1], ['t1', -1], ['b1', -1], ['b0', 1]], [['b0', 1], ['b1', 1], ['n0', 1]], [['b0', 1], ['b1', -1], ['n0', -1]], [['b0', 1], ['n0', 1], ['n0', -1]], [['n0', 1], ['n1', 1], ['n1', -1], ['n0', -1]], [['n1', 1], ['n2', 1], ['n3', 1]], [['n1', -1], ['n2', -1], ['n3', 1]], [['n1', 1], ['n3', 1], ['n1', -1]], [['n2', 1], ['l', 1], ['l0', 1], ['n3', 1]], [['n2', -1], ['l', -1], ['l0', 1], ['n3', 1]]])], more); }
function drive(ready) {
    const b = new Ice(88, 88), c = 44, ring = (a, d) => [c + Math.sin(a) * d, c - Math.cos(a) * d];
    // shards all round, long ones in the corners
    for (const [turn, w, long, s] of [[45, 17, 57, 1], [135, 16, 54, 2], [225, 16, 54, 3], [315, 17, 57, 4], [24, 13, 47, 5], [66, 13, 47, 6], [114, 12, 47, 7], [156, 12, 47, 8], [204, 12, 47, 9], [246, 12, 47, 10], [294, 13, 47, 11], [336, 13, 47, 12]].reverse()) { const a = turn * Math.PI / 180, q = w / 80; b.shard(ring(a - q, 37), ring(a + q, 37), ring(a + (rnd(s) - 0.5) * 0.1, long), { seed: s, cold: 0.5 * rnd(s + 3), lift: 0.8, high: 0.42 }); }
    b.lay(b.slab(`<circle cx="44" cy="44" r="41.600"/>`, { r: 1.8 }), 'steel', { seed: 3, lift: 0.8, tone: 1.2 }); b.frost(`<circle cx="44" cy="44" r="41.600"/>`, { seed: 4, far: 2.4 });
    b.hollow(`<circle cx="44" cy="44" r="38.700"/>`, { deep: 1.4, colour: '#0d1218' });
    b.lay(b.slab(`<circle cx="44" cy="44" r="33.600"/>`, { r: 1.4 }), 'steel', { seed: 9, lift: 0.6, tone: 0.8 }); b.frost(`<circle cx="44" cy="44" r="33.600"/>`, { seed: 8, far: 5, much: 0.7 });
    if (ready) b.glow(`<circle cx="44" cy="46" r="17"/>`, { spread: 9, much: 0.9, free: 0, carved: false });
    for (const s of [1, -1]) { const m = (l) => (s === 1 ? l : flip(l, 88)); b.shard(...m([[23.500, 33], [35.500, 21.500], [20.500, 18.500]]), { seed: 3 + s, high: 0.5, at: s === 1 ? 0.45 : 0.55 }); }
    b.flat(at('M33 56H55L59 61L54 70H34L29 61Z'), '#071018', 0.95); if (ready) b.glow(at('M32 60.500L44 58.500L56 60.500L53 68L44 69.500L35 68Z'), { spread: 3, much: 0.7, wide: 5, carved: false });
    head(b, 44, 43, 1, { seed: 5, lift: 1.2, tone: ready ? 1.04 : 0.95, wide: 0.24 });
    for (const s of [1, -1]) { const m = (l) => (s === 1 ? l : flip(l, 88)), mid = s === 1 ? 0.42 : 0.58; b.shard(...m([[33.500, 58], [38, 57.500], [36, 66]]), { seed: 5, at: mid, lift: 0.4 }); b.shard(...m([[40, 58], [43, 58.500], [41.600, 62.500]]), { seed: 6, at: mid, lift: 0.3 }); b.shard(...m([[36.500, 68.500], [40, 68.500], [38.500, 62.500]]), { seed: 7, at: mid, lift: 0.3 }); }
    const eye = [1, -1].map((s) => at(P([[7, -3.200], [18, -7.300], [16, -2.300], [11.500, -0.300]].map(([x, y]) => [44 + s * x, 43 + y])))).join('');
    b.flat(eye, '#062a40', 0.95); if (ready) b.glow(eye, { wide: 1.4, spread: 2.6, much: 0.9 });
    // asleep: cold and dim, the percent stands on it
    if (!ready) { const m = b.mask('<circle cx="44" cy="44" r="33.600"/>'); for (let o = 0; o < m.length; o++) if (m[o]) for (const [i, q] of [[0, 0.34], [1, 0.42], [2, 0.52]]) b.c[i][o] *= 1 - m[o] * (1 - q); }
    return b.outline(0.9, 0.5);
}
PARTS['drive-charge'] = () => drive(false); PARTS['drive-ready'] = () => drive(true);

// ---------- the radar, 150 by 150 ----------
const radar = (own) => {
    const b = new Ice(150, 150, 4, 1), ring = (r, w) => `<path fill-rule="evenodd" d="M75 ${75 - r}a${r} ${r} 0 1 1 0 ${2 * r}a${r} ${r} 0 1 1 0 ${-2 * r}ZM75 ${75 - r + w}a${r - w} ${r - w} 0 1 0 0 ${2 * (r - w)}a${r - w} ${r - w} 0 1 0 0 ${-2 * (r - w)}Z"/>`, { W, H: high, k } = b, to = (turn, d) => { const t = turn * Math.PI / 180; return [75 + Math.sin(t) * d, 75 - Math.cos(t) * d]; };
    // the glass: a dark that has no blue in it, for an ally is blue
    for (let y = 0; y < high; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x / k - 75, y / k - 75) / 70; if (d > 1) continue; const o = y * W + x; b.a[o] = 0.54 + 0.3 * d ** 2; b.c[0][o] = 0.05; b.c[1][o] = 0.056; b.c[2][o] = 0.066; }
    b.flat(ring(50, 1), '#cfdcee', 0.36); b.flat(ring(25, 1), '#cfdcee', 0.36); b.flat('<path d="M75 8V20M75 130V142M8 75H20M130 75H142" stroke="#fff" stroke-width="1"/>', '#cfdcee', 0.4);
    // frost grows in from the rim of the glass
    b.rime(75, 75, 50, 67, 0.85, 4);
    b.lay(b.slab(ring(71.500, 6), { r: 2 }), 'steel', { seed: 7, lift: 1, tone: 1.2 }); b.frost(ring(71.500, 6), { seed: 7, far: 1.8 });
    for (const turn of [0, 90, 180, 270]) {
        // on each side a plate of steel with the vents
        const g = (d) => `<g transform="rotate(${turn} 75 75)">${d}</g>`, plate = g(at('M61 3.500L64.500 1.500H85.500L89 3.500L87 11.500L84 13H66L63 11.500Z')); b.lay(b.slab(plate, { r: 1.3 }), 'steel', { seed: turn + 2, lift: 1, tone: 1.35 }); b.frost(plate, { seed: turn, far: 1.4 }); b.glow(g(vents(68, 4.500, 2.600, 5.500, 2.300)), { wide: 0.6, spread: 1.2, much: 0.5 });
        // and in each corner a heap of broken ice, its shards outwards
        const t = turn + 45, sh = (a, w, foot, tip, s, lean = 0) => b.shard(to(t + a - w, foot), to(t + a + w, foot), to(t + a + lean, tip), { seed: turn + s, cold: 0.6 * rnd(turn + s), lift: 1, high: 0.45 });
        sh(-17, 5, 69, 82, 1, -3); sh(17, 5, 69, 82, 2, 3); sh(-8, 5.500, 69, 92, 3, -1); sh(8.500, 5.500, 69, 90, 4, 2); sh(0, 6.500, 68, 101, 5);
        const list = [[-26, 70.500, 4.600, 4], [26, 70.500, 4.600, 4], [-17, 70, 6.500, 5.400], [17, 70, 6.500, 5.400], [-6.500, 69, 7, 6.400], [7, 69.500, 7, 6]].map(([a, d, rx, ry]) => [...to(t + a, d), rx, ry, 6, turn]); b.rocks(list, { seed: turn / 10 + 3 }); sh(-3, 4, 65, 53.500, 6, 1); sh(4.500, 3, 65.500, 57.500, 7, 1); sh(-10.500, 3, 66, 59, 8);
    }
    if (own) { const put = '<path transform="translate(67 64)" d="M8 1L13.500 18L8 14.200L2.500 18Z" stroke="#fff" stroke-width="2.200" stroke-linejoin="round"/>'; b.flat(put, '#071018', 0.8); arrow(b, 67, 64); }
    return b.outline(1.2, 0.45);
};
const arrow = (b, x, y) => b.pieces([[[x + 8, y + 1, 0], [x + 8, y + 14.200, 3], [x + 2.500, y + 18, 0]], [[x + 8, y + 1, 0], [x + 13.500, y + 18, 0], [x + 8, y + 14.200, 3]]], { tone: 1.2, lift: 0, seed: 3 });
PARTS.radar = () => radar(false); PARTS['game-radar'] = () => radar(true);
// the tanks on it: a cut crystal, white for the game, which puts the side's colour on
const CRYSTAL = at('M7.500 .8L12.800 5.200L11 13.200L7.500 14.600L4 13.200L2.200 5.200Z'), CUTS = '<path d="M7.500 1V14.400M2.400 5.300L7.500 7.800L12.600 5.300" fill="none" stroke="#fff" stroke-width=".9"/>', INK = '#06141f';
const mark = (h, place, more) => () => { const b = new Ice(15, h, 6, 2), g = (d) => `<g transform="${place}">${d}</g>`; b.flat(g(CRYSTAL), '#ffffff'); b.flat(g(CUTS), INK, 0.62); if (more) b.flat(more, '#ffffff'); return b.outline(0.8, 0.75); };
PARTS['game-mark'] = mark(15, 'translate(0 0)'); PARTS['game-mark-above'] = mark(20, 'translate(.900 6.600) scale(.88)', '<path d="M7.500 .8L12.600 5L11.400 6.200L7.500 3.100L3.600 6.200L2.400 5Z"/>'); PARTS['game-mark-below'] = mark(20, 'translate(.900 -.3) scale(.88)', '<path d="M7.500 19.200L12.600 15L11.400 13.800L7.500 16.900L3.600 13.800L2.400 15Z"/>');
// destroyed: broken in three
PARTS['game-mark-dead'] = () => { const b = new Ice(15, 15, 6, 2); b.flat('<path d="M6.200 1.200L7 6.400L1.600 5.200ZM9 .8L13.800 5.600L8.800 6.800ZM1.800 7.600L7 8.200L5.600 13.800L3 12.600ZM9 8.600L13.400 7.400L12 13L8.200 14.400Z"/>', '#ffffff'); return b.outline(0.8, 0.75); };
for (const [n, c] of [['ally', '#33bbff'], ['enemy', '#ff6666']]) PARTS[`tank-${n}`] = () => { const b = new Ice(14, 15, 6, 2); b.flat(`<g transform="translate(-.5 0)">${CRYSTAL}</g>`, c); b.flat(`<g transform="translate(-.5 0)">${CUTS}</g>`, INK, 0.62); return b.outline(0.8, 0.75); };
PARTS.me = () => { const b = new Ice(16, 20, 6, 2); arrow(b, 0, 0); return b.outline(0.9, 0.75); };

// ---------- the score and the clock ----------
PARTS['score-box'] = () => { const b = new Ice(62, 24); steel(b, 'M4 1.500H57L60.500 5V18L57 22.500H5L1.500 19V5Z', { r: 1.5, seed: 5, far: 2 }); b.pit(at('M6.500 4.500H55.500L57.500 6.500V17.500L55.500 19.500H6.500L4.500 17.500V6.500Z'), { deep: 1.4, colour: '#0c0f13', solid: 0.88 }); b.rocks([[5.500, 21, 5, 2.800, 6], [57, 3, 4.500, 2.600, 6]], { seed: 4 }); return b.outline(0.7, 0.5); };
PARTS['score-bar'] = () => { const b = new Ice(99, 24); steel(b, 'M2 1.500H97L98.200 3V21L96 22.800H3L.8 21V3Z', { r: 1.5, seed: 8, far: 2 }); b.pit(at('M4.500 4.500H94.500V19.500H4.500Z'), { deep: 1.4, colour: '#0c0f13', solid: 0.88 }); return b.outline(0.7, 0.5); };
// what lies over the filling: icicles, and the rim they hang from
PARTS['score-teeth'] = () => { const b = new Ice(99, 24); icicles(b, 5, 94, 3.800, 6.6, 5.4, { seed: 2, gap: 0.3, cold: 0, tone: 1.2 }); steel(b, 'M3 1.600H96V4.500H3Z', { r: 1, seed: 4, far: 2, much: 1 }); steel(b, 'M3 19.700H96V22.600H3Z', { r: 1, seed: 6, far: 2, much: 1 }); return b; };
// (the four figures are 71 wide and 18 high, their middle at 118, 28.700; the score bars begin 49 from the middle)
PARTS.clock = () => {
    const b = new Ice(236, 64), m = (l, s) => (s === 1 ? l : flip(l, 236));
    for (const s of [1, -1]) { const mid = s === 1 ? 0.42 : 0.58; b.shard(...m([[78, 12], [78, 26], [27, 4]], s), { seed: 3 + s, at: mid, high: 0.4, lift: 0 }); b.shard(...m([[78, 25], [78, 37], [46, 22.500]], s), { seed: 6 + s, at: mid, cold: 0.5, high: 0.4 }); b.shard(...m([[78, 35], [81, 46], [57, 43.500]], s), { seed: 9 + s, at: mid, high: 0.4 }); }
    icicles(b, 86, 150, 47, 7, 16.500, { seed: 4, gap: 0 });
    b.rocks([[98, 6.300, 12, 5, 6], [138, 6.300, 12, 5, 6], [118, 5.600, 12, 4.600, 7], [82, 10.500, 9.500, 7.500, 6], [154, 10.500, 9.500, 7.500, 6], [75.500, 27, 5, 11, 6], [160.500, 27, 5, 11, 6], [97, 50.300, 12, 5, 6], [139, 50.300, 12, 5, 6], [81.500, 45.500, 9, 7, 6], [154.500, 45.500, 9, 7, 6], [118, 51.200, 12, 5, 7]], { seed: 21 });
    steel(b, 'M82.500 10H153.500L160.500 16.500V41.500L154.500 47H81.500L75.500 41.500V16.500Z', { r: 1.8, seed: 17, lift: 1.2, far: 1.8 });
    b.pit(at('M81.500 14.500H154.500L156.500 16.500V41L154.500 43H81.500L79.500 41V16.500Z'), { deep: 1.8, colour: '#0b0e12', solid: 0.95 });
    return b.outline(1, 0.5);
};

// ---------- the tank's own two bars: a slot in steel, with a horned beast at each end ----------
const R = { a: [51, 8, 1], b: [39, 5.500, 2], c: [31, 11, 9], d: [36, 20, 12], e: [51, 17, 9], f: [22, 15.500, 7], g: [24, 22, 11.500], h: [13, 19.500, 3], i: [8.500, 26, 1.500], k: [14.500, 28, 6], l: [51, 33, 8], m: [36, 31, 11], n: [23, 30, 9.500], q: [11, 32.500, 1], r: [19, 33.500, 3.500], u: [51, 44, 0.500], v: [32, 43, 0.500], w: [15, 38, 3], w2: [17.500, 42, 0], x: [28, 36, 7] };
const RHINO = ['a b c d e', 'c f g d', 'f h k g', 'h i k', 'd g m', 'd m l e', 'g k n', 'g n m', 'k i q r', 'k r n', 'm x v', 'x w w2 v', 'm v u l'];
function beast(b, s, w, more) { b.pieces(RHINO.map((f) => f.split(' ').map((n) => (s === 1 ? R[n] : [w - R[n][0], R[n][1], R[n][2]]))), more); }
PARTS.jaw = () => {
    const b = new Ice(396, 52, 4, 1), m = (l, s) => (s === 1 ? l : flip(l, 396)), top = 'M44 9H352V44H44Z', slot = 'M46.500 17.500H349.500V35.500H46.500Z';
    b.flat('<path d="M46 26.500H350" stroke="#fff" stroke-width="1.600"/>', '#0a1118');
    // little icicles reach into the bars, the big ones hang under them
    icicles(b, 58, 338, 17, 7.5, 5.2, { seed: 3, gap: 0.3 }); icicles(b, 56, 340, 42, 8.5, 9.5, { seed: 8, gap: 0.12 });
    for (const [x, tip, w, s] of [[76, 70, 12, 1], [90, 93, 9, 2], [150, 146, 9, 3], [246, 251, 9, 4], [306, 303, 9, 5], [320, 326, 12, 6]]) b.shard([x - w / 2, 12], [x + w / 2, 12], [tip, w > 10 ? 0.500 : 4], { seed: s, cold: 0.3 });
    const bar = `<path fill-rule="evenodd" d="${'M44 10.500L60 9H336L352 10.500V42.500L336 44H60L44 42.500Z'}${slot}"/>`; steel(b, bar, { r: 2.2, seed: 41, far: 2.6, much: 0.95, tone: 1.2 });
    b.rocks([[64, 12, 11, 4.200, 6], [84, 12.500, 9, 3.600, 6], [150, 12.500, 10, 3.500, 6], [172, 13, 7, 3, 6], [228, 13, 7, 3, 6], [247, 12.500, 10, 3.500, 6], [312, 12.500, 9, 3.600, 6], [332, 12, 11, 4.200, 6], [70, 40.500, 12, 3.500, 6], [326, 40.500, 12, 3.500, 6], [198, 40.800, 16, 3.200, 7]], { seed: 31, slope: 1.7 });
    for (const s of [1, -1]) {
        const mid = s === 1 ? 0.42 : 0.58; b.shard(...m([[42, 9.500], [51, 14], [44, 0.500]], s), { seed: 14 + s, at: mid, cold: 0.5 }); b.shard(...m([[30, 13], [38, 8.500], [31.500, 0.800]], s), { seed: 9 + s, at: mid }); b.shard(...m([[11.500, 22.500], [23.500, 16.500], [3, 0.800]], s), { seed: 5 + s, at: mid, high: 0.55 });
        // its open mouth: dark, a cold light in it, two teeth
        const mouth = at(P(m([[12.500, 31], [24, 28.500], [38, 30.500], [29, 38], [16, 39.500]], s))); b.flat(mouth, '#06141f', 1); b.glow(at(P(m([[23, 33], [35, 32], [28, 35.500]], s))), { spread: 2.4, much: 0.5, wide: 3, free: 0 });
        beast(b, s, 396, { seed: 5 + s, lift: 1 });
        b.shard(...m([[12.500, 32], [16, 33], [14.800, 37]], s), { seed: 21, lift: 0.3, at: mid }); b.shard(...m([[19.500, 38.500], [23, 38], [20.400, 34]], s), { seed: 22, lift: 0.3, at: mid });
        const eye = at(P(m([[27, 20.500], [35.500, 15.800], [34.500, 20.500], [30, 22.500]], s))); b.flat(eye, '#062a40', 0.95); b.glow(eye, { wide: 1.2, spread: 2, much: 0.8 });
        b.flat(at(P(m([[12.500, 24.600], [16, 23.400], [15.500, 26.200]], s))), '#07405f', 0.8);
    }
    // the bars themselves stay clear at both ends
    const hole = b.mask(at('M47 18H349V35H47Z')), keep = b.mask(at('M47 18H349V24H47Z')); for (let y = 0; y < b.H; y++) for (let x = 0; x < b.W; x++) { const o = y * b.W + x; if (hole[o] && !(keep[o] && x / b.k > 56 && x / b.k < 340) && Math.abs(y / b.k - 26.500) > 0.9) b.a[o] *= 1 - hole[o]; }
    b.flat('<path d="M46.500 26.500H349.500" stroke="#fff" stroke-width="1.600"/>', '#0a1118'); return b.outline(1, 0.5);
};

// ---------- the corners of the screen ----------
// (the star of the high ranks is in 18 to 79 across, 16 to 64 down)
const RANK = 'M14.500 13L48 10.300L81.500 13L84.500 40L81.500 67L48 70L14.500 67L11.500 40Z';
function rank(b) {
    const m = (l, s) => (s === 1 ? l : flip(l, 96));
    for (const s of [1, -1]) { const mid = s === 1 ? 0.42 : 0.58; b.shard(...m([[7, 20], [21, 6], [4, 1.500]], s), { seed: 3 + s, at: mid, lift: 0 }); b.shard(...m([[22, 9], [36, 8], [23, 0.800]], s), { seed: 7 + s, at: mid, cold: 0.5, lift: 0 }); b.shard(...m([[7, 63], [21, 77.500], [4, 81.500]], s), { seed: 11 + s, at: mid, lift: 0 }); }
    b.rocks([[35, 6.300, 12, 5, 6], [61, 6.300, 12, 5, 6], [48, 5.200, 10, 4.500, 7], [8, 40, 4.400, 12, 6], [88, 40, 4.200, 12, 6], [34, 75, 13, 5.500, 6], [62, 75, 13, 5.500, 6], [11.500, 12, 8, 8.500, 6], [84.500, 12, 8, 8.500, 6], [11.500, 69.500, 8.500, 8.500, 6], [84.500, 69.500, 8.500, 8.500, 6], [48, 76.300, 11, 5, 7]], { seed: 51 });
    steel(b, 'M11.500 10L48 7L84.500 10L88 40L84.500 70L48 73.500L11.500 70L8 40Z', { r: 1.8, seed: 13, lift: 1.2, far: 2 }); return b.pit(at(RANK), { deep: 2.4 });
}
PARTS['rank-plate'] = () => {
    const b = new Ice(312, 84, 4, 1); rank(b);
    b.shard([297, 34.500], [297, 43.500], [311.500, 33.500], { seed: 3, lift: 0 }); steel(b, 'M95 33.500H298L302 38.500L298 44H95Z', { r: 1.4, seed: 19, far: 2, lift: 0.8 }); b.pit(at('M95 36H297V41.500H95Z'), { deep: 1, colour: '#0b0e12' });
    b.rocks([[290, 34, 7, 2.800, 6], [299.500, 38.800, 4.600, 5.600, 6], [140, 44, 9, 2.600, 6], [224, 33.700, 9, 2.400, 6]], { seed: 9, slope: 1.3 }); return b.outline(1, 0.5);
};
// (the two as the page would hold them: round the rank's picture, and the trough of the bar)
PARTS['ship-rank'] = () => rank(new Ice(95, 84)).outline(1, 0.5);
PARTS['ship-xp'] = () => { const b = new Ice(225, 16); b.shard([206, 3], [206, 13], [223.500, 1.500], { seed: 3, lift: 0 }); steel(b, 'M3 2H206L210 8L206 14H3L1 12V4Z', { r: 1.4, seed: 19, far: 2 }); b.pit(at('M4.500 5.200H205.500V10.800H4.500Z'), { deep: 1, colour: '#0b0e12' }); b.rocks([[209, 8, 4.600, 5.800, 6]], { seed: 9, slope: 1.3 }); return b.outline(0.8, 0.5); };
PARTS['top-button'] = () => {
    const b = new Ice(92, 33); steel(b, 'M6 3H84L90 9V24L84 30.500H8L3 26V8Z', { r: 2, seed: 23, far: 2.4, tone: 0.95 }); b.glow([0, 1, 2].map((i) => at(`M${79.600 + i * 2.900} 11.500h1.500l1.200 9.500h-1.500Z`)).join(''), { wide: 0.6, spread: 1.2, much: 0.5 });
    b.shard([2, 8], [11, 2.500], [18, 11.500], { seed: 3 }); b.shard([2, 24], [10, 31], [18.500, 22.500], { seed: 5, cold: 0.4 }); b.rocks([[5, 7.500, 5, 6, 6], [4.500, 25.500, 4.800, 6, 6], [5.500, 16.500, 5.500, 6, 6], [84, 30, 6.500, 2.700, 6]], { seed: 6 }); return b.outline(0.8, 0.5);
};
PARTS.news = () => {
    const b = new Ice(460, 46, 4, 1), m = (l, s) => (s === 1 ? l : flip(l, 460));
    for (const s of [1, -1]) { const mid = s === 1 ? 0.42 : 0.58; b.shard(...m([[26, 13], [24, 28], [2, 7]], s), { seed: 3 + s, at: mid, lift: 0 }); b.shard(...m([[24, 27], [28, 38], [8, 37]], s), { seed: 6 + s, at: mid, cold: 0.5, lift: 0 }); }
    icicles(b, 48, 412, 39, 9, 7, { seed: 5, gap: 0.45 });
    steel(b, 'M26 6H434L440 12V34L434 40.500H26L20 34V12Z', { r: 2, seed: 33, far: 2.6, lift: 0.8, tone: 0.9 }); b.pit(at('M36 10H424L429 15V32L424 37H36L31 32V15Z'), { deep: 2, colour: '#0c0f13', solid: 0.92 });
    for (const s of [1, -1]) b.rocks([[27, 38, 8, 5.500, 6], [40, 6.500, 9, 4, 6], [23, 23, 7, 9, 6], [28, 9.500, 9, 6.500, 6]].map(([x, ...r]) => [s === 1 ? x : 460 - x, ...r]), { seed: 14 + s * 3 });
    return b.outline(1, 0.5);
};
// `w`: with the three translation buttons in it the box is longer; the heaps of rocks are [middle, how many, seed]
const chatBox = (w, above, below) => () => {
    const b = new Ice(w, 92, 4, 1), slot = `M24 21H${w - 24}L${w - 19} 26V67L${w - 24} 72H24L19 67V26Z`, m = (l, s) => (s === 1 ? l : flip(l, w));
    b.pit(at(slot), { deep: 3, colour: '#0a0d11', solid: 0.8 });
    icicles(b, 40, w - 40, 19, 12, 9.5, { seed: 6, gap: 0.3 }); icicles(b, 40, w - 40, 78, 11, 10, { seed: 9, gap: 0.35 });
    for (const s of [1, -1]) { const mid = s === 1 ? 0.42 : 0.58; b.shard(...m([[8, 24], [24, 14], [3, 1.500]], s), { seed: 3 + s, at: mid, lift: 0 }); b.shard(...m([[26, 16], [44, 15], [31, 1.500]], s), { seed: 6 + s, at: mid, cold: 0.5, lift: 0 }); b.shard(...m([[8, 68], [22, 80], [3, 90.500]], s), { seed: 9 + s, at: mid, lift: 0 }); }
    steel(b, `<path fill-rule="evenodd" d="M16 13H${w - 16}L${w - 10.5} 19V74L${w - 16} 80H16L10.500 74V19Z${slot}"/>`, { r: 2.4, seed: 61, far: 3, tone: 1.05, lift: 0.8 });
    const heap = (x, y, n, seed) => Array.from({ length: n }, (_, i) => [x + (i - (n - 1) / 2) * 15 + 5 * rnd(seed + i), y, 9 + 4 * rnd(seed + i + 9), 4.200 + 1.500 * rnd(seed + i + 20), 6]);
    b.rocks([...above.flatMap(([x, n, seed]) => heap(x, 15.500, n, seed)), ...below.flatMap(([x, n, seed]) => heap(x, n === 4 ? 77 : 77.500, n, seed))], { seed: 41 });
    for (const s of [1, -1]) b.rocks([[14, 46, 5.500, 11, 6], [50, 16, 12, 5, 6], [44, 78, 12, 5, 6], [33, 16, 10, 6.500, 6], [28, 77, 11, 6, 6], [15.500, 31, 7, 9, 6], [15, 62, 7, 9, 6], [17, 18, 10, 9, 6], [16, 75, 9.500, 8.500, 6]].map(([x, ...r]) => [s === 1 ? x : w - x, ...r]), { seed: 61 + s * 4 });
    return b.outline(1, 0.5);
};
PARTS['chat-box'] = chatBox(656, [[180, 3, 1], [410, 4, 5]], [[300, 4, 8], [520, 3, 3]]);
PARTS['chat-box-wide'] = chatBox(804, [[180, 3, 1], [410, 4, 5], [630, 3, 12]], [[300, 4, 8], [520, 3, 3], [685, 3, 15]]);
const fund = (own) => () => { const b = new Ice(136, 36); b.shard([4, 10], [14, 4], [1, 0.800], { seed: 3, lift: 0 }); b.shard([122, 32], [132, 26], [135, 35.500], { seed: 4, lift: 0, cold: 0.4 }); steel(b, 'M8 4H128L132.500 9V28L128 33H8L3.500 28V9Z', { r: 1.8, seed: 71, far: 2.4, lift: 0.6 }); b.pit(at('M12 7.500H124L127 10.500V26L124 29H12L9 26V10.500Z'), { deep: 1.8, solid: 0.92 }); b.rocks([[20, 4.500, 7, 3.500, 6], [5.500, 19, 3.800, 6, 6], [8.500, 7.500, 7, 6, 6], [116, 32, 7, 3.300, 6], [128, 29.500, 7, 5.500, 6]], { seed: 8 });
    if (own) b.pieces([[[26, 9.500, 0], [33, 14, 0], [26, 16.500, 5]], [[26, 9.500, 0], [26, 16.500, 5], [19, 14, 0]], [[33, 14, 0], [31.500, 22, 0], [26, 16.500, 5]], [[19, 14, 0], [26, 16.500, 5], [20.500, 22, 0]], [[31.500, 22, 0], [26, 27, 0], [26, 16.500, 5]], [[26, 16.500, 5], [26, 27, 0], [20.500, 22, 0]]], { seed: 3, cold: 1 }); return b.outline(0.8, 0.5); };
PARTS.fund = fund(true); PARTS['game-fund'] = fund(false);

// ---------- marks and warnings ----------
const COLD = { hot: '#eafdff', mid: '#7fe9ff', cold: '#12a8ee', halo: '#0aa8ff' };
const lock = (draw) => () => { const b = new Ice(108, 108, 4, 1); draw(b); return b.outline(1.1, 0.6); };
const turned = (list, turn) => { const a = turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return list.map(([x, y, z]) => [54 + (x - 54) * c - (y - 54) * s, 54 + (x - 54) * s + (y - 54) * c, ...(z === undefined ? [] : [z])]); };
const lit = (b, d) => b.fire(d, { ...COLD, much: 0.55, spread: 2.2, free: 0.8, carved: false });
// Striker and Scorpion: four shards that close; Gauss: a six-sided crystal; Juggernaut: jaws of ice
PARTS['lock-striker'] = lock((b) => { for (let t = 0; t < 4; t++) { const tip = turned([[54, 30]], t * 90 + 45)[0], [a, c, e, f] = turned([[43, 5], [65, 5], [36, 9], [72, 9]], t * 90 + 45); lit(b, at(P([a, c, tip]))); b.shard(a, c, tip, { seed: t + 2, high: 0.5, body: 0.3, tone: 1.12, lift: 0 }); for (const [g, s] of [[e, -1], [f, 1]]) { const [p, q] = turned([[54 + s * 12.500, 6], [54 + s * 19, 9]], t * 90 + 45); b.shard(p, q, turned([[54 + s * 14, 23]], t * 90 + 45)[0], { seed: t + 7, cold: 0.6, lift: 0 }); } } });
PARTS['lock-gauss'] = lock((b) => { for (let t = 0; t < 6; t++) { const p = (r, a) => [54 + Math.sin(a) * r, 54 - Math.cos(a) * r], a0 = t * Math.PI / 3, a1 = a0 + Math.PI / 3, g = 0.035, o = [p(51, a0 + g), p(51, a1 - g), p(41, a1 - g * 1.2), p(41, a0 + g * 1.2)], mid = [p(46.500, a0 + g), p(46.500, a1 - g)]; lit(b, at(P(o))); b.pieces([[[...o[0], 0], [...o[1], 0], [...mid[1], 4], [...mid[0], 4]], [[...mid[0], 4], [...mid[1], 4], [...o[2], 0], [...o[3], 0]]], { seed: t + 1, tone: 1.12, lift: 0 }); const [x, y, z] = [p(40, a0 + Math.PI / 6 - 0.085), p(40, a0 + Math.PI / 6 + 0.085), p(30, a0 + Math.PI / 6)].map((q) => [54 + (q[0] - 54) * 0.86, 54 + (q[1] - 54) * 0.86]); b.shard(x, y, z, { seed: t + 11, tone: 1.12, lift: 0 }); } });
PARTS['lock-terminator'] = lock((b) => { for (const s of [0, 180]) { const row = [[14, 17, 12, 38], [26, 11, 14, 30], [40, 8, 14, 27], [54, 7, 14, 24], [68, 8, 14, 27], [82, 11, 14, 30], [94, 17, 12, 38]], arch = [[6, 26], [16, 9], [36, 1.500], [54, 0.500], [72, 1.500], [92, 9], [102, 26], [92, 20], [72, 12], [54, 10.500], [36, 12], [16, 20]]; lit(b, at(P(turned(arch, s)))); row.forEach(([x, y, w, tip], i) => { const [p, q, t] = turned([[x - w / 2, y], [x + w / 2, y], [x + (54 - x) * 0.12, tip]], s); b.shard(p, q, t, { seed: i + 3, tone: 1.12, lift: 0.3, body: 0.34 }); }); b.rocks(turned([[14, 15], [94, 15], [31, 7.500], [77, 7.500], [54, 5.500]], s).map(([x, y], i) => [x, y, i < 2 ? 9 : 11, i < 2 ? 7.500 : 5, 6]), { seed: 5 + s / 60, tone: 1.1 }); } });
// the target warning, 72 by 72: a shield of ice with a red light in it, for danger stays red
PARTS.alert = () => {
    const b = new Ice(72, 72), m = (l, s) => (s === 1 ? l : flip(l, 72));
    for (const s of [1, -1]) { const mid = s === 1 ? 0.42 : 0.58; b.shard(...m([[13, 22], [25, 12], [6, 2]], s), { seed: 3 + s, at: mid, lift: 0 }); b.shard(...m([[10, 34], [13, 22], [1.500, 21.500]], s), { seed: 6 + s, at: mid, lift: 0, cold: 0.5 }); }
    b.shard([30, 60], [42, 60], [36, 71.500], { seed: 9 });
    b.rocks([[25, 12, 10, 6, 6], [47, 12, 10, 6, 6], [13, 20, 7.500, 9, 6], [59, 20, 7.500, 9, 6], [36, 11, 9, 6, 7], [14.500, 36, 6.500, 10, 6], [57.500, 36, 6.500, 10, 6], [22, 50, 7.500, 9, 6, 0.4], [50, 50, 7.500, 9, 6, -0.4], [36, 60, 10, 7, 6]], { seed: 81 });
    const heart = at('M36 14.500L47 16.500L55 22L56 30L53 40L46 51L36 59L26 51L19 40L16 30L17 22L25 16.500Z'); b.hollow(heart, { deep: 2, colour: '#3a0406', solid: 1 }); b.fire(heart, { hot: '#ff4a36', mid: '#e81a16', cold: '#86080a', halo: '#ff1a10', wide: 13, spread: 2.6, much: 0.6, free: 0.3, carved: false });
    return b.outline(1, 0.5);
};
// self-destruct: a tile of icicles, 128 by 64, that runs along the edge of the window
PARTS['destroy-teeth'] = () => { const b = new Ice(128, 64, 4, 1), list = [[4, 14, 30], [30, 15, 34], [58, 14, 26], [86, 15, 40], [112, 14, 28], [16, 17, 54], [44, 16, 46], [73, 18, 60], [100, 16, 48]]; b.flat('<rect width="128" height="9"/>', '#0a2a40'); for (const [x, w, h] of list) for (const o of [-128, 0, 128]) if (x + o > -20 && x + o < 148) b.shard([x + o - w / 2, 3], [x + o + w / 2, 3], [x + o + (rnd(x) - 0.5) * 5, h], { seed: x, cold: h < 42 ? 0.8 : 0.1, lift: 1.4, body: 0.34 }); for (const [x, w] of [[8, 13], [27, 11], [47, 13], [68, 12], [88, 13], [108, 12], [126, 11]]) for (const o of [-128, 0, 128]) if (x + o > -20 && x + o < 148) b.rock(blob(x + o, 4.500, w, 5.500, 6, x), { seed: x }); return b.outline(1, 0.5); };

// ---------- the sides' signs ----------
const stud = (b, r = 11.500) => { const o = `<circle cx="12" cy="12" r="${r}"/>`; b.lay(b.slab(o, { r: 1.5 }), 'steel', { seed: 5, lift: 0, tone: 1.3 }); b.frost(o, { seed: 5, far: 1.8, much: 1 }); return b.hollow(`<circle cx="12" cy="12" r="${r - 1.900}"/>`, { deep: 1.2, colour: '#0c0f13' }); };
const point = (l, c) => () => { const b = stud(new Ice(24, 24)), t = letters(l, 11.500, 1.700); b.flat(`<g transform="translate(${12 - t.wide / 2} 6.250)" stroke="#fff">${t.inside}</g>`, c); return b.outline(0.6, 0.5); };
for (const [side, c] of Object.entries({ ally: '#33bbff', enemy: '#ff6666' })) for (const l of ['A', 'B', 'C', 'D']) PARTS[`point-${l}-${side}`] = point(l, c);
PARTS['point-D-free'] = point('D', '#dfe9f7');

export { frame, crust, stud, sign, ICON, letters, at, P, flip, lighter, vents, steel, icicles, rnd };

// ---------- drawing them, shared out over a few workers ----------
const draw = (out, name) => PARTS[name]().save(path.join(out, `${name}.png`)).small(path.join(out, 'small', `${name}.png`));
if (!isMainThread && workerData?.ice) parentPort.on('message', (name) => { draw(workerData.ice, name); parentPort.postMessage(name); });
else if (isMainThread && process.argv[1] && path.basename(process.argv[1]) === 'parts.mjs') {
    const [, , out, ...only] = process.argv, start = Date.now(); fs.mkdirSync(path.join(out, 'small'), { recursive: true });
    const names = Object.keys(PARTS).filter((n) => !only.length || only.some((o) => n.startsWith(o))), all = names.length, many = Math.min(all, Math.max(2, Math.floor(availableParallelism() / 2))); let left = many;
    for (let i = 0; i < many; i++) { const w = new Worker(new URL(import.meta.url), { workerData: { ice: out } }); const next = () => { const n = names.shift(); if (n) w.postMessage(n); else { w.terminate(); if (--left === 0) console.log(all, 'pictures in', Date.now() - start, 'ms'); } }; w.on('message', next); w.on('error', (e) => { console.error(e); process.exitCode = 1; }); next(); }
}
