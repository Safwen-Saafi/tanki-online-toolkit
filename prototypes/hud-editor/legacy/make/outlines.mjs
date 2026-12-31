// Draws the outlines the sculptor cuts from (signs, letters) and the flat marks of the radar: node outlines.mjs <out folder>
import { ICON, nut, letters } from './signs.mjs'; import { Resvg } from '@resvg/resvg-js'; import fs from 'node:fs'; import path from 'node:path';
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const draw = (name, box, wide, inside) => fs.writeFileSync(path.join(out, `${name}.png`), new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${wide}" height="${wide * box.split(' ')[3] / box.split(' ')[2]}">${inside}</svg>`).render().asPng());
for (const [n, [, d]] of Object.entries(ICON)) draw(`sign-${n}`, '-2 -2 28 28', 896, `<g fill="#fff">${d}</g>`);
fs.writeFileSync(path.join(out, 'tints.json'), JSON.stringify(Object.fromEntries(Object.entries(ICON).map(([n, [c]]) => [n, c]))));
for (const l of 'ABCDEFGH') { const t = letters(l, 12, 1.7); draw(`letter-${l}`, '0 0 24 24', 96, `<g transform="translate(${12 - t.wide / 2} 6)" stroke="#fff">${t.inside}</g>`); }
// a tank on the radar: a badge with eight sides; white for the game, which puts the side's colour on it; destroyed, it is broken in two
const SHIP = nut(7.5, 7.5, 7.5).replace('<path', '<path fill="#fff"'), HOLES = '<circle cx="7.500" cy="7.500" r="2.400" fill="#0a0c0a"/>';
const edge = (d) => `<g stroke="#080a05" stroke-opacity=".8" stroke-width="1.500" stroke-linejoin="round">${d}</g>${d}`, g = (place, d) => `<g transform="${place}">${d}</g>`;
draw('game-mark', '0 0 15 15', 60, edge(SHIP) + HOLES);
draw('game-mark-above', '0 0 15 20', 60, edge(g('translate(.900 6.800) scale(.88)', SHIP)) + g('translate(.900 6.800) scale(.88)', HOLES) + edge('<path fill="#fff" d="M7.500 .8L12.600 5L11.400 6.200L7.500 3.100L3.600 6.200L2.400 5Z"/>'));
draw('game-mark-below', '0 0 15 20', 60, edge(g('translate(.900 0) scale(.88)', SHIP)) + g('translate(.900 0) scale(.88)', HOLES) + edge('<path fill="#fff" d="M7.500 19.200L12.600 15L11.400 13.800L7.500 16.900L3.600 13.800L2.400 15Z"/>'));
const half = (id, d) => `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${SHIP}</g>`;
draw('game-mark-dead', '0 0 15 15', 60, edge(g('translate(-.900 .800) rotate(-9 7.500 7.500)', half('left', 'M-2 -2H8.400L6.300 4.600L8.300 7.600L6.200 10.600L7.700 17H-2Z'))) + edge(g('translate(1 -.700) rotate(8 7.500 7.500)', half('right', 'M17 -2H8.400L6.300 4.600L8.300 7.600L6.200 10.600L7.700 17H17Z'))));
for (const [n, c] of [['ally', '#33bbff'], ['enemy', '#ff6666']]) draw(`tank-${n}`, '.5 0 14 15', 56, edge(SHIP.replace('#fff', c)) + HOLES);
