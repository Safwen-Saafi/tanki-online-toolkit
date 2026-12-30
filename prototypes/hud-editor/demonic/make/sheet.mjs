// A contact sheet for looking: node sheet.mjs <art folder> <out.png> <zoom> <columns width> names...
import { Resvg } from '@resvg/resvg-js'; import fs from 'node:fs';
const [, , dir, out, zoom, width, ...names] = process.argv; let x = 10, y = 10, row = 0, s = '';
for (const n of names) { const b = fs.readFileSync(`${dir}/${n}.png`), w = b.readUInt32BE(16) / 4 * zoom, h = b.readUInt32BE(20) / 4 * zoom; if (x + w > width - 10) { x = 10; y += row + 12; row = 0; } s += `<image x="${x}" y="${y}" width="${w}" height="${h}" href="data:image/png;base64,${b.toString('base64')}"/>`; x += w + 12; row = Math.max(row, h); }
const H = y + row + 10; fs.writeFileSync(out, new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${H}"><rect width="100%" height="100%" fill="#6d7378"/><rect width="50%" height="100%" fill="#4a4f45"/>${s}</svg>`, { font: { loadSystemFonts: false } }).render().asPng());
