// Mends the pieces of the shipped pictures that touched a text or another part, and only those: node mend.mjs [folder to write into, for a look first]
// Every file is made from the one of the commit below, so it can run again and gives the same.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { ROOT, THEMES, read, toPng } from './parts.mjs';
const FROM = '0af41ad', out = process.argv[2] ?? path.join(ROOT, 'extension/hud_editor'), was = fs.mkdtempSync(path.join(process.env.TEMP ?? '/tmp', 'mend-'));
const shipped = (theme, name) => { const file = path.join(was, `${theme}-${name}.png`); fs.writeFileSync(file, execFileSync('git', ['show', `${FROM}:extension/hud_editor/${theme}/${name}.png`], { cwd: ROOT, maxBuffer: 1e8 })); return read(file); };
const save = (theme, name, img) => { fs.mkdirSync(path.join(out, theme), { recursive: true }); fs.writeFileSync(path.join(out, theme, `${name}.png`), toPng(img)); };

// a pixel that is the mean of a piece of the picture, x0 to x1 across and y0 to y1 down, whatever part of a pixel that is
function mean(img, x0, x1, y0, y1) {
    let [r, g, b, a, all] = [0, 0, 0, 0, 0];
    for (let y = Math.floor(y0); y < y1; y++) for (let x = Math.floor(x0); x < x1; x++) {
        const share = (Math.min(x1, x + 1) - Math.max(x0, x)) * (Math.min(y1, y + 1) - Math.max(y0, y)), o = (Math.min(img.h - 1, Math.max(0, y)) * img.w + Math.min(img.w - 1, Math.max(0, x))) * 4, s = (img.px[o + 3] / 255) * share;
        r += img.px[o] * s; g += img.px[o + 1] * s; b += img.px[o + 2] * s; a += s; all += share;
    }
    return a <= 0 ? [0, 0, 0, 0] : [r / a, g / a, b / a, (255 * a) / all];
}
// its rows moved: each of `stops` is a row of the picture and where it goes, and between two of them all is stretched or pressed evenly
export function moveRows(img, stops) {
    const back = (y) => { const i = Math.max(1, stops.findIndex(([, to]) => to >= y)), [f0, t0] = stops[i - 1], [f1, t1] = stops[i]; return f0 + ((y - t0) * (f1 - f0)) / (t1 - t0); };
    const px = new Uint8Array(img.px.length);
    for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) px.set(mean(img, x, x + 1, back(y), back(y + 1)).map(Math.round), (y * img.w + x) * 4);
    return { ...img, px };
}

// The box of a score: its hole was 15 high for a sign of 16. Thinner over and under it, the hole is 19.
const EDGE = 5;
// (Kitty's is flat lines, so its two sides go with them)
const turned = ({ w, h, px }) => { const to = new Uint8Array(px.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) to.set(px.subarray((y * w + x) * 4, (y * w + x) * 4 + 4), (x * h + y) * 4); return { w: h, h: w, px: to }; };
for (const theme of THEMES) {
    const img = shipped(theme, 'score-box'), thin = moveRows(img, [[0, 0], [9, EDGE], [39, img.h - EDGE], [img.h, img.h]]);
    save(theme, 'score-box', theme === 'kitty' ? turned(moveRows(turned(thin), [[0, 0], [9, 6], [img.w - 9, img.w - 6], [img.w, img.w]])) : thin);
}

// Kitty's key: the letter is nearly as high as the hole. The lines over and under it are a little thinner, the ears stay as they are.
for (const name of ['key', 'key-wide']) save('kitty', name, moveRows(shipped('kitty', name), [[0, 0], [5, 4], [11, 8], [38, 41], [48, 48]]));
// GT's: the green line is thinner and at the hole's own edge, not under the letter's feet.
for (const name of ['key', 'key-wide']) save('gt', name, moveRows(shipped('gt', name), [[0, 0], [6, 6], [38, 39], [41, 41], [48, 48]]));

// Steampunk's round key: the feet of E and F came near the ring, so the ring is thinner on its inner side.
{
    const img = shipped('steampunk', 'key'), c = 24, [ring, inner, now] = [22, 16.6, 18], px = new Uint8Array(img.px.length);
    const back = (r) => (r <= now ? (r * inner) / now : r >= ring ? r : inner + ((r - now) * (ring - inner)) / (ring - now));
    for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
        // (four by four places in each pixel)
        let [r, g, b, a] = [0, 0, 0, 0];
        for (let n = 0; n < 16; n++) { const [u, v] = [x + ((n % 4) + 0.5) / 4 - c, y + ((n >> 2) + 0.5) / 4 - c], far = Math.hypot(u, v) || 1, k = back(far) / far, [i, j] = [u, v].map((d) => Math.min(47, Math.max(0, Math.floor(c + d * k)))), o = (j * img.w + i) * 4, s = img.px[o + 3] / 255; r += img.px[o] * s; g += img.px[o + 1] * s; b += img.px[o + 2] * s; a += s; }
        px.set(a === 0 ? [0, 0, 0, 0] : [r / a, g / a, b / a, (a / 16) * 255].map(Math.round), (y * img.w + x) * 4);
    }
    save('steampunk', 'key', { ...img, px });
}

// Demonic and Ice: a full score bar covered the two short sides of its own frame. Now they are over it, as the long ones are.
for (const theme of ['demonic', 'ice']) {
    const [bar, over] = [shipped(theme, 'score-bar'), shipped(theme, 'score-teeth')], px = over.px.slice();
    for (let y = 0; y < bar.h; y++) for (let x = 0; x < bar.w; x++) { if (x >= 9 && x < bar.w - 9) continue; const o = (y * bar.w + x) * 4; if (over.px[o + 3] < 200) px.set(bar.px.subarray(o, o + 4), o); }
    save(theme, 'score-teeth', { ...over, px });
}
fs.rmSync(was, { recursive: true });
