// Draws the outlines the sculptor cuts from (signs, letters) and the flat marks of the radar: node outlines.mjs <out folder>
import { ICON, letters } from './signs.mjs'; import { Resvg } from '@resvg/resvg-js'; import fs from 'node:fs'; import path from 'node:path';
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const draw = (name, box, wide, inside) => fs.writeFileSync(path.join(out, `${name}.png`), new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${wide}" height="${wide * box.split(' ')[3] / box.split(' ')[2]}">${inside}</svg>`).render().asPng());
for (const [n, [, d]] of Object.entries(ICON)) draw(`sign-${n}`, '-2 -2 28 28', 896, `<g fill="#fff">${d}</g>`);
fs.writeFileSync(path.join(out, 'tints.json'), JSON.stringify(Object.fromEntries(Object.entries(ICON).map(([n, [c]]) => [n, c]))));
for (const l of 'ABCDEFGH') { const t = letters(l, 12, 1.7); draw(`letter-${l}`, '0 0 24 24', 96, `<g transform="translate(${12 - t.wide / 2} 6)" stroke="#fff">${t.inside}</g>`); }
// a tank on the radar: a flying saucer, white for the game, which puts the side's colour on it; destroyed, it is broken in two
const SHIP = '<path fill="#fff" d="M4 6.600C4 3.800 5.400 2.200 7.500 2.200S11 3.800 11 6.600C13.300 7.200 14.600 8.200 14.600 9.300C14.600 11.300 11.600 12.800 7.500 12.800S.4 11.300 .4 9.300C.4 8.200 1.700 7.200 4 6.600Z"/>', HOLES = '<path fill="none" stroke="#120608" stroke-width="1" d="M3.900 7.300C5.900 8.300 9.100 8.300 11.100 7.300"/><path fill="#120608" d="M2.700 9.300h1.700v1.300H2.700ZM6.650 10h1.700v1.300h-1.700ZM10.600 9.300h1.700v1.300h-1.700Z"/>';
const edge = (d) => `<g stroke="#0c0507" stroke-opacity=".8" stroke-width="1.500" stroke-linejoin="round">${d}</g>${d}`, g = (place, d) => `<g transform="${place}">${d}</g>`;
draw('game-mark', '0 0 15 15', 60, edge(SHIP) + HOLES);
draw('game-mark-above', '0 0 15 20', 60, edge(g('translate(.900 6.800) scale(.88)', SHIP)) + g('translate(.900 6.800) scale(.88)', HOLES) + edge('<path fill="#fff" d="M7.500 .8L12.600 5L11.400 6.200L7.500 3.100L3.600 6.200L2.400 5Z"/>'));
draw('game-mark-below', '0 0 15 20', 60, edge(g('translate(.900 0) scale(.88)', SHIP)) + g('translate(.900 0) scale(.88)', HOLES) + edge('<path fill="#fff" d="M7.500 19.200L12.600 15L11.400 13.800L7.500 16.900L3.600 13.800L2.400 15Z"/>'));
draw('game-mark-dead', '0 0 15 15', 60, edge('<path fill="#fff" d="M1.200 3.600L4.300 3.100C5 1.500 6 .9 7.300 1.200L6.700 5.300L8 7L5.500 10.300C2.600 9.300 .7 7.300 .7 5.200ZM8.800 5.300L9.900 1.900C11.300 2.700 11.800 4 11.500 5.700C13.600 6.900 14.600 8.300 14.200 9.700C13.700 11.700 11.300 13 7.700 13.400L7.200 11.200L10 7.700Z"/>'));
for (const [n, c] of [['ally', '#33bbff'], ['enemy', '#ff6666']]) draw(`tank-${n}`, '.5 0 14 15', 56, edge(SHIP.replace('#fff', c)) + HOLES);
