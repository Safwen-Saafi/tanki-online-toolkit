// A small sculptor for the theme's pictures (idea page only, nothing of the extension). A part is built from layers of a material (hide,
// iron, bone, blood), each with a height of its own; light from the top left makes its edges and dents, as the skins of the game are
// painted. Fire is added on top and throws its red on what is round it. No browser: resvg draws the outlines, the rest is sums.
import { Resvg } from '@resvg/resvg-js';
import zlib from 'node:zlib';
import fs from 'node:fs';

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

// ---------- noise ----------
const hash = (x, y, s) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
function value(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return mix(mix(hash(xi, yi, s), hash(xi + 1, yi, s), u), mix(hash(xi, yi + 1, s), hash(xi + 1, yi + 1, s), u), v);
}
const fbm = (x, y, s, n = 4) => { let sum = 0, amp = 0.5, all = 0; for (let i = 0; i < n; i++) { sum += amp * value(x, y, s + i * 17); all += amp; x *= 2.03; y *= 2.03; amp *= 0.5; } return sum / all; };
// how far from the edge between two cells
function cells(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y); let a = 9, b = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const d = Math.hypot(xi + i + hash(xi + i, yi + j, s) - x, yi + j + hash(xi + i, yi + j, s + 5) - y);
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    return b - a;
}

// ---------- sums on whole pictures ----------
function boxed(src, W, H, r) {
    if (r < 1) return src;
    const tmp = new Float32Array(src.length), out = new Float32Array(src.length), k = 1 / (2 * r + 1);
    for (let y = 0; y < H; y++) { let sum = 0; const o = y * W; for (let x = -r; x <= r; x++) sum += src[o + clamp(x, 0, W - 1)]; for (let x = 0; x < W; x++) { tmp[o + x] = sum * k; sum += src[o + Math.min(W - 1, x + r + 1)] - src[o + Math.max(0, x - r)]; } }
    for (let x = 0; x < W; x++) { let sum = 0; for (let y = -r; y <= r; y++) sum += tmp[clamp(y, 0, H - 1) * W + x]; for (let y = 0; y < H; y++) { out[y * W + x] = sum * k; sum += tmp[Math.min(H - 1, y + r + 1) * W + x] - tmp[Math.max(0, y - r) * W + x]; } }
    return out;
}
export const blur = (src, W, H, sigma) => { const r = Math.round(sigma * 0.94); return boxed(boxed(boxed(src, W, H, r), W, H, r), W, H, r); };
// how deep inside the shape each pixel is
function depth(m, W, H) {
    const INF = 1e12, f = new Float64Array(W * H);
    for (let i = 0; i < f.length; i++) f[i] = m[i] > 0.5 ? INF : 0;
    const n = Math.max(W, H), v = new Int32Array(n), z = new Float64Array(n + 1), row = new Float64Array(n), d = new Float64Array(n);
    const line = (len) => {
        let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
        for (let q = 1; q < len; q++) { let s; do { const p = v[k]; s = (row[q] + q * q - row[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
        k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + row[v[k]]; }
    };
    for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) row[y] = f[y * W + x]; line(H); for (let y = 0; y < H; y++) f[y * W + x] = d[y]; }
    for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) row[x] = f[y * W + x]; line(W); for (let x = 0; x < W; x++) f[y * W + x] = d[x]; }
    return Float32Array.from(f, (q) => Math.sqrt(Math.min(q, 1e9)));
}

// ---------- the materials: dark, middle, light, and the worn edge ----------
export const MATERIAL = {
    hide: { dark: '#0b0c06', mid: '#262a18', light: '#545a3a', edge: '#a9aa8c', shine: 0.26, rough: 0.24 },
    iron: { dark: '#0d0c12', mid: '#2a2934', light: '#565566', edge: '#b4b3c8', shine: 0.42, rough: 0.14 },
    bone: { dark: '#24170e', mid: '#8f7654', light: '#e2d0ac', edge: '#fff4da', shine: 0.45, rough: 0.1 },
    flesh: { dark: '#120406', mid: '#3a0c0e', light: '#6d1812', edge: '#8f2a1c', shine: 0.3, rough: 0.35 },
    black: { dark: '#060403', mid: '#0e0a09', light: '#1b1412', edge: '#2a1f1c', shine: 0.1, rough: 0.2 },
};

export class Art {
    // w and h in the game's interface pixels; `out` pixels of the picture for each, `more` samples for each of those
    constructor(w, h, out = 4, more = 2) { this.w = w; this.h = h; this.out = out; this.more = more; this.k = out * more; this.W = Math.round(w * this.k); this.H = Math.round(h * this.k); const n = this.W * this.H; this.c = [0, 1, 2].map(() => new Float32Array(n)); this.a = new Float32Array(n); }

    // an outline, as SVG in the part's own pixels
    mask(inside) {
        const all = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.w} ${this.h}" width="${this.W}" height="${this.H}" fill="#fff">${inside}</svg>`, { font: { loadSystemFonts: false } }).render().pixels;
        const m = new Float32Array(this.W * this.H);
        for (let i = 0; i < m.length; i++) m[i] = all[i * 4 + 3] / 255;
        return m;
    }
    // a flat shape with a bevel: `r` wide, `round` or straight
    slab(inside, { r = 2, round = true, up = 1 } = {}) {
        const { W, H } = this, m = typeof inside === 'string' ? this.mask(inside) : inside, hi = new Float32Array(m.length), px = r * this.k, d = new Float32Array(m.length);
        let x0 = W, y0 = H, x1 = 0, y1 = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        const box = [x0, y0, x1 + 1, y1 + 1]; x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(W, x1 + 3); y1 = Math.min(H, y1 + 3); const w = x1 - x0, tall = y1 - y0;
        if (w > 0 && tall > 0) { const part = new Float32Array(w * tall); for (let y = 0; y < tall; y++) part.set(m.subarray((y + y0) * W + x0, (y + y0) * W + x1), y * w); const deep = depth(part, w, tall); for (let y = 0; y < tall; y++) d.set(deep.subarray(y * w, (y + 1) * w), (y + y0) * W + x0); }
        for (let i = 0; i < m.length; i++) { const x = clamp(d[i] / px); hi[i] = up * r * (round ? Math.sqrt(1 - (1 - x) ** 2) : x); }
        return { m, h: hi, d, box };
    }
    // A horn, claw or tooth along a curve: round all over, from w0 thick at its foot to a point.
    horn(points, w0, { w1 = 0, ribs = 0, deep = 0.12, belly = 0, flat = false } = {}) {
        const { W, H, k } = this, m = new Float32Array(W * H), hi = new Float32Array(W * H), t = new Float32Array(W * H), N = 90, line = [];
        const [a, b, c] = points.length === 3 ? points : [points[0], [(points[0][0] + points[1][0]) / 2, (points[0][1] + points[1][1]) / 2], points[1]];
        for (let i = 0; i <= N; i++) { const s = i / N, q = 1 - s; line.push([(q * q * a[0] + 2 * q * s * b[0] + s * s * c[0]) * k, (q * q * a[1] + 2 * q * s * b[1] + s * s * c[1]) * k, (mix(w0, w1, s ** 1.25) + belly * Math.sin(Math.PI * s)) * k / 2]); }
        const xs = line.map((p) => p[0]), ys = line.map((p) => p[1]), pad = w0 * k + 3;
        for (let y = Math.max(0, Math.floor(Math.min(...ys) - pad)); y < Math.min(H, Math.max(...ys) + pad); y++) for (let x = Math.max(0, Math.floor(Math.min(...xs) - pad)); x < Math.min(W, Math.max(...xs) + pad); x++) {
            let best = -1e9, at = 0, wide = 1, off = 0, near = 0, top = -1e9;
            for (let i = 0; i <= N; i += 6) { const p = line[i], q = p[2] - Math.hypot(x - p[0], y - p[1]); if (q > top) { top = q; near = i; } }
            if (top < -0.25 * k * w0 - 6) continue;
            for (let i = Math.max(0, near - 6); i <= Math.min(N, near + 6); i++) { const p = line[i], d = Math.hypot(x - p[0], y - p[1]), q = p[2] - d; if (q > best) { best = q; at = i; wide = p[2]; off = d; } }
            const o = y * W + x, s = at / N;
            if (flat && at === 0 && (x - line[0][0]) * (line[3][0] - line[0][0]) + (y - line[0][1]) * (line[3][1] - line[0][1]) < 0) continue;
            m[o] = clamp(best + 0.5); t[o] = s;
            if (m[o] > 0) { const rib = ribs ? 1 - deep * (1 - Math.abs(Math.sin(Math.PI * ribs * s ** 0.85))) ** 3 * 2 * (1 - s) : 1; hi[o] = Math.sqrt(Math.max(0, wide * wide - off * off)) / k * rib; }
        }
        return { m, h: hi, t, box: [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad] };
    }

    // Lays a shape down in a material. warm: how much red light it gets from below; tone: lighter or darker; lift: its shadow on what is under it
    lay(shape, name, opts = {}) {
        if (!shape.box) return this.laid(shape, name, opts);
        const { W, H, k } = this, far = Math.ceil(6 * k), x0 = Math.max(0, Math.floor(shape.box[0]) - far), y0 = Math.max(0, Math.floor(shape.box[1]) - far), x1 = Math.min(W, Math.ceil(shape.box[2]) + far), y1 = Math.min(H, Math.ceil(shape.box[3]) + far), w = x1 - x0, h = y1 - y0;
        if (w <= 0 || h <= 0) return this;
        const cut = (from) => { const to = new Float32Array(w * h); for (let y = 0; y < h; y++) to.set(from.subarray((y + y0) * W + x0, (y + y0) * W + x1), y * w); return to; };
        const part = Object.assign(Object.create(Art.prototype), { W: w, H: h, k, dx: x0, dy: y0, c: this.c.map(cut), a: cut(this.a) });
        part.laid({ m: cut(shape.m), h: cut(shape.h), t: shape.t && cut(shape.t) }, name, opts);
        const back = (from, to) => { for (let y = 0; y < h; y++) to.set(from.subarray(y * w, (y + 1) * w), (y + y0) * W + x0); };
        part.c.forEach((c, i) => back(c, this.c[i])); back(part.a, this.a);
        return this;
    }
    laid(shape, name, { seed = 1, grain = 1, warm = 0, tone = 1, lift = 1.2, shade = 0.75, veins = 0, wear = 1, solid = 1, tint = null } = {}) {
        const { W, H, k, dx: left = 0, dy: over = 0 } = this, M = MATERIAL[name], { m, t } = shape;
        const [dark, mid, light, edge] = [M.dark, M.mid, M.light, M.edge].map(rgb), red = rgb('#ff3a08');
        // its shadow on the layers below
        if (lift > 0) { const s = blur(m, W, H, lift * k * 0.8), dx = Math.round(lift * k * 0.35), dy = Math.round(lift * k * 0.6); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x, q = 1 - shade * clamp(1.25 * s[clamp(y - dy, 0, H - 1) * W + clamp(x - dx, 0, W - 1)]); for (const c of this.c) c[o] *= q; } }
        const h = Float32Array.from(shape.h);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const o = y * W + x; if (m[o] <= 0) continue; const u = (x + left) / k, v = (y + over) / k;
            if (name === 'hide') { const bx = fbm(u * 0.1, v * 0.1, seed + 9), by = fbm(u * 0.1 + 7, v * 0.1, seed + 11), fold = 1 - Math.abs(2 * fbm(u * 0.085 + 1.2 * bx, v * 0.085 + 1.2 * by, seed + 21, 2) - 1); h[o] += grain * (0.75 * fbm(u * 0.13, v * 0.13, seed, 3) + 0.05 * fbm(u * 0.9, v * 0.9, seed + 3, 2) + 0.42 * step(0.6, 1, fold)); const c = cells(u * 0.1 + 1.2 * bx, v * 0.1 + 1.2 * by, seed + 2); h[o] -= grain * 0.26 * (1 - step(0, 0.07, c)) * step(0.4, 0.6, fbm(u * 0.08, v * 0.08, seed + 40)); if (veins) h[o] += veins * step(0.86, 1, fold); }
            else if (name === 'iron') h[o] += grain * (0.12 * fbm(u * 0.3, v * 0.3, seed) + 0.03 * fbm(u * 1.6, v * 1.6, seed + 4) - 0.1 * step(0.8, 0.92, value(u * 0.5 + v * 0.9, v * 0.25 - u * 0.12, seed + 6)));
            else if (name === 'bone') h[o] += grain * (0.1 * fbm(u * 0.9, v * 0.9, seed) + (t ? 0.05 * value(t[o] * 9, h[o] * 5, seed + 2) : 0));
            else if (name === 'flesh') { const c = cells(u * 0.3, v * 0.3, seed); h[o] += grain * 0.4 * step(0, 0.4, c); }
        }
        const wide = blur(h, W, H, 1.5 * k), fine = blur(h, W, H, 0.4 * k), L = [-0.42, -0.68, 0.6], half = [-0.24, -0.39, 0.89];
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const o = y * W + x, cover = m[o] * solid; if (cover <= 0) continue;
            const gx = (h[y * W + Math.min(W - 1, x + 1)] - h[y * W + Math.max(0, x - 1)]) * k / 2, gy = (h[Math.min(H - 1, y + 1) * W + x] - h[Math.max(0, y - 1) * W + x]) * k / 2, q = 1 / Math.hypot(gx, gy, 1);
            const nx = -gx * q, ny = -gy * q, nz = q, lit = nx * L[0] + ny * L[1] + nz * L[2], ridge = h[o] - wide[o], thin = h[o] - fine[o];
            let v = clamp(0.5 * clamp(lit) + 0.24 + 0.2 * ridge) * tone; const u = (x + left) / k, w = (y + over) / k;
            v *= 0.86 + 0.28 * fbm(u * 0.35, w * 0.35, seed + 50);
            if (t && name === 'bone') v = clamp(v * mix(0.34, 1.16, step(0, 0.5, t[o])));
            const spec = M.shine * clamp(nx * half[0] + ny * half[1] + nz * half[2]) ** (4 / M.rough), worn = wear * clamp(thin * 5.5) * (0.35 + 0.65 * clamp(lit + 0.2)) * (0.5 + fbm(u * 0.6, w * 0.6, seed + 70));
            const below = clamp(-0.1 - (nx * L[0] + ny * L[1])) * warm;
            for (let i = 0; i < 3; i++) { let p = v < 0.5 ? mix(dark[i], mid[i], v * 2) : mix(mid[i], light[i], v * 2 - 1); if (tint) p *= tint[i]; p = mix(p, edge[i], clamp(worn)); p += spec * edge[i] + below * red[i] * 0.85; this.c[i][o] = mix(this.c[i][o], clamp(p), cover); }
            this.a[o] = Math.max(this.a[o], cover + this.a[o] * (1 - cover));
        }
        return this;
    }
    // Cuts a hole down to blood red darkness, darker under its upper edge.
    hollow(inside, { colour = '#1a0506', glow = null, deep = 2.4, solid = 0.92 } = {}) {
        const { W, H, k } = this, m = typeof inside === 'string' ? this.mask(inside) : inside, s = blur(m, W, H, deep * k * 0.7), c = rgb(colour), g = glow ? rgb(glow) : null, dy = Math.round(deep * k * 0.5), dx = Math.round(deep * k * 0.3);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x; if (m[o] <= 0) continue; const open = clamp(2 * s[clamp(y - dy, 0, H - 1) * W + clamp(x - dx, 0, W - 1)] - 1), edge = 1 - clamp(2 * s[o] - 1); for (let i = 0; i < 3; i++) this.c[i][o] = mix(this.c[i][o], c[i] * (0.25 + 0.75 * open) + (g ? g[i] * 0.4 * edge ** 2 * open : 0), m[o]); this.a[o] = mix(this.a[o], solid, m[o]); }
        // its lit lower edge
        return this.rim(m, 0.3);
    }
    rim(m, much) {
        const { W, H, k } = this, dy = Math.max(1, Math.round(0.45 * k)), dx = Math.max(1, Math.round(0.3 * k));
        for (let y = dy; y < H; y++) for (let x = dx; x < W; x++) { const o = y * W + x, e = clamp(m[(y - dy) * W + x - dx] - m[o]) * much; if (e > 0 && this.a[o] > 0) for (const c of this.c) c[o] = mix(c[o], 0.85, e); const e2 = clamp(m[o] - m[(y - dy) * W + x - dx]) * 0.5; if (e2 > 0) for (const c of this.c) c[o] *= 1 - e2; }
        return this;
    }
    // Fire: hot in the middle, red at the edge, with its light on what is round it. `free`: also over nothing (outside the part)
    fire(inside, { hot = '#ffd27a', mid = '#ff5a0a', cold = '#c81400', halo = '#ff2a00', spread = 2.2, much = 0.9, wide = 1.1, free = 0.35, carved = true } = {}) {
        const { W, H, k } = this, m = typeof inside === 'string' ? this.mask(inside) : inside, d = depth(m, W, H), near = blur(m, W, H, spread * k * 0.45), far = blur(m, W, H, spread * k * 1.3), [A, B, C, G] = [hot, mid, cold, halo].map(rgb);
        if (carved) { const groove = blur(m, W, H, 0.4 * k); for (let o = 0; o < m.length; o++) { const q = 1 - 0.75 * clamp(groove[o] * 2.2) * (1 - m[o]); for (const c of this.c) c[o] *= q; } }
        for (let o = 0; o < m.length; o++) {
            const g = much * (0.75 * near[o] + 0.9 * far[o]); if (g > 0.002) { const on = this.a[o]; for (let i = 0; i < 3; i++) this.c[i][o] = on > 0 ? 1 - (1 - this.c[i][o]) * (1 - clamp(g) * G[i]) : G[i]; const out = clamp(g * free); if (out > on) { for (let i = 0; i < 3; i++) this.c[i][o] = mix(G[i], this.c[i][o], on / out); this.a[o] = out; } }
            if (m[o] <= 0) continue; const x = clamp(d[o] / (wide * k));
            for (let i = 0; i < 3; i++) this.c[i][o] = mix(this.c[i][o], x < 0.5 ? mix(C[i], B[i], x * 2) : mix(B[i], A[i], x * 2 - 1), m[o]); this.a[o] = Math.max(this.a[o], m[o]);
        }
        return this;
    }
    // One flat colour over a shape, `solid` of it.
    flat(inside, colour, solid = 1) { const m = typeof inside === 'string' ? this.mask(inside) : inside, c = rgb(colour); for (let o = 0; o < m.length; o++) { const q = m[o] * solid; if (q <= 0) continue; const a = this.a[o], all = q + a * (1 - q); for (let i = 0; i < 3; i++) this.c[i][o] = (c[i] * q + this.c[i][o] * a * (1 - q)) / all; this.a[o] = all; } return this; }
    rivet(x, y, r = 1, name = 'iron') { this.flat(`<circle cx="${x + 0.15}" cy="${y + 0.25}" r="${r * 1.45}"/>`, '#08070a', 0.7); return this.lay(this.slab(`<circle cx="${x}" cy="${y}" r="${r}"/>`, { r }), name, { lift: 0, tone: 1.25, wear: 0.4 }); }
    // takes away: for what the game draws there itself
    clear(inside, much = 1) { const m = this.mask(inside); for (let o = 0; o < m.length; o++) this.a[o] *= 1 - m[o] * much; return this; }
    // cold and dead: for a button that rests
    dead(much = 0.8, dim = 0.62) { const [r, g, b] = this.c; for (let o = 0; o < r.length; o++) { const l = 0.3 * r[o] + 0.55 * g[o] + 0.15 * b[o]; r[o] = mix(r[o], l, much) * dim; g[o] = mix(g[o], l, much) * dim; b[o] = mix(b[o], l * 1.06, much) * dim; } return this; }
    // a dark soft edge all round, so the part reads on snow too
    outline(r = 0.9, solid = 0.6) { const { W, H, k } = this, s = blur(this.a, W, H, r * k * 0.7); for (let o = 0; o < s.length; o++) { const q = clamp(s[o] * 1.8) * solid; if (q <= this.a[o]) continue; const a = this.a[o], all = a + q * (1 - a); for (const c of this.c) c[o] = c[o] * a / all; this.a[o] = all; } return this; }

    // the picture itself, `out` pixels for each of the part's
    pixels(by = this.more) {
        const w = Math.floor(this.W / by), h = Math.floor(this.H / by), px = Buffer.alloc(w * h * 4), n = by ** 2;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const sum = [0, 0, 0, 0]; for (let j = 0; j < by; j++) for (let i = 0; i < by; i++) { const o = (y * by + j) * this.W + x * by + i, a = this.a[o]; sum[3] += a; for (let c = 0; c < 3; c++) sum[c] += this.c[c][o] * a; } const o = (y * w + x) * 4; for (let c = 0; c < 3; c++) px[o + c] = sum[3] > 0 ? Math.round(255 * clamp(sum[c] / sum[3])) : 0; px[o + 3] = Math.round(255 * clamp(sum[3] / n)); }
        return { w, h, px };
    }
    save(file) { const { w, h, px } = this.pixels(); fs.writeFileSync(file, png(w, h, px)); return this; }
    // the size the game would hold it in: 2 pixels for each of the part's
    small(file) { const { w, h, px } = this.pixels(this.k / 2); fs.writeFileSync(file, png(w, h, px)); return this; }
}

export function png(w, h, px) {
    const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) px.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
    const chunk = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length); b.write(type, 4); data.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
    const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
