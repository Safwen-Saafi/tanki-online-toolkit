// The signs on the buttons, 24 by 24, flat and round, each with the game's meaning and colour: [colour, its shape, what is drawn dark on it, what is drawn white on it].
import '../letters.js';
export const letters = globalThis.KITTY_LETTERS.letters;
const blade = (turn) => `<path transform="rotate(${turn} 12 12.300)" d="M9.600 8.200L6 2.200C8 .7 16 .7 18 2.200L14.400 8.200Q12 7 9.600 8.200Z"/>`, ROUND = '<circle cx="12" cy="12" r="11"/>';
export const ICON = {
    repair: ['#8fdc2c', '<path transform="rotate(45 12 12)" d="M9 9.800C6.400 8.600 5.200 6 5.800 3.200C6.200 1.400 7.400 0 9 -.8V4.200L12 6L15 4.200V-.8C16.600 0 17.800 1.400 18.200 3.200C18.800 6 17.600 8.600 15 9.800V21.600A3 3 0 0 1 9 21.600Z"/>', ''],
    armour: ['#e9c98a', '<path d="M12 .8C14.800 2.800 18 3.700 21.600 3.800V11.500C21.600 17.500 18 21.300 12 23.600C6 21.300 2.400 17.500 2.400 11.500V3.800C6 3.700 9.200 2.800 12 .8Z"/>', '', '<path d="M12 4.400C10 5.800 8 6.500 5.600 6.800V11.500C5.600 15.500 7.800 18.200 12 20.100Z"/>'],
    damage: ['#ff4b42', '<path d="M2.200 4.200L7.500 9.200L21.600 2L16.300 10L20.800 18.400L13.200 16.600L7 21.800L8.900 15.300L2 17.200L5.400 11.500Z"/>', ''],
    speed: ['#ffd800', '<path d="M12 1L22.600 10V15.400L12 7.600L1.400 15.400V10ZM12 10.800L21 18V23.200L12 17L3 23.200V18Z"/>', ''],
    mine: ['#35c65a', '<path d="M9.800 .2H14.200V3.400A9 9 0 0 1 20.600 9.800H23.800V14.200H20.600A9 9 0 0 1 14.200 20.600V23.800H9.800V20.600A9 9 0 0 1 3.400 14.200H.2V9.800H3.400A9 9 0 0 1 9.800 3.400Z"/>', '<circle cx="12" cy="12" r="3.600"/>'],
    gold: ['#ffb61e', '<rect x="1.200" y="1.200" width="21.600" height="21.600" rx="5"/>', '', '<path d="M8.700 6.600H15.300L18.400 10.700L12 18.400L5.600 10.700Z"/>'],
    nuclear: ['#ffcf1a', `${blade(0)}${blade(120)}${blade(240)}<circle cx="12" cy="12.300" r="2.500"/>`, ''],
    grenade: ['#ffffff', ROUND, '<path d="M2 13.200H7.400L10.400 9.600L14 14.600L17 11H22" fill="none" stroke="#2b0f1d" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>'],
    flag: ['#ffffff', '<path d="M2.400 1.800A1.700 1.700 0 0 1 5.800 1.800V22.200A1.700 1.700 0 0 1 2.400 22.200Z"/><path d="M8 3C12 .8 16 5.200 22 2.800V13.800C16 16.200 12 11.800 8 14Z"/>', ''],
    ball: ['#ffffff', '<path d="M21.800 2.200C24.400 9 22.400 15 18.700 18.700S9 24.400 2.200 21.800C-.4 15 1.600 9 5.300 5.300S15 -.4 21.800 2.200Z"/>', '<path d="M8 16L16 8M9.400 11.600L12.400 14.600M11.600 9.400L14.600 12.400" fill="none" stroke="#2b0f1d" stroke-width="2" stroke-linecap="round"/>'],
    turret: ['#ffffff', '<path d="M22.500 12C22.500 20 12 24 12 24C12 24 9.300 23.200 6.700 21.300L19.500 12H12.500L18.100 3L22.500 1ZM5.300 20.200L10.500 12H4.500L12 0L6 3L1.500 1V12C1.500 15.700 3.300 18.400 5.300 20.200Z"/>', ''],
    hull: ['#ffffff', '<path d="M1.500 12L10.500 0H22.500L13.500 12H22.500L1.500 24L10.500 12Z"/>', ''],
    emoji: ['#ffffff', ROUND, '<ellipse cx="8" cy="9.400" rx="1.500" ry="2.200"/><ellipse cx="16" cy="9.400" rx="1.500" ry="2.200"/><path d="M6.200 14.200Q12 21 17.800 14.200" fill="none" stroke="#2b0f1d" stroke-width="2.200" stroke-linecap="round"/>'],
};
// a sign this wide, its middle here: the dark line round it, its colour, what is drawn on it
export function sign(name, x, y, side, { fill = ICON[name][0], line = 1.5 } = {}) {
    const [, shape, dark, white = ''] = ICON[name], k = side / 24;
    return `<g transform="translate(${x - side / 2} ${y - side / 2}) scale(${k})"><g fill="#2b0f1d" stroke="#2b0f1d" stroke-width="${2 * line / k}" stroke-linejoin="round">${shape}</g><g fill="${fill}">${shape}</g>${fill === ICON[name][0] ? `<g fill="#fff" fill-opacity=".62">${white}</g>` : `<g fill="${ICON[name][0]}">${white}</g>`}<g fill="#2b0f1d">${dark}</g></g>`;
}
