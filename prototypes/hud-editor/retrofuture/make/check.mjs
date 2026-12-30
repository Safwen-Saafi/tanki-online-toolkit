// Draws the battle screen over a photo to a picture, without a browser: node check.mjs <out.png> <photo> <fonts folder> [part,part...|all] [key=value...]
import '../letters.js'; await import('../stage.js'); import { Resvg } from '@resvg/resvg-js'; import fs from 'node:fs'; import path from 'node:path';
const [, , out, photo, fonts, which = '', ...more] = process.argv, here = path.join(import.meta.dirname, '..'), D = globalThis.RETRO, kept = {}, own = process.env.PAINT_OF ? `art-${process.env.PAINT_OF}` : 'art';
const data = (file, type) => (kept[file] ??= `data:image/${type};base64,${fs.readFileSync(file).toString('base64')}`);
const art = (n) => data(path.join(here, ...(fs.existsSync(path.join(here, own, 'small', `${n}.png`)) ? [own, 'small'] : ['art']), `${n}.png`), 'png');
const how = { ...D.NOW, ...Object.fromEntries(more.map((m) => { const [k, v] = m.split('='); return [k, v === 'true' ? true : k === 'spot' ? v.split(',').map(Number) : v]; })) };
const what = which === 'all' ? D.ORDER : D.ORDER.filter((n) => D.ALWAYS.includes(n) || which.split(',').includes(n));
const svg = D.stage(what, how, art).replace('</defs>', `</defs><image href="${data(photo, photo.endsWith('.png') ? 'png' : 'jpeg')}" width="1920" height="1080"/>`);
fs.writeFileSync(out, new Resvg(svg, { font: { loadSystemFonts: false, defaultFontFamily: 'Rubik', fontFiles: fs.readdirSync(fonts).filter((f) => f.endsWith('.ttf')).map((f) => path.join(fonts, f)) } }).render().asPng());
