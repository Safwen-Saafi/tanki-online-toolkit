// The Retrofuture letters as the battle's own (52h): one grey picture made as the game's letters are (64 pixels a letter, 32 from black to white), like
// demonic/make/font.mjs, with the lines, the widths and the thickness of letters.js.
//     node make/letters-sheet.mjs <out runes.png> [thick, in units of the 6 by 9 grid]
// It says the letters in order with how far each goes on: src/hud_theme_choices.ts has that list.
import { Resvg } from '@resvg/resvg-js';
import fs from 'node:fs';
import { png } from '../../demonic/make/sheet-png.mjs';
await import('../letters.js');
const { LINES, CUTS, WIDE, GAP, THIN, room } = globalThis.RF_LETTERS;
const ORDER = '0123456789%:.,-+/ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const [EM_REACH, PAD, HIGH, CELL, ROW, COLUMNS, TOP, K, FINE] = [32, 17, 79, 74, 80, 17, 15.6, 48 / 9, 8];
function far(set, w, h) {
    const INF = 1e12, d = new Float64Array(w * h), n = Math.max(w, h), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    for (let i = 0; i < d.length; i++) d[i] = set[i] ? 0 : INF;
    const line = (from, step, count) => {
        for (let q = 0; q < count; q++) f[q] = d[from + q * step];
        let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
        for (let q = 1; q < count; q++) { let s; do { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
        k = 0; for (let q = 0; q < count; q++) { while (z[k + 1] < q) k++; d[from + q * step] = (q - v[k]) ** 2 + f[v[k]]; }
    };
    for (let x = 0; x < w; x++) line(x, w, h);
    for (let y = 0; y < h; y++) line(y * w, 1, w);
    return d;
}
function letter(char, thick) {
    // (a cell is 74 wide, so a letter goes on 40 at most: the W and the M a little less than on the page)
    const next = Math.min(CELL - 2 * PAD, Math.round(((WIDE[char] ?? 6) + GAP) * K)), wide = next + 2 * PAD, W = wide * FINE, H = HIGH * FINE;
    const left = PAD + (next - (WIDE[char] ?? 6) * K) / 2;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${wide} ${HIGH}"><clipPath id="room"><path clip-rule="evenodd" d="${room(char)}"/></clipPath><g transform="translate(${left} ${TOP}) scale(${K})"><path${CUTS[char] ? ' clip-path="url(#room)"' : ''} d="${LINES[char]}" fill="none" stroke="#fff" stroke-width="${thick}" stroke-linejoin="miter" stroke-miterlimit="6" stroke-linecap="butt"/></g></svg>`;
    const pixels = new Resvg(svg).render().pixels, set = new Uint8Array(W * H), not = new Uint8Array(W * H);
    for (let i = 0; i < set.length; i++) { set[i] = pixels[i * 4 + 3] > 127 ? 1 : 0; not[i] = 1 - set[i]; }
    const out = far(set, W, H), inside = far(not, W, H), grey = new Uint8Array(wide * HIGH);
    for (let y = 0; y < HIGH; y++) for (let x = 0; x < wide; x++) {
        let sum = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const i = (y * FINE + FINE / 2 - 1 + b) * W + x * FINE + FINE / 2 - 1 + a; sum += Math.sqrt(inside[i]) - Math.sqrt(out[i]) + (set[i] ? -0.5 : 0.5); }
        grey[y * wide + x] = Math.round(255 * Math.min(1, Math.max(0, 0.5 + sum / 4 / FINE / EM_REACH)));
    }
    return { char, wide, next, grey };
}
const thick = Number(process.argv[3] ?? 1.25), letters = [...ORDER].map((char) => letter(char, thick * (THIN[char] ?? 1))), w = CELL * COLUMNS, h = ROW * Math.ceil(letters.length / COLUMNS), all = new Uint8Array(w * h);
letters.forEach(({ wide, grey }, n) => { const [x, y] = [(n % COLUMNS) * CELL, Math.floor(n / COLUMNS) * ROW]; for (let j = 0; j < HIGH; j++) all.set(grey.subarray(j * wide, (j + 1) * wide), (y + j) * w + x); });
fs.writeFileSync(process.argv[2], png(all, w, h));
console.log(w, h, JSON.stringify(Object.fromEntries(letters.filter(({ next }) => next !== 39).map(({ char, next }) => [char, next]))));
