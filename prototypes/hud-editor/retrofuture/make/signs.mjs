// The signs on the buttons, 24 by 24, as badges of an old car: round shoulders, slanted cuts. Each keeps the game's meaning and colour.
import '../letters.js';
export const letters = globalThis.RF_LETTERS.letters;
const soft = (d, w = 1.2, more = '') => `<path d="${d}" fill="#fff" stroke="#fff" stroke-width="${w}" stroke-linejoin="round" ${more}/>`;
let n = 0; const without = (inside, cut) => { const id = `cut${n++}`; return `<mask id="${id}" maskUnits="userSpaceOnUse" x="-4" y="-4" width="32" height="32"><rect x="-4" y="-4" width="32" height="32" fill="#fff"/><g fill="#000" stroke="#000" stroke-width="0">${cut}</g></mask><g mask="url(#${id})">${inside}</g>`; };
const blade = (turn) => `<path transform="rotate(${turn} 12 12.300)" d="M9.600 8.200L5 1.700A12 12 0 0 1 19 1.700L14.400 8.200A4.600 4.600 0 0 0 9.600 8.200Z"/>`;
export const ICON = {
    repair: ['#bfe500', `<g transform="rotate(45 12 12)">${without('<circle cx="12" cy="5.300" r="6.600"/><rect x="8.700" y="8" width="6.600" height="16.800" rx="3.300"/>', '<path d="M9.400 -3H14.600V4.300L12 6.300L9.400 4.300Z"/><circle cx="12" cy="21.200" r="1.300"/>')}</g>`],
    armour: ['#eadc99', without('<path d="M12 .2C8.800 2.300 5.600 3.200 2 3.300V11.300C2 17.700 6.100 21.700 12 24C17.900 21.700 22 17.700 22 11.300V3.300C18.400 3.200 15.200 2.300 12 .2Z"/>', '<path d="M12 4.700C9.900 5.800 7.900 6.400 5.600 6.700V11.300C5.600 15.500 8.100 18.300 12 20.100Z"/>')],
    damage: ['#ff3a30', soft('M2.200 4L7.300 9.300L21.700 1.500L16.200 9.900L20.700 18.800L13.200 16.900L6.700 22L8.900 15.500L1.600 17.400L5.200 11.500Z', 1)],
    speed: ['#ffee00', '<path d="M12 .8L22.800 10.200V15.300L20.300 13.200L12 6.500L3.700 13.200L1.200 15.300V10.200ZM12 10.500L21 18.200V23.200L12 16.200L3 23.200V18.200Z"/>'],
    mine: ['#3fce55', without('<circle cx="12" cy="12" r="9.900"/><rect x="9.700" y="0" width="4.600" height="24" rx="1.600"/><rect x="0" y="9.700" width="24" height="4.600" rx="1.600"/>', '<circle cx="12" cy="12" r="6.500"/>') + '<circle cx="12" cy="12" r="3.700"/>'],
    gold: ['#ffbd00', without('<rect x="1" y="1" width="22" height="22" rx="5"/>', '<rect x="4.300" y="4.300" width="15.400" height="15.400" rx="2.200"/>') + soft('M9.300 7.700H14.700L17 10.700L12 16.700L7 10.700Z', 1)],
    nuclear: ['#ffcc00', `${blade(0)}${blade(120)}${blade(240)}<circle cx="12" cy="12.300" r="2.500"/>`],
    grenade: ['#f7ecd4', without('<circle cx="12" cy="12" r="11.700"/>', '<path d="M-2 11.200H6L9.500 7.700L15.200 13.400L18.600 10H26V13.400H20L15.200 18.200L9.500 12.500L7.400 14.600H-2Z"/>')],
    flag: ['#f7ecd4', '<path d="M2 .5H5.200V23.500H2ZM7.200 2C10 .9 12 1.200 14.600 2.400C17 3.500 19.600 3.500 22.800 2.200L20.200 8.200L22.800 14.400C19.600 15.700 17 15.700 14.600 14.600C12 13.400 10 13.100 7.200 14.200Z"/>'],
    ball: ['#f7ecd4', without('<ellipse cx="12" cy="12" rx="13.600" ry="8.300" transform="rotate(-45 12 12)"/>', '<path d="M7.300 14.300L14.300 7.300L16.700 9.700L9.700 16.700ZM12.400 -1L25 11.600L23 13.600L10.400 1ZM1 10.400L13.600 23L11.600 25L-1 12.400Z"/>')],
    turret: ['#e8e4da', '<path d="M22.500 12C22.500 21 12 24 12 24C12 24 9.300 23.200 6.700 21.300L19.500 12H12.500L18.100 3L22.500 1ZM5.300 20.200L10.500 12H4.500L12 0L6 3L1.500 1V12C1.500 15.700 3.300 18.400 5.300 20.200Z"/>'],
    hull: ['#e8e4da', '<path d="M1.500 12L10.500 0H22.500L13.500 12H22.500L1.500 24L10.500 12Z"/>'],
    emoji: ['#f7ecd4', without('<circle cx="12" cy="12" r="11.700"/>', '<rect x="5.900" y="6.200" width="4" height="5.600" rx="1.900"/><rect x="14.100" y="6.200" width="4" height="5.600" rx="1.900"/><path d="M5 14.200H19C18.400 18.200 15.700 20.500 12 20.500C8.300 20.500 5.600 18.200 5 14.200Z"/>')],
};
// a sign this wide, its top left corner here
export const sign = (name, x, y, side) => `<g transform="translate(${x} ${y}) scale(${side / 24})" fill="#fff">${ICON[name][1]}</g>`;
