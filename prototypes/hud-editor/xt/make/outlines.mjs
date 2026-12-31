// Draws the outlines the sculptor cuts from (signs, letters) and the flat marks of the radar: node outlines.mjs <out folder>
import { ICON, letters } from './signs.mjs'; import { Resvg } from '@resvg/resvg-js'; import fs from 'node:fs'; import path from 'node:path';
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const draw = (name, box, wide, inside) => fs.writeFileSync(path.join(out, `${name}.png`), new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${wide}" height="${wide * box.split(' ')[3] / box.split(' ')[2]}">${inside}</svg>`).render().asPng());
for (const [n, [, d]] of Object.entries(ICON)) draw(`sign-${n}`, '-2 -2 28 28', 896, `<g fill="#fff">${d}</g>`);
fs.writeFileSync(path.join(out, 'tints.json'), JSON.stringify(Object.fromEntries(Object.entries(ICON).map(([n, [c]]) => [n, c]))));
for (const l of 'ABCDEFGH') { const t = letters(l, 12, 1.7); draw(`letter-${l}`, '0 0 24 24', 96, `<g transform="translate(${12 - t.wide / 2} 6)" stroke="#fff">${t.inside}</g>`); }
// a tank on the radar: the face of an XT eagle, brows, eyes and beak; white for the game, which puts the side's colour on it; destroyed, it is broken in two
const SHIP = '<path fill="#fff" d="M.5 2.200L5 3.600L7.500 5L10 3.600L14.500 2.200L13.400 8.200L10.200 10.600L7.500 14.200L4.800 10.600L1.600 8.200Z"/>', HOLES = '<path fill="#0c0f08" d="M2.900 5.200L6.300 7V8.500H4.300ZM12.100 5.200L8.700 7V8.500H10.700Z"/>';
const edge = (d) => `<g stroke="#080a05" stroke-opacity=".8" stroke-width="1.500" stroke-linejoin="round">${d}</g>${d}`, g = (place, d) => `<g transform="${place}">${d}</g>`;
draw('game-mark', '0 0 15 15', 60, edge(SHIP) + HOLES);
draw('game-mark-above', '0 0 15 20', 60, edge(g('translate(.900 6.800) scale(.88)', SHIP)) + g('translate(.900 6.800) scale(.88)', HOLES) + edge('<path fill="#fff" d="M7.500 .8L12.600 5L11.400 6.200L7.500 3.100L3.600 6.200L2.400 5Z"/>'));
draw('game-mark-below', '0 0 15 20', 60, edge(g('translate(.900 0) scale(.88)', SHIP)) + g('translate(.900 0) scale(.88)', HOLES) + edge('<path fill="#fff" d="M7.500 19.200L12.600 15L11.400 13.800L7.500 16.900L3.600 13.800L2.400 15Z"/>'));
draw('game-mark-dead', '0 0 15 15', 60, edge('<path fill="#fff" d="M.4 2.600L4.700 3.400L6.600 4.400L5.200 7L6.700 9L5.400 12.800L3.600 10.300L.9 8.400ZM9.300 3.600L14.300 1.400L14.200 7.600L11.300 10.300L8.600 13.800L8.900 9.600L7.700 7.200Z"/>'));
for (const [n, c] of [['ally', '#33bbff'], ['enemy', '#ff6666']]) draw(`tank-${n}`, '.5 0 14 15', 56, edge(SHIP.replace('#fff', c)) + HOLES);
