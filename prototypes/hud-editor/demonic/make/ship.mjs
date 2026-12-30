// The pictures of the rest of the Demonic theme, as the extension holds them: node ship.mjs <out folder> [names...]
// Cut from the approved parts (parts.mjs) or made of the same pieces, at the sizes the game's own pictures have.
import { Art, png } from './sculpt.mjs';
import { ICON, sign, runes } from './icons.mjs';
import { PARTS, claw, frame, claws, flip, at, lighter, darker } from './parts.mjs';
import fs from 'node:fs'; import path from 'node:path';

// a picture of cells: each an Art and how many pixels it gets for each of its own
const cells = (cols, rows, w, h, list) => { const px = Buffer.alloc(cols * w * rows * h * 4); for (const [c, r, art, scale] of list) { const p = art.pixels(art.k / scale); if (p.w !== w || p.h !== h) throw new Error(`a cell of ${p.w} by ${p.h}, not ${w} by ${h}`); for (let y = 0; y < h; y++) p.px.copy(px, ((r * h + y) * cols * w + c * w) * 4, y * w * 4, (y + 1) * w * 4); } return png(cols * w, rows * h, px); };
const one = (art, scale = 2) => { const p = art.pixels(art.k / scale); return png(p.w, p.h, p.px); };
const alone = (name, box, side, state = 'ready', wide = 1.1) => { const b = new Art(box, box), hex = ICON[name][0], shape = sign(name, (box - side) / 2, (box - side) / 2, side); b.fire(shape, state === 'ready' ? { hot: lighter(hex, 0.3), mid: hex, cold: darker(hex, 0.35), halo: hex, wide, spread: 1.8, much: 0.5, free: 0.5 } : { hot: darker(hex, 0.12), mid: darker(hex, 0.25), cold: darker(hex, 0.7), halo: '#000000', much: 0, wide: 1 }); if (state !== 'ready') b.dead(0.22, 0.74); return b.outline(0.6, 0.6); };

const SHIP = {
    // the game's sheet of buttons: a column for each, a row for ready, resting, blocked and lit; the grenade, the flag and the ball are never blocked there
    buttons: () => { const list = []; ['repair', 'armour', 'damage', 'speed', 'mine', 'gold', 'grenade', 'flag', 'ball'].forEach((n, c) => ['ready', 'rest', c < 6 ? 'block' : 'rest', 'lit'].forEach((s, r) => list.push([c, r, PARTS[`${n}-${s}`](), 2]))); list.push([9, 0, alone('nuclear', 22, 18.5), 4], [9, 1, alone('nuclear', 22, 18.5, 'rest'), 4]); return cells(10, 4, 88, 88, list); },
    ground: () => { const b = frame('iron'); claws(b, 'iron'); return one(b.outline(0.7, 0.55)); },
    // the game draws it 26.4 wide on a button of 44
    emoji: () => one(alone('emoji', 26, 21), 4),
    // an effect: what is behind its sign, and the teeth over it; the game's ring runs from 12 to 15 round its middle
    effect: () => { const stud = new Art(32, 32); stud.lay(stud.slab('<circle cx="16" cy="16" r="15.700"/>', { r: 2 }), 'iron', { seed: 4, grain: 1.6, lift: 0, warm: 0.4 }); stud.hollow('<circle cx="16" cy="16" r="12"/>', { deep: 1.6 }); const bite = new Art(32, 32); for (const t of [45, 135, 225, 315]) { const a = t * Math.PI / 180, r = (d) => [16 + Math.sin(a) * d, 16 - Math.cos(a) * d]; bite.lay(bite.horn([r(14.200), r(12), r(8.600)], 4.2), 'bone', { seed: t, lift: 0.5 }); } return cells(2, 1, 64, 64, [[0, 0, stud, 2], [1, 0, bite.outline(0.5, 0.5), 2]]); },
    'lock-striker': () => one(PARTS['lock-striker']()), 'lock-gauss': () => one(PARTS['lock-gauss']()), 'lock-terminator': () => one(PARTS['lock-terminator']()),
    alert: () => one(PARTS.alert()),
    teeth: () => { const b = PARTS['destroy-teeth'](), p = b.pixels(b.k); return png(p.w, p.h, p.px); },
    // a point beside the score: its stud, then the letters A to H in white, for the colour of the side
    points: () => { const stud = new Art(24, 24); stud.lay(stud.slab('<circle cx="12" cy="12" r="11.500"/>', { r: 1.6 }), 'iron', { seed: 5, lift: 0, grain: 1.6 }); stud.hollow('<circle cx="12" cy="12" r="9.800"/>', { deep: 1.2, colour: '#0d0c10' }); const list = [[0, 0, stud.outline(0.4, 0.5), 2]]; [...'ABCDEFGH'].forEach((l, i) => { const b = new Art(24, 24), t = runes(l, 12.500, 1.750); b.flat(`<g transform="translate(${12 - t.wide / 2} 5.750)" stroke="#fff">${t.inside}</g>`, '#ffffff'); list.push([i + 1, 0, b, 2]); }); return cells(9, 1, 48, 48, list); },
    flag: () => { const b = new Art(24, 24); b.flat(sign('flag', 0.600, 0.600, 22.800), '#ffffff'); return one(b.outline(0.5, 0.6)); },
    // the left horn of a sign over the map: its foot is in the picture's lower right corner
    horn: () => { const b = new Art(16, 18); b.lay(b.horn([[14, 15.500], [4, 14.500], [4.200, 1]], 7, { ribs: 4 }), 'bone', { seed: 4, lift: 0 }); return one(b.outline(0.8, 0.6), 4); },
    // ---- the page's own parts ----
    // round the rank's picture, 70 by 70 from 12 on both sides
    rank: () => { const b = new Art(95, 84); b.lay(b.slab(at('M9 16L22 11L40 13.500L60 10.500L80 13L88 17L92 30L90 48L91 62L84 71L64 74L44 71.500L24 74.500L10 70L5 54L7.500 40L4.500 28Z'), { r: 5 }), 'hide', { seed: 51, grain: 1.2, warm: 0.5, lift: 0 }); b.lay(b.slab(at('M14 20L48 17L82 20L86 42L82 64L48 67L14 64L10 42Z'), { r: 1.8 }), 'iron', { seed: 13, grain: 2, lift: 1 }); b.hollow(at('M17 23L48 20.500L79 23L82.500 42L79 61L48 63.500L17 61L13.500 42Z'), { deep: 2.4 }); for (const [p, w, s] of [[[[20, 14], [24, 19], [31, 29]], 7, 1], [[[37, 13], [38, 18], [42, 27]], 7, 2], [[[18, 71], [20, 66], [28, 57]], 7, 3], [[[74, 71], [74, 66], [67, 57]], 7, 4]]) claw(b, p, w, { seed: s }); return one(b.outline(1, 0.5)); },
    // the trough of the experience bar, which is 4 high and as wide as the name: 5 left of it, 6 over and under it, 20 right of it
    xp: () => { const b = new Art(225, 16), d = 'M2.500 3L30 1.500L80 2.800L130 1.500L180 2.800L206 1.800L213 5L214 8L213 11L206 14.200L180 13.200L130 14.500L80 13.200L30 14.500L2.500 13L1 8Z'; b.lay(b.horn([[206, 8], [215, 8.500], [223.500, 2.500]], 9, { ribs: 3 }), 'bone', { seed: 3, lift: 0 }); b.lay(b.slab(at(d), { r: 1.6 }), 'iron', { seed: 19, grain: 2, lift: 0.8 }); b.hollow(at('M4.500 5.200H205.500V10.800H4.500Z'), { deep: 1, colour: '#120304' }); return one(b.outline(0.8, 0.5)); },
    'top-button': () => one(PARTS['top-button']()), news: () => one(PARTS.news()), 'chat-box': () => one(PARTS['chat-box']()), 'chat-box-wide': () => one(PARTS['chat-box-wide']()),
};
const [, , out, ...only] = process.argv;
for (const [name, make] of Object.entries(SHIP)) { if (only.length && !only.includes(name)) continue; const data = make(); fs.writeFileSync(path.join(out, `${name}.png`), data); console.log(name, data.readUInt32BE(16), data.readUInt32BE(20), Math.round(data.length / 1024) + ' KB'); }
