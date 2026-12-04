// Makes the looks behind the player's own row in the battle tab (build-plan 32c): every country flag of the free flag-icons set
// (MIT), drawn by the owner's rule (2026-12-03): never a centred flag; the stripes run the whole row and the flag's central symbol
// sits at the far right; and our own shapes and fun stamps. Writes extension/row_flags/ (the flag pictures the row uses, and the
// set's LICENSE) and extension/data/row_looks.json (the shapes and stamps inline, then the flags), and draws a check sheet of every
// look as the row will show it in scripts/row-looks/sheet/ (not committed). Run by hand, when the flag set or a look changes.
// Never commits.
//
//   node scripts/row-looks/make.mjs <flag-icons folder>
//
// The folder is the unzipped set (flag-icons-main), holding flags/4x3/ and country.json. Its one tool is @resvg/resvg-js (a dev
// dependency of the repo), which draws a flag to pixels. See README.md in this folder.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT_FLAGS = path.join(ROOT, 'extension', 'row_flags');
const OUT_JSON = path.join(ROOT, 'extension', 'data', 'row_looks.json');
const SHEET = path.join(ROOT, 'scripts', 'row-looks', 'sheet');
// In the file every extension address starts with this; the scripts put the extension's own address in its place.
const EXT = '{ext}';

const setDir = process.argv[2];
if (!setDir || !fs.existsSync(path.join(setDir, 'flags', '4x3')) || !fs.existsSync(path.join(setDir, 'country.json'))) {
    console.error('usage: node scripts/row-looks/make.mjs <flag-icons folder holding flags/4x3 and country.json>');
    process.exit(1);
}

// ---- the names ----

// The set's English names; Russian from Node's own country names, with the islands' short forms written out.
const countries = JSON.parse(fs.readFileSync(path.join(setDir, 'country.json'), 'utf8'));
const russian = new Intl.DisplayNames(['ru'], { type: 'region' });
// The codes that are not countries Node knows: their Russian names by hand.
const RU_BY_HAND = {
    'sh-ac': 'Остров Вознесения', asean: 'АСЕАН', 'es-pv': 'Страна Басков', 'es-ct': 'Каталония', cefta: 'ЦЕФТА',
    eac: 'Восточноафриканское сообщество', 'gb-eng': 'Англия', 'es-ga': 'Галисия', arab: 'Лига арабских государств',
    'gb-nir': 'Северная Ирландия', pc: 'Тихоокеанское сообщество', 'sh-hl': 'Остров Святой Елены', 'gb-sct': 'Шотландия',
    'sh-ta': 'Тристан-да-Кунья', 'gb-wls': 'Уэльс',
};
// Left out: the set's "unknown" placeholder, the flags the owner took out of the list, and (owner, 2026-12-03) the places whose
// flag is another's: France's (the French territories), the US's (the US Minor Outlying Islands), Australia's (Heard Island),
// the Netherlands' (Caribbean Netherlands), Norway's (Svalbard), the UK's (Saint Helena, Ascension and Tristan da Cunha) and
// BIOT's (Diego Garcia). The country itself stays.
const SKIP = new Set(['xx', 'il', 'eh', 'bl', 'cp', 'gf', 'gp', 'mf', 'pm', 're', 'wf', 'yt', 'um', 'hm', 'bq', 'sj', 'sh', 'dg']);
const ruName = (code) => {
    if (RU_BY_HAND[code]) return RU_BY_HAND[code];
    let name = null;
    try { name = russian.of(code.toUpperCase()); } catch { /* not a region code */ }
    if (!name || name.toUpperCase() === code.toUpperCase()) throw new Error(`no Russian name for ${code}: add it to RU_BY_HAND`);
    return name.replace(/\bо-ва\b/g, 'острова').replace(/\bо-в\b/g, 'остров');
};

// ---- the finder (32a's method, proven on 20 flags) ----

const W = 640, H = 480, STEP = 4;
// No flag has text, so the drawer loads no fonts (it would load all of the PC's, about 60 MB, each time).
const NO_FONTS = { loadSystemFonts: false };
const pixels = (svgText) => new Resvg(svgText, { fitTo: { mode: 'width', value: W }, background: 'rgba(0,0,0,0)', font: NO_FONTS }).render().pixels;
const columnSig = (px, x) => {
    const s = [];
    for (let y = STEP / 2; y < H; y += STEP) {
        const i = (y * W + x) * 4;
        s.push(((px[i] >> 4) << 8) | ((px[i + 1] >> 4) << 4) | (px[i + 2] >> 4));
    }
    return s;
};
const diff = (a, b) => a.reduce((n, v, i) => n + (v !== b[i] ? 1 : 0), 0);

// The owner's rules from his look at the check sheet (2026-12-03), for every flag:
// - a symbol that is not mirrored keeps a small gap of the flag's own field after it (GAP of the row's height), so a cross runs on
//   to the border and a central symbol is not stuck to the row's end;
// - a symbol on a one-colour field keeps the flag's own vertical centre;
// - the stripes come from the flag's plain right half (a canton on the left never leaks into them);
// - no cut between the stripes and a whole flag at the end: the side that matches the stripes faces them (the flag is mirrored
//   when that side is its right), and a plain one-colour edge is the stripes; an edge that is not one colour (a diagonal band, a
//   canton) gives the flag's own stripes, or else its main colour (Brunei yellow, Burundi green);
// - a symbol that touches the flag's top or bottom is never shrunk: it keeps the row's full height (Bosnia's triangle);
// - nothing is cut short: a band, an arm or a cross that runs out of the flag's side facing the stripes is drawn on, at its own
//   angle, until the whole of it (both its edges) has run out through the row's top or bottom (Brunei's bands, Burundi's arms,
//   the Union Jack's bar and arms in BIOT); a ray that widens as it goes runs on at its own angle too, until
//   it fills the row's height, and the ray's colour is the row from there on (North Macedonia, Seychelles). Drawn by hand (extend), never by showing the set's own drawing past its edge, which
//   leaves a seam;
// - a band thinner than THIN is no stripe: no hairline crosses the row;
// - a repeating pattern (waves, lines of writing) runs the whole row.
const GAP = 0.35;
// the thinnest real stripe kept, in parts of the flag's height (Uzbekistan's red lines are 2%)
const THIN = 0.015;
// Flags fixed by hand (grown from the owner's look at the sheet): stripes given outright, a symbol flush with the row's end, a
// pattern repeated (waves; mirror: turned like every other Union Jack flag, the canton at the row's right end, as Fiji), or a
// drawing added on its left (extend: left flag units and the drawing in the units of the flag as shown, x below 0; over: drawn
// over the flag's edge rather than under it, where the flag's own edge would leave a seam).
// The whole Union Jack (the UK), mirrored like the other Union Jack flags: its
// blue with its bar the whole row, and the arms at its (mirrored) left side run out through the row's top and bottom.
const UNION_JACK_STRIPES = [['#012169', 0, 33.33], ['#ffffff', 33.33, 40.21], ['#c8102e', 40.21, 60.21], ['#ffffff', 60.21, 66.67], ['#012169', 66.67, 100]];
const UNION_JACK_ARMS = {
    left: 84,
    svg: '<path fill="#fff" d="M0 0V62L-83.1 0ZM0 419V480H-82.2Z"/><path fill="#c8102e" d="M0 0V3L-4 0ZM0 440V480H-54.3Z"/>',
};
const OVERRIDES = {
    // the white cross's arm runs the whole row, red above and below
    'es-pv': { stripes: [['#d52b1e', 0, 43.35], ['#ffffff', 43.35, 56.65], ['#d52b1e', 56.65, 100]] },
    // the red cross's arm runs the whole row without the gold cross inside it (that stays in the flag at the end)
    gg: { stripes: [['#ffffff', 0, 36.67], ['#e8112d', 36.67, 63.33], ['#ffffff', 63.33, 100]] },
    // the yellow triangle touches the right border, top to bottom
    ba: { flush: true },
    // mirrored like Fiji (the canton at the row's right end), the waves the whole row: the flag's first two drawings (the white
    // and the waves), one wave apart, the flag cut at a wave's lowest point
    io: { waves: { take: 2, period: 123.8, from: 280, mirror: true } },
    // the diagonal band runs on until it has run out through the row's top (drawn in the mirrored flag's own units)
    cd: { extend: { left: 200, svg: '<path fill="#f7d618" d="M0 0V120L-200 0Z"/><path fill="#ce1021" d="M0 0V96L-160 0Z"/>' } },
    'es-ga': { extend: { left: 92, svg: '<path fill="#09c" d="M0 0V68.4L-91.4 0Z"/>' } },
    // the yellow arms run on until they have run out through the row's top and bottom
    jm: { extend: { left: 60, svg: '<path fill="#fc0" d="M0 0V44.7L-59.6 0ZM0 480V435.3L-59.6 480Z"/>' } },
    // the red arms run on the same way
    je: { extend: { left: 39, svg: '<path fill="#cf142b" d="M0 0V28.84L-38.3 0ZM0 480V451.2L-38.3 480Z"/>' } },
    // the red top and the waves run the whole row (one crest to the next of the hand-drawn waves, the flag cut at a crest), the
    // sun and the bird at the end
    ki: {
        waves: {
            tile: (art) => `<g transform="translate(81)scale(.9375)">${(art.match(/<path[^>]*d="M-16[^"]*"[^>]*\/>/g) ?? []).join('')}</g>`,
            period: 175.7,
            from: 60.4,
            // each copy shows the period from the cut on: the flag does not draw all of the period before it (a red gap)
            window: 60.4,
        },
    },
    // mirrored (the owner's call): the star at the row's right end, the orange and white rays run on until they have run out
    // through the row's top (drawn in the mirrored flag's own units)
    mh: {
        mirror: true,
        extend: { left: 368, svg: '<path fill="#fff" d="M0 83.7V179.2L-367.9 0H-135.2Z"/><path fill="#e2ae57" d="M0 0V87L-141.7 0Z"/>' },
    },
    // the white and red band runs on until it has run out through the row's bottom
    na: { extend: { left: 235, svg: '<path fill="#fff" d="M0 329.35V354.9L-193.5 480H-234.4Z"/><path fill="#c70000" d="M0 354.9V480H-193.5Z"/>' } },
    // the yellow band runs on until it has run out through the row's bottom (drawn over the flag's own edge, no seam)
    cg: { extend: { left: 40, over: true, svg: '<path fill="#00ca00" d="M20 0V420L-40 480H-500V0Z"/><path fill="#ff0" d="M20 420V480H-40Z"/>' } },
    // the sun's left ray runs on at its own angle until it fills the row's height; the yellow is the row from there
    mk: { stripes: [['#ffe600', 0, 100]], extend: { left: 1280, svg: '<path fill="#d20000" d="M0 0V192L-1280 0ZM0 480V288L-1280 480Z"/>' } },
    // the field outside the pennant is empty, which read as black: the dark blue of the pennant's border
    np: { stripes: [['#000063', 0, 100]] },
    gb: { stripes: UNION_JACK_STRIPES, extend: UNION_JACK_ARMS },
    // the owner's Byzantine picture: the cross's gold bar with its two thin lines runs the whole row, crimson above and below (the
    // colours read at the picture's left edge, where the row meets it)
    'empire-byzantine': { stripes: [['#861848', 0, 35.52], ['#f5c21b', 35.52, 37.5], ['#861848', 37.5, 39.48], ['#f5c21b', 39.48, 60.91], ['#861848', 60.91, 62.9], ['#f5c21b', 62.9, 65.08], ['#861848', 65.08, 100]] },
    // the owner's Napoleon picture, whole at the end and never mirrored: the blue is the row and the red is at its end, the eagle
    // looking as it should
    'empire-france': { whole: true, mirror: false },
    // the yellow and black band runs on until it has run out through the row's bottom
    // (drawn over the flag's own edge, so no seam shows where they meet)
    kn: {
        extend: {
            left: 235,
            over: true,
            svg: '<g transform="translate(75.1)scale(.9375)"><path fill="#35a100" d="M-60 0V338.35L-330.3 512H-1000V0Z"/>'
                + '<path fill="#ffe900" d="M-60 338.35V365.63L-286.4 512H-330.3Z"/><path fill="#000001" d="M-60 365.63V512H-286.4Z"/></g>',
        },
    },
    // the white arms run on until they have run out through the row's top and bottom
    'gb-sct': { extend: { left: 75, svg: '<path fill="#fff" d="M0 0V56L-74.7 0ZM0 424V480H-74.7Z"/>' } },
    // the red and white rays run on at their own angles until they leave through the row's top; the green is the row from there
    // (drawn in the mirrored flag's own units)
    sc: {
        stripes: [['#007a39', 0, 100]],
        extend: { left: 1280, svg: '<path fill="#d92223" d="M0 0V160L-320 0Z"/><path fill="#fff" d="M0 160V320L-1280 0H-320Z"/>' },
    },
    // the yellow band runs on until it has run out through the row's bottom
    sb: { extend: { left: 50, svg: '<path fill="#fc0" d="M0 455.1V480H-49.8Z"/>' } },
    // the yellow and black band runs on until it has run out through the row's bottom
    tz: {
        extend: {
            left: 211,
            over: true,
            svg: '<g transform="matrix(4 0 0 4 -40 0)"><path fill="#090" d="M14 0V82.17L-42.75 120H-200V0Z"/>'
                + '<path fill="#ff0" d="M14 82.17V91.16L-29.2 120H-42.75Z"/><path fill="#000001" d="M14 91.16V120H-29.2Z"/></g>',
        },
    },
    // the lines of writing along the stripes run the whole row (one of their 11 repeats), the emblem at the end
    ir: { waves: { tile: (art) => art, period: 75.6, from: 151.2 } },
    // the white and black bands run on up to the row's top
    bn: { extend: { left: 800, svg: '<path fill="#fff" d="M-800-216.7 0 33.3V146.7L-800-103.3Z"/><path fill="#000001" d="M-800-103.3 0 146.7V246.7L-800-3.3Z"/>' } },
    // the white arms run on until the whole arm has run out through the row's top and bottom (drawn over the flag's own edge,
    // so no seam shows where they meet)
    bi: {
        extend: {
            left: 157,
            over: true,
            svg: '<g transform="translate(84.9)scale(.9375)"><path fill="#18b637" d="M-60 118.15-257.9 0H-1000V512H-257.9L-60 393.85Z"/>'
                + '<path fill="#fff" d="M-60 22.75V118.15L-257.9 0H-98.1ZM-60 489.25V393.85L-257.9 512H-98.1Z"/>'
                + '<path fill="#cf0921" d="M-60 0V22.75L-98.1 0ZM-60 512V489.25L-98.1 512Z"/></g>',
        },
    },
};

// kind: 'stripes' (no symbol), 'split' (stripes plus the symbol cut out), 'badge' (stripes plus the whole flag at the right end),
// 'keep' (a plain vertical flag, kept whole). cut: the part of the flag drawn at the row's end, [x0, x1, y0, y1] in the flag's
// 640 x 480; zoom: drawn at 80% of the row's height (a one-colour field) instead of its full height.
function analyse(code, svgText) {
    const px = pixels(svgText);
    const cols = [];
    for (let x = 0; x < W; x++) cols.push(columnSig(px, x));
    const key = (x) => cols[x].join(',');
    // The field: the most common column of the flag's right half.
    const counts = new Map();
    for (let x = W / 2; x < W; x++) counts.set(key(x), (counts.get(key(x)) ?? 0) + 1);
    const fieldKey = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const field = fieldKey.split(',').map(Number);
    const isField = (x) => diff(cols[x], field) <= 2;
    // The outermost 2 columns are left out: some flags start half a pixel in, which leaves a faint edge column (Burkina Faso).
    const L = 2, R = W - 3;
    const odd = [];
    for (let x = L; x <= R; x++) if (!isField(x)) odd.push(x);
    // Vertical bands: most columns are one colour each, in two or more colours (France, Italy, Algeria).
    const uniform = cols.filter((c) => c.every((v) => v === c[0]));
    const vertical = uniform.length >= W * 0.6 && new Set(uniform.map((c) => c[0])).size >= 2;
    const o = OVERRIDES[code] ?? {};
    let kind;
    // whole: the flag shown whole at the right end, by hand
    if (o.whole) kind = 'badge';
    else if (odd.length === 0) kind = 'stripes';
    // A vertical flag with a symbol (Algeria) and a flag with no plain part (the UK) are shown whole at the right end.
    else if (vertical) kind = uniform.length === W ? 'keep' : 'badge';
    else if (odd[odd.length - 1] - odd[0] >= W * 0.97) kind = 'badge';
    else kind = 'split';

    // The column the stripes are read from: the middle of the longest run of field columns; for a whole flag at the end, the
    // flag's edge that faces the stripes.
    let fieldX = W - 1;
    let best = 0;
    for (let x = 0; x < W;) {
        if (!isField(x)) { x++; continue; }
        let end = x;
        while (end < W && isField(end)) end++;
        if (end - x > best) { best = end - x; fieldX = Math.floor((x + end) / 2); }
        x = end;
    }
    // The column the row picture's stripes are read from, pixel for pixel: the middle of the longest run of columns that are the
    // field exactly. A column only nearly the field can run through a canton's thin edge (French Southern Territories), which the
    // bands below leave out as too thin, but a column read pixel for pixel would carry across the whole row as a hairline.
    let sliceX = fieldX;
    best = 0;
    for (let x = 0; x < W;) {
        if (key(x) !== fieldKey) { x++; continue; }
        let end = x;
        while (end < W && key(end) === fieldKey) end++;
        if (end - x > best) { best = end - x; sliceX = Math.floor((x + end) / 2); }
        x = end;
    }
    // A whole flag at the end: the stripes are the edge colour that covers more of the flag (an even split keeps the hoist's, as
    // Algeria's green), and that edge faces the stripes, so there is no cut between them (Bahrain is mirrored, its red facing them).
    let mirror = false;
    let plain = null;
    if (kind === 'badge' && (vertical || !isField(L))) {
        const share = (edge) => cols.filter((c) => diff(c, cols[edge]) <= 2).length;
        mirror = o.mirror ?? share(R) > share(L) * 1.25;
        const edge = mirror ? R : L;
        const oneColour = cols[edge].filter((v) => v !== cols[edge][0]).length <= 2;
        // a one-colour edge gives one plain band, not its pixels: a shape's tip that touches the edge (American Samoa's triangle)
        // would otherwise run along the whole row as a hairline
        if (oneColour) {
            fieldX = edge;
            sliceX = null;
        }
        else if ((counts.get(fieldKey) ?? 0) < 32) {
            // no real stripes either: the edge's main colour, read at full colour
            const tally = new Map();
            for (let y = 0; y < H; y++) {
                const i = (y * W + edge) * 4;
                const c = '#' + [px[i], px[i + 1], px[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
                tally.set(c, (tally.get(c) ?? 0) + 1);
            }
            plain = [...tally.entries()].sort((a, b) => b[1] - a[1])[0][0];
        }
    }

    let cut = null;
    let zoom = false;
    if (kind === 'split') {
        const pad = o.flush ? 0 : 6;
        let x0 = Math.max(0, odd[0] - pad);
        let x1 = Math.min(W, odd[odd.length - 1] + 1 + pad);
        // A symbol on the hoist edge (a triangle, a canton) is mirrored, so it faces in from the row's right end.
        mirror = x0 <= 2;
        let y0 = 0, y1 = H;
        // On a one-colour field the symbol is zoomed to 80% of the row's height round the flag's own middle.
        // A symbol that touches the flag's top or bottom keeps the full height.
        if (field.every((v) => v === field[0])) {
            const rows = [];
            for (let x = x0; x < x1; x++) cols[x].forEach((v, i) => { if (v !== field[0]) rows.push(i * STEP); });
            if (rows.length && Math.min(...rows) > 0 && Math.max(...rows) + STEP < H) {
                const half = Math.min(H / 2, Math.max(H / 2 - Math.min(...rows), Math.max(...rows) + STEP - H / 2) + 6);
                y0 = H / 2 - half;
                y1 = H / 2 + half;
                zoom = true;
            }
        }
        // The gap after a symbol that is not mirrored, in the flag's units at the size it is drawn.
        if (!mirror && !o.flush) {
            const drawn = (zoom ? 0.8 : 1) / (y1 - y0); // row heights per flag unit
            x1 = Math.min(W, x1 + Math.round(GAP / drawn));
        }
        if (mirror) x0 = 0;
        cut = [x0, x1, y0, y1];
    }

    // The stripes as colour bands (top to bottom, in % of the height), read at the stripes column at full colour.
    const hex = (i) => '#' + [px[i], px[i + 1], px[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
    const bands = [];
    for (let y = 0; y < H; y++) {
        const c = hex((y * W + fieldX) * 4);
        const last = bands[bands.length - 1];
        if (last && last.c === c) last.to = y + 1; else bands.push({ c, from: y, to: y + 1 });
    }
    // A band thinner than THIN of the height is no stripe (an edge between two stripes, a canton's thin border, a corner's tip):
    // the stripe above runs over it (the one below, at the top), so no hairline crosses the row.
    const stripes = [];
    for (const b of bands) {
        if (b.to - b.from >= THIN * H || bands.every((k) => k.to - k.from < THIN * H)) {
            const last = stripes[stripes.length - 1];
            if (last && last.c === b.c) last.to = b.to; else stripes.push({ ...b, from: last ? last.to : 0 });
        } else if (stripes.length) stripes[stripes.length - 1].to = b.to;
    }
    stripes[stripes.length - 1].to = H;
    return {
        kind,
        stripes: o.stripes ?? (plain !== null ? [[plain, 0, 100]] : stripes.map((s) => [s.c, +(s.from / H * 100).toFixed(2), +(s.to / H * 100).toFixed(2)])),
        waves: o.waves ?? null,
        extend: o.extend ?? null,
        cut,
        zoom,
        mirror,
        // the column the stripes are the flag's own drawing of (none when they are given by hand or are the edge's main colour)
        slice: o.stripes === undefined && plain === null ? sliceX : null,
    };
}

// ---- the pictures and the row's CSS ----

const inner = (svg) => svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
// A drawing repeated with a marker (the US stars: one star at every corner of a hidden path) is written out as plain drawings, one
// per corner, so it shows in the flag drawn to pixels and in a cut or mirrored piece alike. Only straight paths with no marker
// turning are written out; anything else is left as it is.
function expandMarkers(svg) {
    const markers = new Map();
    for (const [whole, id, body] of svg.matchAll(/<marker id="([^"]+)"[^>]*>([\s\S]*?)<\/marker>/g)) {
        if (/orient|refX|refY|viewBox/.test(whole)) continue;
        markers.set(id, { whole, body: body.trim() });
    }
    return svg.replace(/<path fill="none" marker-mid="url\(#([^)]+)\)" d="([^"]+)"\/>/g, (path, id, d) => {
        const m = markers.get(id);
        if (!m || !/^[mlhvz\d\s.,-]+$/i.test(d)) return path;
        // the path's corners: each command letter with its numbers (m and l take pairs, h and v single numbers; numbers after an
        // m are more l corners), z goes back to the start
        const points = [];
        let x = 0, y = 0;
        for (const [, letter, list] of d.matchAll(/([mlhvz])([^mlhvz]*)/gi)) {
            const n = (list.match(/-?[\d.]+/g) ?? []).map(Number);
            const rel = letter === letter.toLowerCase();
            const k = letter.toLowerCase();
            if (k === 'z') { points.push([...points[0]]); continue; }
            if (k === 'h' || k === 'v') {
                for (const v of n) { if (k === 'h') x = rel ? x + v : v; else y = rel ? y + v : v; points.push([x, y]); }
                continue;
            }
            for (let i = 0; i + 1 < n.length; i += 2) {
                x = rel ? x + n[i] : n[i];
                y = rel ? y + n[i + 1] : n[i + 1];
                points.push([x, y]);
            }
        }
        // marker-mid: every corner but the first and the last
        return points.slice(1, -1).map(([px, py]) => `<g transform="translate(${+px.toFixed(2)} ${+py.toFixed(2)})">${m.body}</g>`).join('');
    });
}
const svgOpen = (w, h, box) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="${box}">`;
const gradient = (stripes) => `linear-gradient(180deg, ${stripes.map(([c, a, b]) => `${c} ${a}% ${b}%`).join(', ')})`;

// The picture the row uses (none for plain stripes) and the CSS background layers: the cut part at the row's end, at 80% of the
// row's height on a one-colour field, else at its full height; a whole flag at the end (mirrored when its right side matches the
// stripes); a plain vertical flag whole.
// the row's length in flag units: 616 by 33 is about 9,000 flag units wide at 480 high
const ROW_UNITS = 9000;
const flipped = (x0, w) => ` transform="translate(${2 * x0 + w} 0) scale(-1 1)"`;
function look(code, f, art) {
    const address = `${EXT}row_flags/${code}.svg`;
    if (f.kind === 'stripes') return { picture: null, layers: gradient(f.stripes) };
    if (f.kind === 'keep') return { picture: `${svgOpen(W, H, `0 0 ${W} ${H}`)}${art}</svg>`, layers: `url("${address}") center / cover no-repeat` };
    if (f.waves) {
        // One long picture: one period of the flag's own pattern repeated (more than the row needs) and the whole flag at its end.
        // The piece repeated is the flag's drawing (its first `take` drawings, or what `tile` picks) from `from` on, one period
        // long. The flag at the end starts at the same point of its pattern (from less whole periods: 0 for a true pattern; a
        // hand-drawn one, as Kiribati's waves, is cut at a crest), so the last piece flows into the flag. Each piece also draws the
        // period before it, hidden under the next piece, so the joins overlap and no seam shows. A mirrored flag is mirrored
        // whole, its pattern too, and `from` is counted in the mirrored flag.
        const { take, tile: pick, period, from, mirror } = f.waves;
        const turn = (drawing) => (mirror ? `<g${flipped(0, W)}>${drawing}</g>` : drawing);
        const tile = turn(pick ? pick(art) : (art.match(/<path[^>]*\/>/g) ?? []).slice(0, take).join(''));
        let start = from % period;
        if (start < 0.5 || period - start < 0.5) start = 0;
        const count = Math.ceil(ROW_UNITS / period) + 2;
        const width = count * period + W - start;
        let uses = '';
        for (let k = 1; k <= count; k++) uses += `<use href="#w-${code}" x="${(count - k) * period}"/>`;
        const picture = `${svgOpen(width, H, `0 0 ${width} ${H}`)}<defs><svg id="w-${code}" width="${2 * period}" height="${H}" viewBox="${from - period} 0 ${2 * period} ${H}">${tile}</svg></defs>${uses}<svg x="${count * period}" width="${W - start}" height="${H}" viewBox="${start} 0 ${W - start} ${H}">${turn(art)}</svg></svg>`;
        return { picture, layers: `url("${address}") right center / auto 100% no-repeat, ${gradient(f.stripes)}` };
    }
    if (f.kind === 'badge' && f.extend) {
        // the flag with a drawing added on its left (in the units of the flag as shown, so after its mirroring)
        const { left, over, svg } = f.extend;
        const picture = `${svgOpen(W + left, H, `${-left} 0 ${W + left} ${H}`)}${over ? '' : svg}<g${f.mirror ? flipped(0, W) : ''}>${art}</g>${over ? svg : ''}</svg>`;
        return { picture, layers: `url("${address}") right center / auto 100% no-repeat, ${gradient(f.stripes)}` };
    }
    if (f.kind === 'badge') {
        const picture = `${svgOpen(W, H, `0 0 ${W} ${H}`)}<g${f.mirror ? flipped(0, W) : ''}>${art}</g></svg>`;
        return { picture, layers: `url("${address}") right center / auto 100% no-repeat, ${gradient(f.stripes)}` };
    }
    const [x0, x1, y0, y1] = f.cut;
    const w = x1 - x0, h = y1 - y0;
    const picture = `${svgOpen(w, h, `${x0} ${y0} ${w} ${h}`)}<g${f.mirror ? flipped(x0, w) : ''}>${art}</g></svg>`;
    return { picture, layers: `url("${address}") right center / auto ${f.zoom ? '80%' : '100%'} no-repeat, ${gradient(f.stripes)}` };
}

// ---- the row picture: one flat picture per flag, the whole row ----

// Owner 2026-12-04 (Iran's lines, Cuba's line): a flag was the browser's stripes plus a piece of the flag at the end (and, for a
// pattern, many pieces side by side). A browser draws each piece on its own and clips it to its box; where a box's edge falls
// inside a screen pixel, both sides only half paint that pixel and the shapes under a stripe show through: a thin line at every
// join. So the whole row is now one flat picture, made here: the stripes are the flag's own pixels (one column of its field, laid
// along the row, so they are exactly the flag's at the join), the piece sits at the row's right end, and a pattern's repeats lie
// side by side, one period each. Every edge of every piece is put on a whole pixel of a picture drawn 4 times larger, so no join
// is ever half a pixel, then the picture is shrunk 4 times (each pixel the mean of 16), so it is smooth. The browser draws one
// picture: there is no join left for it to draw. The picture is ROW_ASPECT times as long as it is high, longer than any row of the
// game (the team row is 616 by 33, about 19), and the row shows its right end.
const ROW_ASPECT = 24;
const OUT_H = 66;
const SUPER = 4;
const BIG_H = OUT_H * SUPER, BIG_W = BIG_H * ROW_ASPECT;
const viewBoxOf = (svg) => svg.match(/viewBox="([^"]+)"/)[1].split(/[\s,]+/).map(Number);

// A drawing put in more than once gets its own names each time (its parts that refer to each other by name, as Anguilla's), so
// no copy takes another's.
const own = (drawing, tag) => drawing
    .replace(/\bid="([^"]+)"/g, (_, id) => `id="${tag}-${id}"`)
    .replace(/(href="#|url\(#)([^")]+)/g, (_, lead, id) => `${lead}${tag}-${id}`);

function rowPicture(f, art, picture) {
    const s = BIG_H / H;
    let copies = 0;
    const named = (drawing) => own(drawing, `c${++copies}`);
    // the stripes, one colour for each pixel line of the large picture: the flag's own colours down one pixel column of its field
    // (the flag drawn at the row's height, so its band edges are the flag's own), or the given colours on whole pixels
    const column = [];
    if (f.slice !== null) {
        const flat = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W * s}" height="${BIG_H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${named(art)}</svg>`, { font: NO_FONTS }).render();
        const cx = Math.min(flat.width - 1, Math.floor((f.slice + 0.5) * s));
        for (let y = 0; y < BIG_H; y++) column.push([0, 1, 2].map((c) => flat.pixels[(y * flat.width + cx) * 4 + c]));
    } else {
        const rgbOf = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
        for (let y = 0; y < BIG_H; y++) {
            const band = f.stripes.findLast(([, a]) => Math.round(a / 100 * BIG_H) <= y) ?? f.stripes[0];
            column.push(rgbOf(band[0]));
        }
    }
    // Only the right end with the piece is drawn (as wide as the piece, to a whole output pixel); the rest of the row is the same
    // stripes, filled here line by line. The drawn end has those very stripes behind the piece, each line one exact colour, so
    // where the two meet the pixels are the same: no join. A pattern runs the whole row, so a pattern flag is drawn whole.
    const [vx, vy, vw, vh] = viewBoxOf(picture);
    let body = '';
    let drawnW;
    if (f.waves) {
        drawnW = BIG_W;
        // the flag at the right end from `start`, then one period of the pattern after another to the row's left end; a unit u of
        // the long picture lies at pixel at(u), counted from the right so the flag's end is the row's end
        // window: where in the flag the period each copy shows starts (the period before the cut, unless the flag does not draw
        // all of that one)
        const { take, tile: pick, period, from, mirror, window = from - period } = f.waves;
        const turn = (drawing) => (mirror ? `<g${flipped(0, W)}>${drawing}</g>` : drawing);
        const tile = turn(pick ? pick(art) : (art.match(/<path[^>]*\/>/g) ?? []).slice(0, take).join(''));
        let start = from % period;
        if (start < 0.5 || period - start < 0.5) start = 0;
        const flagW = W - start;
        const at = (u) => BIG_W - Math.round((flagW - u) * s);
        for (let k = 1; at(-(k - 1) * period) > 0; k++) {
            const left = at(-k * period), right = at(-(k - 1) * period);
            if (right - left < 1) throw new Error(`a pattern period under a pixel (${period})`);
            body += `<svg x="${left}" y="0" width="${right - left}" height="${BIG_H}" viewBox="${window} 0 ${period} ${H}" preserveAspectRatio="none">${named(tile)}</svg>`;
        }
        body += `<svg x="${at(0)}" y="0" width="${BIG_W - at(0)}" height="${BIG_H}" viewBox="${start} 0 ${flagW} ${H}" preserveAspectRatio="none">${named(turn(art))}</svg>`;
    } else {
        // the piece at the right end, its height the row's (80% for a symbol on a one-colour field, in the middle), at its true
        // scale k, so a drawing added on the flag's left (the Union Jack's arms) meets the flag on a whole pixel (the flag is 352
        // pixels wide at the row's height); a width rounded to a whole pixel and squeezed into it moved that join inside a pixel, a
        // thin line. The drawn end is a whole number of pixels, the piece's right end at its right edge, and the drawn end's own
        // edges cut the piece (under a pixel of the flag's own field beyond the cut on the left; for a symbol at 80%, the flag's
        // own one-colour field above and below it, the stripes' colour). The piece is moved and scaled, never put in a box of its
        // own: the drawer breaks on such a box over a flag's own clip (Belarus's pattern left out, or the run stopped dead).
        const h = f.zoom ? Math.round(BIG_H * 0.8) : BIG_H;
        const k = h / vh;
        drawnW = Math.min(BIG_W, Math.ceil(vw * k));
        const inside = picture.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
        body += `<g transform="translate(${drawnW - (vx + vw) * k} ${Math.round((BIG_H - h) / 2) - vy * k}) scale(${k})">${named(inside)}</g>`;
    }
    // the stripes behind the drawn end: one line of one colour for each run of the column
    let lines = '';
    for (let y = 0; y < BIG_H; y++) {
        if (y > 0 && column[y].every((v, c) => v === column[y - 1][c])) continue;
        let end = y + 1;
        while (end < BIG_H && column[end].every((v, c) => v === column[y][c])) end++;
        lines += `<rect x="0" y="${y}" width="${drawnW}" height="${end - y}" fill="rgb(${column[y].join(',')})"/>`;
    }
    const drawn = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${drawnW}" height="${BIG_H}">${lines}${body}</svg>`, { font: NO_FONTS }).render().pixels;
    // the whole row in large pixels: the plain stripes, then the drawn end; shrunk 4 times, each pixel the mean of its 16 (the
    // picture covers the whole row, so every pixel is solid)
    const plainBig = BIG_W - drawnW;
    const big = (x, y, c) => (x < plainBig ? column[y][c] : drawn[(y * drawnW + x - plainBig) * 4 + c]);
    const outW = BIG_W / SUPER;
    const rgb = Buffer.alloc(outW * OUT_H * 3);
    for (let y = 0; y < OUT_H; y++) {
        for (let x = 0; x < outW; x++) {
            for (let c = 0; c < 3; c++) {
                let sum = 0;
                for (let dy = 0; dy < SUPER; dy++) for (let dx = 0; dx < SUPER; dx++) sum += big(x * SUPER + dx, y * SUPER + dy, c);
                rgb[(y * outW + x) * 3 + c] = Math.round(sum / (SUPER * SUPER));
            }
        }
    }
    return png(rgb, outW, OUT_H);
}

// A PNG of solid RGB pixels (Node's own zlib; each line stored as the difference from the pixel on its left, which makes the long
// stripes almost nothing).
function png(rgb, width, height) {
    const raw = Buffer.alloc((width * 3 + 1) * height);
    for (let y = 0; y < height; y++) {
        const o = y * (width * 3 + 1);
        raw[o] = 1;
        for (let i = 0; i < width * 3; i++) raw[o + 1 + i] = (rgb[y * width * 3 + i] - (i >= 3 ? rgb[y * width * 3 + i - 3] : 0)) & 255;
    }
    const crcTable = Array.from({ length: 256 }, (_, n) => {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        return c >>> 0;
    });
    const chunk = (type, data) => {
        const head = Buffer.alloc(8);
        head.writeUInt32BE(data.length, 0);
        head.write(type, 4, 'ascii');
        let crc = 0xffffffff;
        for (const b of Buffer.concat([head.subarray(4), data])) crc = crcTable[(crc ^ b) & 255] ^ (crc >>> 8);
        const tail = Buffer.alloc(4);
        tail.writeUInt32BE((crc ^ 0xffffffff) >>> 0, 0);
        return Buffer.concat([head, data, tail]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr.set([8, 2, 0, 0, 0], 8);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---- the check sheet: each flag beside its row, as the CSS above draws it (616 x 33, the probe's row) ----

const RW = 616, RH = 33, LABEL = 190, THUMB = 44, ROW_GAP = 10, PER_PAGE = 50;
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
// Drawn from the same picture and the same rules as the row's CSS, so the sheet shows what the game will.
function sheetRow(y, code, name, f, art, picture, rowPng) {
    const x = LABEL + THUMB + 12;
    const bands = (bx, w) => f.stripes.map(([c, a, b]) => `<rect x="${bx}" y="${y + RH * a / 100}" width="${w}" height="${RH * (b - a) / 100 + 0.3}" fill="${c}"/>`).join('');
    let row = `<text x="8" y="${y + 21}" font-family="Arial" font-size="13" fill="#fff">${esc(`${code} ${name}`.slice(0, 26))}</text>`;
    row += `<text x="${LABEL - 40}" y="${y + 21}" font-family="Arial" font-size="10" fill="#8fb">${f.waves ? 'waves' : f.kind}</text>`;
    row += `<svg x="${LABEL}" y="${y}" width="${THUMB}" height="${RH}" viewBox="0 0 ${W} ${H}">${art}</svg>`;
    if (f.kind === 'keep') return row + `<svg x="${x}" y="${y}" width="${RW}" height="${RH}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">${art}</svg>`;
    row += bands(x, RW);
    if (picture === null) return row;
    // the shipped picture itself, at the row's height, its right end at the row's end
    if (rowPng !== null) {
        const w = RH * ROW_ASPECT;
        return row + `<svg x="${x}" y="${y}" width="${RW}" height="${RH}"><image x="${RW - w}" y="0" width="${w}" height="${RH}" preserveAspectRatio="none" href="data:image/png;base64,${rowPng.toString('base64')}"/></svg>`;
    }
    const [, pw, ph] = picture.match(/width="([\d.]+)" height="([\d.]+)"/).map(Number);
    const h = f.zoom ? RH * 0.8 : RH;
    const w = Math.min(RW, h * pw / ph);
    // a picture wider than the row is cut at the row's left end, as the CSS does
    const inside = picture.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    const box = picture.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    const shownW = box[2] * (w / (h * pw / ph));
    return row + `<svg x="${x + RW - w}" y="${y + (RH - h) / 2}" width="${w}" height="${h}" viewBox="${box[0] + box[2] - shownW} ${box[1]} ${shownW} ${box[3]}" preserveAspectRatio="none">${inside}</svg>`;
}

// ---- the shapes and the fun stamps (ported from the mockup the owner saw, 32a idea B) ----

// Our own drawings, white and see-through so the row's colour shows through; no real meme pictures. Each is a small picture one
// row high, repeated along the row at the row's height (so it grows with the game's size), inline in the file.
const LH = 33;
const WHITE = "fill='white' fill-opacity='0.3'";
const star = (x, y, r) => {
    let d = '';
    for (let i = 0; i < 10; i++) {
        const a = Math.PI / 5 * i - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
        d += `${i ? 'L' : 'M'}${(x + rr * Math.cos(a)).toFixed(1)} ${(y + rr * Math.sin(a)).toFixed(1)}`;
    }
    return `<path ${WHITE} d='${d}Z'/>`;
};
const shapeAt = (d, extra = '') => (x, y, s) => `<path ${WHITE}${extra} transform='translate(${x} ${y}) scale(${s})' d='${d}'/>`;
const crown = shapeAt('M0 10 L2 2 L6 6 L9 0 L12 6 L16 2 L18 10 Z M1 11 H17 V13 H1 Z');
const flame = shapeAt('M7 0 C9 4 13 6 13 11 C13 15 10 18 7 18 C4 18 1 15 1 11 C1 8 3 7 4 4 C5 7 6 7 6 7 C6 4 6 2 7 0 Z');
const bolt = shapeAt('M8 0 L1 11 H6 L4 20 L12 7 H7 L9 0 Z');
const diamond = shapeAt('M5 0 L10 7 L5 14 L0 7 Z');
const heart = shapeAt('M7 13 C2 9 0 7 0 4 C0 1.5 2 0 4 0 C5.5 0 6.5 1 7 2 C7.5 1 8.5 0 10 0 C12 0 14 1.5 14 4 C14 7 12 9 7 13 Z');
const skull = shapeAt('M7 0 C11 0 14 3 14 7 C14 9.5 13 11 11 12 V15 H3 V12 C1 11 0 9.5 0 7 C0 3 3 0 7 0 Z M4.5 6 A1.8 1.8 0 1 0 4.5 9.6 A1.8 1.8 0 1 0 4.5 6 Z M9.5 6 A1.8 1.8 0 1 0 9.5 9.6 A1.8 1.8 0 1 0 9.5 6 Z M6.2 10.5 L7 12 L7.8 10.5 Z', " fill-rule='evenodd'");
// a stamp: its text centred in a picture w wide, turned round the picture's middle; [width, drawing]
const stamp = (t, size, w) => [w, `<text x='${w / 2}' y='23' text-anchor='middle' font-family='Impact, Arial Black, sans-serif' font-size='${size}' font-weight='900' fill='white' fill-opacity='0.26' transform='rotate(-10 ${w / 2} 16)' letter-spacing='1'>${t}</text>`];
// The mockup's race check and camo were CSS gradients drawn at fixed sizes; as small pictures they grow with the row like the rest
// (camo: its three circles where the gradients put them).
const CHECK = "<path fill='white' fill-opacity='0.22' d='M0 0H16.5V16.5H0Z M16.5 16.5H33V33H16.5Z'/>";
const CAMO = "<circle cx='9.2' cy='9.9' r='7.82' fill='white' fill-opacity='0.2'/><circle cx='32.2' cy='23.1' r='8.72' fill='black' fill-opacity='0.35'/>"
    + "<circle cx='25.3' cy='6.6' r='5.12' fill='white' fill-opacity='0.12'/>";
const HEXES = "<path fill='none' stroke='white' stroke-opacity='0.28' stroke-width='1' d='M10 1 L19 6 V16 L10 21 L1 16 V6 Z M29 12 L38 17 V27 L29 32 L20 27 V17 Z'/>";
const TANK = `<g ${WHITE} transform='translate(30 6)'><rect x='0' y='12' width='44' height='9' rx='4'/><rect x='8' y='5' width='22' height='8' rx='2'/>`
    + "<rect x='28' y='7' width='26' height='3' rx='1'/><circle cx='6' cy='16' r='2' fill='black' fill-opacity='.3'/>"
    + "<circle cx='22' cy='16' r='2' fill='black' fill-opacity='.3'/><circle cx='38' cy='16' r='2' fill='black' fill-opacity='.3'/></g>";
const COOL_CROWN = `<g transform='translate(40 3)'>${crown(0, 0, 2.2)}<rect x='2' y='18' width='16' height='7' rx='2' fill='black' fill-opacity='.55'/>`
    + "<rect x='21' y='18' width='16' height='7' rx='2' fill='black' fill-opacity='.55'/><rect x='17' y='19' width='5' height='2' fill='black' fill-opacity='.55'/></g>";
// [kind, id, EN, RU, picture width, drawing]
const DRAWN = [
    ['shape', 'stars', 'Stars', 'Звёзды', 44, star(10, 10, 6) + star(32, 24, 4.5)],
    ['shape', 'crowns', 'Crowns', 'Короны', 48, crown(4, 4, 1) + crown(28, 18, 0.8)],
    ['shape', 'flames', 'Flames', 'Огонь', 30, flame(8, 8, 1)],
    ['shape', 'bolts', 'Lightning', 'Молнии', 30, bolt(9, 6, 1.1)],
    ['shape', 'diamonds', 'Diamonds', 'Ромбы', 32, diamond(4, 4, 1) + diamond(20, 17, 0.8)],
    ['shape', 'hearts', 'Hearts', 'Сердечки', 36, heart(4, 4, 1) + heart(22, 19, 0.7)],
    ['shape', 'skulls', 'Skulls', 'Черепа', 34, skull(10, 9, 1)],
    ['shape', 'check', 'Race check', 'Гоночная клетка', 33, CHECK],
    ['shape', 'camo', 'Camo', 'Камуфляж', 46, CAMO],
    ['shape', 'hex', 'Hex grid', 'Соты', 39, HEXES],
    ['stamp', 'ez', 'EZ', 'EZ', ...stamp('EZ', 22, 70)],
    ['stamp', 'gg', 'GG', 'GG', ...stamp('GG', 22, 70)],
    ['stamp', '1v9', '1v9', '1v9', ...stamp('1v9', 22, 80)],
    ['stamp', 'carry', 'CARRY', 'CARRY', ...stamp('CARRY', 18, 110)],
    ['stamp', 'tryhard', 'TRY HARD', 'TRY HARD', ...stamp('TRY HARD', 16, 140)],
    ['stamp', 'tank', 'Tank', 'Танк', 120, TANK],
    ['stamp', 'cool', 'Cool crown', 'Крутая корона', 120, COOL_CROWN],
];
const drawnSvg = (w, body) => `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${LH}' viewBox='0 0 ${w} ${LH}'>${body}</svg>`;
const drawn = DRAWN.map(([kind, id, EN, RU, w, body]) => {
    const svg = drawnSvg(w, body);
    // the check the step asks for: every drawing parses and draws
    new Resvg(svg, { font: { loadSystemFonts: true } }).render();
    return {
        look: { id: `${kind}:${id}`, kind, name: { EN, RU }, layers: `url("data:image/svg+xml,${encodeURIComponent(svg)}") 0 0 / auto 100% repeat` },
        w,
        body,
    };
});

// ---- the hand-drawn flags (owner 2026-12-04: the Templars and the Crusaders, two looks each) ----

// A Templar cross (the cross pattée): four arms narrow at the middle and wide at their ends, round a small square; r is an arm's
// length from the middle.
const pattee = (cx, cy, r, fill) => {
    const arm = [[-0.12, -0.12], [-0.16, -0.62], [-0.42, -1], [0.42, -1], [0.16, -0.62], [0.12, -0.12]];
    const turn = (k, [x, y]) => [[x, y], [-y, x], [-x, -y], [y, -x]][k];
    const p = (k, i) => turn(k, arm[i]).map((v, j) => +((j ? cy : cx) + v * r).toFixed(1)).join(' ');
    let d = '';
    for (let k = 0; k < 4; k++) d += `M${p(k, 0)}Q${p(k, 1)} ${p(k, 2)}L${p(k, 3)}Q${p(k, 4)} ${p(k, 5)}Z`;
    d += `M${cx - 0.12 * r} ${cy - 0.12 * r}h${0.24 * r}v${0.24 * r}h${-0.24 * r}Z`;
    return `<path fill="${fill}" d="${d}"/>`;
};
// A cross as one outline of bars (each bar x, y, width, height), so overlapping bars make one shape.
const bars = (list) => list.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h${-w}Z`).join('');
// The Jerusalem cross: a large cross with a bar across each end, and a small cross in each corner between its arms.
function jerusalem(cx, cy, fill, edge) {
    const L = 150, t = 24, bar = 50;
    const big = [
        [cx - t, cy - L, 2 * t, 2 * L], [cx - L, cy - t, 2 * L, 2 * t],
        [cx - bar, cy - L, 2 * bar, 2 * t], [cx - bar, cy + L - 2 * t, 2 * bar, 2 * t],
        [cx - L, cy - bar, 2 * t, 2 * bar], [cx + L - 2 * t, cy - bar, 2 * t, 2 * bar],
    ];
    const small = [];
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const x = cx + sx * 105, y = cy + sy * 105;
        small.push([x - 9, y - 28, 18, 56], [x - 28, y - 9, 56, 18]);
    }
    const d = bars([...big, ...small]);
    // an edge drawn first and the cross over it, so the edge shows only round the outside
    return (edge ? `<path fill="${edge}" stroke="${edge}" stroke-width="8" stroke-linejoin="round" d="${d}"/>` : '') + `<path fill="${fill}" d="${d}"/>`;
}
// Drawings in units of one arm's length (the middle at 0 0, up is -1), placed at cx cy at r flag units per unit.
const placed = (cx, cy, r, fill, body) => `<g fill="${fill}" transform="translate(${cx} ${cy}) scale(${r})">${body}</g>`;
const fourWays = (arm) => [0, 90, 180, 270].map((a) => `<g transform="rotate(${a})">${arm}</g>`).join('');
// the Maltese cross: four arms meeting at a point, each with a notch in its end (eight points)
const MALTESE = fourWays('<path d="M0 0-.42-1 0-.7.42-1Z"/>');
// an arm ending in a lily (the cross fleury): a stem, a band and three petals
const LILY_ARM = '<path d="M-.09 0V-.6H.09V0Z"/><path d="M-.2-.62H.2V-.55H-.2Z"/>'
    + '<path d="M-.08-.62Q-.17-.84 0-1 .17-.84.08-.62Z"/>'
    + '<path d="M-.1-.6Q-.3-.66-.4-.86-.24-.76-.12-.78Z"/><path d="M.1-.6Q.3-.66.4-.86.24-.76.12-.78Z"/>';
const CALATRAVA = fourWays(LILY_ARM) + '<path d="M-.12-.12H.12V.12H-.12Z"/>';
// the cross of Saint James: lily ends above and to the sides, a sword blade below
const SANTIAGO = '<g transform="scale(.7)">' + LILY_ARM + '</g>' + '<g transform="rotate(90)scale(.8)">' + LILY_ARM + '</g>'
    + '<g transform="rotate(-90)scale(.8)">' + LILY_ARM + '</g>' + '<path d="M-.14-.12H.14V.7L0 1-.14.7Z"/>';
// the Sword Brothers: a sword pointing down and a small cross above it
const SWORD_BROTHERS = '<path d="M-.14-.25H.14V.7L0 1-.14.7Z"/><path d="M-.44-.37H.44V-.22H-.44Z"/><path d="M-.08-.58H.08V-.37H-.08Z"/>'
    + '<circle cx="0" cy="-.64" r=".11"/>' + '<g transform="translate(0 -.98) scale(.26)">' + fourWays('<path d="M-.12-.12-.16-.62-.42-1H.42L.16-.62.12-.12Z"/>') + '<path d="M-.12-.12H.12V.12H-.12Z"/></g>';
const field = (colour) => `<path fill="${colour}" d="M0 0h${W}v${H}H0z"/>`;
// A crescent: a disc, then a smaller disc in the field's colour over it, moved by dx (the crescent opens towards dx).
const crescent = (cx, cy, R, r, dx, fill, under) => `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${fill}"/><circle cx="${cx + dx}" cy="${cy}" r="${r}" fill="${under}"/>`;
// The owner's Ottoman picture (1500 x 850), measured: a red field, a green disc, three gold crescents opening to the right; fitted to
// the flag's height and centred.
const OTTOMAN = field('#a5000d') + `<g transform="translate(${(W - (1500 * H) / 850) / 2} 0) scale(${H / 850})"><circle cx="749.5" cy="424.5" r="352" fill="#077f00"/>`
    + [[660.5, 276.5], [911.5, 425.5], [662.5, 574.5]].map(([x, y]) => crescent(x, y, 121.5, 101, 27.5, '#fdd900', '#077f00')).join('') + '</g>';
// One of the owner's pictures (scripts/row-looks/pictures), on its own field colour, fitted to the flag's 4:3 by fit: cover, its full
// height and centred (its sides cut, for a symbol in the middle); left, its full height from its left side (the Soviet flag's symbol
// at its top left); contain, all of it, centred, the field colour above and below (a one-colour field: nothing is cut); inset, as
// contain at 86%, the field colour all round (the Cross of Burgundy, whose arms run into the corners: no arm is cut by the row).
const picture = (file, w, h, under, fit = 'cover') => {
    const data = fs.readFileSync(path.join(ROOT, 'scripts', 'row-looks', 'pictures', file)).toString('base64');
    const wide = (fit === 'contain' || fit === 'inset') && w / h > W / H;
    const shrink = fit === 'inset' ? 0.86 : 1;
    const width = (wide ? W : (w * H) / h) * shrink, height = (wide ? (h * W) / w : H) * shrink;
    const x = fit === 'left' ? 0 : (W - width) / 2;
    return field(under) + `<image x="${x}" y="${(H - height) / 2}" width="${width}" height="${height}" preserveAspectRatio="none" href="data:image/png;base64,${data}"/>`;
};
// Saladin's eagle, wings spread, head turned to the left (in the units of placed)
const EAGLE = (() => {
    const wing = [[0.12, -0.35], [0.35, -0.85], [0.5, -0.68], [0.62, -0.9], [0.75, -0.6], [0.9, -0.72], [0.93, -0.35], [0.72, -0.1], [0.42, 0.05], [0.14, 0]];
    const d = (s) => 'M' + wing.map(([x, y]) => `${s * x} ${y}`).join('L') + 'Z';
    return `<path d="${d(1)}"/><path d="${d(-1)}"/><ellipse cx="0" cy=".05" rx=".18" ry=".42"/><circle cx="0" cy="-.52" r=".14"/>`
        + '<path d="M-.12-.57-.27-.5-.12-.44Z"/><path d="M-.15.4H.15L.28.86.1.75 0 .96-.1.75-.28.86Z"/>'
        + '<path d="M-.2.3-.32.6-.24.62-.1.36Z"/><path d="M.2.3.32.6.24.62.1.36Z"/>';
})();
// ---- more hand-drawn flags (owner 2026-12-04: empires, NATO, three orders, pirates and old states) ----

// a five-point star's outline, its points R and its inner corners r from the middle, one point up
const star5 = (cx, cy, R, r) => 'M' + Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r : R;
    return `${+(cx + d * Math.cos(a)).toFixed(1)} ${+(cy + d * Math.sin(a)).toFixed(1)}`;
}).join('L') + 'Z';
// horizontal stripes of equal height, top to bottom
const stripes = (...colours) => colours.map((c, i) => `<path fill="${c}" d="M0 ${(i * H) / colours.length}h${W}v${H / colours.length}H0z"/>`).join('');
// NATO: the white compass star on dark blue, its ring, and the four lines out from it
const NATO = (() => {
    const blue = '#004990';
    let s = field(blue) + `<circle cx="${W / 2}" cy="${H / 2}" r="95" fill="none" stroke="#fff" stroke-width="10"/>`
        + '<path stroke="#fff" stroke-width="7" d="M320 80V22M320 400V458M160 240H70M480 240H570"/>';
    for (const a of [0, 90, 180, 270]) s += `<g transform="translate(${W / 2} ${H / 2}) rotate(${a})"><path fill="${blue}" d="M0-150-34-34 0 0Z"/><path fill="#fff" d="M0-150 34-34 0 0Z"/></g>`;
    return s;
})();
const HAND_FLAGS = [
    // the Beauséant, the Templars' battle banner: black above white, the red Templar cross over both
    { code: 'templar-beauseant', EN: 'Templars (Beauséant)', RU: 'Тамплиеры (Босеан)', svg: `<path fill="#000001" d="M0 0h${W}v${H / 2}H0z"/><path fill="#fff" d="M0 ${H / 2}h${W}v${H / 2}H0z"/>${pattee(W / 2, H / 2, 150, '#c8102e')}` },
    // a Templar's white cloak with the red cross
    { code: 'templar-white', EN: 'Templars (white)', RU: 'Тамплиеры (белый)', svg: `<path fill="#fff" d="M0 0h${W}v${H}H0z"/>${pattee(W / 2, H / 2, 150, '#c8102e')}` },
    // the Kingdom of Jerusalem: the gold Jerusalem cross on white (a darker gold edge, so it reads on the white)
    { code: 'crusader-gold', EN: 'Crusaders (Jerusalem, gold)', RU: 'Крестоносцы (Иерусалим, золотой)', svg: `<path fill="#fff" d="M0 0h${W}v${H}H0z"/>${jerusalem(W / 2, H / 2, '#f2c40f', '#a87a06')}` },
    // the same cross in red
    { code: 'crusader-red', EN: 'Crusaders (Jerusalem, red)', RU: 'Крестоносцы (Иерусалим, красный)', svg: `<path fill="#fff" d="M0 0h${W}v${H}H0z"/>${jerusalem(W / 2, H / 2, '#c8102e', null)}` },
    // more military orders of the crusades (owner 2026-12-04: "more crusader like organizations")
    { code: 'order-hospitaller', EN: 'Knights Hospitaller', RU: 'Госпитальеры', svg: field('#c8102e') + placed(W / 2, H / 2, 150, '#fff', MALTESE) },
    { code: 'order-teutonic', EN: 'Teutonic Order', RU: 'Тевтонский орден', svg: field('#fff') + pattee(W / 2, H / 2, 150, '#000001') },
    { code: 'order-lazarus', EN: 'Order of Saint Lazarus', RU: 'Орден Святого Лазаря', svg: field('#fff') + placed(W / 2, H / 2, 150, '#0a7a33', MALTESE) },
    { code: 'order-santiago', EN: 'Order of Santiago', RU: 'Орден Сантьяго', svg: field('#fff') + placed(W / 2, H / 2, 150, '#c8102e', SANTIAGO) },
    { code: 'order-calatrava', EN: 'Order of Calatrava', RU: 'Орден Калатравы', svg: field('#fff') + placed(W / 2, H / 2, 150, '#c8102e', CALATRAVA) },
    { code: 'order-sword-brothers', EN: 'Livonian Sword Brothers', RU: 'Орден меченосцев', svg: field('#fff') + placed(W / 2, H / 2, 150, '#c8102e', SWORD_BROTHERS) },
    // the Islamic empires, from the owner's own pictures (2026-12-04): the Ottoman banner of three gold crescents on a green disc,
    // redrawn from his picture's measures; the Umayyad white banner with the shahada in square Kufic and the Abbasid black banner
    // with the gold disc, his pictures themselves (in pictures/, the Umayyad one cleaned to black writing on pure white)
    { code: 'empire-ottoman', EN: 'Ottoman Empire', RU: 'Османская империя', svg: OTTOMAN },
    { code: 'empire-umayyad', EN: 'Umayyad Caliphate', RU: 'Омейядский халифат', svg: picture('umayyad.png', 977, 586, '#fff') },
    { code: 'empire-abbasid', EN: 'Abbasid Caliphate', RU: 'Аббасидский халифат', svg: picture('abbasid.png', 736, 414, '#000') },
    // drawn here (owner 2026-12-04): Saladin's eagle on yellow, the Mughal gold crescent on green, and the Organisation of
    // Islamic Cooperation's red crescent in a white disc on green (its Arabic words left out: they blur at a row's size)
    { code: 'empire-ayyubid', EN: 'Ayyubid Sultanate (Saladin)', RU: 'Айюбидский султанат (Салах ад-Дин)', svg: field('#f6d32d') + placed(W / 2, H / 2, 150, '#8a5a00', EAGLE) },
    { code: 'empire-mughal', EN: 'Mughal Empire', RU: 'Империя Великих Моголов', svg: field('#0b7a3b') + crescent(W / 2, H / 2, 120, 98, 36, '#f2c40f', '#0b7a3b') },
    { code: 'org-oic', EN: 'Organisation of Islamic Cooperation', RU: 'Организация исламского сотрудничества', svg: field('#0b7a3b') + `<circle cx="${W / 2}" cy="${H / 2}" r="140" fill="#fff"/>` + crescent(W / 2 - 10, H / 2, 105, 86, 30, '#c8102e', '#fff') },
    // more empires (owner 2026-12-04; the Mongol Empire left out: it had no flag, every one shown today is a modern guess). The
    // Byzantine, Holy Roman, Roman, Spanish, French and Qing flags, the pirates' and the Soviet and East German ones are the owner's
    // own pictures (in pictures/; my drawings of them were not good enough)
    { code: 'empire-byzantine', EN: 'Byzantine Empire', RU: 'Византийская империя', svg: picture('byzantine.png', 834, 504, '#8a1e4e') },
    { code: 'empire-hre', EN: 'Holy Roman Empire', RU: 'Священная Римская империя', svg: picture('holy-roman.png', 833, 503, '#f7d51f') },
    { code: 'empire-roman', EN: 'Roman Empire', RU: 'Римская империя', svg: picture('roman.png', 768, 512, '#841317', 'contain') },
    { code: 'empire-spain', EN: 'Spanish Empire', RU: 'Испанская империя', svg: picture('burgundy.png', 413, 275, '#fff', 'inset') },
    { code: 'empire-russia', EN: 'Russian Empire', RU: 'Российская империя', svg: stripes('#000001', '#ffc72c', '#fff') },
    { code: 'empire-germany', EN: 'German Empire', RU: 'Германская империя', svg: stripes('#000001', '#fff', '#dd0000') },
    // the Habsburgs' black and gold, the flag of Austria-Hungary's ruling house
    { code: 'empire-austria-hungary', EN: 'Austria-Hungary', RU: 'Австро-Венгрия', svg: stripes('#000001', '#f6c600') },
    { code: 'empire-france', EN: 'French Empire (Napoleon)', RU: 'Французская империя (Наполеон)', svg: picture('napoleon.png', 853, 569, '#fff') },
    { code: 'empire-qing', EN: 'Qing Empire', RU: 'Империя Цин', svg: picture('qing.png', 640, 427, '#fecd21', 'contain') },
    { code: 'org-nato', EN: 'NATO', RU: 'НАТО', svg: NATO },
    // three more orders of the crusades
    { code: 'order-christ', EN: 'Order of Christ', RU: 'Орден Христа', svg: field('#fff') + pattee(W / 2, H / 2, 150, '#c8102e') + `<path fill="#fff" d="${bars([[311, 130, 18, 220], [210, 231, 220, 18]])}"/>` },
    { code: 'order-alcantara', EN: 'Order of Alcántara', RU: 'Орден Алькантара', svg: field('#fff') + placed(W / 2, H / 2, 150, '#0a7a33', CALATRAVA) },
    { code: 'order-montesa', EN: 'Order of Montesa', RU: 'Орден Монтесы', svg: field('#fff') + `<path fill="#c8102e" d="${bars([[295, 90, 50, 300], [170, 215, 300, 50]])}"/>` },
    // pirates
    { code: 'pirate-jolly-roger', EN: 'Jolly Roger', RU: 'Весёлый Роджер', svg: picture('jolly-roger.png', 750, 470, '#000', 'contain') },
    { code: 'pirate-calico-jack', EN: 'Calico Jack', RU: 'Калико Джек', svg: picture('calico-jack.png', 246, 163, '#000', 'contain') },
    { code: 'pirate-blackbeard', EN: 'Blackbeard', RU: 'Чёрная Борода', svg: picture('blackbeard.png', 640, 450, '#000', 'contain') },
    // old states (Czechoslovakia left out: its flag is Czechia's, which is in the list)
    { code: 'state-ussr', EN: 'Soviet Union', RU: 'СССР', svg: picture('ussr.png', 640, 320, '#cc0000', 'left') },
    { code: 'state-yugoslavia', EN: 'Yugoslavia', RU: 'Югославия', svg: stripes('#0c4076', '#fff', '#c6363c') + `<path fill="#f7d417" d="${star5(W / 2, 250, 175, 67)}"/><path fill="#c6363c" d="${star5(W / 2, 250, 160, 61)}"/>` },
    { code: 'state-gdr', EN: 'East Germany', RU: 'ГДР', svg: picture('gdr.png', 960, 576, '#000') },
];

// ---- run ----

fs.rmSync(OUT_FLAGS, { recursive: true, force: true });
fs.mkdirSync(OUT_FLAGS, { recursive: true });
fs.copyFileSync(path.join(setDir, 'LICENSE'), path.join(OUT_FLAGS, 'LICENSE'));
fs.rmSync(SHEET, { recursive: true, force: true });
fs.mkdirSync(SHEET, { recursive: true });

// the set's flags, then the hand-drawn ones (HAND_FLAGS), each made the same way
const sources = [];
for (const country of countries) {
    const code = country.code;
    if (SKIP.has(code)) continue;
    const file = path.join(setDir, 'flags', '4x3', `${code}.svg`);
    if (!/^[a-z-]+$/.test(code) || !fs.existsSync(file)) throw new Error(`no flag file for ${code}`);
    sources.push({ code, name: { EN: country.name, RU: ruName(code) }, raw: fs.readFileSync(file, 'utf8') });
}
for (const hand of HAND_FLAGS) {
    if (!/^[a-z-]+$/.test(hand.code) || sources.some((s) => s.code === hand.code)) throw new Error(`a hand-drawn flag's code is taken or wrong: ${hand.code}`);
    sources.push({ code: hand.code, name: { EN: hand.EN, RU: hand.RU }, raw: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${hand.svg}</svg>` });
}

const flags = [];
const kinds = {};
for (const { code, name, raw: file } of sources) {
    const raw = expandMarkers(file);
    const f = analyse(code, raw);
    const art = inner(raw);
    const made = look(code, f, art);
    const { picture } = made;
    // a flag with a piece at its end ships as one flat picture of the whole row (the stripes behind it only for a row longer than
    // the picture); plain stripes and a whole vertical flag have no join and stay as they are
    let layers = made.layers;
    let rowPng = null;
    if (picture !== null && f.kind !== 'keep') {
        rowPng = rowPicture(f, art, picture);
        // a stop long before the PC runs short of memory, if the drawer ever holds on to it again
        if (process.memoryUsage().rss > 2e9) throw new Error(`over 2 GB of memory used at ${code}: stopped`);
        fs.writeFileSync(path.join(OUT_FLAGS, `${code}.png`), rowPng);
        layers = `url("${EXT}row_flags/${code}.png") right center / auto 100% no-repeat, ${gradient(f.stripes)}`;
    } else if (picture !== null) fs.writeFileSync(path.join(OUT_FLAGS, `${code}.svg`), picture);
    kinds[f.kind] = (kinds[f.kind] ?? 0) + 1;
    flags.push({ code, name, layers, f, art, picture, rowPng });
    // the drawer's memory is given back only between two turns of Node's loop: one pause after each flag lets it go
    await new Promise((resolve) => setImmediate(resolve));
}
flags.sort((a, b) => a.name.EN.localeCompare(b.name.EN));

// The file: the shapes and stamps first, then the flags by English name.
// The flags' groups, for the editor's tabs (owner 2026-12-04): a country (and a territory with its own flag), a region (a part of a
// country with its own flag), an organization, an empire, an order (the Templars, the Crusaders and the military orders), a pirate
// flag or an old state. The hand-drawn flags go by their code: empire-..., org-..., pirate-..., state-..., the rest are orders.
const REGIONS = new Set(['gb-eng', 'gb-sct', 'gb-wls', 'gb-nir', 'es-ct', 'es-pv', 'es-ga', 'sh-ac', 'sh-hl', 'sh-ta']);
const ORGANIZATIONS = new Set(['eu', 'un', 'asean', 'arab', 'cefta', 'eac', 'pc']);
for (const code of [...REGIONS, ...ORGANIZATIONS]) if (!flags.some((f) => f.code === code)) throw new Error(`a grouped flag is not in the list: ${code}`);
const hand = new Set(HAND_FLAGS.map((h) => h.code));
const groupOf = (code) => {
    if (hand.has(code)) {
        const prefix = code.split('-')[0];
        return { empire: 'empire', org: 'org', pirate: 'pirate', state: 'state' }[prefix] ?? 'order';
    }
    return REGIONS.has(code) ? 'region' : ORGANIZATIONS.has(code) ? 'org' : 'country';
};
const looks = [...drawn.map((d) => d.look), ...flags.map(({ code, name, layers }) => ({ id: `flag:${code}`, kind: 'flag', group: groupOf(code), name, layers }))];
const text = JSON.stringify({ version: 1, looks });
fs.writeFileSync(OUT_JSON, `${text}\n`);

for (let page = 0; page * PER_PAGE < flags.length; page++) {
    const part = flags.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
    let y = 10;
    let body = '';
    for (const { code, name, f, art, picture, rowPng } of part) {
        body += sheetRow(y, code, name.EN, f, art, picture, rowPng);
        y += RH + ROW_GAP;
    }
    const width = LABEL + THUMB + 12 + RW + 10;
    const sheet = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${y}"><rect width="100%" height="100%" fill="#1b2a33"/>${body}</svg>`;
    const png = new Resvg(sheet, { fitTo: { mode: 'zoom', value: 2 }, font: { loadSystemFonts: true } }).render().asPng();
    fs.writeFileSync(path.join(SHEET, `flags-${page + 1}.png`), png);
}

// One more sheet page: the shapes and the stamps on the row in the game's own-row colour (green at 25% over the tab's dark blue),
// each repeated along the row as the CSS repeats it.
{
    let y = 10;
    let body = '';
    drawn.forEach(({ look, w, body: art }, i) => {
        const x = LABEL + THUMB + 12;
        body += `<text x="8" y="${y + 21}" font-family="Arial" font-size="13" fill="#fff">${esc(`${look.id}  ${look.name.EN} / ${look.name.RU}`)}</text>`;
        body += `<defs><pattern id="p${i}" patternUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${RH}">${art}</pattern></defs>`;
        body += `<rect x="${x}" y="${y}" width="${RW}" height="${RH}" rx="3.3" fill="#1d3a2f"/><rect x="${x}" y="${y}" width="${RW}" height="${RH}" rx="3.3" fill="url(#p${i})"/>`;
        y += RH + ROW_GAP;
    });
    const width = LABEL + THUMB + 12 + RW + 10;
    const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${y}"><rect width="100%" height="100%" fill="#1b2a33"/>${body}</svg>`;
    fs.writeFileSync(path.join(SHEET, 'shapes-and-stamps.png'), new Resvg(sheet, { fitTo: { mode: 'zoom', value: 2 }, font: { loadSystemFonts: true } }).render().asPng());
}

const folderBytes = fs.readdirSync(OUT_FLAGS).reduce((sum, name) => sum + fs.statSync(path.join(OUT_FLAGS, name)).size, 0);
console.log(`flags: ${flags.length} (${Object.entries(kinds).map(([k, n]) => `${n} ${k}`).join(', ')})`);
console.log(`wrote ${path.relative(ROOT, OUT_FLAGS)}: ${fs.readdirSync(OUT_FLAGS).length} files, ${Math.round(folderBytes / 1024)} KB`);
console.log(`wrote ${path.relative(ROOT, OUT_JSON)}: ${looks.length} looks, ${Math.round(text.length / 1024)} KB`);
console.log(`check sheet: ${Math.ceil(flags.length / PER_PAGE)} pages in ${path.relative(ROOT, SHEET)}`);
