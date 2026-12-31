// (Run before the thick ring went into the extension, 2026-12-31: run again, it paints the new icons over the old ones of the first column.)
// What a player sees today, for the review: each theme's icons made by the extension's own painting code from the game's pictures, with the game's
// ring over them as its code draws it (from 12 to 15 round the middle, solid only from 13 to 14, its used part see-through), at five moments.
// node now.mjs <folder of the game's pictures> <out folder>
import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path';
import { read } from '../../ice/make/canvas.mjs'; import { png } from '../../ice/make/ice.mjs';
const [, , game, out] = process.argv, root = path.join(import.meta.dirname, '../../../..');
const made = await build({ stdin: { contents: "export * from './src/hud_theme_paint'; export { HUD_THEMES } from './src/hud_theme_choices'; export { hudPictures, repaintBehind } from './src/hud_pictures'; export { readHudChoices, HUD_THEME_NAMES } from './src/hud_choices';", resolveDir: root, loader: 'ts' }, bundle: true, format: 'esm', write: false });
const hud = await import(`data:text/javascript;base64,${Buffer.from(made.outputFiles[0].text).toString('base64')}`), choices = hud.readHudChoices('{"v":1,"parts":{}}');
const SIGNS = { damage: 'damageWithBackground', armour: 'armorWithBackground', speed: 'nitroWithBackground', repair: 'repairWithBackground', mine: 'mineWithBackground', immortality: 'immortality', stun: 'stun', freezing: 'freezing' };
fs.mkdirSync(out, { recursive: true });
for (const [n, from] of Object.entries(SIGNS)) fs.copyFileSync(path.join(game, 'fx', `${from}.png`), path.join(out, `game-${n}.png`));
for (const theme of hud.HUD_THEME_NAMES) {
    const files = new Map(), file = (n) => { if (!files.has(n)) files.set(n, read(path.join(root, 'extension/hud_editor', theme, `${n}.png`))); return files.get(n); }, said = [];
    const pics = hud.hudPictures('im', choices, (l) => said.push(l), hud.hudThemePaints(file, choices, hud.HUD_THEMES[theme]));
    for (const [n, from] of Object.entries(SIGNS)) { const pic = read(path.join(game, 'fx', `${from}.png`)), c = pics.effect({ of: { im: pic } }, (g) => g.of, (h) => ({ of: h })).of.im; fs.writeFileSync(path.join(out, `${theme}-${n}.png`), png(c.width, c.height, Buffer.from(c.px.buffer))); }
    console.log(theme, said.length ? said : 'ok');
}
// for the ideas (draw.js): each sign alone, off the game's dark round, and what a theme says of its bars
for (const [n, from] of Object.entries(SIGNS)) { const pic = read(path.join(game, 'fx', `${from}.png`)); hud.repaintBehind(pic.px, pic.width, [0, 0, 0, 0]); fs.writeFileSync(path.join(out, `sign-${n}.png`), png(pic.width, pic.height, Buffer.from(pic.px.buffer))); }
// (the two squares of a theme's file: what is behind the sign, and the teeth over it)
for (const t of hud.HUD_THEME_NAMES) { const from = read(path.join(root, 'extension/hud_editor', t, 'effect.png')), side = from.height; for (const [n, name] of ['stud', 'teeth'].entries()) { const px = Buffer.alloc(side * side * 4); for (let y = 0; y < side; y++) px.set(from.px.subarray((y * from.width + n * side) * 4, (y * from.width + (n + 1) * side) * 4), y * side * 4); fs.writeFileSync(path.join(out, `${name}-${t}.png`), png(side, side, px)); } }
const says = Object.fromEntries(hud.HUD_THEME_NAMES.map((t) => { const { health, reload, name } = hud.HUD_THEMES[t].looks; return [t, { text: name.colours.text, health: health.colours.fill, reload: reload.colours.fill, empty: health.colours.rest }]; }));
fs.writeFileSync(path.join(out, '../../themes.js'), `// made by make/now.mjs from src/hud_theme_choices.ts\nglobalThis.SUPPLY_THEMES = ${JSON.stringify(says, null, 1)};\n`);
