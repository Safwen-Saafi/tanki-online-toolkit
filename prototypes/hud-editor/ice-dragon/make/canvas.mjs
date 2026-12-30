// a small software canvas: enough of the 2d context for src/hud_theme_paint.ts
import { execFileSync } from 'node:child_process';
export function read(file) {
    const size = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file]).toString().trim().split(',').map(Number);
    const px = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 28 });
    return { width: size[0], height: size[1], naturalWidth: size[0], naturalHeight: size[1], px: new Uint8ClampedArray(px) };
}
export class Canvas {
    constructor(w = 300, h = 150) { this.w = w; this.h = h; this.clear(); }
    clear() { this.px = new Uint8ClampedArray(this.w * this.h * 4); this.ctx?.reset(); }
    get width() { return this.w; } set width(v) { this.w = v; this.clear(); }
    get height() { return this.h; } set height(v) { this.h = v; this.clear(); }
    getContext() { return (this.ctx ??= new Ctx(this)); }
}
const colour = (c) => { if (c === 'transparent') return [0, 0, 0, 0]; const m = /^#(..)(..)(..)(..)?$/.exec(c); if (!m) throw new Error(c); return [1, 2, 3].map((i) => parseInt(m[i], 16)).concat(m[4] ? parseInt(m[4], 16) / 255 : 1); };
class Ctx {
    constructor(canvas) { this.canvas = canvas; this.stack = []; this.reset(); }
    reset() { this.m = [1, 0, 0, 1, 0, 0]; this.globalAlpha = 1; this.globalCompositeOperation = 'source-over'; this.fillStyle = '#000000'; this.shadowColor = 'transparent'; this.shadowBlur = 0; this.path = null; }
    save() { this.stack.push([...this.m]); } restore() { this.m = this.stack.pop(); }
    translate(x, y) { const [a, b, c, d, e, f] = this.m; this.m = [a, b, c, d, e + a * x + c * y, f + b * x + d * y]; }
    scale(x, y) { const [a, b, c, d, e, f] = this.m; this.m = [a * x, b * x, c * y, d * y, e, f]; }
    getImageData(x, y, w, h) { const data = new Uint8ClampedArray(w * h * 4); for (let r = 0; r < h; r++) data.set(this.canvas.px.subarray(((y + r) * this.canvas.w + x) * 4, ((y + r) * this.canvas.w + x + w) * 4), r * w * 4); return { data, width: w, height: h }; }
    putImageData({ data, width, height }, x, y) { for (let r = 0; r < height; r++) this.canvas.px.set(data.subarray(r * width * 4, (r + 1) * width * 4), ((y + r) * this.canvas.w + x) * 4); }
    // src: [r,g,b,a(0-1)] for each pixel, laid with the operation
    lay(src) {
        const { px } = this.canvas, op = this.globalCompositeOperation, A = this.globalAlpha;
        for (let i = 0; i < px.length; i += 4) {
            const sa = src[i + 3] * A, da = px[i + 3] / 255; let oa, mix;
            if (op === 'source-over') { oa = sa + da * (1 - sa); mix = (s, d) => (s * sa + d * da * (1 - sa)) / oa; }
            else if (op === 'destination-in') { oa = sa * da; mix = (s, d) => d; }
            else if (op === 'source-in') { oa = sa * da; mix = (s) => s; }
            else if (op === 'multiply') { oa = sa + da * (1 - sa); mix = (s, d) => (s * sa * (1 - da) + d * da * (1 - sa) + (s * d / 255) * sa * da) / oa; }
            else if (op === 'lighter') { oa = Math.min(1, sa + da); mix = (s, d) => (s * sa + d * da) / oa; }
            else throw new Error(op);
            if (oa <= 0) { px[i] = px[i + 1] = px[i + 2] = px[i + 3] = 0; continue; }
            const [r, g, b] = [0, 1, 2].map((c) => mix(src[i + c], px[i + c])); px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = oa * 255;
        }
    }
    drawImage(from, ...n) {
        const img = from.px ? from : (() => { throw new Error('not a picture'); })(), iw = img.width, ih = img.height;
        const [sx, sy, sw, sh, dx, dy, dw, dh] = n.length === 8 ? n : n.length === 4 ? [0, 0, iw, ih, ...n] : [0, 0, iw, ih, n[0], n[1], iw, ih];
        const { w, h } = this.canvas, [a, , , d, e, f] = this.m, src = new Float32Array(w * h * 4);
        const X0 = a * dx + e, X1 = a * (dx + dw) + e, Y0 = d * dy + f, Y1 = d * (dy + dh) + f, N = Math.max(1, Math.min(4, Math.ceil(sw / Math.abs(X1 - X0) * 1.5)));
        const at = (x, y, out) => { x -= 0.5; y -= 0.5; const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0; for (const [i, j, k] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) { const p = Math.max(sx, Math.min(sx + sw - 1, x0 + i)), q = Math.max(sy, Math.min(sy + sh - 1, y0 + j)), o = (q * iw + p) * 4, al = (img.px[o + 3] / 255) * k; out[0] += img.px[o] * al; out[1] += img.px[o + 1] * al; out[2] += img.px[o + 2] * al; out[3] += al; } };
        for (let y = Math.max(0, Math.floor(Math.min(Y0, Y1))); y < Math.min(h, Math.max(Y0, Y1)); y++) for (let x = Math.max(0, Math.floor(Math.min(X0, X1))); x < Math.min(w, Math.max(X0, X1)); x++) {
            const out = [0, 0, 0, 0];
            for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const u = (x + (i + 0.5) / N - X0) / (X1 - X0), v = (y + (j + 0.5) / N - Y0) / (Y1 - Y0); if (u < 0 || u >= 1 || v < 0 || v >= 1) continue; at(sx + u * sw, sy + v * sh, out); }
            const o = (y * w + x) * 4; if (out[3] > 0) { src[o] = out[0] / out[3]; src[o + 1] = out[1] / out[3]; src[o + 2] = out[2] / out[3]; src[o + 3] = out[3] / (N * N); }
        }
        if (this.shadowBlur > 0 && this.shadowColor !== 'transparent') {
            const s = this.shadowBlur / 2, [r, g, b, al] = colour(this.shadowColor), R = Math.ceil(s * 3), k = []; for (let i = -R; i <= R; i++) k.push(Math.exp((-i * i) / (2 * s * s))); const sum = k.reduce((p, q) => p + q);
            let one = new Float32Array(w * h); for (let i = 0; i < w * h; i++) one[i] = src[i * 4 + 3];
            for (const step of [1, w]) { const next = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = 0; for (let i = -R; i <= R; i++) { const [p, q] = step === 1 ? [x + i, y] : [x, y + i]; if (p >= 0 && q >= 0 && p < w && q < h) t += one[q * w + p] * k[i + R]; } next[y * w + x] = t / sum; } one = next; }
            const sh2 = new Float32Array(w * h * 4); for (let i = 0; i < w * h; i++) { sh2[i * 4] = r; sh2[i * 4 + 1] = g; sh2[i * 4 + 2] = b; sh2[i * 4 + 3] = one[i] * al; } this.lay(sh2);
        }
        this.lay(src);
    }
    fillRect(x, y, w, h) { const c = colour(this.fillStyle), src = new Float32Array(this.canvas.w * this.canvas.h * 4); for (let q = 0; q < this.canvas.h; q++) for (let p = 0; p < this.canvas.w; p++) if (p >= x && q >= y && p < x + w && q < y + h) src.set(c, (q * this.canvas.w + p) * 4); this.lay(src); }
    beginPath() { this.path = null; } arc(x, y, r) { this.path = [x, y, r]; }
    fill() { const c = colour(this.fillStyle), [x, y, r] = this.path, src = new Float32Array(this.canvas.w * this.canvas.h * 4); for (let q = 0; q < this.canvas.h; q++) for (let p = 0; p < this.canvas.w; p++) { const s = Math.max(0, Math.min(1, r + 0.5 - Math.hypot(p + 0.5 - x, q + 0.5 - y))); src.set([c[0], c[1], c[2], s * c[3]], (q * this.canvas.w + p) * 4); } this.lay(src); }
}
globalThis.document = { createElement: () => new Canvas() };
