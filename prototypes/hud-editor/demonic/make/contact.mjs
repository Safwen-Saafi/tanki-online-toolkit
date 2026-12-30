// node make/contact.mjs <out.png> <columns> <cell> <file...>: pictures side by side on a middle grey, to look at
import { Resvg } from '@resvg/resvg-js'; import fs from 'node:fs';
const [, , out, columns, cell, ...files] = process.argv, C = +cell, N = +columns, H = Math.ceil(files.length / N) * C;
const one = (f, i) => { const b = fs.readFileSync(f), w = b.readUInt32BE(16), h = b.readUInt32BE(20), k = Math.min((C - 6) / w, (C - 6) / h); return `<image href="data:image/png;base64,${b.toString('base64')}" x="${(i % N) * C + (C - w * k) / 2}" y="${Math.floor(i / N) * C + (C - h * k) / 2}" width="${w * k}" height="${h * k}"/>`; };
fs.writeFileSync(out, new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${N * C}" height="${H}"><rect width="100%" height="100%" fill="#6a7078"/>${files.map(one).join('')}</svg>`).render().asPng());
