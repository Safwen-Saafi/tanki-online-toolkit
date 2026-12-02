// node scripts/combo-anim/textures.mjs extension/showroom: bakes the combo equip show's light textures (build-plan 31, the realistic UFO beam):
//   ufo-beam.png  256x512: a cone of light, its tip at the top middle, reaching the full width at the bottom; streaks along its rays
//                 (light through uneven haze), a brighter core, feathered edges, bright at the source and fading out at the foot,
//                 bluish white at the top turning pale grey-blue (less colour) down its length. Zero alpha on every edge.
//   ufo-haze.png  256x256: streaked haze (noise blurred along the height), tiling top to bottom, white with alpha.
//   ufo-dust.png  128x128: a soft smoky dust cloud (noise inside a round falloff), pale grey-blue with alpha.
// Seeded, so the same pictures come out every time.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const out = process.argv[2];
let seed = 20261201;
const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => {
    const k = clamp((x - a) / (b - a));
    return k * k * (3 - 2 * k);
};

function png(file, width, height, pixel) {
    const rows = Buffer.alloc(height * (width * 4 + 1));
    for (let y = 0; y < height; y++) {
        rows[y * (width * 4 + 1)] = 0;
        for (let x = 0; x < width; x++) {
            const [r, g, b, a] = pixel(x, y);
            const at = y * (width * 4 + 1) + 1 + x * 4;
            rows[at] = Math.round(clamp(r) * 255);
            rows[at + 1] = Math.round(clamp(g) * 255);
            rows[at + 2] = Math.round(clamp(b) * 255);
            rows[at + 3] = Math.round(clamp(a) * 255);
        }
    }
    const chunk = (type, data) => {
        const head = Buffer.alloc(8);
        head.writeUInt32BE(data.length, 0);
        head.write(type, 4, 'latin1');
        const crc = Buffer.alloc(4);
        crc.writeUInt32BE(zlib.crc32(Buffer.concat([Buffer.from(type, 'latin1'), data])) >>> 0, 0);
        return Buffer.concat([head, data, crc]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8;
    ihdr[9] = 6;
    const bytes = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
    fs.writeFileSync(path.join(out, file), bytes);
    console.log(file, width + 'x' + height, bytes.length, 'bytes');
}

// value noise on a lattice that wraps (period px, py), smooth between points; fbm adds octaves
function lattice(px, py) {
    const v = new Float32Array(px * py).map(() => random());
    return (x, y) => {
        const x0 = Math.floor(x), y0 = Math.floor(y);
        const fx = x - x0, fy = y - y0;
        const at = (i, j) => v[(((j % py) + py) % py) * px + (((i % px) + px) % px)];
        const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
        const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
        const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
        return a + (b - a) * sy;
    };
}
function fbm(octaves, px, py) {
    const layers = Array.from({ length: octaves }, (_, i) => ({ n: lattice(px << i, py << i), f: 1 << i, w: 1 / (1 << i) }));
    const total = layers.reduce((s, l) => s + l.w, 0);
    return (u, v) => layers.reduce((s, l) => s + l.n(u * l.f * px, v * l.f * py) * l.w, 0) / total;
}

// ---- the beam ----
{
    const W = 256, H = 512;
    // streaks: noise across the cone's rays (u from -1 to 1), a little change down its length (v)
    const rays = fbm(5, 24, 3);
    const fine = fbm(3, 90, 2);
    png('ufo-beam.png', W, H, (x, y) => {
        const v = (y + 0.5) / H;
        const u = ((x + 0.5) / W - 0.5) * 2 / Math.max(v, 0.004);
        if (Math.abs(u) >= 1) return [0, 0, 0, 0];
        const a = (u + 1) / 2;
        const edge = smooth(1, 0.45, Math.abs(u));
        const streak = 0.45 + 0.75 * rays(a, v * 0.7) + 0.25 * (fine(a, v) - 0.5);
        const core = 0.35 * Math.exp(-(u * u) / 0.05);
        const fall = Math.pow(1 - v, 0.55) * smooth(0, 0.05, v) * smooth(1, 0.62, v);
        const alpha = clamp(edge * streak * fall * (0.55 + core)) * (x === 0 || x === W - 1 || y === 0 || y === H - 1 ? 0 : 1);
        const k = v;
        return [0.93 - 0.18 * k + core * 0.1, 0.97 - 0.12 * k + core * 0.05, 1 - 0.06 * k, alpha];
    });
}

// ---- the haze: streaks along the height, tiling top to bottom ----
{
    const S = 256;
    const n = fbm(5, 8, 2);
    png('ufo-haze.png', S, S, (x, y) => {
        const value = n(x / S, y / S);
        const a = Math.pow(clamp((value - 0.3) / 0.6), 1.6) * 0.75;
        return [1, 1, 1, a];
    });
}

// ---- the dust cloud ----
{
    const S = 128;
    const n = fbm(5, 4, 4);
    png('ufo-dust.png', S, S, (x, y) => {
        const dx = (x + 0.5) / S - 0.5, dy = (y + 0.5) / S - 0.5;
        const r = Math.hypot(dx, dy) * 2;
        const fall = Math.pow(clamp(1 - r * r), 2);
        const smoke = clamp((n(x / S, y / S) - 0.25) / 0.6);
        return [0.8, 0.85, 0.9, clamp(fall * smoke * 0.85)];
    });
}
