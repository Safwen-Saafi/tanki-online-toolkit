// How well the used part of today's ring can be told from what is left, for each theme: the lightness (L*, 0 to 100) of the ring's place with the
// ring on it and without, and how much of the ring's round has under it something nearly as light as the ring itself. node measure.mjs <art/now>
import path from 'node:path'; import { read } from '../../ice/make/canvas.mjs';
const [, , dir] = process.argv, L = (r, g, b) => { const f = (c) => ((c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4), y = .2126 * f(r) + .7152 * f(g) + .0722 * f(b); return y <= .008856 ? 903.3 * y : 116 * Math.cbrt(y) - 16; };
const GROUND = [120, 116, 104]; // the road of the photos, behind the see-through corners
const solid = (r) => Math.max(0, Math.min(1, r - 12, 15 - r)); // the game's ring
for (const theme of ['game', 'demonic', 'ice', 'retrofuture', 'xt', 'dark', 'steampunk', 'gt', 'vt', 'legacy', 'kitty']) {
    let full = 0, used = 0, n = 0, weak = 0; for (const sign of ['damage', 'armour', 'speed', 'repair']) { const c = read(path.join(dir, `${theme}-${sign}.png`)), k = c.width / 32;
        for (let a = 0; a < 360; a += 2) { let f = 0, u = 0, m = 0; for (let r = 12; r <= 15; r += .25) { const x = Math.floor((16 + r * Math.sin(a * Math.PI / 180)) * k), y = Math.floor((16 - r * Math.cos(a * Math.PI / 180)) * k), i = (Math.min(c.height - 1, y) * c.width + Math.min(c.width - 1, x)) * 4, al = c.px[i + 3] / 255, under = [0, 1, 2].map((q) => c.px[i + q] * al + GROUND[q] * (1 - al)), s = solid(r); u += L(...under); f += L(...under.map((v) => v * (1 - s) + 255 * s)); m++; } f /= m; u /= m; full += f; used += u; n++; if (f - u < 20) weak++; } }
    console.log(theme.padEnd(12), 'time left', (full / n).toFixed(0), ' used', (used / n).toFixed(0), ' difference', ((full - used) / n).toFixed(0), ' hard to tell', Math.round(100 * weak / n) + '% of the round');
}
