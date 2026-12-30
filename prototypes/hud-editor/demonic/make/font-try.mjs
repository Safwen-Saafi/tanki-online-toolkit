// Texts drawn as the battle draws them, the game's letters over the runes, 4 times as big (to look at, no browser):
//     node make/font-try.mjs <game's picture .png> <its table .txt> <out.png> [thick]
import zlib from 'node:zlib'; import fs from 'node:fs';
import { sheet, png, CELL, ROW, COLUMNS, PAD, HIGH } from './font.mjs';
const [, , file, table, out, thick = '0.95'] = process.argv;
function read(name) { const b = fs.readFileSync(name); let at = 8, w = 0, h = 0; const parts = []; while (at < b.length) { const n = b.readUInt32BE(at), t = b.toString('latin1', at + 4, at + 8), d = b.subarray(at + 8, at + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); } if (t === 'IDAT') parts.push(d); at += n + 12; } const raw = zlib.inflateSync(Buffer.concat(parts)), px = new Uint8Array(w * h); for (let y = 0; y < h; y++) { const f = raw[y * (w + 1)]; for (let x = 0; x < w; x++) { const v = raw[y * (w + 1) + 1 + x], a = x ? px[y * w + x - 1] : 0, u = y ? px[(y - 1) * w + x] : 0, c = x && y ? px[(y - 1) * w + x - 1] : 0, p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c); px[y * w + x] = v + [0, a, u, (a + u) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][f]; } } return { w, h, px }; }
const game = read(file), lines = fs.readFileSync(table, 'utf8').split(/\r?\n/).slice(1).filter(Boolean).map((l) => l.split(',').map(Number)), G = new Map();
for (const [id, adv, pl, , , pt, al, ab, ar, at] of lines) G.set(id, { x: Math.ceil(al), y: Math.floor(game.h - at), w: Math.floor(ar - al), h: Math.floor(at - ab), ox: Math.ceil(pl * 64), oy: Math.round((1 - pt) * 64), next: Math.round(adv * 64) });
const own = sheet(Number(thick)), R = new Map(G), rune = new Map();
own.letters.forEach((l, n) => { const g = { x: (n % COLUMNS) * CELL, y: Math.floor(n / COLUMNS) * ROW, w: l.wide, h: HIGH, ox: -PAD, oy: 2, next: l.next, own: true }; for (const c of new Set([l.char, l.char.toLowerCase()])) R.set(c.charCodeAt(0), g); });
const Z = 4, W = 1120, H = 560, img = new Uint8Array(W * H * 3).fill(60);
const near = (p, x, y) => { x = Math.max(0, Math.min(p.w - 1.001, x - 0.5)); y = Math.max(0, Math.min(p.h - 1.001, y - 0.5)); const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = (m, n) => p.px[(j + n) * p.w + i + m]; return ((a(0, 0) * (1 - u) + a(1, 0) * u) * (1 - v) + (a(0, 1) * (1 - u) + a(1, 1) * u) * v) / 255; };
function write(font, words, X, Y, size, colour, bold = 0, edge = 0) {
    const k = size / 64, soft = 0.5 / (32 * k), put = (more, c, solid) => { let at = 0; let lo = 0.5 - 2 * soft - bold - more * soft * 1, hi = 0.5 + soft - bold - more * soft * 1; const s = hi - lo; lo = Math.max(lo, 0.1 - s, 0); hi = Math.min(Math.max(hi, 0.1), 0.7);
        for (const ch of words) { const g = font.get(ch.charCodeAt(0)); if (!g) throw new Error(`no ${ch}`); const p = g.own ? { px: own.all, w: own.w, h: own.h } : game; const [x0, y0] = [X + (at + g.ox) * k, Y + g.oy * k];
            for (let y = Math.floor(y0); y < y0 + g.h * k; y++) for (let x = Math.floor(x0); x < x0 + g.w * k; x++) { const [u, v] = [(x + 0.5 - x0) / k, (y + 0.5 - y0) / k]; if (u < 0 || v < 0 || u > g.w || v > g.h) continue; let t = (near(p, g.x + u, g.y + v) - lo) / (hi - lo); t = Math.min(1, Math.max(0, t)); t = t * t * (3 - 2 * t) * solid;
                for (let j = 0; j < Z; j++) for (let i = 0; i < Z; i++) { const o = ((y * Z + j) * W + x * Z + i) * 3; if (o >= 0 && o + 2 < img.length) for (let n = 0; n < 3; n++) img[o + n] = img[o + n] * (1 - t) + c[n] * t; } }
            at += g.next * (1 + 3 * bold); } return at * k; };
    if (edge) put(edge, [0, 0, 0], 0.5); return put(0, colour, 1);
}
const box = (x, y, w, h, c) => { for (let j = y * Z; j < (y + h) * Z; j++) for (let i = x * Z; i < (x + w) * Z; i++) img.set(c, (j * W + i) * 3); };
const cream = [255, 233, 196], bone = [243, 228, 198], ink = [29, 15, 7], blue = [51, 187, 255], red = [255, 102, 102], cyan = [0, 212, 255];
[[G, 4], [R, 72]].forEach(([font, y]) => { box(4, y, 62, 30, [12, 6, 6]); write(font, '12:04', 6, y, 24, cream, 0.05); box(74, y, 30, 24, [18, 18, 22]); write(font, '37', 78, y + 2, 16, blue, 0.05); box(108, y, 30, 24, [18, 18, 22]); write(font, '9', 117, y + 2, 16, red, 0.05); write(font, '70%', 146, y, 25, bone); write(font, '25 000', 200, y + 2, 16, cyan, 0.05);
    ['1', '2', '5', 'E', 'Q', 'Shift'].forEach((key, n) => { const w = key.length > 1 ? 50 : 20; box(4 + n * 24, y + 34, w, 20, [214, 196, 158]); write(font, key, 9 + n * 24, y + 34, 16, ink, 0.05); }); write(font, '99', 186, y + 34, 16, bone, 0.05, 3); write(font, '12.5', 212, y + 32, 20, cream); write(font, '45', 252, y + 32, 22, bone, 0.025, 2); });
fs.writeFileSync(out, png(img, W, H, 3));
