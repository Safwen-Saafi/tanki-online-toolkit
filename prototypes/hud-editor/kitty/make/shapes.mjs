// The few shapes the whole Kitty theme is drawn from: flat colours, one dark line round everything, nothing shiny. The kitten is our own, Mochi:
// a round head like a rice cake, tall ears, one ear and the patch under it caramel, round eyes, a small mouth, a golden bell.
export const C = { ink: '#2b0f1d', white: '#fffaf3', fur: '#f6a562', pale: '#ffd2e2', pink: '#ff9cc2', hot: '#ff5a98', deep: '#e03f7f', gold: '#ffd23c', glass: '#3a1528' };
// the second look (LOOK=paint): the loud pink of a paint can, metal plates with rivets, and paint on the kitten's paws and tail
export const PAINT = process.env.LOOK === 'paint', METAL = '#c3c8d1';
if (PAINT) Object.assign(C, { pale: '#ffc4f4', pink: '#ff5fe0', hot: '#f21fcb', deep: '#b80f9b', glass: '#2a1a2c' });
// the third look (LOOK=bow, 2026-12-31): the same kitten with a pink bow (its knot a golden bell) on the white ear, whiskers, oval eyes and a wink,
// in the poses of the owner's pictures. The caramel ear, the pink nose and the small mouth stay: they make it Mochi.
export const BOW = process.env.LOOK === 'bow';
export const DIPPED = PAINT ? C.hot : C.white, TAIL = PAINT ? C.hot : C.fur;
export const at = (x, y, s, inside, turn = 0) => `<g transform="translate(${x} ${y})${turn ? ` rotate(${turn})` : ''} scale(${s})">${inside}</g>`;
export const path = (d, fill, line = 2, more = '') => `<path d="${d}" fill="${fill}"${line ? ` stroke="${C.ink}" stroke-width="${line}" stroke-linejoin="round" stroke-linecap="round"` : ''} ${more}/>`;
export const box = (x, y, w, h, r, fill, line = 2, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${line ? ` stroke="${C.ink}" stroke-width="${line}"` : ''} ${more}/>`;
export const dot = (x, y, r, fill, line = 0, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${line ? ` stroke="${C.ink}" stroke-width="${line}"` : ''} ${more}/>`;
export const line = (d, w, colour = C.ink) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
// a frame: a round box with a round hole, both with a line
export const frame = ([x, y, w, h, r], [hx, hy, hw, hh, hr], fill, wide = 2, thin = 1.6, plate = PAINT) => { if (plate) fill = METAL; const b = (X, Y, W, H, R) => `M${X + R} ${Y}H${X + W - R}A${R} ${R} 0 0 1 ${X + W} ${Y + R}V${Y + H - R}A${R} ${R} 0 0 1 ${X + W - R} ${Y + H}H${X + R}A${R} ${R} 0 0 1 ${X} ${Y + H - R}V${Y + R}A${R} ${R} 0 0 1 ${X + R} ${Y}Z`; return path(b(x, y, w, h, r) + b(hx, hy, hw, hh, hr), fill, 0, 'fill-rule="evenodd"') + box(x, y, w, h, r, 'none', wide) + (thin ? box(hx, hy, hw, hh, hr, 'none', thin) : '') + (plate ? rivets([x, y, w, h, r], [hx, hy, hw, hh, hr]) : ''); };
const rivets = ([x, y, w, h, r], [hx, hy, hw, hh, hr]) => { const X = (x + r * .293 + hx + hr * .293) / 2, Y = (y + r * .293 + hy + hr * .293) / 2, R = Math.min(1.7, Math.max(.8, (hx - x) * .2)); return [[X, Y], [2 * x + w - X, Y], [X, 2 * y + h - Y], [2 * x + w - X, 2 * y + h - Y]].map(([a, b]) => dot(a, b, R, '#7d838f', R * .55)).join(''); };
// a splash of paint, s its half width; a brush, s its length, the hairs at (0,0)
export const splash = (x, y, s, fill = C.hot, w = 1.8, turn = 0) => at(x, y, s, path('M-.1 -.62C.02 -.98 .3 -.96 .3 -.62C.34 -.44 .62 -.74 .8 -.54C.96 -.32 .6 -.2 .6 -.02C.62 .18 1.02 .16 .98 .42C.92 .66 .56 .4 .4 .5C.24 .62 .36 .96 .12 .98C-.12 .98 -.06 .62 -.22 .54C-.4 .46 -.62 .78 -.82 .6C-.98 .4 -.6 .24 -.62 .04C-.64 -.14 -1 -.1 -.98 -.34C-.92 -.6 -.6 -.38 -.42 -.44C-.26 -.48 -.18 -.44 -.1 -.62Z', fill, w / s), turn);
export const brush = (x, y, s, turn, w = 1.8) => at(x, y, s, path('M-.13 -.36H.13L.09 -.94Q0 -1.04 -.09 -.94Z', '#c9793a', w / s) + path('M-.17 -.4H.17V-.24H-.17Z', '#8d939e', w / s) + path('M-.17 -.24H.17C.2 -.1 .1 -.04 .06 .06Q0 0 -.05 .04C-.1 -.04 -.2 -.1 -.17 -.24Z', C.hot, w / s), turn);
export const HEAD = 'M0 -.7C.12 -.7 .22 -.69 .32 -.66L.6 -1.05Q.72 -1.17 .8 -1.02L.94 -.42C1.03 -.22 1.07 0 1.07 .2C1.07 .62 .66 .82 0 .82S-1.07 .62 -1.07 .2C-1.07 0 -1.03 -.22 -.94 -.42L-.8 -1.02Q-.72 -1.17 -.6 -1.05L-.32 -.66C-.22 -.69 -.12 -.7 0 -.7Z';
export const PATCH = 'M.18 -.69L.32 -.66L.6 -1.05Q.72 -1.17 .8 -1.02L.94 -.42C1 -.28 1.04 -.14 1.06 0C.86 .2 .44 .16 .26 -.12C.14 -.32 .12 -.52 .18 -.69Z', EAR = 'M.5 -.68L.68 -.9L.79 -.52C.7 -.6 .6 -.65 .5 -.68Z';
export function bow(x, y, s, { turn = 0, fill = C.hot, w = 2 } = {}) { // s: half as wide as it is
    const lobe = 'M.08 0C.3 -.5 .72 -.74 .9 -.62C1.04 -.5 1.04 .5 .9 .62C.72 .74 .3 .5 .08 0Z', k = w / s;
    return at(x, y, s, path(lobe, fill, k) + `<g transform="scale(-1 1)">${path(lobe, fill, k)}</g>` + box(-.25, -.29, .5, .58, .22, fill, k), turn);
}
export const bell = (x, y, r, w = 1.8) => dot(x, y, r, C.gold, w) + line(`M${x - r * .92} ${y - r * .05}H${x + r * .92}`, w * .8) + dot(x, y + r * .42, r * .2, C.ink) + line(`M${x} ${y + r * .42}V${y + r * .9}`, w * .8);
// the kitten's face, s high from the middle to the tip of an ear. mood: awake, asleep, happy
export function kitty(x, y, s, { mood = 'awake', w = 2, mouth = true } = {}) {
    const k = w / s, two = (d) => d + `<g transform="scale(-1 1)">${d}</g>`, big = s > 12;
    if (BOW) return mochi(x, y, s, { mood, w, mouth });
    const eye = mood === 'awake' ? `<circle cx=".42" cy=".16" r=".125" fill="${C.ink}"/>` : line(mood === 'happy' ? 'M.28 .22Q.42 .02 .56 .22' : 'M.28 .12Q.42 .3 .56 .12', Math.max(k * .8, .075));
    return at(x, y, s, path(HEAD, C.white, 0) + `<path d="${PATCH}" fill="${C.fur}"/><g transform="scale(-1 1)"><path d="${EAR}" fill="${C.pink}"/></g><path d="${EAR}" fill="#d9803c"/>` + path(HEAD, 'none', k) + two('<ellipse cx=".7" cy=".42" rx=".15" ry=".095" fill="#ffb3cf"/>') + two(eye) + (big && mood === 'awake' ? `<circle cx=".46" cy=".11" r=".042" fill="#fff"/><circle cx="-.38" cy=".11" r=".042" fill="#fff"/>` : '') + `<path d="M-.085 .3H.085L0 .39Z" fill="${C.hot}" stroke="${C.hot}" stroke-width=".05" stroke-linejoin="round"/>` + (mouth && s > 9 ? line('M-.17 .47Q-.085 .59 0 .46Q.085 .59 .17 .47', Math.max(k * .6, .05)) : ''));
}
export const heart = (x, y, s, fill = C.hot, w = 1.6) => at(x, y, s, path('M0 .82C-.7 .34 -1 -.02 -.96 -.4C-.9 -.86 -.3 -.94 0 -.44C.3 -.94 .9 -.86 .96 -.4C1 -.02 .7 .34 0 .82Z', fill, w / s));
// a paw that reaches along +y from (0,0), r its half width: the arm, the round end, the pads
export const paw = (r, long, w = 2, pads = true) => path(`M${-r * .8} 0V${long - r}C${-r * 1.15} ${long - r * .2} ${-r * .8} ${long + r * .72} 0 ${long + r * .72}S${r * 1.15} ${long - r * .2} ${r * .8} ${long - r}V0`, DIPPED, w) + (pads ? `<ellipse cx="0" cy="${long - r * .2}" rx="${r * .4}" ry="${r * .3}" fill="${PAINT ? '#ffd0f6' : C.hot}"/>` + [-.52, 0, .52].map((t) => `<ellipse cx="${t * r}" cy="${long + r * (.32 - Math.abs(t) * .32)}" rx="${r * .17}" ry="${r * .2}" fill="${PAINT ? '#ffd0f6' : C.hot}"/>`).join('') : '');
export const fish = (s, fill, w = 1.8) => path('M0 1C.52 .74 .6 .1 .34 -.36C.26 -.52 .16 -.64 .1 -.7C.3 -.8 .5 -.96 .52 -1.12C.3 -1.2 -.3 -1.2 -.52 -1.12C-.5 -.96 -.3 -.8 -.1 -.7C-.16 -.64 -.26 -.52 -.34 -.36C-.6 .1 -.52 .74 0 1Z', fill, w / s) + '<circle cx=".17" cy=".5" r=".1" fill="#2b0f1d"/>' + line('M-.4 .3Q-.1 .16 .06 -.1', w / s * .7);

function mochi(x, y, s, { mood, w, mouth }) {
    const k = w / s, big = s > 12, two = (d) => d + `<g transform="scale(-1 1)">${d}</g>`, thin = Math.max(k * .8, .075);
    const open = `<ellipse cx=".43" cy=".14" rx=".115" ry=".155" fill="${C.ink}"/>` + (big ? '<circle cx=".47" cy=".07" r=".042" fill="#fff"/>' : ''), smile = line('M.29 .22Q.43 .02 .57 .22', thin), shut = line('M.29 .12Q.43 .3 .57 .12', thin);
    const eyes = mood === 'wink' ? `<g transform="translate(-.86 0)">${open}</g>` + smile : mood === 'awake' ? open + `<g transform="translate(-.86 0)">${open}</g>` : two(mood === 'happy' ? smile : shut);
    const whisker = big ? two(line('M.84 .3L1.13 .25M.82 .47L1.1 .53', Math.max(k * .55, .045))) : '';
    return at(x, y, s, path(HEAD, C.white, 0) + `<path d="${PATCH}" fill="${C.fur}"/><g transform="scale(-1 1)"><path d="${EAR}" fill="${C.pink}"/></g><path d="${EAR}" fill="#d9803c"/>` + path(HEAD, 'none', k) + two('<ellipse cx=".7" cy=".42" rx=".15" ry=".095" fill="#ffb3cf"/>') + whisker + eyes
        + `<path d="M-.085 .3H.085L0 .39Z" fill="${C.hot}" stroke="${C.hot}" stroke-width=".05" stroke-linejoin="round"/>` + (mouth && s > 9 ? line('M-.17 .47Q-.085 .59 0 .46Q.085 .59 .17 .47', Math.max(k * .6, .05)) : ''))
        + ribbon(x - s * .54, y - s * .6, s * .56, w);
}
// the bow with the golden bell in its middle
export const ribbon = (x, y, s, w = 1.8) => { const lobe = path('M.1 0C.2 -.42 .5 -.66 .76 -.62C1.02 -.56 1.08 -.26 1.08 0S1.02 .56 .76 .62C.5 .66 .2 .42 .1 0Z', C.hot, w * .8 / s); return at(x, y, s, lobe + `<g transform="scale(-1 1)">${lobe}</g>`, -20) + (s > 7 ? bell(x, y, s * .36, w * .75) : dot(x, y, s * .36, C.gold, w * .7)); };
