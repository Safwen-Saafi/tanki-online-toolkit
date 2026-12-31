// Draws the page's pieces without a browser, all ten themes by the four columns at the game's size, twice as big. node check.mjs <Rubik.ttf> <photo> <moment 0-1> <out.png> [small or big] [themes for a close look, with commas]
import { Resvg } from '@resvg/resvg-js'; import fs from 'node:fs'; import path from 'node:path';
const [, , font, photo, t, out, small, big] = process.argv, here = path.join(import.meta.dirname, '..'), kept = new Map();
await import('../themes.js'); await import('../draw.js'); const D = globalThis.SUPPLIES_DRAW, T = Object.keys(globalThis.SUPPLY_THEMES), I = ['now', 'ring', 'shade', 'seconds'];
D.setLink((at) => { if (!kept.has(at)) kept.set(at, `data:image/${at.endsWith('jpg') ? 'jpeg' : 'png'};base64,${fs.readFileSync(path.join(here, at)).toString('base64')}`); return kept.get(at); });
const [vx, vy, vw, vh] = D.VIEW, o = { isSmall: small === 'small' }, both = (i, theme, x, y) => D.row(i, theme, x, y, +t, o) + D.row(i, theme, x, y, +t, { ...o, isMoving: true });
const some = big ? big.split(',') : T, cut = big ? [90, 6, 220, 66] : [0, 0, vw, vh], zoom = big ? 2 : 1, W = I.length * (cut[2] + 6), H = some.length * (cut[3] + 6);
const inside = some.map((theme, r) => I.map((i, c) => `<svg x="${c * (cut[2] + 6)}" y="${r * (cut[3] + 6)}" width="${cut[2]}" height="${cut[3]}" viewBox="${vx + cut[0]} ${vy + cut[1]} ${cut[2]} ${cut[3]}">${D.ground(theme, photo)}${both(i, theme, D.MIDDLE, D.FOOT)}</svg>`).join('')).join('');
fs.writeFileSync(out, new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * zoom}" height="${H * zoom}"><rect width="${W}" height="${H}" fill="#111"/>${inside}</svg>`, { font: { fontFiles: [font], loadSystemFonts: false } }).render().asPng());
