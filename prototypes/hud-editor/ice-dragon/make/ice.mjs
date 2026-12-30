// The ice sculptor (idea page of the Ice theme): the small sculptor of the Demonic theme, with what the game's ice skins are made of. Ice is cut
// in flat pieces: each has one light of its own, a bright line where two pieces meet outwards and a deep blue crack where they meet inwards.
// The steel under it wears frost. No browser: resvg draws the outlines, the rest is sums.
import { Art, MATERIAL, blur, rgb, png } from '../../demonic/make/sculpt.mjs';
export { png, rgb, blur };

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (x, y, s) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
function value(x, y, s) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return mix(mix(hash(xi, yi, s), hash(xi + 1, yi, s), u), mix(hash(xi, yi + 1, s), hash(xi + 1, yi + 1, s), u), v); }
const fbm = (x, y, s, n = 3) => { let sum = 0, amp = 0.5, all = 0; for (let i = 0; i < n; i++) { sum += amp * value(x, y, s + i * 17); all += amp; x *= 2.03; y *= 2.03; amp *= 0.5; } return sum / all; };

MATERIAL.steel = { dark: '#15171b', mid: '#3a3e45', light: '#7d828c', edge: '#dfe8f4', shine: 0.4, rough: 0.16 };

// from the deepest shade to the light, measured on Smoky, Hammer and Magnum IC
const RAMP = [[0, '#0b3c5a'], [0.2, '#1a76a8'], [0.4, '#4f9fd6'], [0.58, '#8fb9ee'], [0.76, '#c4d3fa'], [0.92, '#e6ecff'], [1, '#ffffff']].map(([t, c]) => [t, rgb(c)]);
const ice = (v) => { v = clamp(v); for (let i = 1; i < RAMP.length; i++) if (v <= RAMP[i][0]) { const [a, A] = RAMP[i - 1], [b, B] = RAMP[i], t = (v - a) / (b - a); return [0, 1, 2].map((c) => mix(A[c], B[c], t)); } return RAMP.at(-1)[1]; };
const CRACK = rgb('#07405f'), WHITE = rgb('#f6f9ff'), CYAN = rgb('#4fd6ff');
const L = (() => { const v = [-0.46, -0.74, 0.5], q = Math.hypot(...v); return v.map((n) => n / q); })();

// the outline of a rock: corners round an ellipse, none of them quite where it should be
export const blob = (x, y, rx, ry, n = 6, seed = 1, turn = 0) => { const all = Array.from({ length: n + 1 }, (_, i) => { const a = (i + 0.9 * hash(i, 5, seed)) / (n + 1) * 2 * Math.PI + turn + hash(1, 7, seed), r = 0.78 + 0.36 * hash(i, 6, seed); return [x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r]; }); let hull = [...all]; for (let again = true; again && hull.length > 4;) { again = false; for (let i = 0; i < hull.length; i++) { const p = hull.at(i - 1), q = hull[i], r = hull[(i + 1) % hull.length], turned = (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]); if (turned <= 0.04 * rx * ry) { hull.splice(i, 1); again = true; break; } } } return hull; };

export class Ice extends Art {
    // the light of one flat piece
    face(nx, ny, nz, { tone = 1, cold = 0 } = {}) { const q = 1 / Math.hypot(nx, ny, nz), lit = (nx * L[0] + ny * L[1] + nz * L[2]) * q; return (0.2 + 0.86 * clamp(0.5 + 0.62 * (lit - 0.28))) * tone - 0.12 * cold; }
    // one pixel of a piece, laid down
    dot(o, u, v, light, cover, { cold = 0, seed = 1 } = {}) {
        const mist = step(0.52, 0.8, fbm(u * 0.16, v * 0.16, seed + 31)), [r, g, b] = ice(light + 0.09 * (fbm(u * 0.32, v * 0.32, seed + 5) - 0.5)), q = clamp(0.4 * mist * (1 - Math.abs(light - 0.6)) + cold * 0.45);
        [r, g, b].forEach((p, i) => { this.c[i][o] = mix(this.c[i][o], mix(p, CYAN[i], q), cover); }); this.a[o] = Math.max(this.a[o], cover + this.a[o] * (1 - cover));
    }
    line(o, colour, much) { for (let i = 0; i < 3; i++) this.c[i][o] = mix(this.c[i][o], colour[i], clamp(much)); }
    shadow(m, lift, shade) { const { W, H, k } = this; if (lift <= 0) return; const s = blur(m, W, H, lift * k * 0.8), dx = Math.round(lift * k * 0.35), dy = Math.round(lift * k * 0.6); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x, q = 1 - shade * clamp(1.25 * s[clamp(y - dy, 0, H - 1) * W + clamp(x - dx, 0, W - 1)]); if (q < 1) { this.c[0][o] *= q ** 1.3; this.c[1][o] *= q; this.c[2][o] *= q ** 0.62; } } }

    // A shape broken in flat pieces, each about `size` wide. r: how wide its slope to the edge is; tilt: how unlike each other the pieces lie;
    // cracks: how many of the lines between them are cracks.
    chunk(inside, { r = 3, size = 6, seed = 1, tilt = 0.5, cracks = 0.24, tone = 1, cold = 0, lift = 1.1, shade = 0.7, wide = 0.3, solid = 1, few = 0.3 } = {}) {
        const { W, H, k } = this, { m, h, box } = this.slab(inside, { r }), s = size * k, cols = Math.ceil(W / s) + 3, rows = Math.ceil(H / s) + 3, n = cols * rows;
        this.shadow(m, lift, shade);
        const px = new Float32Array(n), py = new Float32Array(n), gx = new Float32Array(n), gy = new Float32Array(n), all = new Float32Array(n);
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const c = j * cols + i; px[c] = (i - 1 + 0.08 + 0.84 * hash(i, j, seed)) * s; py[c] = (j - 1 + 0.08 + 0.84 * hash(i, j, seed + 3)) * s; if (hash(i, j, seed + 19) < few && (i + j) % 2) px[c] = py[c] = -1e6; }
        const [x0, y0, x1, y1] = box, own = new Int32Array(W * H).fill(-1), edge = new Float32Array(W * H), next = new Int32Array(W * H);
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
            const o = y * W + x; if (m[o] <= 0) continue; const ci = Math.floor(x / s) + 1, cj = Math.floor(y / s) + 1; let best = 1e9, a = 0;
            for (let j = Math.max(0, cj - 2); j <= Math.min(rows - 1, cj + 2); j++) for (let i = Math.max(0, ci - 2); i <= Math.min(cols - 1, ci + 2); i++) { const c = j * cols + i, d = (px[c] - x) ** 2 + (py[c] - y) ** 2; if (d < best) { best = d; a = c; } }
            let e = 1e9, b = a; for (let j = Math.max(0, cj - 2); j <= Math.min(rows - 1, cj + 2); j++) for (let i = Math.max(0, ci - 2); i <= Math.min(cols - 1, ci + 2); i++) { const c = j * cols + i; if (c === a) continue; const d = ((px[c] - x) ** 2 + (py[c] - y) ** 2 - best) / (2 * Math.hypot(px[c] - px[a], py[c] - py[a])); if (d < e) { e = d; b = c; } }
            own[o] = a; edge[o] = e; next[o] = b;
            gx[a] += (h[o + (x < W - 1 ? 1 : 0)] - h[o - (x ? 1 : 0)]) * k / 2; gy[a] += (h[o + (y < H - 1 ? W : 0)] - h[o - (y ? W : 0)]) * k / 2; all[a]++;
        }
        const nx = new Float32Array(n), ny = new Float32Array(n), light = new Float32Array(n);
        for (let c = 0; c < n; c++) { if (!all[c]) continue; nx[c] = -0.85 * clamp(gx[c] / all[c], -1.6, 1.6) + tilt * (hash(c, 1, seed + 7) - 0.5) * 2; ny[c] = -0.85 * clamp(gy[c] / all[c], -1.6, 1.6) + tilt * (hash(c, 2, seed + 7) - 0.5) * 2; light[c] = this.face(nx[c], ny[c], 1, { tone, cold }); }
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
            const o = y * W + x, a = own[o]; if (a < 0) continue; const b = next[o], u = x / k, v = y / k, along = ((x - px[a]) * nx[a] + (y - py[a]) * ny[a]) / s;
            this.dot(o, u, v, light[a] + 0.1 * along, m[o] * solid, { cold, seed });
            // where two pieces meet
            const dx = px[b] - px[a], dy = py[b] - py[a], q = Math.hypot(dx, dy) || 1, out = all[b] ? ((nx[b] - nx[a]) * dx + (ny[b] - ny[a]) * dy) / q : 0.4, split = hash(Math.min(a, b), Math.max(a, b), seed + 11) < cracks, w = wide * k;
            if (split) { this.line(o, CRACK, 0.86 * m[o] * (1 - step(w * 0.7, w * 1.5, edge[o]))); this.line(o, WHITE, 0.5 * m[o] * step(w * 1.1, w * 1.7, edge[o]) * (1 - step(w * 1.7, w * 3, edge[o])) * clamp(-(dx * L[0] + dy * L[1]) / q + 0.2)); }
            else if (out > 0) this.line(o, WHITE, (0.35 + 0.55 * clamp(out)) * m[o] * (1 - step(w * 0.25, w * 1.35, edge[o])));
            else this.line(o, CRACK, 0.5 * clamp(-out * 1.4) * m[o] * (1 - step(w * 0.4, w * 1.6, edge[o])));
        }
        return this.border(m, box);
    }
    // the lit upper edge of a piece of ice, and the light that comes through its lower one
    border(m, [x0, y0, x1, y1]) {
        const { W, H, k } = this, d = Math.max(1, Math.round(0.34 * k));
        for (let y = Math.max(d, y0); y < Math.min(H - d, y1); y++) for (let x = Math.max(d, x0); x < Math.min(W - d, x1); x++) { const o = y * W + x; if (m[o] <= 0) continue; const up = clamp(m[o] - m[(y - d) * W + x - d]), low = clamp(m[o] - m[(y + d) * W + x + d]); if (up > 0) this.line(o, WHITE, 0.8 * up); else if (low > 0) this.line(o, CYAN, 0.34 * low); }
        return this;
    }
    // Pieces with corners of their own, [x, y, height] each: a shard, a head. Every piece must bulge outwards.
    pieces(faces, { tone = 1, cold = 0, seed = 1, wide = 0.26, lift = 0.9, shade = 0.6, edge = 1 } = {}) {
        const { W, H, k } = this, m = new Float32Array(W * H), sides = new Map(), key = (p, q) => [p, q].map((c) => `${c[0].toFixed(2)},${c[1].toFixed(2)}`).sort().join('|');
        const all = faces.map((points, f) => {
            let [nx, ny, nz] = [0, 0, 0]; points.forEach(([x, y, z], i) => { const [a, b, c] = points[(i + 1) % points.length]; nx += (y - b) * (z + c); ny += (z - c) * (x + a); nz += (x - a) * (y + b); });
            // turned towards the eye, and gone round the same way
            const turn = nz < 0 ? -1 : 1, list = turn < 0 ? [...points].reverse() : points, q = Math.hypot(nx, ny, nz) || 1; [nx, ny, nz] = [nx, ny, nz].map((v) => (v * turn) / q);
            const lines = list.map((p, i) => { const r = list[(i + 1) % list.length], dx = r[0] - p[0], dy = r[1] - p[1], l = Math.hypot(dx, dy) || 1; return { id: key(p, r), x: p[0] * k, y: p[1] * k, nx: -dy / l, ny: dx / l }; });
            const xs = points.map((p) => p[0] * k), ys = points.map((p) => p[1] * k), one = { n: [nx, ny, nz], lines, box: [Math.max(0, Math.floor(Math.min(...xs)) - 2), Math.max(0, Math.floor(Math.min(...ys)) - 2), Math.min(W, Math.ceil(Math.max(...xs)) + 3), Math.min(H, Math.ceil(Math.max(...ys)) + 3)], mid: [xs.reduce((a, b) => a + b) / xs.length, ys.reduce((a, b) => a + b) / ys.length] };
            for (const l of lines) sides.set(l.id, [...(sides.get(l.id) ?? []), one]);
            return one;
        });
        const walk = (one, act) => { const [x0, y0, x1, y1] = one.box; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { let d = 1e9, at = null; for (const l of one.lines) { const e = (x - l.x) * l.nx + (y - l.y) * l.ny; if (e < d) { d = e; at = l; } } if (d > -1.5) act(y * W + x, x, y, d, at); } };
        for (const one of all) walk(one, (o, x, y, d) => { m[o] = Math.max(m[o], clamp(d + 0.5)); });
        // (between two pieces nothing shows through)
        for (const one of all) walk(one, (o, x, y, d, at) => { if (sides.get(at.id).length > 1) m[o] = Math.max(m[o], clamp(d + 1.5)); });
        this.shadow(m, lift, shade);
        for (const pass of [0, 1]) for (const one of all) { const [nx, ny, nz] = one.n, light = (one.light = this.face(nx, ny, nz, { tone, cold })), far = Math.max(...one.box.slice(2)) && Math.hypot(one.box[2] - one.box[0], one.box[3] - one.box[1]); walk(one, (o, x, y, d) => { const cover = pass ? clamp(d + 0.5) : clamp(d + 1.5) * m[o]; if (cover <= 0) return; this.dot(o, x / k, y / k, light + 0.2 * ((x - one.mid[0]) * nx + (y - one.mid[1]) * ny) / far, cover, { cold, seed }); }); }
        for (const one of all) walk(one, (o, x, y, d, at) => {
            const two = sides.get(at.id), w = wide * k; if (d < -0.5) return;
            if (two.length === 1) { const lit = -(at.nx * L[0] + at.ny * L[1]); this.line(o, lit < 0 ? WHITE : CYAN, edge * (lit < 0 ? 0.35 + 0.5 * -lit : 0.3) * clamp(d + 0.5) * (1 - step(w * 0.7, w * 1.7, d))); return; }
            const other = two[0] === one ? two[1] : two[0], out = -((other.n[0] - one.n[0]) * at.nx + (other.n[1] - one.n[1]) * at.ny);
            this.line(o, out > 0 ? WHITE : CRACK, edge * (out > 0 ? (0.3 + 0.75 * clamp(out)) * (0.35 + 0.8 * clamp(Math.max(one.light, other.light))) : 0.75 * clamp(-out * 1.5)) * clamp(d + 1) * (1 - step(w * 0.35, w * 1.3, d)));
        });
        return this;
    }
    // A rock of ice as the skins have them: slopes all round, and a flat bright top broken once. slope: how wide the slopes are; rise: how steep.
    rock(points, { slope = 0, rise = 0.8, seed = 1, lean = 0.12, split = true, ...more } = {}) {
        const n = points.length, dx = (hash(7, 1, seed) - 0.5) * 0.5, dy = (hash(7, 2, seed) - 0.5) * 0.3, xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, wx = (x1 - x0) / 2, wy = (y1 - y0) / 2, s = slope || 0.42 * Math.min(wx, wy);
        const top = points.map(([x, y], i) => { const q = 0.7 + 0.6 * hash(i, 1, seed); return [cx + (x - cx) * (1 - q * s / wx) + (dx - lean) * s, cy + (y - cy) * (1 - q * s / wy) + (dy - lean * 1.6) * s, s * rise]; });
        const faces = points.map((p, i) => { const j = (i + 1) % n; return [[...p, 0], [...points[j], 0], top[j], top[i]]; });
        if (!split || n < 5) faces.push(top);
        else { const a = Math.floor(hash(3, 3, seed) * n), half = Math.floor(n / 2), b = (a + half) % n, up = (hash(4, 4, seed) < 0.75 ? 1 : -1) * 0.14 * Math.min(wx, wy); for (const c of [a, b]) top[c][2] += up; const go = (f, t) => { const l = []; for (let i = f; ; i = (i + 1) % n) { l.push(top[i]); if (i === t) return l; } }; faces.push(go(a, b), go(b, a)); }
        return this.pieces(faces, { seed, ...more });
    }
    // rocks from a list of [x, y, half wide, half high, corners, turn], the first at the back
    rocks(list, { seed = 1, ...more } = {}) { list.forEach(([x, y, rx, ry, n = 6, turn = 0], i) => this.rock(blob(x, y, rx, ry, n, seed + i * 7, turn), { seed: seed + i * 7, cold: hash(i, 9, seed) < 0.22 ? 0.75 : 0, tone: hash(i, 9, seed) < 0.22 ? 0.86 : 1, ...more })); return this; }
    // A shard: it grows from the line a to b, and ends at `tip`. high: how far its ridge stands out; at: where the ridge is, from a to b.
    shard(a, b, tip, { high = 0.5, at = 0.42, body = 0.42, swell = 0.06, ...more } = {}) {
        const w = Math.hypot(b[0] - a[0], b[1] - a[1]), l = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], foot = l(a, b, at), z = w * high, out = (p, s) => [p[0] + (b[0] - a[0]) * swell * s, p[1] + (b[1] - a[1]) * swell * s];
        const a1 = out(l(a, tip, body), -1), b1 = out(l(b, tip, body * 0.86), 1), r0 = [...foot, z * 0.86], r1 = [...l(foot, tip, body * 1.12), z * 0.8], end = [...tip, 0], A = [...a, 0], B = [...b, 0], A1 = [...a1, 0], B1 = [...b1, 0];
        return this.pieces([[A, A1, r1, r0], [A1, end, r1], [r0, r1, B1, B], [r1, end, B1]], more);
    }
    // rime on a glass: thick at the outer edge of this ring round (x, y), from r1 in to r0
    rime(x0, y0, r0, r1, much = 0.8, seed = 1) { const { W, H, k } = this, C = rgb('#dfe9fb'); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = x / k - x0, v = y / k - y0, d = Math.hypot(u, v); if (d < r0 || d > r1) continue; const o = y * W + x, t = (d - r0) / (r1 - r0), w = Math.atan2(v, u) * r1, n = fbm(w * 0.5, d * 0.14, seed, 4), a = much * step(0.42, 0.95, t * 0.95 + (n - 0.5) * 1.1) * (0.55 + 0.45 * value(u * 2.2, v * 2.2, seed + 5)), all = a + this.a[o] * (1 - a); if (all <= 0) continue; for (let i = 0; i < 3; i++) this.c[i][o] = (C[i] * a + this.c[i][o] * this.a[o] * (1 - a)) / all; this.a[o] = all; } return this; }
    // Frost on what lies under this outline: it creeps in from the edge and stays in the scratches.
    frost(inside, { much = 0.85, far = 4, seed = 1, top = 0.4 } = {}) {
        const { W, H, k } = this, { m, d } = this.slab(inside, { r: 1 }), C = rgb('#dbe7fb');
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x; if (m[o] <= 0 || this.a[o] <= 0) continue; const u = x / k, v = y / k, near = 1 - clamp(d[o] / (far * k)), n = fbm(u * 0.28, v * 0.28, seed, 4), fine = value(u * 2.6, v * 2.6, seed + 9);
            const scratch = step(0.9, 0.97, value(u * 0.32 + v * 1.5, v * 0.2 - u * 0.1, seed + 21)) * 0.28, up = step(0.2, 0.75, near + (n - 0.5) * 1.5 + top * (0.5 - v / this.h)); this.line(o, C, m[o] * clamp(much * up * (0.5 + 0.7 * fine) + scratch)); }
        return this;
    }
    // A sign as a cut gem in one colour: lit from the top left, a cut across it, a bright edge.
    gem(inside, hex, { halo = 0.4, spread = 1.8, free = 0.35, cut = true } = {}) {
        const { W, H, k } = this, { m, d, box: [x0, y0, x1, y1] } = this.slab(inside, { r: 1 }), C = rgb(hex), high = C.map((v) => mix(v, 1, 0.55)), low = C.map((v) => v * 0.55), dx = Math.max(1, Math.round(0.42 * k));
        if (halo > 0) this.fire(m, { hot: hex, mid: hex, cold: hex, halo: hex, much: halo, spread, free, wide: 1 });
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const o = y * W + x; if (m[o] <= 0) continue; const t = ((x - x0) / (x1 - x0) + (y - y0) / (y1 - y0)) / 2, half = cut && (x - x0) / (x1 - x0) * 0.9 + (y - y0) / (y1 - y0) * 1.25 < 0.98 ? 0.16 : 0, q = clamp(0.9 - t * 1.1 + half * 1.6), up = clamp(m[o] - m[Math.max(0, y - dx) * W + Math.max(0, x - dx)]), down = clamp(m[o] - m[Math.min(H - 1, y + dx) * W + Math.min(W - 1, x + dx)]);
            for (let i = 0; i < 3; i++) { let v = q > 0.5 ? mix(C[i], high[i], (q - 0.5) * 1.1) : mix(low[i], C[i], 0.45 + q * 1.1); v = mix(v, high[i] * 0.4 + 0.6, up * 0.75); v = mix(v, low[i], down * 0.6); this.c[i][o] = mix(this.c[i][o], clamp(v), m[o]); } this.a[o] = Math.max(this.a[o], m[o]); }
        return this;
    }
    // the cold light of the eyes and the vents
    glow(inside, more = {}) { return this.fire(inside, { hot: '#d9fdff', mid: '#23dcff', cold: '#0786d8', halo: '#0aa8ff', wide: 1, spread: 1.8, much: 0.6, ...more }); }
    // a hole in the steel: a cold dark that has no blue of its own, for the colour of a side stands on it
    pit(inside, more = {}) { return this.hollow(inside, { colour: '#10141a', deep: 1.8, solid: 0.9, ...more }); }
}
