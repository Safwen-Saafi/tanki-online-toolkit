// Runs the page's script on a stand-in document (no browser), looks for every file it names, and draws the cards of "Every part" on one picture:
// node check-page.mjs <out.png> <fonts folder>
import { Resvg } from '@resvg/resvg-js'; import fs from 'node:fs'; import path from 'node:path';
const root = path.join(import.meta.dirname, '..'), [, , out, fonts] = process.argv, made = {};
const node = (q) => (made[q] ??= { innerHTML: '', hidden: false, className: '', offsetHeight: 100, focus() {} });
let click; globalThis.document = { querySelector: node, addEventListener: (_, f) => { click = f; }, documentElement: { style: { setProperty() {} } } }; globalThis.addEventListener = () => {};
await import('../letters.js'); await import('../stage.js'); await import('../page.js');
const press = (set, id) => click({ target: { closest: () => ({ dataset: { do: set, id } }) } }), seen = new Set();
const look = () => { for (const { innerHTML } of Object.values(made)) for (const [, file] of innerHTML.matchAll(/(?:src|href)="([^"]+)"/g)) seen.add(file); };
look(); press('pick', 'owl'); look(); for (const s of ['chat', 'news', 'fund', 'lock', 'magnum', 'alert', 'points', 'signs', 'destroy']) press('some', s); look();
for (const [set, ids] of [['buttons', ['rest', 'lit', 'block', 'ready']], ['drive', ['ready', 'charge']], ['design', globalThis.STEAM.DRIVES], ['drive', ['ready']], ['design', globalThis.STEAM.DRIVES], ['view', ['drives', 'battle']], ['design', ['gauge']], ['lock', ['gauss', 'terminator', 'striker']], ['map', ['snow', 'city', 'night', 'night-2', 'sunny']], ['look', ['game', 'steampunk']], ['view', ['parts', 'skins', 'battle']]]) for (const id of ids) { press(set, id); look(); }
const gone = [...seen].filter((f) => !fs.existsSync(path.join(root, f))); console.log(seen.size, 'files named, missing:', gone.length ? gone : 'none');
const kept = {}, data = (f) => (kept[f] ??= `data:image/png;base64,${fs.readFileSync(path.join(root, f)).toString('base64')}`);
// (resvg fails on a cut letter outside the picture, so the pieces of the screen are drawn without the cuts; check.mjs draws them)
let x = 10, y = 10, row = 0, all = '';
for (const [, cards] of globalThis.PAGE.GROUPS) for (const [name, , make] of cards) for (const svg of make().split(/(?=<svg (?:xmlns|viewBox="-4))/)) {
    if (process.env.NAMES) console.log(name);
    const [, w, h] = svg.match(/width="([\d.]+)" height="([\d.]+)"/).map(Number), png = new Resvg((svg.includes('viewBox="-4') ? svg : svg.replace(/ clip-path="url\(#sp-\d+\)"/g, '')).replace(/href="(art[^"]+)"/g, (_, f) => `href="${data(f)}"`), { font: { loadSystemFonts: false, defaultFontFamily: 'Rubik', fontFiles: fs.readdirSync(fonts).filter((f) => f.endsWith('.ttf')).map((f) => path.join(fonts, f)) } }).render().asPng();
    if (x + w > 1900) { x = 10; y += row + 14; row = 0; } all += `<image x="${x}" y="${y}" width="${w}" height="${h}" href="data:image/png;base64,${Buffer.from(png).toString('base64')}"/>`; x += w + 14; row = Math.max(row, h);
}
fs.writeFileSync(out, new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="${y + row + 10}"><rect width="100%" height="100%" fill="#565c52"/>${all}</svg>`, { font: { loadSystemFonts: false } }).render().asPng());
