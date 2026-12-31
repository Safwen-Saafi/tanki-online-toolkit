// The battle screen under a theme, part by part, from the extension's own numbers and pictures (no browser): each part is a list of drawings in the
// game's pixels, which `lay` turns into pixels, Z of them for one. The figures are drawn with the game's own sums from runes.png.
import fs from 'node:fs'; import path from 'node:path'; import { inflateSync, deflateSync, crc32 as zlibCrc } from 'node:zlib';
import { build } from 'esbuild'; import { Resvg } from '@resvg/resvg-js';
export const ROOT = path.join(import.meta.dirname, '../../..');
const contents = "export * from './src/modules/screens/hud_editor_sums'; export { HUD_LOOKS, HUD_LOOK_NAMES, wearingTheme, withLook } from './src/modules/screens/hud_editor_looks'; export * from './src/hud_choices'; export { HUD_THEMES } from './src/hud_theme_choices'; export { HUD_ASIDE, HUD_LOWER, HUD_CHAT_WIDE } from './src/hud_page'; export { THEME_EFFECT } from './src/hud_designs';";
const built = await build({ stdin: { contents, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'esm', write: false });
export const hud = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
export const THEMES = hud.HUD_THEME_NAMES;
export const Z = Number(process.env.Z ?? 2), FONT = process.env.FONT;

const files = new Map();
export function read(file) {
    if (files.has(file)) return files.get(file);
    const png = fs.readFileSync(file), [w, h] = [png.readUInt32BE(16), png.readUInt32BE(20)], kind = png[25], n = { 6: 4, 2: 3, 0: 1 }[kind], parts = [];
    if (png[24] !== 8 || !n || png[28]) throw new Error(`${file}: another kind of png`);
    for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) if (png.toString('latin1', at + 4, at + 8) === 'IDAT') parts.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
    const raw = inflateSync(Buffer.concat(parts)), b = new Uint8Array(w * h * n), L = w * n;
    for (let y = 0; y < h; y++) { const f = raw[y * (L + 1)]; for (let x = 0; x < L; x++) { const a = x < n ? 0 : b[y * L + x - n], u = y ? b[(y - 1) * L + x] : 0, c = x < n || !y ? 0 : b[(y - 1) * L + x - n], p = a + u - c, [pa, pb, pc] = [p - a, p - u, p - c].map(Math.abs); b[y * L + x] = raw[y * (L + 1) + 1 + x] + [0, a, u, (a + u) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][f]; } }
    let px = b; if (n !== 4) { px = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) { for (let c = 0; c < 3; c++) px[i * 4 + c] = b[i * n + (n === 3 ? c : 0)]; px[i * 4 + 3] = 255; } }
    const made = { w, h, px }; files.set(file, made); return made;
}
// (SHOW: a folder with other pictures of the themes, to look at them before they go into the extension)
export const picture = (theme, name) => { const other = path.join(process.env.SHOW ?? '-', theme, `${name}.png`); return read(fs.existsSync(other) ? other : path.join(ROOT, 'extension/hud_editor', theme, `${name}.png`)); };
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).concat(c.length > 7 ? parseInt(c.slice(7), 16) / 255 : 1);

// ---- drawings: { x, y, w, h (the game's pixels), img, from: [x, y, w, h] of the picture } ----
export const pic = (img, x, y, w, h, from = [0, 0, img.w, img.h]) => ({ img, x, y, w, h, from });
// a border-image cut left and right only, `ends` in the game's pixels, two of the file's for one
const framed = (img, x, y, w, h, [right, left]) => right + left === 0 ? [pic(img, x, y, w, h)] : [pic(img, x, y, left, h, [0, 0, left * 2, img.h]), pic(img, x + left, y, w - left - right, h, [left * 2, 0, img.w - (left + right) * 2, img.h]), pic(img, x + w - right, y, right, h, [img.w - right * 2, 0, right * 2, img.h])];
const svgs = new Map();
export function svg(inside, w, h) {
    const key = `${w} ${h} ${inside}`; if (svgs.has(key)) return svgs.get(key);
    const made = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * Z * 2}" height="${h * Z * 2}">${inside}</svg>`, { font: { fontFiles: [FONT], loadSystemFonts: false, defaultFontFamily: 'Rubik' } }).render(), px = new Uint8Array(made.pixels);
    for (let i = 0; i < px.length; i += 4) if (px[i + 3]) for (let c = 0; c < 3; c++) px[i + c] = Math.min(255, (px[i + c] * 255) / px[i + 3]);
    const out = { w: made.width, h: made.height, px }; svgs.set(key, out); return out;
}
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const widths = new Map();
export function wide(words, size, weight) { const key = `${words} ${weight}`; if (!widths.has(key)) { const box = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="200"><text x="0" y="100" font-family="Rubik" font-weight="${weight}" font-size="100" xml:space="preserve">${esc(words)}</text></svg>`, { font: { fontFiles: [FONT], loadSystemFonts: false } }).getBBox(); widths.set(key, box ? box.x + box.width : 0); } return (widths.get(key) * size) / 100; }
// a text of the page in a line `high` high whose top is at y: BaseFont is Rubik
export function words(text, x, y, high, size, colour, weight = 400) { const w = Math.ceil(wide(text, size, weight)) + 4, base = (high - 1.185 * size) / 2 + 0.935 * size; return { ...pic(svg(`<text x="2" y="${base}" font-family="Rubik" font-weight="${weight}" font-size="${size}" fill="${colour.slice(0, 7)}" fill-opacity="${rgb(colour)[3]}" xml:space="preserve">${esc(text)}</text>`, w, high + 6), x - 2, y, w, high + 6), text }; }
export const box = (x, y, w, h, colour, r = 0) => pic(svg(`<rect width="${w}" height="${h}" rx="${r}" fill="${colour.slice(0, 7)}" fill-opacity="${rgb(colour)[3]}"/>`, w, h), x, y, w, h);
export const icon = (file, x, y, s, colour) => pic(svg(fs.readFileSync(path.join(ROOT, 'extension/hud_editor', file), 'utf8').replace(/<\?xml[^>]*>/, '').replace(/<svg /, `<svg x="0" y="0" ${/ width=/.test(fs.readFileSync(path.join(ROOT, 'extension/hud_editor', file), 'utf8')) ? '' : `width="${s}" height="${s}" `}`).replace(/(<svg[^>]*?) width="[^"]*"/, `$1 width="${s}"`).replace(/(<svg[^>]*?) height="[^"]*"/, `$1 height="${s}"`), s, s), x, y, s, s);

// ---- the figures ----
const LETTERS = '0123456789%:.,-+/ABCDEFGHIJKLMNOPQRSTUVWXYZ', [CELL, ROW, COLUMNS, AROUND, HIGH] = [74, 80, 17, 17, 79];
const advance = (theme, ch, steady) => { const { all, but } = hud.HUD_THEMES[theme].next, up = ch.toUpperCase(); return ch === ' ' ? 16 : steady && ch === '1' ? all : (but[up] ?? all); };
export const runeWide = (theme, text, size, bold = 0.05, steady = false) => ([...text].reduce((sum, ch) => sum + advance(theme, ch, steady), 0) * size * (1 + 3 * bold)) / 64;
export function runes(theme, text, x, y, size, colour, bold = 0.05, edge = 0, steady = false) {
    const k = size / 64, soft = 0.5 / (32 * k * Z), file = picture(theme, 'runes'), w = runeWide(theme, text, size, bold, steady) + 24 * k * 2, h = 84 * k, W = Math.ceil(w * Z), H = Math.ceil(h * Z), px = new Uint8Array(W * H * 4), tone = rgb(colour), left = 24 * k;
    const near = (u, v) => { u -= 0.5; v -= 0.5; const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, at = (m, n) => file.px[((j + n) * file.w + i + m) * 4]; return ((at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b) / 255; };
    for (const more of edge ? [edge, 0] : [0]) { let at = 0; const lo = 0.5 - 2 * soft - bold - more / (64 * k) , hi = 0.5 + soft - bold - more / (64 * k);
        for (const ch of text) { const n = LETTERS.indexOf(ch.toUpperCase()), next = advance(theme, ch, steady); if (n >= 0) { const own = advance(theme, ch, false), ox = Math.floor((next - own) / 2) - AROUND, gw = own + 2 * AROUND, x0 = left + (at + ox) * k, y0 = 2 * k;
            for (let q = Math.max(0, Math.floor(y0 * Z)); q < Math.min(H, (y0 + HIGH * k) * Z); q++) for (let p = Math.max(0, Math.floor(x0 * Z)); p < Math.min(W, (x0 + gw * k) * Z); p++) { const u = ((p + 0.5) / Z - x0) / k, v = ((q + 0.5) / Z - y0) / k; if (u < 1 || v < 1 || u > gw - 1 || v > HIGH - 1) continue; let t = (near((n % COLUMNS) * CELL + u, Math.floor(n / COLUMNS) * ROW + v) - lo) / (hi - lo); t = Math.min(1, Math.max(0, t)); t = t * t * (3 - 2 * t) * (more ? 0.5 : 1); if (t <= 0) continue;
                const o = (q * W + p) * 4, c = more ? [0, 0, 0] : tone, was = px[o + 3] / 255, now = t + was * (1 - t); for (let i = 0; i < 3; i++) px[o + i] = (c[i] * t + px[o + i] * was * (1 - t)) / now; px[o + 3] = now * 255; } }
            at += next * (1 + 3 * bold); } }
    return { ...pic({ w: W, h: H, px }, x - left, y, W / Z, H / Z), text };
}
// ... with its middle at this x (its last letter's own space is not seen)
export const runesMid = (theme, text, middle, y, size, colour, bold = 0.05, edge = 0) => runes(theme, text, middle - runeWide(theme, text, size, bold) / 2, y, size, colour, bold, edge);

// ---- to pixels ----
export function lay(drawings) {
    const x0 = Math.floor(Math.min(...drawings.map((d) => d.x)) * Z), y0 = Math.floor(Math.min(...drawings.map((d) => d.y)) * Z), w = Math.ceil(Math.max(...drawings.map((d) => d.x + d.w)) * Z) - x0, h = Math.ceil(Math.max(...drawings.map((d) => d.y + d.h)) * Z) - y0, out = { x: x0, y: y0, w, h, px: new Uint8Array(w * h * 4) };
    for (const d of drawings) onto(out, d); return out;
}
export function onto(out, d) {
    const { img, from: [fx, fy, fw, fh] } = d, X = d.x * Z - out.x, Y = d.y * Z - out.y, W = d.w * Z, H = d.h * Z, sx = fw / W, sy = fh / H;
    for (let y = Math.max(0, Math.floor(Y)); y < Math.min(out.h, Math.ceil(Y + H)); y++) for (let x = Math.max(0, Math.floor(X)); x < Math.min(out.w, Math.ceil(X + W)); x++) {
        const u0 = Math.max(0, (x - X) * sx), u1 = Math.min(fw, (x + 1 - X) * sx), v0 = Math.max(0, (y - Y) * sy), v1 = Math.min(fh, (y + 1 - Y) * sy); if (u1 <= u0 || v1 <= v0) continue;
        let r = 0, g = 0, b = 0, a = 0; const whole = Math.max(sx, u1 - u0) * Math.max(sy, v1 - v0);
        for (let j = Math.floor(v0); j < v1; j++) { const hv = Math.min(v1, j + 1) - Math.max(v0, j); for (let i = Math.floor(u0); i < u1; i++) { const hu = Math.min(u1, i + 1) - Math.max(u0, i), o = ((fy + j) * img.w + fx + i) * 4, s = (img.px[o + 3] / 255) * hu * hv; r += img.px[o] * s; g += img.px[o + 1] * s; b += img.px[o + 2] * s; a += s; } }
        if (a <= 0) continue; const s = Math.min(1, a / whole), o = (y * out.w + x) * 4, was = out.px[o + 3] / 255, now = s + was * (1 - s); [r, g, b].forEach((c, i) => { out.px[o + i] = ((c / a) * s + out.px[o + i] * was * (1 - s)) / now; }); out.px[o + 3] = now * 255;
    }
}
export function photo(file, w, h) { return new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}"><image width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" xlink:href="data:image/jpeg;base64,${fs.readFileSync(file).toString('base64')}"/></svg>`).render(); }
const crc = (b) => { let c = ~0; for (const n of b) { c ^= n; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; } return ~c >>> 0; };
const chunk = (t, d) => { const n = Buffer.alloc(4), e = Buffer.alloc(4), b = Buffer.concat([Buffer.from(t), d]); n.writeUInt32BE(d.length); e.writeUInt32BE((zlibCrc ?? crc)(b)); return Buffer.concat([n, b, e]); };
export function toPng({ w, h, px }) { const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8); const raw = Buffer.alloc(h * (w * 4 + 1)); for (let y = 0; y < h; y++) Buffer.from(px.buffer, px.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]); }
export { framed };
