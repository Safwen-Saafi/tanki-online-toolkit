// The battle screen in the Demonic theme, 1920 by 1080, as one SVG (idea page only). Every part stands where the game has it (measured on the
// owner's battle photos). The page puts it over a photo; make/check.mjs draws the same one without a browser.
(() => {
// ---------- the runes: figures and letters on a grid of 6 by 9, every end cut slanting ----------
const LINES = {
    0: 'M1.200 1L4.800 1L5.200 1.600V7.400L4.800 8H1.200L.8 7.400V1.600Z', 1: 'M1.200 2.600L3.400 .9V8.900', 2: 'M.7 2.600L1.300 1H4.700L5.200 1.700V3.500L.9 8H5.500', 3: 'M.7 1H5L2.800 4L5.200 5.200V7L4.300 8H.5',
    4: 'M3.700 8.900V3.600M3 .2L.8 5.800H5.900', 5: 'M5.400 1H1.200L.9 4.200H4.400L5.200 5V7.100L4.300 8H.5', 6: 'M4.900 .7L1.700 2.700L.8 4.600V7.200L1.500 8H4.500L5.200 7.300V5.200L4.500 4.500H1', 7: 'M.4 1H5.200L2.300 8.900',
    8: 'M1.500 1H4.500L5 1.600V3.500L1 5.300V7.300L1.600 8H4.400L5 7.300V5.300L1 3.500V1.600Z', 9: 'M1.100 8.300L4.300 6.300L5.200 4.400V1.800L4.500 1H1.500L.8 1.700V3.800L1.500 4.500H5',
    A: 'M.4 8.900L2.900 .9L5.600 8.900M1.500 6H4.700', B: 'M.9 8.900V1H4.300L4.900 1.700V3.300L1.200 4.500L5.200 5.500V7.100L4.400 8H.3', C: 'M5.500 1.900L4.600 1H1.500L.8 1.800V7.200L1.500 8H4.600L5.500 7.100', D: 'M.3 1H3.600L5.200 3V6L3.600 8H.9V.4',
    E: 'M5.600 1H1V8H5.600M1 4.500H4.500', F: 'M5.600 1H1V8.900M1 4.500H4.500', G: 'M5.300 1.700L4.600 1H1.500L.8 1.800V7.200L1.500 8H5V4.700H3', H: 'M.9 .1V8.900M5.100 .1V8.900M.9 4.500H5.100', K: 'M.9 .1V8.900M5.400 .3L1.300 4.700L5.500 8.800', M: 'M.7 8.900V1.500L3 4.700L5.300 1.500V8.900',
    '%': 'M5.200 .4L.8 8.600M.7 .9H2V2.500H.7ZM4 6.500H5.300V8.100H4Z', ':': 'M1 2.100V3.700M1 5.600V7.200', '-': 'M.8 4.500H4.200', '.': 'M.9 7.300V8.700', '/': 'M4.500 .2L1 8.800', ' ': '',
};
const WIDE = { ':': 2, 1: 4.300, '.': 1.900, ' ': 3, M: 6.200, '-': 5 };
// A text in runes, `size` high: its outline and how wide it is.
function runes(text, size, thick = 1.250) {
    const k = size / 9; let x = 0, d = '';
    for (const c of String(text)) { const p = LINES[c] ?? ''; d += p ? `<path transform="translate(${(x * k).toFixed(2)} 0) scale(${k.toFixed(4)})" d="${p}"/>` : ''; x += (WIDE[c] ?? 6) + 1.050; }
    return { inside: `<g fill="none" stroke-width="${thick}" stroke-linejoin="miter" stroke-miterlimit="6" stroke-linecap="butt">${d}</g>`, wide: (x - 1.050) * k };
}

// ---------- small helpers ----------
const HEX = { bone: '#f3e4c6', hot: '#ffb45e', dark: '#0b0706', ally: '#33bbff', enemy: '#ff6666', blood: '#ff3b12', amber: '#ffbf4a', ink: '#1d0f07' };
let art = (name) => `${['log', 'alerts'].includes(name) ? 'art' : 'art/small'}/${name}.png`;
const img = (name, x, y, w, h, more = '') => `<image href="${art(name)}" x="${x}" y="${y}" width="${w}" height="${h}" ${more}/>`;
const text = (x, y, size, colour, words, { side = 'start', weight = 500, edge = 3 } = {}) => `<text x="${x}" y="${y}" font-family="Rubik" font-size="${size}" font-weight="${weight}" fill="${colour}" text-anchor="${side}"${edge ? ` stroke="#0b0706" stroke-opacity=".8" stroke-width="${edge}" stroke-linejoin="round" paint-order="stroke"` : ''}>${words}</text>`;
// figures in runes, `size` high; x is their left side, middle or right side; y their top
function figures(x, y, size, colour, words, { side = 'middle', thick = 1.250, edge = 1.900 } = {}) {
    const line = runes(words, size, thick), under = runes(words, size, thick + edge), left = x - (side === 'middle' ? line.wide / 2 : side === 'end' ? line.wide : 0);
    return `<g transform="translate(${left} ${y})"><g stroke="${HEX.dark}" stroke-opacity=".85">${under.inside.replace('miter"', 'round"')}</g><g stroke="${colour}">${line.inside}</g></g>`;
}
// a piece of a ring, from this turn to that one (0 is the top, 1 all the way round)
function arc(cx, cy, r, from, to, colour, wide, solid = 1) {
    if (to - from >= 0.999) return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${colour}" stroke-opacity="${solid}" stroke-width="${wide}"/>`;
    const p = (t) => `${(cx + r * Math.sin(t * 2 * Math.PI)).toFixed(2)} ${(cy - r * Math.cos(t * 2 * Math.PI)).toFixed(2)}`;
    return `<path d="M${p(from)}A${r} ${r} 0 ${to - from > 0.5 ? 1 : 0} 1 ${p(to)}" fill="none" stroke="${colour}" stroke-opacity="${solid}" stroke-width="${wide}"/>`;
}
const rect = (x, y, w, h, colour, solid = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${colour}" fill-opacity="${solid}"/>`;

// ---------- the parts, each as a drawing at its own place ----------
const RANK = '<path fill="#e8260d" d="M10 12h52v8h9v28H1V20h9z"/><path fill="#a81404" d="M1 48l14-9v9zM71 48l-14-9v9z"/><path fill="#cfd6da" d="M36 0l4 11 7-4-2 8 22 5-17 6 2 9-7-1 4 16-13-10-13 10 4-16-7 1 2-9-17-6 22-5-2-8 7 4z"/><path fill="#c1121c" stroke="#5d666c" stroke-width="1.500" d="M36 13l13 10-5 14H28l-5-14z"/><path fill="#ff5a55" fill-opacity=".55" d="M36 15l10 8-10 3-10-3z"/>';
const PART = {
    rank: () => img('rank-plate', 0, 7, 312, 84) + `<svg x="19" y="27" width="58" height="42" viewBox="0 0 72 52">${RANK}</svg>` + rect(95, 43, 136, 5.5, '#ff5a12') + rect(95, 43, 136, 2, '#ffb04a') + text(97, 33, 18, HEX.bone, 'YourName') + text(97, 71, 15, HEX.hot, '4 340 476 <tspan fill="#b98a5c">/ 4 400 000</tspan>'),
    radar: () => img('radar', 24, 100, 150, 150) + [[85, 23, 1], [121, 45, 1], [66, 52, 1], [66, 98, 0], [110, 88, 0], [38, 74, 0]].map(([x, y, e]) => img(e ? 'tank-enemy' : 'tank-ally', 24 + x - 7, 100 + y - 7, 14, 15)).join('') + img('me', 91, 165, 16, 20),
    score: ({ points }) => img('score-box', 752, 19, 62, 24) + img('score-bar', 817, 19, 99, 24) + img('score-bar', 1004, 19, 99, 24) + img('score-box', 1106, 19, 62, 24) +
        rect(866, 23.500, 45.500, 15, HEX.ally, 0.92) + rect(866, 23.500, 45.500, 4, '#fff', 0.16) + rect(1008.500, 23.500, 34, 15, HEX.enemy, 0.92) + rect(1008.500, 23.500, 34, 4, '#fff', 0.16) + img('score-teeth', 817, 19, 99, 24) + img('score-teeth', 1004, 19, 99, 24) +
        figures(798, 24.500, 13, HEX.ally, '12') + figures(1122, 24.500, 13, HEX.enemy, '9') + `<g transform="translate(759 24) scale(.58)" fill="${HEX.ally}">${FLAG}</g><g transform="translate(1147 24) scale(.58)" fill="${HEX.enemy}">${FLAG}</g>` +
        img('clock', 843, 3, 236, 64) + figures(961, 22, 18, '#ffe9c4', '12:04', { thick: 1.350 }) +
        (points ? [['A-ally', 726, 1], ['B-ally', 700, 0.6]].map(([n, x, t]) => img(`point-${n}`, x, 19, 24, 24) + arc(x + 12, 31, 10, 0, t, HEX.ally, 2)).join('') + img('point-C-enemy', 1170, 19, 24, 24) + arc(1182, 31, 10, 0, 1, HEX.enemy, 2) + img('point-D-free', 949, 63, 24, 24) : ''),
    corner: () => [[13, '[F11]', '<path d="M1 5V1h4M12 1h4v4M16 12v4h-4M5 16H1v-4"/>'], [52, '[P]', '<path d="M1 3h15M1 8.500h8M12 8.500h4M1 14h10"/>'], [91, '[TAB]', '<path d="M4.500 1.500h8v5L8.500 10.500 4.500 6.500zM4.500 3H1.500L4.500 7M12.500 3h3L12.500 7M8.500 10.500V15M5 15.500h7"/>']].map(([y, words, icon]) => img('top-button', 1815, y, 92, 33) + text(1851, y + 21.500, 14, HEX.bone, words, { side: 'middle', weight: 700, edge: 2 }) + `<svg x="1875" y="${y + 9}" width="15" height="15" viewBox="0 0 17 17" fill="none" stroke="${HEX.bone}" stroke-width="2">${icon}</svg>`).join('') +
        text(1817, 161, 15, HEX.bone, 'FPS: <tspan fill="#76c832">180</tspan>', { weight: 700 }) + text(1817, 180, 15, HEX.bone, 'Ping: <tspan fill="#76c832">53</tspan>', { weight: 700 }),
    log: () => [['Player One', HEX.ally, 0, 'Player Two', HEX.enemy], ['Player Three', HEX.enemy, 1, 'Player Four', HEX.ally], ['YourName', HEX.ally, 2, 'Player Five', HEX.enemy]].map(([a, ca, sign, b, cb], i) => { const y = 232 + i * 35, wide = b.length * 8.5; return text(1876, y, 16, cb, b, { side: 'end' }) + `<svg x="${1876 - wide - 28}" y="${y - 15}" width="19" height="19" viewBox="${sign * 54} 0 54 54"><image href="${art('log')}" width="216" height="54" filter="url(#ember)"/></svg>` + text(1876 - wide - 36, y, 16, ca, a, { side: 'end' }); }).join(''),
    drive: ({ drive }) => img(drive ? 'drive-ready' : 'drive-charge', 70, 952, 88, 88) + arc(114, 996, 36.200, 0, 1, '#7a1606', 3.800, 0.75) + arc(114, 996, 36.200, 0, drive ? 1 : 0.7, '#ff7a18', 3.800) + (drive ? '' : figures(114, 987.500, 17, '#ffe9c4', '70%')) + `<g opacity="${drive ? 1 : 0.55}">${img('key-wide', 80, 922, 68, 24)}${text(114, 939.500, 14.500, HEX.ink, 'L Shift', { side: 'middle', weight: 700, edge: 0 })}</g>`,
    left: ({ buttons }) => [['nuclear', '', '103'], ['grenade', 'F', '63'], ['turret', '', ''], ['hull', '', ''], ['emoji', 'E', '']].map(([n, k, c], i) => button(n, 162 + i * 50, k, c, buttons)).join('') + (buttons === 'rest' ? '' : arc(184, 1000, 12.800, 0, 1, '#fad12d', 1.500, 0.9)),
    supplies: ({ buttons }) => [['repair', '63K'], ['armour', '28K'], ['damage', '27K'], ['speed', '101K'], ['mine', '140K'], ['gold', '3']].map(([n, c], i) => button(n, 1556 + i * 50, String(i + 1), c, buttons)).join(''),
    tank: () => rect(809, 1004, 302, 8, '#1a0b08', 0.92) + rect(809, 1013, 302, 8, '#1a0b08', 0.92) + rect(809, 1004, 248, 8, HEX.blood) + rect(809, 1013, 181, 8, HEX.amber) + img('jaw', 762, 986, 396, 52) + [['damage', 0.7, '#f3e4c6'], ['shield', 0.45, '#f3e4c6'], ['stun', 0.6, '#ff3350']].map(([n, t, c], i) => { const x = 926 + i * 38 - 21; return img(`effect-${n}`, x, 966, 32, 32) + arc(x + 16, 982, 16.200, 0, t, c, 2); }).join(''),
    chat: () => [['Player Six', HEX.enemy, 'nice shot'], ['Player One', HEX.ally, 'thanks'], ['', HEX.hot, 'Player Five has left the battle'], ['Player Two', HEX.enemy, 'close one'], ['Player Four', HEX.ally, 'help at the flag'], ['Player Three', HEX.ally, 'gg']].map(([who, c, words], i) => text(20, 580 + i * 23, 16, who ? HEX.bone : c, who ? `<tspan fill="${c}">${who}:</tspan> ${words}` : words)).join('') + img('chat-box', 7, 691, 656, 92) + `<circle cx="51" cy="738" r="15" fill="${HEX.ally}" fill-opacity=".22" stroke="${HEX.ally}" stroke-width="2"/><path d="M44 733h14M44 738h14M44 743h9" stroke="${HEX.ally}" stroke-width="2"/>` + text(80, 743.500, 16, HEX.ally, 'To team: go left', { edge: 0 }) + rect(30, 762.500, 610, 2, HEX.ally, 0.9),
    news: () => img('news', 730, 100, 460, 46) + text(960, 129, 17, HEX.ally, 'Your team took the flag', { side: 'middle', edge: 0 }) + rect(768, 114, 3, 14, HEX.ally) + rect(1149, 114, 3, 14, HEX.ally),
    fund: () => img('fund', 1726, 892, 136, 36) + figures(1845, 903.500, 13, '#5fe0ff', '25 000', { side: 'end' }),
    lock: ({ lock, spot }) => img(`lock-${lock}`, spot[0] - 54, spot[1] - 54, 108, 108) + arc(...spot, 25, 0, 1, '#000', 3, 0.5) + arc(...spot, 25, 0.5, 1.15, HEX.amber, 3),
    magnum: () => [[-1, HEX.amber, '45', 0.62], [1, HEX.blood, '78', 0.78]].map(([s, c, n, t]) => { const x = 960 + s * 150; return facets(x, 540, 52, s, 1, '#0b0706', 13, 0.6) + facets(x, 540, 52, s, t, c, 8.500) + figures(x + s * 26, 520, 14, HEX.bone, n); }).join(''),
    alert: () => [1, 2, 3, 4].map((cell, i) => { const x = 801 + i * 82; return img('alert', x, 808, 72, 72) + `<svg x="${x + 15}" y="${816}" width="42" height="42" viewBox="${cell * 144 + 30} 30 84 84"><image href="${art('alerts')}" width="720" height="144"/></svg>`; }).join(''),
    destroy: () => rect(0, 0, 1920, 108, 'url(#shade)') + `<g transform="rotate(180 960 540)">${rect(0, 0, 1920, 108, 'url(#shade)')}${rect(0, 0, 1920, 54, 'url(#teeth)')}</g>` + rect(0, 0, 1920, 54, 'url(#teeth)'),
    signs: () => [['base', 'ally', 470, 330], ['flag', 'ally', 640, 300], ['ball', 'ally', 560, 420], ['base', 'enemy', 1330, 420], ['flag', 'enemy', 1230, 330], ['ball', 'enemy', 1420, 330]].map(([n, s, x, y]) => img(`map-${n}-${s}`, x, y, 40, 44)).join(''),
};
const FLAG = '<path d="M0 18L4.500 4.500H7.500L7.800 14.500L11.900 1.500H24L16.500 24H14.500L17.200 15L15.600 17.800L14 15L12.200 18.600L10.600 15.600L9.200 19.800L7 16.400L4.400 19.600L3 17Z"/>';
// a gauge in three straight pieces, `full` of it, from the side up to the top: the game builds its rings from such pieces
function facets(x, y, r, s, full, colour, wide, solid = 1) {
    const p = [0, 1, 2, 3].map((i) => { const a = i * Math.PI / 6; return [x + s * r * Math.cos(a), y - r * Math.sin(a)]; }); let left = full * 3, d = `M${p[0]}`;
    for (let i = 0; i < 3 && left > 0; i++, left -= 1) { const t = Math.min(1, left); d += `L${p[i][0] + (p[i + 1][0] - p[i][0]) * t} ${p[i][1] + (p[i + 1][1] - p[i][1]) * t}`; }
    return `<path d="${d}" fill="none" stroke="${colour}" stroke-opacity="${solid}" stroke-width="${wide}"/>`;
}
function button(name, x, key, count, state) {
    const rest = state === 'rest', faint = rest || state === 'block' ? 0.35 : 1;
    return img(`${name}-${state}`, x, 978, 44, 44) + (key ? `<g opacity="${faint}">${img('key', x + 10, 948, 24, 24)}${figures(x + 22, 954, 12, HEX.ink, key, { thick: 1.700, edge: -1.700 })}</g>` : '') + (count ? figures(x + 22, 1030, 12, HEX.bone, count, { thick: 1.350 }) : '') + (rest ? figures(x + 22, 995, 12, '#ffe9c4', '12') : '');
}
const DEFS = '<defs><filter id="ember" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1"><feColorMatrix values="1 0 0 0 0  0 .84 0 0 0  0 0 .62 0 0  0 0 0 1 0"/></filter><linearGradient id="shade" x2="0" y2="1"><stop stop-color="#620000" stop-opacity=".62"/><stop offset="1" stop-color="#620000" stop-opacity="0"/></linearGradient>';
// what: the names of the parts to draw, from the back to the front
function stage(what, how, from) { if (from) art = from; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="1920" height="1080">${DEFS}<pattern id="teeth" width="108" height="54" patternUnits="userSpaceOnUse">${img('destroy-teeth', 0, 0, 108, 54)}</pattern></defs>${what.map((n) => `<g data-part="${n}">${PART[n](how)}</g>`).join('')}</svg>`; }
globalThis.DEMONIC = { runes, stage, PART, HEX, ALWAYS: ['rank', 'radar', 'score', 'corner', 'log', 'drive', 'left', 'supplies', 'tank'], ORDER: ['destroy', 'signs', 'rank', 'radar', 'score', 'corner', 'log', 'drive', 'left', 'supplies', 'tank', 'chat', 'news', 'fund', 'magnum', 'lock', 'alert'], NOW: { points: false, drive: false, buttons: 'ready', lock: 'striker', spot: [1140, 252] } };
})();
