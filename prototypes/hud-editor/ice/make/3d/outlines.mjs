// Draws the outlines the sculptor cuts from (signs, letters) and the flat marks of the radar: node outlines.mjs <out folder>
import { ICON, letters } from '../signs.mjs'; import { Resvg } from '@resvg/resvg-js'; import fs from 'node:fs'; import path from 'node:path';
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const draw = (name, box, wide, inside) => fs.writeFileSync(path.join(out, `${name}.png`), new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${wide}" height="${wide * box.split(" ")[3] / box.split(" ")[2]}">${inside}</svg>`).render().asPng());
for (const [n, [, d]] of Object.entries(ICON)) draw(`sign-${n}`, '-2 -2 28 28', 896, `<g fill="#fff">${d}</g>`);
fs.writeFileSync(path.join(out, 'tints.json'), JSON.stringify(Object.fromEntries(Object.entries(ICON).map(([n, [c]]) => [n, c]))));
for (const l of 'ABCDEFGH') { const t = letters(l, 12, 1.7); draw(`letter-${l}`, '0 0 24 24', 96, `<g transform="translate(${12 - t.wide / 2} 6)" stroke="#fff">${t.inside}</g>`); }
// a tank on the radar: the head of a horned beast, white for the game, which puts the side's colour on it; destroyed, it is in pieces
const HEAD = '<path fill="#fff" d="M7.500 14.800L4.800 11.600L3.900 9.200L1.300 7.300L2.100 4.900L.7 .4L4.700 4L7.500 3.200L10.300 4L14.300 .4L12.900 4.900L13.700 7.300L11.100 9.200L10.200 11.600Z"/>', EYES = '<path fill="#06141f" d="M3.700 6.300L6.700 7.900L6.300 9L4.300 8.200ZM11.300 6.300L8.300 7.900L8.700 9L10.700 8.200ZM7.500 10.700L8.400 12.200L7.500 13L6.600 12.200Z"/>';
const edge = (d) => `<g stroke="#04101a" stroke-opacity=".8" stroke-width="1.500" stroke-linejoin="round">${d}</g>${d}`, g = (place, d) => `<g transform="${place}">${d}</g>`;
draw('game-mark', '0 0 15 15', 60, edge(HEAD) + EYES);
draw('game-mark-above', '0 0 15 20', 60, edge(g('translate(.900 6.300) scale(.88)', HEAD)) + g('translate(.900 6.300) scale(.88)', EYES) + edge('<path fill="#fff" d="M7.500 .8L12.600 5L11.400 6.200L7.500 3.100L3.600 6.200L2.400 5Z"/>'));
draw('game-mark-below', '0 0 15 20', 60, edge(g('translate(.900 .300) scale(.88)', HEAD)) + g('translate(.900 .300) scale(.88)', EYES) + edge('<path fill="#fff" d="M7.500 19.200L12.600 15L11.400 13.800L7.500 16.900L3.600 13.800L2.400 15Z"/>'));
draw('game-mark-dead', '0 0 15 15', 60, edge('<path fill="#fff" d="M.7 .4L4.700 4L6.300 3.500L5.200 6.200L2.700 6.600L2.100 4.900ZM8.600 3.300L10.300 4L14.300 .4L12.900 4.900L13.700 7.300L11.600 8.700L8.300 7.200ZM1.600 8.200L5.300 7.900L6.900 9.400L6.100 13.800L4.300 12L3.500 10ZM8.500 9L11 10.400L10 12.700L8.300 14.800L7.900 12Z"/>'));
for (const [n, c] of [['ally', '#33bbff'], ['enemy', '#ff6666']]) draw(`tank-${n}`, '.5 0 14 15', 56, edge(HEAD.replace('#fff', c)) + EYES);
