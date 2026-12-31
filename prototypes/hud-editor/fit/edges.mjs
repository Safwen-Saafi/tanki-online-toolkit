// Where the rails of a picture end: down its middle column and across its middle row, the first pixel from each side that is near the colour of the
// hole. node edges.mjs <file> [cells across] [cells down] [cell]
import { THEMES, picture } from './parts.mjs';
const [file, across = 1, down = 1, cell = 0] = [process.argv[2], ...process.argv.slice(3).map(Number)];
for (const theme of THEMES) { const p = picture(theme, file), w = p.w / across, h = p.h / down, left = (cell % across) * w, top = Math.floor(cell / across) * h, at = (x, y) => { const o = ((top + Math.floor(y)) * p.w + left + Math.floor(x)) * 4; return [...p.px.subarray(o, o + 4)]; };
    const lum = (c) => (c[3] < 40 ? 999 : Math.max(c[0], c[1], c[2])), cols = [0.4, 0.45, 0.5, 0.55, 0.6].map((s) => s * w), rows = [0.4, 0.45, 0.5, 0.55, 0.6].map((s) => s * h);
    const hole = lum(at(w / 2, h / 2)), like = (c) => Math.abs(lum(c) - hole) < 26 && c[3] > 200;
    const first = (get, n, back) => { for (let i = 0; i < n; i++) { const k = back ? n - 1 - i : i; if (get(k) && get(back ? k - 1 : k + 1)) return back ? k + 1 : k; } return -1; };
    const T = cols.map((x) => first((y) => like(at(x, y)), h, false)), B = cols.map((x) => first((y) => like(at(x, y)), h, true)), L = rows.map((y) => first((x) => like(at(x, y)), w, false)), R = rows.map((y) => first((x) => like(at(x, y)), w, true));
    console.log(theme.padEnd(12), `${w}x${h}`, 'hole', at(w / 2, h / 2).join(), 'top', T.join(), 'bottom', B.join(), 'left', L.join(), 'right', R.join()); }
