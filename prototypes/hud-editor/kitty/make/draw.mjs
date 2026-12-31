// Draws every picture of the Kitty theme, flat: node make/draw.mjs [names...]   (LOOK=paint draws the second look, into art-paint/ and set-paint/)   (about ten seconds for all)
// art/<name>.png has 4 pixels for each of the game's, art/small/<name>.png 2; set/ has the shipped files that are not in art/small as they are.
import { C, at, path, box, dot, line, frame, HEAD, PATCH, EAR, bell, kitty, heart, paw, fish, PAINT, BOW, ribbon, DIPPED, TAIL, METAL, splash, brush } from './shapes.mjs';
import { ICON, sign, letters } from './signs.mjs';
import { Resvg } from '@resvg/resvg-js'; import fs from 'node:fs'; import path_ from 'node:path';
const HERE = path_.join(import.meta.dirname, '..'), [ART, OUT] = PAINT ? ['art-paint', 'set-paint'] : BOW ? ['art-bow', 'set-bow'] : ['art', 'set'], ONLY = process.argv.slice(2), wanted = (n) => !ONLY.length || ONLY.some((p) => new RegExp(`^(${p})$`).test(n));
const DIM = '<filter id="dim" color-interpolation-filters="sRGB" x="-20%" y="-20%" width="140%" height="140%"><feColorMatrix values=".40 .24 .05 0 0  .10 .44 .06 0 0  .13 .26 .24 0 0  0 0 0 1 0"/></filter><filter id="night" color-interpolation-filters="sRGB" x="-20%" y="-20%" width="140%" height="140%"><feColorMatrix values=".38 .08 .04 0 .02  .04 .30 .04 0 0  .06 .08 .32 0 .02  0 0 0 1 0"/></filter>';
const shot = (inside, w, h, k) => new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * k}" height="${h * k}"><defs>${DIM}</defs>${inside}</svg>`, { font: { loadSystemFonts: false } }).render().asPng();
const dim = (inside) => `<g filter="url(#dim)">${inside}</g>`, night = (inside) => `<g filter="url(#night)">${inside}</g>`;
let n = 0; const cut = (shape, inside) => { const id = `c${n++}`; return `<clipPath id="${id}">${shape}</clipPath><g clip-path="url(#${id})">${inside}</g>`; };

// ---------- the buttons: a supply is the kitten's head (two ears), a button of the left row is pink with a heart ----------
const SUPPLIES = ['repair', 'armour', 'damage', 'speed', 'mine', 'gold'], LEFT = ['nuclear', 'grenade', 'turret', 'hull', 'emoji', 'flag', 'ball'];
const SOFT = { repair: '#e6f9c4', armour: '#fbeed2', damage: '#ffd9d6', speed: '#fff6b8', mine: '#cdf5d8', gold: '#ffeabf' }, HOLE = [8.3, 8.3, 27.4, 27.4, 5], hole = (fill) => box(...HOLE, fill, 0);
const ears = (l, t, r, w = 2) => [1, -1].map((s) => `<g transform="translate(22 0) scale(${s} 1)">${path(`M${r - 13} ${t + 4}C${r - 9} ${t - 1} ${r - 5} ${t - 3.400} ${r - 2.400} ${t - 3}C${r} ${t - 2.400} ${r + .6} ${t + 3} ${r} ${t + 9}Z`, s > 0 ? C.fur : C.white, w)}<path d="M${r - 8} ${t + 1.800}C${r - 5.500} ${t - .4} ${r - 3.800} ${t - 1.200} ${r - 3} ${t - .9}C${r - 1.900} ${t - .4} ${r - 1.700} ${t + 2} ${r - 1.900} ${t + 4.500}Z" fill="${s > 0 ? '#d9803c' : C.pink}"/></g>`).join('');
const EARS = ears(0, 4.2, 19.2), shell = (supply) => supply ? frame([2.4, 4.4, 39.2, 37.2, 10], HOLE, C.white) : frame([2.4, 4, 39.2, 37.6, 9], HOLE, C.pink) + heart(22, 5.4, 4, C.white, 1.6);
const RIBBON = cut(`<rect x="8.3" y="8.3" width="27.4" height="27.4" rx="5"/>`, [45, -45].map((a) => `<g transform="rotate(${a} 22 22)">${box(-4, 17.6, 52, 8.8, 0, C.pink, 1.6)}</g>`).join(''));
const button = (name, state) => (SUPPLIES.includes(name) ? (state === 'rest' ? dim(EARS) : EARS) : '') + inside(name, state);
function inside(name, state) {
    const supply = SUPPLIES.includes(name), strong = supply ? ICON[name][0] : name === 'nuclear' ? '#ffcf1a' : C.hot, calm = supply ? SOFT[name] : name === 'nuclear' ? '#fff3bf' : '#ff7fb0', s = (more) => sign(name, 22, 22, 20, more);
    if (state === 'ready') return hole(calm) + s() + shell(supply);
    if (state === 'lit') return hole(strong) + s({ fill: '#ffffff' }) + shell(supply);
    if (state === 'rest') return dim(hole(calm) + s() + shell(supply));
    return dim(hole(calm)) + RIBBON + s() + shell(supply);
}

// ---------- the overdrive: a round pink plate, the track of the game's ring, the picture ----------
const rays = (a, b) => dot(44, 44, 33.4, a) + Array.from({ length: 10 }, (_, i) => { const [p, q] = [i * 36 - 8, i * 36 + 8].map((t) => [44 + 33.4 * Math.sin(t * Math.PI / 180), 44 - 33.4 * Math.cos(t * Math.PI / 180)]); return `<path d="M44 44L${p}L${q}Z" fill="${b}"/>`; }).join('');
const STRANDS = 'M-.86 -.3C-.4 -.62 .3 -.66 .82 -.4M-.98 .12C-.4 -.26 .4 -.3 .98 0M-.88 .5C-.4 .16 .3 .06 .92 .38M-.2 .96C-.3 .62 -.1 .34 .2 .2M.3 .94C.24 .72 .36 .5 .6 .32';
const wool = (x, y, r, w = 2, fill = C.hot) => dot(x, y, r, fill, w) + at(x, y, r, line(STRANDS, w * .62 / r, '#a81f58'));
const DRIVES = {
    kitty: (full) => kitty(44, 46.4, 23.6, { mood: full ? 'happy' : 'asleep', w: 2.2 }),
    paw: (full) => at(44, 44, 1, path('M0 26C-9 26 -20 22 -20 12C-20 6 -17 3 -18 -4C-20 -14 -13 -16 -9.500 -13C-11 -23 -3.500 -26 0 -19C3.500 -26 11 -23 9.500 -13C13 -16 20 -14 18 -4C17 3 20 6 20 12C20 22 9 26 0 26Z', C.white, 2.2) + `<g fill="${full ? C.hot : C.pink}"><path d="M0 19C-7 20 -11.500 17 -10.500 12C-9.500 7 -5 3.500 0 3.500S9.500 7 10.500 12C11.500 17 7 20 0 19Z"/><ellipse cx="-12.500" cy="-3.500" rx="3.200" ry="4.400" transform="rotate(-18 -12.500 -3.500)"/><ellipse cx="12.500" cy="-3.500" rx="3.200" ry="4.400" transform="rotate(18 12.500 -3.500)"/><ellipse cx="-4.900" cy="-10.500" rx="3.300" ry="4.700" transform="rotate(-5 -4.900 -10.500)"/><ellipse cx="4.900" cy="-10.500" rx="3.300" ry="4.700" transform="rotate(5 4.900 -10.500)"/></g>`),
    bell: () => box(18, 24.500, 52, 9, 4.500, C.hot, 2.2) + `<circle cx="44" cy="33" r="4.500" fill="none" stroke="${C.ink}" stroke-width="2.200"/>` + bell(44, 51, 17.5, 2.4),
    can: (full) => (full ? splash(44, 38, 31, C.hot, 2.2) : '') + path('M27 36V62C27 70 61 70 61 62V36Z', METAL, 2.4) + line('M27 46C27 53 61 53 61 46M27 55C27 62 61 62 61 55', 1.8) + '<ellipse cx="44" cy="36" rx="17" ry="6" fill="#8d939e" stroke="#2b0f1d" stroke-width="2.400"/>' + `<ellipse cx="44" cy="37" rx="13.500" ry="3.900" fill="${C.hot}"/>` + path('M31 38C31 41 32 49 34.500 49S37 42 38 41.500S40.500 57 43.500 57S46 43 48 42Z', C.hot, 1.8) + brush(52, 38, 30, 28, 2.2),
    fish: () => at(44, 44, 25, fish(25, '#ffb347', 2.4), -62),
    yarn: (full) => kitty(44, 40, 19.5, { mood: full ? 'awake' : 'asleep', w: 2.2 }) + wool(44, 61, 14.5, 2.2) + [-1, 1].map((s) => dot(44 + s * 13, 53, 4.6, C.white, 2)).join(''),
};
const drive = (kind, full) => { const it = DRIVES[kind](full), clip = '<circle cx="44" cy="44" r="33.4"/>'; return dot(44, 44, 42.4, C.pink, 2.4) + dot(44, 44, 38.6, C.glass, 1.6) + (full ? cut(clip, rays('#fff3b0', '#ffe066') + it) : night(cut(clip, dot(44, 44, 33.4, C.pale) + it))) + `<circle cx="44" cy="44" r="33.6" fill="none" stroke="${C.ink}" stroke-width="1.6"/>`; };

// ---------- the frames ----------
const plate = (x, y, w, h, r, solid = .92) => box(x, y, w, h, r, C.glass, 0, `fill-opacity="${solid}"`);
// the dark round the two bars: the game's bars have round ends, so without it the map shows beside them
const GUMS = `<path fill="${C.ink}" fill-rule="evenodd" d="M46 16.500H350V36.500H46Z${[18, 27].map((y) => `M51 ${y + 1.200}H345a2.800 2.800 0 0 1 0 5.600H51a2.800 2.800 0 0 1 0 -5.600Z`).join('')}"/>`;
const jaw = () => {
    const slot = [47, 18, 302, 17, 3];
    return line('M362 30C382 36 394 26 388 14C384 6.500 373 9 376.500 17', 9.4) + line('M362 30C382 36 394 26 388 14C384 6.500 373 9 376.500 17', 5.4, TAIL) // the tail
        + [64, 82, 330, 348].map((x) => path(`M${x - 6.500} 38V45A6.500 5 0 0 0 ${x + 6.500} 45V38Z`, DIPPED, 2)).join('') + GUMS + frame([18, 9.4, 354, 34.4, 16], slot, C.white, 2.2, 1.8, false) + kitty(23.4, 27, 20.4, { w: 2.1 });
};
function radar(own) {
    const ear = (s) => `<g transform="translate(75 75) scale(${s} 1)">${path('M32 -64L62 -73Q70 -74 71 -66L69 -34Z', s > 0 ? C.fur : C.white, 2.2)}<path d="M53 -64L64 -67.500L65.500 -50C62.500 -56 58.500 -60.500 53 -64Z" fill="${s > 0 ? '#d9803c' : C.pink}"/></g>`, hand = (s) => dot(75 + s * 60.500, 135.500, 11.4, C.white, 2.2) + `<ellipse cx="${75 + s * 60.500}" cy="138.600" rx="4.600" ry="3.600" fill="${C.hot}"/>` + [[-5.600, -1.600], [0, -5], [5.600, -1.600]].map(([x, y]) => dot(75 + s * 60.500 + x, 135.500 + y, 1.9, C.hot)).join('');
    return ear(1) + ear(-1) + dot(75, 75, 70.4, '#2b1020', 0, 'fill-opacity=".72"') + `<g fill="none" stroke="#ffc4da" stroke-opacity=".34" stroke-width="1.2"><circle cx="75" cy="75" r="50"/><circle cx="75" cy="75" r="25"/><path d="M75 5V145M5 75H145"/></g><circle cx="75" cy="75" r="72.200" fill="none" stroke="${C.ink}" stroke-width="5.4"/><circle cx="75" cy="75" r="72.200" fill="none" stroke="${C.pink}" stroke-width="2.6"/>` + hand(1) + hand(-1) + (own ? at(67, 64, 1, me()) : '');
}
const me = () => path('M8 1.600L14.600 17C15 18.200 13.800 18.900 12.800 18.200L8 14.800L3.200 18.200C2.200 18.900 1 18.200 1.400 17Z', C.white, 1.6);
const key = (w) => box(1.2, 4.2, w - 2.4, 18.6, 6, C.pink, 1.8) + [1, -1].map((s) => `<g transform="translate(${w / 2} 0) scale(${s} 1)">${path(`M${w / 2 - 10} 6C${w / 2 - 7} 3 ${w / 2 - 4.600} 1 ${w / 2 - 3} 1.200C${w / 2 - 1.400} 1.500 ${w / 2 - 1.100} 6 ${w / 2 - 1.200} 10`, C.white, 1.8)}</g>`).join('') + box(1.2, 4.2, w - 2.4, 16, 6, C.white, 1.8);
const score = (w, bare) => (bare ? '' : plate(4, 4, w - 8, 16, 2)) + frame([1, .9, w - 2, 22.2, 7], [4.5, 4.5, w - 9, 15, 3], C.white, 1.8, 1.4);
const clock = () => {
    const EARS_ = [1, -1].map((s) => `<g transform="translate(118 0) scale(${s} 1)">${path('M24 11L36 1.600Q40 -.4 41.600 3.400L46.200 21Z', s > 0 ? C.fur : C.white, 2.1)}<path d="M33.500 8L38.200 4.400L41 12Z" fill="${s > 0 ? '#d9803c' : C.pink}"/></g>`).join('');
    return EARS_ + plate(79, 14, 78, 29.500, 5, .95) + frame([71.2, 8.4, 93.6, 41.4, 13], [79.5, 14.5, 77, 28.5, 5], C.white, 2.2, 1.7) + box(98, 46.6, 40, 6.6, 3.3, C.hot, 1.8) + bell(118, 54.6, 6.4, 1.8);
};
const rank = () => { const EARS_ = [1, -1].map((s) => `<g transform="translate(48 0) scale(${s} 1)">${path('M19 10L35 1.600Q39.500 -.2 41 3.600L43.600 21Z', s > 0 ? C.fur : C.white, 2.1)}<path d="M30.500 6.800L37.400 4.200L39.600 9Z" fill="${s > 0 ? '#d9803c' : C.pink}"/></g>`).join(''); return EARS_ + box(11, 10, 74, 60, 6, C.pale, 0) + frame([3.4, 6, 89.2, 69.6, 13], [11.4, 10.4, 73.2, 59.6, 6], C.white, 2.2, 1.7) + bell(48, 75.6, 6.2, 1.8); };
const xp = () => plate(4, 4.8, 202, 6.4, 1.5, 1) + frame([1, 1.6, 207, 12.8, 6], [4.3, 5.1, 201.4, 5.8, 2], C.white, 1.7, 1.3) + dot(213.4, 8, 6.7, C.white, 1.7) + `<g fill="${C.hot}"><ellipse cx="212" cy="8" rx="2" ry="2.700"/><circle cx="216" cy="4.900" r="1.150"/><circle cx="217.400" cy="8" r="1.150"/><circle cx="216" cy="11.100" r="1.150"/></g>`;
const topButton = () => box(1.4, 3.4, 89.2, 26.4, 9, C.deep, 2) + box(3.4, 5.4, 85.2, 22.4, 7, 'none', 0, 'stroke="#ff9cc2" stroke-width="1.6"') + (BOW ? kitty(10.4, 18, 7.2, { w: 1.3, mouth: false }) : kitty(8.8, 17.4, 6.1, { w: 1.3, mouth: false })) + heart(82.4, 16.8, 4.4, C.white, 1.5);
const news = () => plate(18, 7, 424, 32, 9, .93) + box(18.4, 6.8, 423.2, 32.4, 10, 'none', 5) + box(18.4, 6.8, 423.2, 32.4, 10, 'none', 0, `stroke="${C.pink}" stroke-width="2.6"`) + kitty(18.8, 25.4, 15.8, { w: 2 }) + kitty(441.2, 25.4, 15.8, { w: 2, mood: BOW ? 'wink' : 'happy' });
const fund = () => plate(8.6, 7, 118.800, 22.500, 4, .95) + frame([1.4, 1.8, 133.2, 32.6, 10], [9, 7.5, 118, 21.5, 5], C.white, 2, 1.6);
const strand = (x, y) => line(`M${x} ${y}C${x - 14} ${y + 2.400} ${x - 22} ${y - 4.600} ${x - 38} ${y - 1.200}`, 3.6) + line(`M${x} ${y}C${x - 14} ${y + 2.400} ${x - 22} ${y - 4.600} ${x - 38} ${y - 1.200}`, 1.7, C.hot);
// LOOK=bow: on the short box the kitten looks over the edge with both paws on it, on the wide one it sleeps, lying beside its ball of wool
const peeks = (w) => { const x = w * .52; return strand(w - 52, 18.6) + wool(w - 46, 11.4, 9.6, 1.9) + kitty(x, 13.6, 11.4, { mood: 'asleep', w: 1.8 }) + [-1, 1].map((s) => path(`M${x + s * 11 - 4.4} 20.6C${x + s * 11 - 4.4} 14.6 ${x + s * 11 + 4.4} 14.6 ${x + s * 11 + 4.4} 20.6C${x + s * 11 + 4.4} 24.6 ${x + s * 11 - 4.4} 24.6 ${x + s * 11 - 4.4} 20.6Z`, C.white, 1.7)).join(''); };
const sleeps = (w) => { const x = w - 176; return line(`M${x + 66} 17.6C${x + 80} 19.400 ${x + 86} 14 ${x + 81} 8.600`, 7.6) + line(`M${x + 66} 17.6C${x + 80} 19.400 ${x + 86} 14 ${x + 81} 8.600`, 4, TAIL) + path(`M${x} 20C${x} 8 ${x + 16} 3 ${x + 38} 3S${x + 72} 9 ${x + 72} 20Z`, C.white, 0) + `<path d="M${x + 40} 3C${x + 56} 3 ${x + 67} 8 ${x + 70} 14.400C${x + 60} 16 ${x + 45} 12 ${x + 40} 3Z" fill="#f6a562"/>` + path(`M${x} 20C${x} 8 ${x + 16} 3 ${x + 38} 3S${x + 72} 9 ${x + 72} 20Z`, 'none', 2) + [20, 58].map((d) => `<ellipse cx="${x + d}" cy="18.4" rx="7.4" ry="3.7" fill="${C.white}" stroke="${C.ink}" stroke-width="1.8"/>`).join('') + kitty(x - 2, 13.2, 11.2, { mood: 'asleep', w: 1.8 }) + strand(w - 48, 19) + wool(w - 42, 11.4, 9.6, 1.9); };
function chat(w) { // the kitten sleeps on the box, a ball of wool beside it
    return plate(18, 20, w - 36, 53, 6, .93) + frame([8, 11.4, w - 16, 71, 15], [19, 21, w - 38, 51, 7], C.pink, 2.2, 1.8)
        + (BOW ? (w < 700 ? peeks(w) : sleeps(w)) : at(w - 236, 0, 1, line('M116 16.500C132 19 141 14 137 6', 8.4) + line('M116 16.500C132 19 141 14 137 6', 4.4, TAIL) + path('M48 20C48 9 62 2.400 84 2.400S122 8 122 20Z', C.white, 0) + '<path d="M88 2.600C104 2.600 116 7 120 14C110 16 94 12 88 2.600Z" fill="#f6a562"/>' + path('M48 20C48 9 62 2.400 84 2.400S122 8 122 20Z', 'none', 2.1) + [66, 106].map((x) => `<ellipse cx="${x}" cy="18" rx="7.500" ry="3.700" fill="${C.white}" stroke="${C.ink}" stroke-width="1.9"/>`).join('') + kitty(46, 13, 10.8, { mood: 'asleep', w: 1.8 })))
        + (BOW ? '' : PAINT ? line(`M${w - 84} 17.500C${w - 76} 14 ${w - 68} 18.500 ${w - 56} 15.500`, 7.4) + line(`M${w - 84} 17.500C${w - 76} 14 ${w - 68} 18.500 ${w - 56} 15.500`, 4, C.hot) + brush(w - 54, 16, 34, 72, 1.8) : line(`M${w - 52} 18.600C${w - 66} 21 ${w - 74} 14 ${w - 90} 17.400`, 3.4) + line(`M${w - 52} 18.600C${w - 66} 21 ${w - 74} 14 ${w - 90} 17.400`, 1.5, C.hot) + wool(w - 46, 11.4, 9.6, 1.9))
        + box(w / 2 - 26, 73.600, 52, 7.200, 3.600, C.hot, 1.900) + bell(w / 2, 82.600, 7, 2);
}

// ---------- the lock marks: the middle stays open ----------
const turn = (all, each) => Array.from({ length: all }, (_, i) => `<g transform="rotate(${i * 360 / all} 54 54)">${each(i)}</g>`).join('');
const LOCK = {
    striker: () => turn(4, () => `<g transform="rotate(45 54 54) translate(54 1.500)">${paw(9.6, 18.4, 2.1)}${box(-10, -2.4, 20, 6.8, 3, C.hot, 2)}</g>`),
    gauss: () => turn(6, (i) => at(54, 14.9, 11.8, fish(11.8, i % 2 ? '#ffb347' : C.pink, 2))) + turn(6, () => `<g transform="rotate(30 54 54)">${heart(54, 9.4, 5.2, C.hot, 1.8)}</g>`),
    terminator: () => {
        const p = (r, a) => `${(54 + r * Math.sin(a * Math.PI / 180)).toFixed(2)} ${(54 - r * Math.cos(a * Math.PI / 180)).toFixed(2)}`, half = `M${p(51, -74)}A51 51 0 0 1 ${p(51, 74)}L${p(37, 70)}A37 37 0 0 0 ${p(37, -70)}Z`;
        const teeth = [-50, -25, 0, 25, 50].map((a) => { const big = Math.abs(a) === 25; return path(`M${p(38.5, a - 8.500)}L${p(big ? 27 : 31, a)}L${p(38.5, a + 8.500)}Z`, C.white, 1.8); }).join('');
        const EARS_ = [1, -1].map((s) => `<g transform="translate(54 0) scale(${s} 1)">${path('M18 10L38 1.800Q42.500 .6 44 4.600L47 32Z', s > 0 ? C.fur : C.white, 2.1)}<path d="M32 9.500L40 6.200L42.400 18C39.500 14 36 11.500 32 9.500Z" fill="${s > 0 ? '#d9803c' : C.pink}"/></g>`).join(''), lip = path(half, C.white, 2.1) + path(`M${p(43, -69)}A43 43 0 0 1 ${p(43, 69)}L${p(37, 70)}A37 37 0 0 0 ${p(37, -70)}Z`, C.pink, 1.8) + teeth;
        return EARS_ + lip + `<g transform="rotate(180 54 54)">${lip}</g>`;
    },
};
const RED = '#e01b14', alert = () => at(36, 36.800, 30, path(HEAD, C.white, 0) + `<path d="${PATCH}" fill="${C.fur}"/><path d="${EAR}" fill="#d9803c"/><g transform="scale(-1 1)"><path d="${EAR}" fill="${C.pink}"/></g>` + path(HEAD, 'none', 2.2 / 30)) + (BOW ? ribbon(17.4, 17, 12.5, 2.2) : '') + dot(36, 36.600, 20.400, RED, 3.200);
const stud = (over) => over ? [1, -1].map((s) => `<g transform="translate(16 0) scale(${s} 1)">${path('M4.600 3.600C7.500 1.500 10 .9 11.600 1.400C13.600 2.200 14 6.500 12.200 10.500C10.200 7.200 7.600 4.900 4.600 3.600Z', C.white, 1.5)}</g>`).join('') : `<circle cx="16" cy="16" r="13.700" fill="none" stroke="${C.ink}" stroke-width="4.400"/><circle cx="16" cy="16" r="13.700" fill="none" stroke="${C.pink}" stroke-width="2"/>`;
const point = (letter, colour) => dot(12, 12, 10.8, C.glass, 0) + `<circle cx="12" cy="12" r="10.700" fill="none" stroke="${C.ink}" stroke-width="2.600"/><circle cx="12" cy="12" r="10.700" fill="none" stroke="#fff" stroke-width="1.200"/>` + (letter ? big(letter, colour) : '');
const big = (letter, colour) => { const t = letters(letter, 11.4, 1.9); return `<g transform="translate(${12 - t.wide / 2} 6.300)" stroke="${colour}">${t.inside}</g>`; };
const horn = () => path('M5.400 17C4 12 4 7.600 5.300 5.600C6.800 3.800 12 5.600 15.400 8.800C11 10 7.400 12.800 5.400 17Z', C.white, 1.5) + `<path d="M7 11.600C6.500 9.400 6.500 8 7 7.400C7.800 6.900 9.800 7.500 11.600 8.600C9.600 9.300 8.200 10.200 7 11.600Z" fill="${C.pink}"/>`;
const drips = () => { const X = (n) => n * 16; let d = 'M-20 -6V10'; for (let i = -1; i < 9; i++) { const l = [44, 26, 36, 20][((i % 4) + 4) % 4], x = X(i); d += `H${x + 2.400}V${l}A5.600 5.600 0 0 0 ${x + 13.600} ${l}V15Q${x + 13.600} 11 ${x + 16} 11`; } return path(`${d}H150V-6Z`, C.hot, 1.9) + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M${X(i) + 5.600} 13V${[38, 21, 30, 16][i % 4]}" stroke="#ff9cf0" stroke-width="1.800" stroke-linecap="round"/>`).join(''); };
const teeth = () => { if (PAINT) return drips(); let all = ''; for (let i = -1; i < 9; i++) all += at(8 + i * 16, 4, 1, paw(6.6, i % 2 ? 27 : 41, 1.8)); for (let i = -1; i < 9; i++) all += dot(8 + i * 16, 9.4, 8, C.pink, 1.9); return all + `<rect x="-2" y="-2" width="132" height="12" fill="${C.pink}"/>` + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => dot(8 + i * 16, 8.8, 2.2, C.white)).join(''); };
const rankPlate = () => at(90.5, 30.75, 1, xp()) + rank();

// ---------- the flat marks of the radar: a kitten's head, white for the game, which puts the side's colour on it ----------
const cat = (x, y, s, fill, eyes = true) => at(x, y, s, path(HEAD, fill, 1.5 / s) + (eyes ? `<ellipse cx=".46" cy=".1" rx=".15" ry=".22" fill="${C.ink}"/><ellipse cx="-.46" cy=".1" rx=".15" ry=".22" fill="${C.ink}"/>` : ''));
const chevron = (d) => `<path d="${d}" fill="none" stroke="${C.ink}" stroke-width="3.800" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
const crossed = `<g stroke="${C.ink}" stroke-width=".26" stroke-linecap="round"><path d="M-.66 -.12L-.28 .3M-.28 -.12L-.66 .3M.66 -.12L.28 .3M.28 -.12L.66 .3"/></g>`;

const ALL = { key: [24, 24, () => key(24)], 'key-wide': [68, 24, () => key(68)], 'drive-charge': [88, 88, () => drive('kitty', false)], 'drive-ready': [88, 88, () => drive('kitty', true)], radar: [150, 150, () => radar(false)], 'game-radar': [150, 150, () => radar(true)], me: [16, 20, me],
    'score-box': [62, 24, () => score(62)], 'score-bar': [99, 24, () => score(99)], 'score-teeth': [99, 24, () => score(99, true)], clock: [236, 64, clock], jaw: [396, 52, jaw], 'ship-rank': [95, 84, rank], 'ship-xp': [225, 16, xp], 'rank-plate': [312, 84, rankPlate], 'top-button': [92, 33, topButton], news: [460, 46, news],
    'chat-box': [656, 92, () => chat(656)], 'chat-box-wide': [804, 92, () => chat(804)], fund: [136, 36, fund], 'game-fund': [136, 36, fund], alert: [72, 72, alert], 'destroy-teeth': [128, 64, teeth], 'point-D-free': [24, 24, () => point('D', '#ffffff')],
    'game-mark': [15, 15, () => cat(7.5, 8, 5.7, '#fff')], 'game-mark-above': [15, 20, () => cat(7.5, 13.2, 5.4, '#fff') + chevron('M3.600 5L7.500 1.900L11.400 5')], 'game-mark-below': [15, 20, () => cat(7.5, 6.8, 5.4, '#fff') + chevron('M3.600 15L7.500 18.100L11.400 15')], 'game-mark-dead': [15, 15, () => cat(7.5, 8, 5.7, '#fff', false) + at(7.5, 8, 5.7, crossed)] };
for (const s of ['ready', 'rest', 'lit', 'block']) for (const b of [...SUPPLIES, ...LEFT]) ALL[`${b}-${s}`] = [44, 44, () => button(b, s)];
for (const k of ['paw', 'bell', 'fish', 'yarn', 'can']) for (const s of ['charge', 'ready']) ALL[`drive-${k}-${s}`] = [88, 88, () => drive(k, s === 'ready')];
for (const [s, c] of [['ally', '#33bbff'], ['enemy', '#ff6666']]) { ALL[`tank-${s}`] = [14, 15, () => cat(7, 8, 5.6, c)]; for (const l of 'ABCD') ALL[`point-${l}-${s}`] = [24, 24, () => point(l, c)]; }
for (const k of Object.keys(LOCK)) ALL[`lock-${k}`] = [108, 108, LOCK[k]];

// ---------- the shipped set ----------
const cells = (side, put) => put.map(([c, r, inside]) => cut(`<rect x="${c * side}" y="${r * side}" width="${side}" height="${side}"/>`, `<g transform="translate(${c * side} ${r * side})">${inside}</g>`)).join('');
const SET = { // name: wide, high, how many pixels for each, the drawing
    buttons: [440, 176, 2, () => cells(44, [...SUPPLIES, 'grenade', 'flag', 'ball'].flatMap((b, c) => ['ready', 'rest', c < 6 ? 'block' : 'rest', 'lit'].map((s, r) => [c, r, button(b, s)])).concat([[9, 0, sign('nuclear', 22, 22, 36, { line: 2.4 })], [9, 1, dim(sign('nuclear', 22, 22, 36, { line: 2.4 }))]]))],
    ground: [44, 44, 2, () => hole('#ff7fb0') + shell(false)], emoji: [26, 26, 4, () => sign('emoji', 13, 13, 21)], effect: [64, 32, 2, () => cells(32, [[0, 0, stud()], [1, 0, stud(true)]])], teeth: [128, 64, 1, teeth],
    points: [216, 24, 2, () => cells(24, [[0, 0, point()], ...[...'ABCDEFGH'].map((l, i) => [i + 1, 0, big(l, '#ffffff')])])], flag: [24, 24, 2, () => sign('flag', 12, 12, 20)], horn: [16, 18, 4, horn],
    ...Object.fromEntries(['lock-striker', 'lock-gauss', 'lock-terminator', 'alert', 'top-button', 'news', 'chat-box', 'chat-box-wide'].map((k) => [k, [ALL[k][0], ALL[k][1], 2, ALL[k][2]]])), rank: [95, 84, 2, rank], xp: [225, 16, 2, xp],
};
const save = (file, data) => { fs.mkdirSync(path_.dirname(file), { recursive: true }); fs.writeFileSync(file, data); };
for (const [name, [w, h, make]] of Object.entries(ALL)) if (wanted(name)) { const d = make(); save(path_.join(HERE, ART, `${name}.png`), shot(d, w, h, 4)); save(path_.join(HERE, ART, 'small', `${name}.png`), shot(d, w, h, 2)); }
for (const [name, [w, h, k, make]] of Object.entries(SET)) if (wanted(`set/${name}`)) save(path_.join(HERE, OUT, `${name}.png`), shot(make(), w, h, k));
