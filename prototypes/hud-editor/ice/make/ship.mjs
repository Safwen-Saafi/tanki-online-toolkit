// The pictures of the Ice theme as the extension would hold them: node ship.mjs <out folder> [names...]
// Cut from the parts (parts.mjs) or made of the same pieces; names, sizes and holes are those of the Demonic set, so one takes the other's place.
import { Ice, png } from './ice.mjs';
import { PARTS, ICON, sign, letters, frame, crust, stud } from './parts.mjs';
import fs from 'node:fs'; import path from 'node:path';

const cells = (cols, rows, w, h, list) => { const px = Buffer.alloc(cols * w * rows * h * 4); for (const [c, r, art, scale] of list) { const p = art.pixels(art.k / scale); if (p.w !== w || p.h !== h) throw new Error(`a cell of ${p.w} by ${p.h}, not ${w} by ${h}`); for (let y = 0; y < h; y++) p.px.copy(px, ((r * h + y) * cols * w + c * w) * 4, y * w * 4, (y + 1) * w * 4); } return png(cols * w, rows * h, px); };
const one = (art, scale = 2) => { const p = art.pixels(art.k / scale); return png(p.w, p.h, p.px); };
const alone = (name, box, side, state = 'ready') => { const b = new Ice(box, box); b.gem(sign(name, (box - side) / 2, (box - side) / 2, side), ICON[name][0], { halo: state === 'ready' ? 0.5 : 0, free: 0.5 }); if (state !== 'ready') b.dead(0.35, 0.62); return b.outline(0.6, 0.6); };
const same = (name) => () => one(PARTS[name]());

const SHIP = {
    buttons: () => { const list = []; ['repair', 'armour', 'damage', 'speed', 'mine', 'gold', 'grenade', 'flag', 'ball'].forEach((n, c) => ['ready', 'rest', c < 6 ? 'block' : 'rest', 'lit'].forEach((s, r) => list.push([c, r, PARTS[`${n}-${s}`](), 2]))); list.push([9, 0, alone('nuclear', 22, 18.5), 4], [9, 1, alone('nuclear', 22, 18.5, 'rest'), 4]); return cells(10, 4, 88, 88, list); },
    ground: () => one(crust(frame(), 'shard').outline(0.7, 0.5)), emoji: () => one(alone('emoji', 26, 21), 4),
    // an effect: what is behind its sign, and the ice over it; the game's ring runs from 12 to 15 round its middle
    effect: () => { const back = new Ice(32, 32), o = '<circle cx="16" cy="16" r="15.700"/>'; back.lay(back.slab(o, { r: 1.8 }), 'steel', { seed: 4, lift: 0, tone: 1.3 }); back.frost(o, { seed: 4, far: 2.2, much: 1 }); back.hollow('<circle cx="16" cy="16" r="12.400"/>', { deep: 1.6, colour: '#0c0f13' }); const over = new Ice(32, 32); for (const [t, w, r0, r1] of [[45, 6, 15.6, 9.6], [135, 5, 15.6, 10.6], [225, 6, 15.6, 9.6], [315, 5, 15.6, 10.6], [62, 4, 15.6, 11.6], [207, 4, 15.6, 11.6]].reverse()) { const a = t * Math.PI / 180, q = w / 2 / r0, p = (s, d) => [16 + Math.sin(a + s) * d, 16 - Math.cos(a + s) * d]; over.shard(p(-q, r0), p(q, r0), p(0, r1), { seed: t, lift: 0.4, cold: w < 5 ? 0.6 : 0 }); } return cells(2, 1, 64, 64, [[0, 0, back, 2], [1, 0, over.outline(0.5, 0.5), 2]]); },
    'lock-striker': same('lock-striker'), 'lock-gauss': same('lock-gauss'), 'lock-terminator': same('lock-terminator'), alert: same('alert'),
    teeth: () => { const b = PARTS['destroy-teeth'](), p = b.pixels(b.k); return png(p.w, p.h, p.px); },
    points: () => { const list = [[0, 0, stud(new Ice(24, 24)).outline(0.4, 0.5), 2]]; [...'ABCDEFGH'].forEach((l, i) => { const b = new Ice(24, 24), t = letters(l, 12, 1.700); b.flat(`<g transform="translate(${12 - t.wide / 2} 6)" stroke="#fff">${t.inside}</g>`, '#ffffff'); list.push([i + 1, 0, b, 2]); }); return cells(9, 1, 48, 48, list); },
    flag: () => { const b = new Ice(24, 24); b.flat(sign('flag', 0.600, 0.600, 22.800), '#ffffff'); return one(b.outline(0.5, 0.6)); },
    // the left shard of a sign over the map: its foot is in the picture's lower right corner
    horn: () => { const b = new Ice(16, 18); b.shard([0.700, 11], [9, 16.500], [0.900, 3.600], { seed: 6, cold: 0.6, lift: 0 }); b.shard([3, 15.500], [15, 14], [5, 0.500], { seed: 4, lift: 0.6, high: 0.45, body: 0.5 }); return one(b.outline(0.8, 0.6), 4); },
    rank: same('ship-rank'), xp: same('ship-xp'), 'top-button': same('top-button'), news: same('news'), 'chat-box': same('chat-box'), 'chat-box-wide': same('chat-box-wide'),
};
const [, , out, ...only] = process.argv; fs.mkdirSync(out, { recursive: true });
for (const [name, make] of Object.entries(SHIP)) { if (only.length && !only.includes(name)) continue; const data = make(); fs.writeFileSync(path.join(out, `${name}.png`), data); console.log(name, data.readUInt32BE(16), data.readUInt32BE(20), Math.round(data.length / 1024) + ' KB'); }
