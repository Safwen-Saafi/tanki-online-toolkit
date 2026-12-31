// The signs on the buttons, 24 by 24, in straight lines, some with the thin bridges of a stencil. Each keeps the game's meaning and colour.
import '../letters.js';
export const letters = globalThis.VT_LETTERS.letters;
const hard = (d, w = 1.2) => `<path d="${d}" fill="#fff" stroke="#fff" stroke-width="${w}" stroke-linejoin="miter"/>`;
let n = 0; const without = (inside, cut) => { const id = `cut${n++}`; return `<mask id="${id}" maskUnits="userSpaceOnUse" x="-4" y="-4" width="32" height="32"><rect x="-4" y="-4" width="32" height="32" fill="#fff"/><g fill="#000" stroke="#000" stroke-width="0">${cut}</g></mask><g mask="url(#${id})">${inside}</g>`; };
const blade = (turn) => `<path transform="rotate(${turn} 12 12.300)" d="M9.400 7.900L5.200 1.500L8.600 .2H15.400L18.800 1.500L14.600 7.900Z"/>`;
export const ICON = {
    repair: ['#bfe500', `<g transform="rotate(45 12 12)">${without('<path d="M8.600 -1.400H15.400L18.600 2V8L15.300 11.400V22.600L13.400 24.700H10.600L8.700 22.600V11.400L5.400 8V2Z"/>', '<path d="M9.500 -3H14.500V4.200L12 6.400L9.500 4.200ZM12 19.400L13.700 21.100L12 22.800L10.300 21.100Z"/>')}</g>`],
    armour: ['#eadc99', without('<path d="M12 0L22 3.400V13.400L18.600 19.200L12 24L5.400 19.200L2 13.400V3.400Z"/>', '<path d="M12 4.400L5.600 6.500V12.600L8.200 16.800L12 19.800Z"/>')],
    damage: ['#ff3a30', hard('M2.200 4.200L7.500 9.200L21.600 2L16.300 10L20.400 18.400L13.200 16.600L7 21.500L8.900 15.300L2 17.200L5.400 11.500Z', .8)],
    speed: ['#ffee00', '<path d="M12 .4L23 9.600V15.600L12 6.700L1 15.600V9.600ZM12 10.200L21.200 17.600V23.600L12 16.200L2.800 23.600V17.600Z"/>'],
    mine: ['#3fce55', without('<path d="M7.900 1.800H16.100L22.200 7.900V16.100L16.100 22.200H7.900L1.800 16.100V7.900Z"/><path d="M9.800 -.2H14.200V24.200H9.800ZM-.2 9.800H24.200V14.200H-.2Z"/>', '<path d="M9.300 5.500H14.700L18.500 9.300V14.700L14.700 18.500H9.300L5.500 14.700V9.300Z"/>') + '<path d="M10.400 8.200H13.600L15.800 10.400V13.600L13.600 15.800H10.400L8.200 13.600V10.400Z"/>'],
    gold: ['#ffbd00', without('<path d="M5.600 1H18.400L23 5.600V18.400L18.400 23H5.600L1 18.400V5.600Z"/>', '<path d="M7 4.300H17L19.700 7V17L17 19.700H7L4.300 17V7Z"/>') + hard('M9.300 7.700H14.700L17 10.700L12 16.700L7 10.700Z', .8)],
    nuclear: ['#ffcc00', `${blade(0)}${blade(120)}${blade(240)}<path d="M12 9.600L14.400 10.950V13.650L12 15L9.600 13.650V10.950Z"/>`],
    grenade: ['#f2efe2', without('<path d="M7.200 .4H16.800L23.600 7.200V16.800L16.800 23.600H7.200L.4 16.800V7.200Z"/>', '<path d="M-2 11.200H6L9.500 7.700L15.200 13.400L18.600 10H26V13.400H20L15.200 18.200L9.500 12.500L7.400 14.600H-2Z"/>')],
    flag: ['#f2efe2', '<path d="M2 .5H5.200V23.500H2ZM7.200 1.400H15L17.400 3.400H22.800L19.800 8.900L22.800 14.600H16.600L14.200 12.600H7.200Z"/>'],
    ball: ['#f2efe2', without('<path d="M15.600 -.4L22.600 .2L24.400 1.400L24.400 8.400L20.800 15.200L15.200 20.800L8.400 24.400L1.400 24.400L-.4 22.600L-.4 15.600L3.200 8.800L8.800 3.200Z"/>', '<path d="M7.300 14.300L14.300 7.300L16.700 9.700L9.700 16.700ZM12.400 -1L25 11.600L23 13.600L10.400 1ZM1 10.400L13.600 23L11.600 25L-1 12.400Z"/>')],
    turret: ['#e8e5d8', '<path d="M22.500 12C22.500 21 12 24 12 24C12 24 9.300 23.200 6.700 21.300L19.500 12H12.500L18.100 3L22.500 1ZM5.300 20.200L10.500 12H4.500L12 0L6 3L1.500 1V12C1.500 15.700 3.300 18.400 5.300 20.200Z"/>'],
    hull: ['#e8e5d8', '<path d="M1.500 12L10.500 0H22.500L13.500 12H22.500L1.500 24L10.500 12Z"/>'],
    emoji: ['#f2efe2', without('<path d="M7.200 .4H16.800L23.600 7.200V16.800L16.800 23.600H7.200L.4 16.800V7.200Z"/>', '<path d="M5.600 6.200H10V11.600H5.600ZM14 6.200H18.400V11.600H14ZM4.800 14H19.200L17.200 18.600L14.800 20.400H9.200L6.800 18.600Z"/>')],
};
// a sign this wide, its top left corner here
export const sign = (name, x, y, side) => `<g transform="translate(${x} ${y}) scale(${side / 24})" fill="#fff">${ICON[name][1]}</g>`;
// the bridges of a stencil
const BRIDGES = { gold: 'M11.200 -1H12.800V4.900H11.200ZM11.200 19.100H12.800V25H11.200Z', mine: 'M3.200 2.300L7.900 7L7 7.900L2.300 3.200ZM21.700 20.800L20.800 21.700L16.100 17L17 16.100Z', emoji: 'M-1 11.300H3.400V12.700H-1ZM20.600 11.300H25V12.700H20.600Z' };
for (const [n, d] of Object.entries(BRIDGES)) ICON[n][1] = without(ICON[n][1], `<path d="${d}"/>`);
// a badge with five sides: the other tanks on the radar
export const nut = (x, y, R) => { let d = ''; for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * Math.PI; d += `${d ? 'L' : 'M'}${(x + R * Math.sin(a)).toFixed(2)} ${(y - R * Math.cos(a)).toFixed(2)}`; } return `<path d="${d}Z"/>`; };
