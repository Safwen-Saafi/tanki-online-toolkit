// The letters of the Retrofuture theme: round shoulders and slanted cuts, as the letters of the game's own RF badge. On a grid of 6 by 9.
(() => {
// round corners: `r(x, y)` is a quarter of a circle to there, turning right; `l` turning left
const r = (x, y, q = 1.6) => `A${q} ${q} 0 0 1 ${x} ${y}`, l = (x, y, q = 1.6) => `A${q} ${q} 0 0 0 ${x} ${y}`;
const RING = `M2.500 .9H3.500${r(5.1, 2.5)}V6.500${r(3.5, 8.1)}H2.500${r(0.9, 6.5)}V2.500${r(2.5, 0.9)}Z`;
const LINES = {
    0: RING, 1: 'M.5 2.700L2.300 .9H2.700V9.200', 2: `M.8 3V2.500${r(2.4, 0.9)}H3.500${r(5.1, 2.5)}V3.200Q5.100 4.100 4.300 4.700L1.700 6.600Q.9 7.200 .9 8.100H6.300`, 3: `M-.2 .9H3.500${r(5.1, 2.5)}V3${r(3.6, 4.5, 1.5)}H1.900M3.600 4.500${r(5.1, 6, 1.5)}V6.500${r(3.5, 8.1)}H-.2`,
    4: 'M3.300 -.2L.9 5V6.200H6.300M4.400 3.200V9.200', 5: `M6 .9H1V4.100H3.500${r(5.1, 5.7)}V6.500${r(3.5, 8.1)}H-.2`, 6: `M5.700 .9H2.500${l(0.9, 2.5)}V6.500${l(2.5, 8.1)}H3.500${l(5.1, 6.5)}V5.700${l(3.5, 4.1)}H.9`, 7: 'M-.2 .9H5.100V2.100L2.600 6.100V9.200',
    8: `M2.500 .9H3.500${r(5, 2.4, 1.5)}V2.900${r(3.5, 4.4, 1.5)}H2.500${r(1, 2.9, 1.5)}V2.400${r(2.5, 0.9, 1.5)}ZM2.500 4.400H3.500${r(5.1, 6)}V6.500${r(3.5, 8.1)}H2.500${r(0.9, 6.5)}V6${r(2.5, 4.4)}Z`, 9: `M.3 8.100H3.500${l(5.1, 6.5)}V2.500${l(3.5, 0.9)}H2.500${l(0.9, 2.5)}V3.300${l(2.5, 4.9)}H5.100`,
    A: `M.9 9.200V2.700${r(2.7, 0.9, 1.8)}H3.300${r(5.1, 2.7, 1.8)}V9.200M.9 5.700H5.100`, B: `M.9 4.300V.9H3.400${r(4.9, 2.4, 1.5)}V2.800${r(3.4, 4.3, 1.5)}H.9V8.100H3.400${l(5.1, 6.4, 1.7)}V6${l(3.4, 4.3, 1.7)}`, C: `M6 .9H2.500${l(0.9, 2.5)}V6.500${l(2.5, 8.1)}H6`, D: `M.9 .9H3.300${r(5.1, 2.7, 1.8)}V6.300${r(3.3, 8.1, 1.8)}H.9Z`,
    E: `M6.200 .9H2.500${l(0.9, 2.5)}V6.500${l(2.5, 8.1)}H6.200M.9 4.500H5.200`, F: `M6.200 .9H2.500${l(0.9, 2.5)}V9.200M.9 4.700H5.400`, G: `M6 .9H2.500${l(0.9, 2.5)}V6.500${l(2.5, 8.1)}H5.100V4.700H2.900`, H: 'M.9 -.2V9.200M5.100 -.2V9.200M.9 4.500H5.100', I: 'M1 -.2V9.200', J: `M5.100 -.2V6.500${r(3.5, 8.1)}H.2`,
    K: 'M.9 -.2V9.200M5.700 .1L1.500 4.500L5.700 8.900', L: `M.9 -.2V6.500${l(2.5, 8.1)}H6.200`, M: 'M.9 9.200V.9H1.500L3.250 3.700L5 .9H5.600V9.200', N: 'M.9 9.200V.9H1.500L4.500 8.100H5.100V-.2', O: RING, P: `M.9 9.200V.9H3.500${r(5.1, 2.5)}V3.500${r(3.5, 5.1)}H.9`,
    Q: `${RING}M3.300 6.100L5.700 8.600`, R: `M.9 9.200V.9H3.500${r(5.1, 2.5)}V3.300${r(3.5, 4.9)}H.9M3 4.900L5.300 9.200`, S: `M5.900 .9H2.500${l(0.9, 2.5)}V2.900${l(2.5, 4.5)}H3.500${r(5.1, 6.1)}V6.500${r(3.5, 8.1)}H.1`, T: 'M-.2 .9H6.200M3 .9V9.200',
    U: `M.9 -.2V6.500${l(2.5, 8.1)}H3.500${l(5.1, 6.5)}V-.2`, V: 'M.7 -.2L2.700 8.100H3.300L5.300 -.2', W: 'M.9 -.2V8.100H1.500L3.250 5.300L5 8.100H5.600V-.2', X: 'M.6 -.1L5.400 9.100M5.400 -.1L.6 9.100', Y: 'M.7 -.2L3 4.700L5.300 -.2M3 4.700V9.200', Z: 'M0 .9H5.100V2L.9 7V8.100H6.200',
    '%': 'M5.300 .3L.7 8.700M.6 .9H2.500V3.100H.6ZM3.700 5.900H5.600V8.100H3.700Z', ':': 'M1 2.100V3.600M1 5.500V7', '.': 'M1 7.350V8.850', ',': 'M1.200 7.350L.7 9.700', '-': 'M.7 4.500H4.300', '+': 'M.4 4.500H5.600M3 1.900V7.100', '/': 'M4.500 .2L1 8.800', ' ': '',
};
// where an end is cut off, and at a slant: the corners of the small piece that goes
const under = (x0, y0, x1, y1) => [x0, y0, x1, y1, x1, 12, x0, 12], after = (x0, y0, x1, y1) => [x0, y0, 9, y0, 9, y1, x1, y1], before = (x0, y0, x1, y1) => [x0, y0, -2, y0, -2, y1, x1, y1];
const top = [-2, -2, 9, -2, 9, 0.1, -2, 0.1], foot = [-2, 8.85, 9, 8.85, 9, 12, -2, 12], footL = under(-0.4, 9.4, 2.2, 8), right = after(6.35, -0.2, 5.05, 1.9), rightLow = after(6.35, 7.1, 5.05, 9.2), leftTop = before(-0.45, -0.2, 0.85, 1.9), leftLow = before(-0.45, 7.1, 0.85, 9.2);
const CUTS = {
    1: [under(1.4, 9.3, 4, 8)], 2: [rightLow], 3: [leftTop, leftLow], 4: [top, after(6.35, 5.2, 5.05, 7.3), under(3.1, 9.3, 5.7, 8)], 5: [right, leftLow], 6: [right], 7: [leftTop, under(1.3, 9.3, 3.9, 8)], 9: [leftLow], A: [foot], C: [right, rightLow], E: [right, rightLow, after(5.4, 3.5, 4.1, 5.6)], F: [right, footL, after(5.6, 3.7, 4.3, 5.8)], G: [right], H: [top, foot], I: [top, footL], J: [top, leftLow],
    K: [top, foot], L: [top, rightLow], M: [foot], N: [top, foot], P: [footL], R: [foot], S: [right, leftLow], T: [leftTop, right, under(1.7, 9.3, 4.3, 8)], U: [top], V: [top], W: [top], X: [top, foot], Y: [top, foot], Z: [leftTop, rightLow],
};
const WIDE = { ':': 2, 1: 3.700, '.': 2, ',': 2, ' ': 3, M: 6.500, W: 6.500, '-': 5, I: 2 }, GAP = 1.250, THIN = { '%': 0.62 };
// the room a letter may stand in: a big box without its cut pieces
const room = (c) => 'M-3 -3H10V13H-3Z' + (CUTS[c] ?? []).map((p) => 'M' + p.map((v) => v.toFixed(2)).join(' ') + 'Z').join('');
const idOf = (c) => `rf-${c.codePointAt(0)}`;
// A text, `size` high: its outline and how wide it is.
function letters(text, size, thick = 1.550) {
    const k = size / 9; let x = 0, d = '', rooms = '';
    for (const c of new Set(String(text))) if (CUTS[c]) rooms += `<clipPath id="${idOf(c)}"><path clip-rule="evenodd" d="${room(c)}"/></clipPath>`;
    for (const c of String(text)) { const p = LINES[c] ?? ''; d += p ? `<g transform="translate(${(x * k).toFixed(2)} 0) scale(${k.toFixed(4)})"${THIN[c] ? ` stroke-width="${thick * THIN[c]}"` : ''}><path${CUTS[c] ? ` clip-path="url(#${idOf(c)})"` : ''} d="${p}"/></g>` : ''; x += (WIDE[c] ?? 6) + GAP; }
    return { inside: `<defs>${rooms}</defs><g fill="none" stroke-width="${thick}" stroke-linejoin="miter" stroke-miterlimit="6" stroke-linecap="butt">${d}</g>`, wide: (x - GAP) * k };
}
globalThis.RF_LETTERS = { LINES, CUTS, WIDE, GAP, THIN, room, letters };
})();
