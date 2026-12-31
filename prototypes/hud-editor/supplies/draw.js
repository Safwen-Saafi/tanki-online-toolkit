// The row of active supplies over the health bar, today's and three ideas, as SVG (idea page only). The page and make/check.mjs draw the same.
// Everything is in the game's own pixels: the page of 1920 by 1080, a supply's icon 32 wide in the game.
(() => {
const RED = '#ff3350', AMBER = '#ffae1a', TRACK = '#08090b';
const SUPPLIES = [['damage', 0.95], ['armour', 0.7], ['speed', 0.45], ['repair', 0.2], ['stun', 0.6]]; // the sign, and how much is left at the start
const LONG = 45; // seconds, made up for the page
const urls = { ext: '../../../extension/hud_editor/', art: 'art/now/', maps: '../maps/' };
let link = (at) => at;
const leftOf = (i, t) => { const gone = (t + 1 - SUPPLIES[i][1]) % 1; return 1 - gone; };
// a piece of a round band from the top, clockwise, between these two turns
function band(x, y, inner, outer, from, to, colour, solid = 1) {
    if (to - from <= 0.002) return '';
    const p = (r, t) => `${(x + r * Math.sin(t * 2 * Math.PI)).toFixed(2)} ${(y - r * Math.cos(t * 2 * Math.PI)).toFixed(2)}`, big = to - from > 0.5 ? 1 : 0, end = Math.min(to, from + 0.9999);
    const hole = inner > 0 ? `L${p(inner, end)}A${inner} ${inner} 0 ${big} 0 ${p(inner, from)}Z` : `L${x} ${y}Z`;
    return `<path d="M${p(outer, from)}A${outer} ${outer} 0 ${big} 1 ${p(outer, end)}${hole}" fill="${colour}" fill-opacity="${solid}"/>`;
}
const pic = (at, x, y, side, more = '') => `<image href="${link(at)}" x="${x}" y="${y}" width="${side}" height="${side}" ${more}/>`;
const cell = (theme, n, x, y, side) => pic(`${urls.art}${n ? 'teeth' : 'stud'}-${theme}.png`, x, y, side);

// each idea: how big its icon is, what stands still, and what moves with the time (always on top, as the game's ring is)
const IDEAS = {
    now: { side: 32, still: (theme, sign, x, y) => pic(`${urls.art}${theme}-${sign}.png`, x - 16, y - 16, 32),
        moves: (x, y, left, colour) => band(x, y, 12.05, 14.95, 0, left, colour, 0.28) + band(x, y, 12.35, 14.65, 0, left, colour, 0.36) + band(x, y, 12.7, 14.3, 0, left, colour, 0.55) + band(x, y, 13, 14, 0, left, colour) },
    ring: { side: 40, still: (theme, sign, x, y) => cell(theme, 0, x - 20, y - 20, 40) + cell(theme, 1, x - 20, y - 20, 40) + `<circle cx="${x}" cy="${y}" r="16.6" fill="${TRACK}"/>` + pic(`${urls.art}sign-${sign}.png`, x - 13.8, y - 13.8, 27.6),
        moves: (x, y, left, colour) => band(x, y, 11.7, 15.9, 0, left, colour) },
    shade: { side: 40, still: (theme, sign, x, y) => cell(theme, 0, x - 20, y - 20, 40) + pic(`${urls.art}sign-${sign}.png`, x - 17.2, y - 17.2, 34.4) + cell(theme, 1, x - 20, y - 20, 40),
        moves: (x, y, left) => band(x, y, 0, 20, left, 1, '#000000', 0.76) },
};
IDEAS.seconds = { ...IDEAS.ring, words: true };

// the row, its middle at x and its icons' lower edge at `foot`
function row(idea, theme, x, foot, t, { isSmall = false, turns = true, isMoving = false, now = 0 } = {}) {
    const { side, still, moves, words } = IDEAS[idea], size = idea !== 'now' && isSmall ? 0.8 : 1, step = side * size + 5, wide = side * size;
    return SUPPLIES.map(([sign], i) => {
        const cx = x + (i - (SUPPLIES.length - 1) / 2) * step, cy = foot - wide / 2, left = leftOf(i, t), isBad = sign === 'stun', seconds = left * LONG;
        const colour = isBad ? RED : idea !== 'now' && turns && left <= 0.25 ? AMBER : idea === 'now' ? '#ffffff' : globalThis.SUPPLY_THEMES[theme].text;
        const at = `<g transform="translate(${cx} ${cy}) scale(${size})">`;
        if (!isMoving) return `${at}${still(theme, sign, 0, 0)}</g>`;
        const blink = seconds < 1.5 && Math.floor(now / 125) % 2 ? 0.25 : 1;
        return `${at}<g opacity="${blink}">${moves(0, 0, left, colour)}</g></g>` + (words ? `<text x="${cx}" y="${foot - wide - 4}" text-anchor="middle" font-family="Rubik" font-size="14" font-weight="700" fill="${colour}" stroke="#000" stroke-opacity=".85" stroke-width="3.2" stroke-linejoin="round" paint-order="stroke">${Math.ceil(seconds)}</text>` : '');
    }).join('');
}
// what is round them in the battle: the photo, the two bars and the theme's drawing round the bars
function ground(theme, photo) {
    const { health, reload, empty } = globalThis.SUPPLY_THEMES[theme], bar = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c.slice(0, 7)}"/>`;
    return `<image href="${link(`${urls.maps}${photo}.jpg`)}" width="1920" height="1080"/>${bar(809, 1004, 302, 17, empty)}${bar(809, 1004, 248, 8, health)}${bar(809, 1013, 181, 8, reload)}<image href="${link(`${urls.ext}${theme}/jaw.png`)}" x="762" y="986" width="396" height="52"/>`;
}
globalThis.SUPPLIES_DRAW = { row, ground, setLink: (f) => { link = f; }, FOOT: 998, MIDDLE: 960, VIEW: [762, 930, 396, 112], LONG, THEMES: Object.keys(globalThis.SUPPLY_THEMES) };
})();
