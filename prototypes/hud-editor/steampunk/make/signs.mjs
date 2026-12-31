// The signs on the buttons, 24 by 24, all round and swung, as the brass work on the SP skins. Each keeps the game's meaning and colour.
import '../letters.js';
export const letters = globalThis.STEAM_LETTERS.letters;
let n = 0; const without = (inside, cut) => { const id = `cut${n++}`; return `<mask id="${id}" maskUnits="userSpaceOnUse" x="-4" y="-4" width="32" height="32"><rect x="-4" y="-4" width="32" height="32" fill="#fff"/><g fill="#000" stroke="#000" stroke-width="0">${cut}</g></mask><g mask="url(#${id})">${inside}</g>`; };
const round = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
// a cog wheel: round its middle, `R` to the ends of its `teeth`, which are `deep`
export const cog = (x, y, R, teeth, deep, turn = 0) => { let d = ''; for (let i = 0; i < teeth; i++) for (const [t, r] of [[-0.34, R - deep], [-0.2, R], [0.2, R], [0.34, R - deep]]) { const a = turn + ((i + t) / teeth) * 2 * Math.PI; d += `${d ? 'L' : 'M'}${(x + r * Math.sin(a)).toFixed(2)} ${(y - r * Math.cos(a)).toFixed(2)}`; } return `<path d="${d}Z"/>`; };
const blade = (turn) => `<path transform="rotate(${turn} 12 12.300)" d="M9.500 8A5 5 0 0 1 14.500 8L18.700 .9A13.200 13.200 0 0 0 5.300 .9Z"/>`;
export const ICON = {
    repair: ['#bfe500', `<g transform="rotate(45 12 12)">${without('<path d="M8.500 10.400A6.900 6.900 0 1 1 15.500 10.400V20.800A3.500 3.500 0 0 1 8.500 20.800Z"/>', `<path d="M9.500 -4H14.500V3.600A2.500 2.500 0 0 1 9.500 3.600Z"/>${round(12, 20.6, 1.5)}`)}</g>`],
    armour: ['#eadc99', without('<path d="M12 -.2C15 2 18.600 3 22.200 3V12.200C22.200 18 17.600 21.900 12 24.200C6.400 21.900 1.800 18 1.800 12.200V3C5.400 3 9 2 12 -.2Z"/>', '<path d="M12 3.900C9.700 5.300 7.400 6.100 5.100 6.300V12.300C5.100 15.900 8.200 18.700 12 20.500Z"/>')],
    damage: ['#ff3a30', '<path d="M1.400 3.400Q6 5.600 8.200 8.900Q14 5.800 22.400 1.200Q17.800 6.200 16.900 10Q19.400 14 21 19.200Q16.200 17 13.300 17.100Q10 19 6.400 22.500Q8.200 18.400 8.700 15.600Q5.300 16.200 1.100 17.900Q3.900 14.500 5.500 11.500Q4.200 8 1.400 3.400Z"/>'],
    speed: ['#ffee00', '<path d="M12 .2C14.600 4.500 18.400 7.900 23.200 9.900V15.700C18.600 14.300 14.800 11.300 12 7.300C9.200 11.300 5.400 14.300 .8 15.700V9.900C5.600 7.900 9.400 4.500 12 .2ZM12 9.900C14.300 13.300 17.600 16 21.600 17.700V23.300C17.700 22 14.400 19.700 12 16.700C9.600 19.700 6.300 22 2.400 23.300V17.700C6.400 16 9.700 13.300 12 9.900Z"/>'],
    mine: ['#3fce55', without(cog(12, 12, 12.4, 8, 3), round(12, 12, 6.5)) + round(12, 12, 4)],
    gold: ['#ffbd00', without(round(12, 12, 11.9), round(12, 12, 8.6)) + '<path d="M8.800 7.400H15.200L17.700 10.700L12 17.500L6.300 10.700Z"/>'],
    nuclear: ['#ffcc00', `${blade(0)}${blade(120)}${blade(240)}${round(12, 12.3, 2.8)}`],
    grenade: ['#f4efdc', without(round(12, 12, 11.8), '<path d="M-2 10.900C3.600 10.900 5.200 9.400 7.300 8.400C10.900 6.900 12.300 13.600 15.100 12.900C16.900 12.300 18.600 10 26 10V13.400C19.400 13.400 18.300 15.600 15.700 16.500C11.500 17.600 10 11.100 8.200 11.700C6.200 12.700 4.600 14.300 -2 14.300Z"/>')],
    flag: ['#f4efdc', `${round(3.6, 1.2, 2.3)}<path d="M2 1.200H5.200V23.500H2ZM7.200 2.200C11.500 -.4 14.500 5 23 2.200L19.800 8.600L23 14.800C14.500 17.600 11.500 12.200 7.200 14.800Z"/>`],
    ball: ['#f4efdc', without('<path d="M23.400 .6C24.800 7.400 22.400 13.600 18 18S7.400 24.800 .6 23.400C-.8 16.600 1.600 10.400 6 6S16.600 -.8 23.400 .6Z"/>', '<path d="M7.300 14.300L14.300 7.300L16.700 9.700L9.700 16.700Z"/><path d="M12.200 -1Q14.700 9.300 25 11.800M-1 12.200Q9.300 14.700 11.800 25" fill="none" style="stroke-width:2.600"/>')],
    turret: ['#e9e6da', '<path d="M22.500 12C22.500 21 12 24 12 24C12 24 9.300 23.200 6.700 21.300L19.500 12H12.500L18.100 3L22.500 1ZM5.300 20.200L10.500 12H4.500L12 0L6 3L1.500 1V12C1.500 15.700 3.300 18.400 5.300 20.200Z"/>'],
    hull: ['#e9e6da', '<path d="M1.500 12L10.500 0H22.500L13.500 12H22.500L1.500 24L10.500 12Z"/>'],
    emoji: ['#f4efdc', without(round(12, 12, 11.8), '<ellipse cx="7.800" cy="8.800" rx="2.100" ry="2.900"/><ellipse cx="16.200" cy="8.800" rx="2.100" ry="2.900"/><path d="M4.700 13.700C6.500 15.200 9 15.800 12 15.800S17.500 15.200 19.300 13.700C18.900 18 16 20.500 12 20.500S5.100 18 4.700 13.700Z"/>')],
};
// a sign this wide, its top left corner here
export const sign = (name, x, y, side) => `<g transform="translate(${x} ${y}) scale(${side / 24})" fill="#fff">${ICON[name][1]}</g>`;
