// What the extension makes out of the game's own pictures, for the idea page: effects, target warnings, signs over the map. It runs the real
// painting code (src/hud_theme_paint.ts) with the ice files, and with ice colours where that code has its own.
// node painted.mjs <folder of the shipped set> <folder of the game's pictures> <art folder>
import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path';
import { Resvg } from '@resvg/resvg-js'; import { Canvas, read } from './canvas.mjs'; import { png } from './ice.mjs';
const [, , ship, game, out] = process.argv, root = path.join(import.meta.dirname, '../../../..');
const ICE = [['#0b0a0f', '#07202f'], ['#5d5c6e', '#e6effd'], ['#23222b', '#0d2534'], ['#e6d3ae', '#dfe9f7']];
const made = await build({ stdin: { contents: "export * from './src/hud_theme_paint'; export { hudPictures } from './src/hud_pictures'; export { readHudChoices } from './src/hud_choices';", resolveDir: root, loader: 'ts' }, bundle: true, format: 'esm', write: false });
let code = made.outputFiles[0].text; for (const [a, b] of ICE) { if (!code.includes(a)) throw new Error(a); code = code.replaceAll(a, b); }
const hud = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`), files = new Map(), said = [];
const file = (n) => { if (!files.has(n)) files.set(n, read(path.join(ship, `${n}.png`))); return files.get(n); }, choices = hud.readHudChoices('{"v":1,"parts":{}}');
const pics = hud.hudPictures('im', choices, (l) => said.push(l), hud.hudThemePaints(file, choices));
const give = (door, pic, ...more) => pics[door]({ of: { im: pic } }, (g) => g.of, (h) => ({ of: h }), ...more).of.im;
const save = (name, c) => { for (const d of ['', 'small']) fs.writeFileSync(path.join(out, d, `${name}.png`), png(c.width, c.height, Buffer.from(c.px.buffer))); };
for (const [name, from] of [['damage', 'damageWithBackground'], ['shield', 'armorWithBackground'], ['stun', 'stun'], ['speed', 'nitroWithBackground'], ['freezing', 'freezing'], ['immortality', 'immortality']]) save(`effect-${name}`, give('effect', read(path.join(game, 'fx', `${from}.png`))));
['SCORPIO', 'STRIKER', 'GAUSS', 'TERMINATOR'].forEach((k, i) => { for (const s of ['plain', 'frame']) save(`alert-${i}-${s}`, give('alert', read(path.join(game, 'dl', `alert-${k}-${s}.png`)))); });
// The signs over the map as the game shows them (seen on the owner's photo Night 2): a square in the side's colour, 34 wide, with a white edge
// and a white sign. The signs themselves are the game's.
const all = `data:image/png;base64,${fs.readFileSync(path.join(game, 'signs.png')).toString('base64')}`;
for (const [side, c] of [['ally', '#33bbff'], ['enemy', '#ff6666']]) ['base', 'flag', 'ball'].forEach((n, i) => { const p = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="72" height="72"><rect x="2.5" y="2.5" width="31" height="31" rx="3.5" fill="${c}" stroke="#fff" stroke-width="3"/><svg x="8" y="8" width="20" height="20" viewBox="${i * 48} 0 48 48"><image href="${all}" width="144" height="48"/></svg></svg>`).render(), one = new Canvas(72, 72); one.px.set(p.pixels); const over = new Canvas(104, 104), g = over.getContext(); g.drawImage(one, 16, 16, 72, 72); g.drawImage(read(path.join(ship, 'marker.png')), 0, 0, 104, 104); save(`map-${n}-${side}`, over); });
if (said.length) { console.log(said); process.exitCode = 1; }
