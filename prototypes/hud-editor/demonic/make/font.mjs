// The runes as the battle's own letters (52h, step 3): one grey picture, made as the game's letters are: 64 pixels a letter, and in each pixel how
// far it is from the letter's edge, 32 pixels from black to white, half grey on the edge itself. The extension puts it under a copy of the game's.
//     node make/font.mjs <out runes.png> [how thick, in units of the 6 by 9 grid]
// It says the letters in order with how far each goes on: src/hud_theme.ts has that list.
import { Resvg } from '@resvg/resvg-js';
import zlib from 'node:zlib';
import fs from 'node:fs';

const LINES = {
    0: 'M1.200 1L4.800 1L5.200 1.600V7.400L4.800 8H1.200L.8 7.400V1.600Z', 1: 'M1.200 2.600L3.400 .9V8.900', 2: 'M.7 2.600L1.300 1H4.700L5.200 1.700V3.500L.9 8H5.500', 3: 'M.7 1H5L2.800 4L5.200 5.200V7L4.300 8H.5',
    4: 'M3.700 8.900V3.600M3 .2L.8 5.800H5.900', 5: 'M5.400 1H1.200L.9 4.200H4.400L5.200 5V7.100L4.300 8H.5', 6: 'M4.900 .7L1.700 2.700L.8 4.600V7.200L1.500 8H4.500L5.200 7.300V5.200L4.500 4.500H1', 7: 'M.4 1H5.200L2.300 8.900',
    8: 'M1.500 1H4.500L5 1.600V3.500L1 5.300V7.300L1.600 8H4.400L5 7.300V5.300L1 3.500V1.600Z', 9: 'M1.100 8.300L4.300 6.300L5.200 4.400V1.800L4.500 1H1.500L.8 1.700V3.800L1.500 4.500H5',
    '%': 'M5.200 .4L.8 8.600M.7 .9H2V2.500H.7ZM4 6.500H5.300V8.100H4Z', ':': 'M1 2.100V3.700M1 5.600V7.200', '.': 'M.9 7.300V8.700', ',': 'M1.200 7.300L.6 9.600', '-': 'M.8 4.500H4.200', '+': 'M.6 4.500H5.400M3 2.100V6.900', '/': 'M4.500 .2L1 8.800',
    A: 'M.4 8.900L2.900 .9L5.600 8.900M1.500 6H4.700', B: 'M.9 8.900V1H4.300L4.900 1.700V3.300L1.200 4.500L5.200 5.500V7.100L4.400 8H.3', C: 'M5.500 1.900L4.600 1H1.500L.8 1.800V7.200L1.500 8H4.600L5.500 7.100', D: 'M.3 1H3.600L5.200 3V6L3.600 8H.9V.4',
    E: 'M5.600 1H1V8H5.600M1 4.500H4.500', F: 'M5.600 1H1V8.900M1 4.500H4.500', G: 'M5.300 1.700L4.600 1H1.500L.8 1.800V7.200L1.500 8H5V4.700H3', H: 'M.9 .1V8.900M5.100 .1V8.900M.9 4.500H5.100', I: 'M1.100 .1V8.900', J: 'M5 .1V7.100L4.200 8H1.400L.5 6.600',
    K: 'M.9 .1V8.900M5.400 .3L1.300 4.700L5.500 8.800', L: 'M1 .1V8H5.600', M: 'M.7 8.900V1.500L3 4.700L5.300 1.500V8.900', N: 'M.9 8.900V1.500L5.100 7.500V.1', O: 'M3 .7L5.200 2.700V6.300L3 8.300L.8 6.300V2.700Z', P: 'M.9 8.900V1H4.300L5.200 1.900V4L4.300 5H.9',
    Q: 'M3 .7L5.200 2.700V6.300L3 8.300L.8 6.300V2.700ZM3.300 5.700L5.800 8.900', R: 'M.9 8.900V1H4.300L5.200 1.900V3.700L1.200 5L5.500 8.900', S: 'M5.500 1H1.600L.9 1.800V3.500L5.100 5.500V7.200L4.400 8H.5', T: 'M.3 1H5.700M3 1V8.900', U: 'M.9 .1V7.200L1.700 8H4.300L5.100 7.200V.1',
    V: 'M.5 .2L3 7.700L5.500 .2', W: 'M.7 .1V7.500L3 4.300L5.300 7.500V.1', X: 'M.7 .3L5.300 8.700M5.300 .3L.7 8.700', Y: 'M.5 .3L3 4.200L5.500 .3M3 4.200V8.900', Z: 'M.5 1H5.200L.9 8H5.600',
};
const WIDE = { ':': 2, 1: 4.300, '.': 1.900, ',': 1.900, M: 6.200, W: 6.200, '-': 5, I: 2.200 };
export const EM = 64, REACH = 32, PAD = 17, HIGH = 79, CELL = 74, ROW = 80, COLUMNS = 17;
// the game's capitals are 44.8 high, from 17.2 to 62 in their 79: these are 48, a little out of both ends, as big as on the idea page
const CAP = 48, TOP = 15.6, K = CAP / 9, GAP = 1.050;
const FINE = 8;

// how far each pixel is from the nearest set one, squared (Felzenszwalb and Huttenlocher), rows then columns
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

export function letter(char, thick) {
    const next = Math.round(((WIDE[char] ?? 6) + GAP) * K), wide = next + 2 * PAD, W = wide * FINE, H = HIGH * FINE;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${wide} ${HIGH}"><path transform="translate(${PAD + (GAP / 2) * K} ${TOP}) scale(${K})" d="${LINES[char]}" fill="none" stroke="#fff" stroke-width="${thick}" stroke-linejoin="miter" stroke-miterlimit="6" stroke-linecap="butt"/></svg>`;
    const pixels = new Resvg(svg).render().pixels, set = new Uint8Array(W * H), not = new Uint8Array(W * H);
    for (let i = 0; i < set.length; i++) { set[i] = pixels[i * 4 + 3] > 127 ? 1 : 0; not[i] = 1 - set[i]; }
    const out = far(set, W, H), inside = far(not, W, H), grey = new Uint8Array(wide * HIGH);
    for (let y = 0; y < HIGH; y++) for (let x = 0; x < wide; x++) {
        // the middle of the pixel, from the four fine ones round it
        let sum = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const i = (y * FINE + FINE / 2 - 1 + b) * W + x * FINE + FINE / 2 - 1 + a; sum += Math.sqrt(inside[i]) - Math.sqrt(out[i]) + (set[i] ? -0.5 : 0.5); }
        grey[y * wide + x] = Math.round(255 * Math.min(1, Math.max(0, 0.5 + sum / 4 / FINE / REACH)));
    }
    return { char, wide, next, grey };
}

const crcs = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export function png(grey, w, h, channels = 1) {
    const chunk = (name, data) => { const all = Buffer.concat([Buffer.from(name), data]); let c = ~0 >>> 0; for (const b of all) c = crcs[(c ^ b) & 255] ^ (c >>> 8); const out = Buffer.alloc(all.length + 8); out.writeUInt32BE(data.length); all.copy(out, 4); out.writeUInt32BE(~c >>> 0, all.length + 4); return out; };
    const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = channels === 1 ? 0 : 2;
    const raw = Buffer.alloc((w * channels + 1) * h); for (let y = 0; y < h; y++) Buffer.from(grey.buffer, grey.byteOffset + y * w * channels, w * channels).copy(raw, y * (w * channels + 1) + 1);
    return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

export function sheet(thick) {
    const letters = Object.keys(LINES).map((char) => letter(char, thick)), rows = Math.ceil(letters.length / COLUMNS), w = CELL * COLUMNS, h = ROW * rows, all = new Uint8Array(w * h);
    letters.forEach(({ wide, grey }, n) => { if (wide > CELL) throw new Error('too wide'); const [x, y] = [(n % COLUMNS) * CELL, Math.floor(n / COLUMNS) * ROW]; for (let j = 0; j < HIGH; j++) all.set(grey.subarray(j * wide, (j + 1) * wide), (y + j) * w + x); });
    return { letters, all, w, h };
}
if (process.argv[1]?.endsWith('font.mjs')) {
    const { letters, all, w, h } = sheet(Number(process.argv[3] ?? 0.95));
    fs.writeFileSync(process.argv[2], png(all, w, h));
    console.log(w, h, letters.map((one) => one.char).join(''), letters.map((one) => one.next).join());
}
