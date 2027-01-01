// The lobby's made pictures: the sums that turn the game's own hangar pictures into ours (the cleaned floor, the night pictures, the
// grey sky, the Christmas wall's cleaned shadows), the rain's hiss, which is made the same way, and makePicture, which runs them in a
// worker, off the page's own thread.
// They ran on the page until 2026-12-23: the first start with a new look (nothing saved yet, hangar_files.ts's store) held the whole
// page for seconds while the lobby was loading, and the game could draw nothing in that time. Only the first start makes them; the
// next ones read the saved files.
// pictureSteps is one function with everything it needs inside it, because the worker is made from its own text (toString): it must not
// use anything from outside itself, imports included. When the page cannot start a worker the same steps run on the page, as before.
// The numbers and the results are the ones the owner approved: test/picture-steps.test.mjs holds each result's fingerprint.

// What the night step takes for one picture (lobby_pass.ts has the numbers).
export interface NightOptions {
    readonly lum: readonly [number, number];
    readonly warm: readonly [number, number];
    readonly radius: number;
    readonly sun?: true;
    readonly flatten?: true;
    // the finished factor picture this many times less wide and high (the light version, 53 point 7)
    readonly smaller?: number;
}
// The overcast's numbers for the grey sky.
export interface SkyGrey {
    readonly amount: number;
    readonly contrast: number;
    readonly tint: readonly number[];
}
interface PictureSteps {
    // the floor file, cleaned (webp); null = could not be made, here and below
    readonly floor: (file: Blob) => Promise<Blob | null>;
    // a wall or floor picture's night factor (png)
    readonly night: (picture: ImageBitmap, o: NightOptions) => Promise<Blob | null>;
    // the sky picture greyed (png)
    readonly sky: (picture: ImageBitmap, o: SkyGrey) => Promise<Blob | null>;
    // a cut of the wall with its painted shadows cleaned off
    readonly shadows: (px: Uint8ClampedArray, W: number, H: number, mask: Float32Array) => Uint8ClampedArray;
    // the rain's hiss at this many samples a second, one list per ear
    readonly hiss: (rate: number) => Float32Array<ArrayBuffer>[];
}

export function pictureSteps(): PictureSteps {
    const smooth = (a: number, b: number, x: number): number => {
        const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
        return t * t * (3 - 2 * t);
    };
    // average over a square of radius r (rows then columns), edges repeated
    const blurred = (src: Float32Array, w: number, h: number, r: number): Float32Array => {
        const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
        for (let y = 0; y < h; y++) {
            let s = 0;
            for (let x = -r; x <= r; x++) s += src[y * w + Math.min(w - 1, Math.max(0, x))];
            for (let x = 0; x < w; x++) {
                tmp[y * w + x] = s / (2 * r + 1);
                s += src[y * w + Math.min(w - 1, x + r + 1)] - src[y * w + Math.max(0, x - r)];
            }
        }
        // the columns, all of them one row at a time (the running sums side by side): the same sums in the same order as one column after
        // the other, but the memory is read in a straight line
        const sums = new Float64Array(w);
        for (let y = -r; y <= r; y++) {
            const row = Math.min(h - 1, Math.max(0, y)) * w;
            for (let x = 0; x < w; x++) sums[x] += tmp[row + x];
        }
        for (let y = 0; y < h; y++) {
            const row = y * w, next = Math.min(h - 1, y + r + 1) * w, last = Math.max(0, y - r) * w;
            for (let x = 0; x < w; x++) {
                out[row + x] = sums[x] / (2 * r + 1);
                sums[x] += tmp[next + x] - tmp[last + x];
            }
        }
        return out;
    };
    // smallest or biggest value over a square of radius r (rows then columns), edges repeated
    const ext = (src: Float32Array, w: number, h: number, r: number, isMax: boolean): Float32Array => {
        const f = isMax ? Math.max : Math.min, tmp = new Float32Array(w * h), out = new Float32Array(w * h);
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                let v = src[y * w + x];
                for (let d = -r; d <= r; d++) v = f(v, src[y * w + Math.min(w - 1, Math.max(0, x + d))]);
                tmp[y * w + x] = v;
            }
        }
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                let v = tmp[y * w + x];
                for (let d = -r; d <= r; d++) v = f(v, tmp[Math.min(h - 1, Math.max(0, y + d)) * w + x]);
                out[y * w + x] = v;
            }
        }
        return out;
    };
    // bilinear read of a grid at a fractional place
    const sampled = (a: Float32Array, w: number, h: number, fx: number, fy: number): number => {
        const x0 = Math.max(0, Math.min(w - 1, Math.floor(fx))), y0 = Math.max(0, Math.min(h - 1, Math.floor(fy)));
        const x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
        const tx = Math.max(0, Math.min(1, fx - x0)), ty = Math.max(0, Math.min(1, fy - y0));
        return (a[y0 * w + x0] * (1 - tx) + a[y0 * w + x1] * tx) * (1 - ty) + (a[y1 * w + x0] * (1 - tx) + a[y1 * w + x1] * tx) * ty;
    };

    // Takes painted shadows out of a picture (px, W x H, changed in place; mask = 0..1, the shadows' outline). Near the outline (grown a
    // little), a pixel counts as shadowed by how much darker it is than the lit wall round it; there it takes the lit wall's colour
    // (from just outside the shadow, spread smoothly into wide shadows) times its own fine detail (the bricks and cracks seen through
    // the shadow), kept only well inside a shadow so its rim leaves no outline.
    function cleanShadows(px: Uint8ClampedArray, W: number, H: number, mask: Float32Array): void {
        const N = W * H;
        const blur = (src: Float32Array, r: number): Float32Array => blurred(src, W, H, r);
        const lum = new Float32Array(N), bin = new Float32Array(N);
        for (let i = 0; i < N; i++) {
            lum[i] = 0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2];
            bin[i] = mask[i] > 0.3 ? 1 : 0;
        }
        // where a shadow may be (its soft edge included); outside it is plain lit wall
        const zone = ext(bin, W, H, 6, true), lit = new Float32Array(N);
        for (let i = 0; i < N; i++) lit[i] = zone[i] > 0.5 ? 0 : 1;
        // the lit wall's colour round each place: the narrowest look-around that finds enough lit wall
        const E = [new Float32Array(N), new Float32Array(N), new Float32Array(N)], got = new Uint8Array(N);
        for (const r of [4, 8, 16, 32, 64]) {
            const lw = blur(lit, r);
            const cs = [0, 1, 2].map((c) => {
                const a = new Float32Array(N);
                for (let i = 0; i < N; i++) a[i] = px[i * 4 + c] * lit[i];
                return blur(a, r);
            });
            for (let i = 0; i < N; i++)
                if (!got[i] && zone[i] > 0.5 && lw[i] > 0.2) {
                    for (let c = 0; c < 3; c++) E[c][i] = cs[c][i] / lw[i];
                    got[i] = 1;
                }
        }
        const neighbours = (i: number): number[] => {
            const x = i % W, y = (i / W) | 0;
            return [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1];
        };
        // the middles of wide shadows, out of reach: filled in from round them, ring by ring
        const inZone: number[] = [];
        for (let i = 0; i < N; i++) if (zone[i] > 0.5) inZone.push(i);
        let open = inZone.filter((i) => !got[i]);
        while (open.length) {
            const next: number[] = [], fill: Array<[number, number[]]> = [];
            for (const i of open) {
                let n = 0;
                const sum = [0, 0, 0];
                for (const j of neighbours(i))
                    if (j >= 0 && (got[j] || zone[j] <= 0.5)) {
                        for (let c = 0; c < 3; c++) sum[c] += got[j] ? E[c][j] : px[j * 4 + c];
                        n++;
                    }
                if (n) fill.push([i, sum.map((v) => v / n)]);
                else next.push(i);
            }
            if (!fill.length) break;
            for (const [i, col] of fill) {
                for (let c = 0; c < 3; c++) E[c][i] = col[c];
                got[i] = 1;
            }
            open = next;
        }
        // smoothed inside the zone, so the fill has no seams (each place's neighbours in the zone listed once)
        const near = new Int32Array(inZone.length * 4).fill(-1);
        inZone.forEach((i, q) => neighbours(i).forEach((j, k) => {
            if (j >= 0 && zone[j] > 0.5) near[q * 4 + k] = j;
        }));
        for (let it = 0; it < 60; it++)
            for (let q = 0; q < inZone.length; q++) {
                const i = inZone[q];
                for (let c = 0; c < 3; c++) {
                    const Ec = E[c];
                    let s = Ec[i] * 2, n = 2;
                    for (let k = 0; k < 4; k++) {
                        const j = near[q * 4 + k];
                        if (j >= 0) {
                            s += Ec[j];
                            n++;
                        }
                    }
                    Ec[i] = s / n;
                }
            }
        // how shadowed each pixel is: by how much darker its neighbourhood is than the lit wall round it
        const lumS = blur(lum, 2), w = new Float32Array(N);
        for (const i of inZone) {
            const e = 0.3 * E[0][i] + 0.59 * E[1][i] + 0.11 * E[2][i];
            w[i] = Math.max(0, Math.min(1, (1 - lumS[i] / Math.max(e, 1) - 0.08) / 0.22));
        }
        // widened by two pixels, so the shadows' thin dark rims go too; well inside a shadow (shadow all round within 3 pixels) the
        // fine detail is kept: the pixel's brightness against the shadowed brightness round it
        const ws = blur(ext(w, W, H, 2, true), 1), core = ext(w, W, H, 3, false);
        const sh = new Float32Array(N);
        for (let i = 0; i < N; i++) sh[i] = lum[i] * core[i];
        const shB = blur(sh, 3), shwB = blur(core, 3);
        for (const i of inZone) {
            const k = ws[i];
            if (k < 0.01) continue;
            const local = shwB[i] > 0.05 ? shB[i] / shwB[i] : lumS[i];
            const deep = Math.max(0, Math.min(1, (core[i] - 0.6) / 0.4));
            const d = 1 + (Math.max(0.6, Math.min(1.4, lum[i] / Math.max(local, 2))) - 1) * deep;
            for (let c = 0; c < 3; c++) px[i * 4 + c] = Math.round(Math.min(255, px[i * 4 + c] * (1 - k) + E[c][i] * d * k));
        }
    }

    // The standard floor picture cleaned (the "sun11" floor, owner 2026-11-18): the sunlight painted in it (the window patches, their
    // glow, the right aisle) is replaced by the shade round it, then its light is flattened (the window shadow bands go; fine detail
    // such as cracks and the painted orange lines, and the very wide shading toward the walls, stay). Made once, as the picture loads,
    // so it is the floor for every time of day. The same two steps as the lobby probe's night floor (removeSun, flattenPicture).
    // The game's own picture if anything fails.
    const SUN = { thin: 2, gap: 4, soft: 2, warm: [0.018, 0.04], margin: 4, feather: 3, fill: [8, 20, 48, 110], dark: [0.6, 0.9], relax: 400, ridge: [0.03, 0.07] };

    function removeSun(px: Uint8ClampedArray, W: number, H: number): void {
        const o = SUN, Q = 4, w = Math.ceil(W / Q), h = Math.ceil(H / Q);
        const bg = [px[(W - 1) * 4], px[(W - 1) * 4 + 1], px[(W - 1) * 4 + 2]];
        const C = [new Float32Array(w * h), new Float32Array(w * h), new Float32Array(w * h)], N = new Float32Array(w * h);
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                const i = (y * W + x) * 4;
                if (Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2]) <= 10) continue;
                const k = ((y / Q) | 0) * w + ((x / Q) | 0);
                C[0][k] += px[i];
                C[1][k] += px[i + 1];
                C[2][k] += px[i + 2];
                N[k]++;
            }
        }
        for (let k = 0; k < w * h; k++) {
            if (N[k] > 0) {
                for (let c = 0; c < 3; c++) C[c][k] /= N[k];
                N[k] /= Q * Q;
            }
        }
        const box = (src: Float32Array, r: number): Float32Array => blurred(src, w, h, r);
        // warmth of the quarter-size picture; the gutters (no content) count as cool
        const warm = new Float32Array(w * h);
        for (let k = 0; k < w * h; k++) warm[k] = N[k] > 0.2 ? (C[0][k] - C[2][k]) / 255 : -1;
        const opened = ext(ext(warm, w, h, o.thin, false), w, h, o.thin, true), closed = ext(ext(opened, w, h, o.gap, true), w, h, o.gap, false);
        const grown = box(closed, o.soft), m = new Float32Array(w * h);
        for (let k = 0; k < w * h; k++) m[k] = N[k] > 0.2 ? smooth(o.warm[0], o.warm[1], grown[k]) : 0;
        const lumOf = (k: number): number => 0.3 * C[0][k] + 0.59 * C[1][k] + 0.11 * C[2][k];
        // the colour of the shade round each cell: pulled in from the cells that are not sunlit, narrowest look-around that finds enough
        const pull = (keep: Float32Array): Float32Array[] => {
            const fill = [new Float32Array(w * h), new Float32Array(w * h), new Float32Array(w * h)], got = new Float32Array(w * h);
            for (const r of o.fill) {
                const kb = box(keep, r);
                const cb = C.map((a) => {
                    const t = new Float32Array(w * h);
                    for (let k = 0; k < w * h; k++) t[k] = a[k] * keep[k];
                    return box(t, r);
                });
                for (let k = 0; k < w * h; k++) {
                    if (got[k] < 1 && kb[k] > 0.12) {
                        const take = 1 - got[k];
                        for (let c = 0; c < 3; c++) fill[c][k] += take * (cb[c][k] / kb[k]);
                        got[k] = 1;
                    }
                }
            }
            return fill;
        };
        const keep1 = new Float32Array(w * h), wide = ext(m, w, h, o.margin, true);
        for (let k = 0; k < w * h; k++) keep1[k] = wide[k] < 0.02 && N[k] > 0.2 ? 1 : 0;
        const first = pull(keep1), keep2 = new Float32Array(w * h);
        for (let k = 0; k < w * h; k++) {
            const ref = 0.3 * first[0][k] + 0.59 * first[1][k] + 0.11 * first[2][k];
            keep2[k] = keep1[k] * (ref > 1 ? smooth(o.dark[0], o.dark[1], lumOf(k) / ref) : 1);
        }
        const fill = pull(keep2);
        // relaxed: the unknown cells take the average of their neighbours again and again, so the fill grows smoothly out of the edge.
        // Each cell's neighbours are listed once (left, right, up, down; one with no content points at a last cell that is always 0),
        // so a round is only sums: this loop was most of the time a floor took.
        const cells: number[] = [], near: number[] = [], counts: number[] = [];
        for (let k = 0; k < w * h; k++) {
            if (N[k] <= 0.2 || keep2[k] >= 0.5) continue;
            const x = k % w, y = (k / w) | 0;
            const four = [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, y > 0 ? k - w : -1, y < h - 1 ? k + w : -1].map((j) => (j >= 0 && N[j] > 0.2 ? j : w * h));
            const n = four.filter((j) => j < w * h).length;
            if (n === 0) continue;
            cells.push(k);
            near.push(...four);
            counts.push(n);
        }
        const cellAt = Int32Array.from(cells), nearAt = Int32Array.from(near), countAt = Int32Array.from(counts);
        for (const channel of fill) {
            const a = new Float32Array(w * h + 1);
            a.set(channel);
            for (let it = 0; it < o.relax; it++)
                for (let q = 0; q < cellAt.length; q++) a[cellAt[q]] = (a[nearAt[q * 4]] + a[nearAt[q * 4 + 1]] + a[nearAt[q * 4 + 2]] + a[nearAt[q * 4 + 3]]) / countAt[q];
            channel.set(a.subarray(0, w * h));
        }
        const mf = box(box(wide, o.feather), o.feather);
        // the fill never goes above what is there (the painted footprints of the crates stay plain shadows, not warm ones)
        const scaleCell = new Float32Array(w * h);
        for (let k = 0; k < w * h; k++) scaleCell[k] = N[k] > 0.2 ? Math.min(1, C[0][k] / Math.max(fill[0][k], 1), C[1][k] / Math.max(fill[1][k], 1), C[2][k] / Math.max(fill[2][k], 1)) : 1;
        const scale = box(scaleCell, 2);
        const orig = new Uint8ClampedArray(px);
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                const i = (y * W + x) * 4;
                if (Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2]) <= 10) continue;
                const fx = (x + 0.5) / Q - 0.5, fy = (y + 0.5) / Q - 0.5, k = sampled(mf, w, h, fx, fy);
                // the painted orange lines are thin warm ridges (warmer than both sides, 10 pixels either way): they stay
                const warmAt = (xx: number): number => {
                    const j = (y * W + Math.max(0, Math.min(W - 1, xx))) * 4;
                    return (orig[j] - orig[j + 2]) / 255;
                };
                const ridge = warmAt(x) - Math.max(warmAt(x - 10), warmAt(x + 10));
                const kk = k * (1 - smooth(o.ridge[0], o.ridge[1], ridge));
                if (kk < 0.01) continue;
                for (let c = 0; c < 3; c++) px[i + c] = Math.round(px[i + c] * (1 - kk) + sampled(fill[c], w, h, fx, fy) * sampled(scale, w, h, fx, fy) * kk);
            }
        }
    }

    // flattens the floor's light: keeps the fine detail per colour (smaller than about FINE pixels) and the very wide shading, removes
    // everything in between (the window shadow bands)
    function flattenPicture(px: Uint8ClampedArray, W: number, H: number): void {
        const FINE = 24, WIDE = 48, bg = [px[(W - 1) * 4], px[(W - 1) * 4 + 1], px[(W - 1) * 4 + 2]];
        const chan = [new Float32Array(W * H), new Float32Array(W * H), new Float32Array(W * H)], cw = new Float32Array(W * H);
        for (let j = 0; j < W * H; j++) {
            const i = j * 4;
            if (Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2]) <= 10) continue;
            cw[j] = 1;
            for (let c = 0; c < 3; c++) chan[c][j] = px[i + c] / 255;
        }
        const lbs = chan.map((a) => blurred(blurred(a, W, H, FINE), W, H, FINE)), cb = blurred(blurred(cw, W, H, FINE), W, H, FINE);
        const Q = 4, w = Math.ceil(W / Q), h = Math.ceil(H / Q);
        const sums = [new Float32Array(w * h), new Float32Array(w * h), new Float32Array(w * h)], N = new Float32Array(w * h);
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                const j = y * W + x;
                if (!cw[j]) continue;
                const i = j * 4, k = ((y / Q) | 0) * w + ((x / Q) | 0);
                for (let c = 0; c < 3; c++) sums[c][k] += px[i + c];
                N[k]++;
            }
        }
        const soft = (a: Float32Array): Float32Array => blurred(blurred(a, w, h, WIDE), w, h, WIDE);
        const S3 = sums.map(soft), Ns = soft(N);
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                const j = y * W + x;
                if (!cw[j]) continue;
                const fx = (x + 0.5) / Q - 0.5, fy = (y + 0.5) / Q - 0.5, n = Math.max(sampled(Ns, w, h, fx, fy), 1e-3), i = j * 4;
                for (let c = 0; c < 3; c++) {
                    const local = lbs[c][j] / Math.max(cb[j], 1e-3), detail = Math.max(0.3, Math.min(2.5, chan[c][j] / Math.max(local, 0.02)));
                    px[i + c] = Math.max(0, Math.min(255, Math.round((sampled(S3[c], w, h, fx, fy) / n) * detail)));
                }
            }
        }
    }

    function nightPicture(px: Uint8ClampedArray, W: number, H: number, o: NightOptions): void {
        const sm = (a: number, b: number, x: number): number => {
            const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
            return t * t * (3 - 2 * t);
        };
        // Two grids: Q (4 x 4 pixels) for the sun's outline and the light, Q2 (2 x 2) for the fine match at the sun's soft edges.
        const Q = 4;
        const w = Math.ceil(W / Q);
        const h = Math.ceil(H / Q);
        const Q2 = 2;
        const w2 = Math.ceil(W / Q2);
        const h2 = Math.ceil(H / Q2);
        const bg = [px[(W - 1) * 4], px[(W - 1) * 4 + 1], px[(W - 1) * 4 + 2]];
        const mFull = new Float32Array(W * H);
        const cells = (): Float32Array => new Float32Array(w * h);
        const three = (): [Float32Array, Float32Array, Float32Array] => [cells(), cells(), cells()];
        const Lm = cells();
        const Ln = cells();
        // The light is read on the plain wall only (owner 2026-11-22): pixels that are not dark (the stand's bars, the cables, the
        // painted shadows, the dark strip along the wall's foot) and not strongly coloured (the bricks, rust). Shade samples: plain
        // pixels with no sun of their own; sun samples: plain pixels in full sun. Reading the light on everything round a sun spot
        // took in those dark things and painted the spot nearly black; reading it like with like also keeps the bricks orange.
        const shN = cells();
        const suN = cells();
        const PS = three();
        const PU = three();
        const P2 = new Float32Array(w2 * h2);
        const N2 = [new Float32Array(w2 * h2), new Float32Array(w2 * h2), new Float32Array(w2 * h2)];
        // Bricks (owner 2026-11-22: a brighter orange ring was left round the dark block beside the stand): a brick in full sun is
        // bright orange, which the brightness test above reads as only half sun. Next to a sun spot a brick's sun is read on its
        // red instead, between the bricks in shade and the bricks in sun round it (both must be there, so an orange machine part
        // elsewhere on the picture is never taken for a sunlit brick). Here: the red of each, summed per cell.
        const brick = (r: number, g: number, b: number): number => (1 - sm(0.7, 0.85, g / Math.max(r, 1e-3))) * sm(0.15, 0.3, r - b);
        const bS = cells();
        const bSr = cells();
        const bU = cells();
        const bUr = cells();
        for (let y = 0; y < H; y++)
            for (let x = 0; x < W; x++) {
                const i = (y * W + x) * 4;
                const r = px[i] / 255;
                const g = px[i + 1] / 255;
                const b = px[i + 2] / 255;
                const content = Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2]) > 10 ? 1 : 0;
                const lum = 0.3 * r + 0.59 * g + 0.11 * b;
                const m = content * sm(o.lum[0], o.lum[1], lum) * sm(o.warm[0], o.warm[1], r - b);
                mFull[y * W + x] = m;
                const j = ((y / Q) | 0) * w + ((x / Q) | 0);
                Lm[j] += m;
                Ln[j] += content;
                const cb = content * brick(r, g, b);
                if (cb > 0) {
                    const shade = cb * (1 - sm(0.45, 0.6, r));
                    const sun = cb * sm(0.8, 0.9, r);
                    bS[j] += shade;
                    bSr[j] += r * shade;
                    bU[j] += sun;
                    bUr[j] += r * sun;
                }
                const p = content * sm(0.28, 0.36, lum) * sm(0.7, 0.85, g / Math.max(r, 1e-3));
                if (p === 0) continue;
                const sh = p * (1 - m) * (1 - m);
                const su = p * m * m;
                shN[j] += sh;
                suN[j] += su;
                PS[0][j] += r * sh;
                PS[1][j] += g * sh;
                PS[2][j] += b * sh;
                PU[0][j] += r * su;
                PU[1][j] += g * su;
                PU[2][j] += b * su;
                const j2 = ((y / Q2) | 0) * w2 + ((x / Q2) | 0);
                P2[j2] += p;
                N2[0][j2] += p / Math.max(r, 1 / 255);
                N2[1][j2] += p / Math.max(g, 1 / 255);
                N2[2][j2] += p / Math.max(b, 1 / 255);
            }
        for (let j = 0; j < w * h; j++) {
            for (let c = 0; c < 3; c++) {
                PS[c][j] /= shN[j] || 1;
                PU[c][j] /= suN[j] || 1;
            }
            shN[j] /= Q * Q;
            suN[j] /= Q * Q;
            Lm[j] /= Q * Q;
            Ln[j] /= Q * Q;
        }
        const soft = (a: Float32Array, r: number): Float32Array => blurred(blurred(a, w, h, r), w, h, r);
        const mb = soft(Lm, 2);
        const m = cells();
        for (let j = 0; j < w * h; j++) m[j] = Math.min(1, Math.max(Lm[j], mb[j] * 2.2)) * (Ln[j] > 0.2 ? 1 : 0);
        const wShade = cells();
        for (let j = 0; j < w * h; j++) wShade[j] = (1 - m[j]) * shN[j];
        const scale = (r: number): { ch: Array<[Float32Array, Float32Array]>; ns: Float32Array; nu: Float32Array } => {
            const ch = [0, 1, 2].map((c): [Float32Array, Float32Array] => {
                const a = cells();
                const u = cells();
                for (let j = 0; j < w * h; j++) {
                    a[j] = PS[c][j] * wShade[j];
                    u[j] = PU[c][j] * suN[j];
                }
                return [soft(a, r), soft(u, r)];
            });
            return { ch, ns: soft(wShade, r), nu: soft(suN, r) };
        };
        const near = scale(o.radius);
        const far = scale(o.radius * 4);
        // the light over the whole picture, for a spot with no plain wall near it (a wooden plank, a lamp)
        const whole = [0, 1, 2].map((c) => {
            let s = 0;
            let ws = 0;
            let u = 0;
            let wu = 0;
            for (let j = 0; j < w * h; j++) {
                s += PS[c][j] * wShade[j];
                ws += wShade[j];
                u += PU[c][j] * suN[j];
                wu += suN[j];
            }
            return ws > 0 && wu > 0 && u > 0 ? Math.min(1, s / ws / (u / wu)) : 1;
        });
        // per cell: the light's ratio (shade / sun), the plain wall's shade colour, and whether that colour is known
        const LUM = [0.3, 0.59, 0.11];
        const ratio = three();
        const shadeCol = three();
        const known = cells();
        for (let j = 0; j < w * h; j++) {
            const pick = near.ns[j] > 0.06 ? near : far;
            const ns = pick.ns[j];
            const nu = pick.nu[j];
            const shade = [0, 0, 0];
            const sun = [0, 0, 0];
            let lumS = 0;
            let lumU = 0;
            for (let c = 0; c < 3; c++) {
                shade[c] = ns > 1e-4 ? pick.ch[c][0][j] / ns : 0;
                sun[c] = nu > 1e-4 ? pick.ch[c][1][j] / nu : 0;
                lumS += LUM[c] * shade[c];
                lumU += LUM[c] * sun[c];
            }
            const both = ns > 0.01 && nu > 0.01;
            known[j] = both && lumU > lumS + 0.05 ? 1 : 0;
            for (let c = 0; c < 3; c++) {
                ratio[c][j] = both && sun[c] > 1e-3 ? Math.max(0.15, Math.min(1, shade[c] / sun[c])) : whole[c];
                shadeCol[c][j] = known[j] * shade[c];
            }
        }
        const at = (a: Float32Array, gw: number, gh: number, fx: number, fy: number): number => {
            const x0 = Math.max(0, Math.min(gw - 1, Math.floor(fx)));
            const y0 = Math.max(0, Math.min(gh - 1, Math.floor(fy)));
            const x1 = Math.min(gw - 1, x0 + 1);
            const y1 = Math.min(gh - 1, y0 + 1);
            const tx = Math.max(0, Math.min(1, fx - x0));
            const ty = Math.max(0, Math.min(1, fy - y0));
            return (a[y0 * gw + x0] * (1 - tx) + a[y0 * gw + x1] * tx) * (1 - ty) + (a[y1 * gw + x0] * (1 - tx) + a[y1 * gw + x1] * tx) * ty;
        };
        // The fine match (2 x 2 cells): the gain that brings the plain wall exactly to the plain shade colour beside it, smoothed so
        // the wall's own detail stays. It follows the sun's soft edges, where one light ratio for the whole spot left light outlines.
        // Trusted where plain wall is near and its shade colour is known; elsewhere (inside a wide brick patch) the light ratio alone.
        const plain2 = new Float32Array(w2 * h2);
        const known2 = new Float32Array(w2 * h2);
        for (let y2 = 0; y2 < h2; y2++)
            for (let x2 = 0; x2 < w2; x2++) {
                const j2 = y2 * w2 + x2;
                const fx = (x2 * Q2 + Q2 / 2) / Q - 0.5;
                const fy = (y2 * Q2 + Q2 / 2) / Q - 0.5;
                for (let c = 0; c < 3; c++) N2[c][j2] = (N2[c][j2] * at(shadeCol[c], w, h, fx, fy)) / (Q2 * Q2);
                plain2[j2] = P2[j2] / (Q2 * Q2);
                known2[j2] = at(known, w, h, fx, fy);
            }
        const soft2 = (a: Float32Array): Float32Array => blurred(blurred(a, w2, h2, 2), w2, h2, 2);
        const plainNear = soft2(plain2);
        const gain = N2.map((n) => {
            const s = soft2(n);
            for (let j2 = 0; j2 < w2 * h2; j2++) s[j2] = Math.min(1, s[j2] / Math.max(plainNear[j2], 1e-6));
            return s;
        });
        const trust = new Float32Array(w2 * h2);
        for (let j2 = 0; j2 < w2 * h2; j2++) trust[j2] = Math.min(1, plainNear[j2] / 0.3) * known2[j2];
        // the bricks' red in shade and in sun round each cell, known where both are near and clearly apart
        const sS = soft(bS, o.radius);
        const sU = soft(bU, o.radius);
        const redS = soft(bSr, o.radius);
        const redU = soft(bUr, o.radius);
        const knownB = cells();
        for (let j = 0; j < w * h; j++) {
            redS[j] /= Math.max(sS[j], 1e-6);
            redU[j] /= Math.max(sU[j], 1e-6);
            knownB[j] = sS[j] / (Q * Q) > 0.02 && sU[j] / (Q * Q) > 0.02 && redU[j] > redS[j] + 0.3 ? 1 : 0;
        }
        for (let y = 0; y < H; y++)
            for (let x = 0; x < W; x++) {
                const fx = (x + 0.5) / Q - 0.5;
                const fy = (y + 0.5) / Q - 0.5;
                const i = (y * W + x) * 4;
                const kb = at(knownB, w, h, fx, fy);
                // a brick's sun read on its red (kept in mFull, so the last touch below sees it too)
                let bSun = 0;
                if (kb > 0) {
                    const r = px[i] / 255;
                    const rs = at(redS, w, h, fx, fy);
                    const sun = Math.max(0, Math.min(1, (r - rs) / Math.max(at(redU, w, h, fx, fy) - rs, 0.05)));
                    bSun = kb * brick(r, px[i + 1] / 255, px[i + 2] / 255) * sun;
                    if (bSun > mFull[y * W + x]) mFull[y * W + x] = bSun;
                }
                const k = Math.max(mFull[y * W + x], at(m, w, h, fx, fy));
                if (k < 0.01) continue;
                const gx = (x + 0.5) / Q2 - 0.5;
                const gy = (y + 0.5) / Q2 - 0.5;
                const mix = at(trust, w2, h2, gx, gy) * Math.min(1, (k - 0.01) * 4);
                for (let c = 0; c < 3; c++) {
                    const R = at(ratio[c], w, h, fx, fy);
                    let light = 1 - k + k * R;
                    // a half-lit brick: its red grows with the light, so taking the sun out is a division (the straight line above
                    // under-darkens it and leaves a lighter ring where the sun faded)
                    if (bSun > 0) light = Math.min(light, R / (R + bSun * (1 - R)));
                    px[i + c] = Math.round(px[i + c] * ((1 - mix) * light + mix * at(gain[c], w2, h2, gx, gy)));
                }
            }
        // The last touch inside the old sun spots (owner 2026-11-22: no light or yellowish places at all). Everything is matched to
        // the wall that never had sun round it (the game's own pixels there, untouched): the plaster takes the never-lit plaster's
        // colour (its own light and dark detail kept, never more than a little lighter), and a brick gets the colour balance and
        // brightness of the never-lit bricks (each colour scaled, so its pattern and the mortar stay). The sun's warm light left
        // the cleaned places short of blue, which the cool night light shows as a yellow tint; the never-lit wall has no such cast.
        const grey = (r: number, g: number): number => sm(0.7, 0.85, g / Math.max(r, 1e-3));
        // per Q cell: never-lit plaster (nP), never-lit bricks (nB, painted shadows left out: they are darker than the wall's
        // shade) and cleaned bricks (cB), each colour summed with its weight
        const nPw = cells();
        const nP = three();
        const nBw = cells();
        const nB = three();
        const cBw = cells();
        const cB = three();
        const kAt = (x: number, y: number): number => Math.max(mFull[y * W + x], at(m, w, h, (x + 0.5) / Q - 0.5, (y + 0.5) / Q - 0.5));
        for (let y = 0; y < H; y++)
            for (let x = 0; x < W; x++) {
                const i = (y * W + x) * 4;
                const r = px[i] / 255;
                const g = px[i + 1] / 255;
                const b = px[i + 2] / 255;
                const lum = 0.3 * r + 0.59 * g + 0.11 * b;
                const gr = grey(r, g);
                const p = sm(0.28, 0.36, lum) * gr;
                const q = (1 - gr) * sm(0.1, 0.15, lum);
                if (p === 0 && q === 0) continue;
                const j = ((y / Q) | 0) * w + ((x / Q) | 0);
                const k = kAt(x, y);
                const col = [r, g, b];
                if (k < 0.01) {
                    const n = q * sm(0.17, 0.2, lum);
                    nPw[j] += p;
                    nBw[j] += n;
                    for (let c = 0; c < 3; c++) {
                        nP[c][j] += col[c] * p;
                        nB[c][j] += col[c] * n;
                    }
                } else {
                    const cw = q * Math.min(1, (k - 0.01) * 4);
                    cBw[j] += cw;
                    for (let c = 0; c < 3; c++) cB[c][j] += col[c] * cw;
                }
            }
        // a mean colour per cell: read near (o.radius) where enough of it is near, else far out (a sun spot can be wide); smooth,
        // so the change has no edge of its own
        const meanOf = (sums: Float32Array[], weight: Float32Array, min: number, farOnly = false): { col: Float32Array[]; ok: Float32Array } => {
            const nearW = soft(weight, o.radius);
            const farW = soft(weight, o.radius * 4);
            const nearC = sums.map((s) => soft(s, o.radius));
            const farC = sums.map((s) => soft(s, o.radius * 4));
            const col = [cells(), cells(), cells()];
            const ok = cells();
            for (let j = 0; j < w * h; j++) {
                const useNear = !farOnly && nearW[j] / (Q * Q) > min;
                const wj = useNear ? nearW[j] : farW[j];
                ok[j] = wj / (Q * Q) > min * 0.1 ? 1 : 0;
                for (let c = 0; c < 3; c++) col[c][j] = ok[j] ? (useNear ? nearC[c][j] : farC[c][j]) / wj : 0;
            }
            return { col, ok };
        };
        const plainRef = meanOf(nP, nPw, 0.02);
        // the bricks over one wide round each, the same for both, so the correction is even across a sun spot
        const brickRef = meanOf(nB, nBw, 0.02, true);
        const brickNow = meanOf(cB, cBw, 0.02, true);
        // the never-lit bricks close by, for the yellow test below (their colour changes across the wall)
        const brickNear = meanOf(nB, nBw, 0.02);
        // a brick's gain per colour (never-lit / cleaned): the colour balance always, the brightness only down
        const brickGain = three();
        for (let j = 0; j < w * h; j++) {
            if (!brickRef.ok[j] || !brickNow.ok[j]) {
                for (let c = 0; c < 3; c++) brickGain[c][j] = 1;
                continue;
            }
            const L = (a: Float32Array[]): number => 0.3 * a[0][j] + 0.59 * a[1][j] + 0.11 * a[2][j];
            const down = Math.max(1, L(brickRef.col) / Math.max(L(brickNow.col), 1e-3));
            for (let c = 0; c < 3; c++) brickGain[c][j] = brickRef.col[c][j] / Math.max(brickNow.col[c][j], 1e-3) / down;
        }
        const knee = (v: number, cap: number): number => (v > cap ? cap + (v - cap) * 0.25 : v);
        for (let y = 0; y < H; y++)
            for (let x = 0; x < W; x++) {
                const k = kAt(x, y);
                if (k < 0.01) continue;
                const region = Math.min(1, (k - 0.01) * 4);
                const fx = (x + 0.5) / Q - 0.5;
                const fy = (y + 0.5) / Q - 0.5;
                const i = (y * W + x) * 4;
                const r = px[i] / 255;
                const g = px[i + 1] / 255;
                const b = px[i + 2] / 255;
                const lum = 0.3 * r + 0.59 * g + 0.11 * b;
                const gr = grey(r, g);
                const ref = [at(plainRef.col[0], w, h, fx, fy), at(plainRef.col[1], w, h, fx, fy), at(plainRef.col[2], w, h, fx, fy)];
                const LL = 0.3 * ref[0] + 0.59 * ref[1] + 0.11 * ref[2];
                const wp = LL > 0.05 ? region * gr * at(plainRef.ok, w, h, fx, fy) : 0;
                const wb = region * (1 - gr);
                const lumP = knee(lum, LL * 1.03);
                const own = [r, g, b];
                const v = [0, 0, 0];
                for (let c = 0; c < 3; c++) {
                    const plaster = (ref[c] * lumP) / Math.max(LL, 1e-3);
                    const bricked = own[c] * at(brickGain[c], w, h, fx, fy);
                    v[c] = own[c] * (1 - wp - wb) + plaster * wp + bricked * wb;
                }
                // No pixel yellower than the never-lit wall of its kind next to it: the excess yellow ((red + green) / 2 over blue,
                // for its brightness) is taken out by raising the blue and lowering red and green a little, its brightness kept.
                const yel = (c3: readonly number[]): number => ((c3[0] + c3[1]) / 2 - c3[2]) / Math.max(0.3 * c3[0] + 0.59 * c3[1] + 0.11 * c3[2], 1e-3);
                const refB = [at(brickNear.col[0], w, h, fx, fy), at(brickNear.col[1], w, h, fx, fy), at(brickNear.col[2], w, h, fx, fy)];
                const okP = LL > 0.05 && at(plainRef.ok, w, h, fx, fy) > 0.5;
                const okB = at(brickNear.ok, w, h, fx, fy) > 0.5;
                if (okP || okB) {
                    const yRef = okP && okB ? gr * yel(ref) + (1 - gr) * yel(refB) : okP ? yel(ref) : yel(refB);
                    const vL = 0.3 * v[0] + 0.59 * v[1] + 0.11 * v[2];
                    const extra = yel(v) - yRef;
                    if (extra > 0) {
                        const s = 0.11 / 0.89;
                        const t = (region * extra * vL) / (1 + s);
                        v[0] -= t * s;
                        v[1] -= t * s;
                        v[2] += t;
                    }
                }
                for (let c = 0; c < 3; c++) px[i + c] = Math.round(255 * Math.max(0, v[c]));
            }
    }

    // Turns the blue sky of the hangar's sky picture into a cloudy grey one (the skyline, hills and trees stay).
    function skyGrey(d: Uint8ClampedArray, W: number, H: number, o: SkyGrey): void {
        const N = W * H;
        const ss = (a: number, b: number, x: number): number => {
            const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
            return t * t * (3 - 2 * t);
        };
        const m0 = new Float32Array(N);
        const lum = new Float32Array(N);
        for (let i = 0; i < N; i++) {
            const r = d[i * 4];
            const g = d[i * 4 + 1];
            const b = d[i * 4 + 2];
            lum[i] = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
            m0[i] = ss(0.04, 0.28, (b - r) / 255) * (1 - ss(0, 0.06, (g - b) / 255));
        }
        const bl = blurred(blurred(m0, W, H, 12), W, H, 12);
        const k = 0.3 + o.contrast * 1.1;
        for (let i = 0; i < N; i++) {
            const r = d[i * 4];
            const g = d[i * 4 + 1];
            const b = d[i * 4 + 2];
            const y = Math.floor(i / W) / H;
            const warm = ss(0, 0.05, (r - b) / 255);
            const cloud = ss(0.45, 0.7, lum[i]) * (1 - warm) * ss(0.25, 0.5, bl[i]);
            const M = Math.max(m0[i], cloud) * o.amount;
            if (M < 0.002) continue;
            let f = ss(0.15, 0.95, Math.min(1, Math.max(0, (lum[i] - 0.22) / 0.7)));
            f = 0.5 + (f - 0.5) * k;
            const hz = ss(0.15, 0.72, y);
            const sc = 0.62 + 0.62 * f + 0.18 * hz;
            d[i * 4] = r + (Math.min(255, o.tint[0] * 255 * sc) - r) * M;
            d[i * 4 + 1] = g + (Math.min(255, o.tint[1] * 255 * sc) - g) * M;
            d[i * 4 + 2] = b + (Math.min(255, o.tint[2] * 255 * sc) - b) * M;
        }
    }

    // a picture's pixels on a canvas of its own
    function pixelsOf(picture: ImageBitmap): { canvas: OffscreenCanvas; g: OffscreenCanvasRenderingContext2D; image: ImageData } | null {
        const canvas = new OffscreenCanvas(picture.width, picture.height);
        const g = canvas.getContext('2d', { willReadFrequently: true });
        if (g === null) return null;
        g.drawImage(picture, 0, 0);
        return { canvas, g, image: g.getImageData(0, 0, picture.width, picture.height) };
    }

    return {
        async floor(file) {
            const bitmap = await createImageBitmap(file, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
            const at = pixelsOf(bitmap);
            if (at === null) return null;
            const px = at.image.data;
            removeSun(px, bitmap.width, bitmap.height);
            flattenPicture(px, bitmap.width, bitmap.height);
            for (let i = 3; i < px.length; i += 4) px[i] = 255;
            at.g.putImageData(at.image, 0, 0);
            bitmap.close();
            return at.canvas.convertToBlob({ type: 'image/webp', quality: 0.95 });
        },
        async night(picture, o) {
            const at = pixelsOf(picture);
            if (at === null) return null;
            const px = at.image.data;
            const day = new Uint8ClampedArray(px);
            if (o.sun) removeSun(px, picture.width, picture.height);
            else nightPicture(px, picture.width, picture.height, o);
            if (o.flatten) flattenPicture(px, picture.width, picture.height);
            // kept as the factor night / day (255 = unchanged); a factor can only dim: where the night picture is brighter than
            // the game's in one colour, all three are scaled down together, so the colour stays the night picture's
            for (let i = 0; i < px.length; i += 4) {
                const s = Math.min(1, day[i] / Math.max(px[i], 1), day[i + 1] / Math.max(px[i + 1], 1), day[i + 2] / Math.max(px[i + 2], 1));
                for (let k = 0; k < 3; k++) px[i + k] = day[i + k] ? Math.min(255, Math.round((255 * s * px[i + k]) / day[i + k])) : 255;
                px[i + 3] = 255;
            }
            // saved without loss (PNG), so a saved factor is the made one, byte for byte
            at.g.putImageData(at.image, 0, 0);
            if (o.smaller === undefined) return at.canvas.convertToBlob({ type: 'image/png' });
            const small = new OffscreenCanvas(Math.max(1, Math.round(picture.width / o.smaller)), Math.max(1, Math.round(picture.height / o.smaller)));
            const g = small.getContext('2d');
            if (g === null) return null;
            g.imageSmoothingQuality = 'high';
            g.drawImage(at.canvas, 0, 0, small.width, small.height);
            return small.convertToBlob({ type: 'image/png' });
        },
        async sky(picture, o) {
            const at = pixelsOf(picture);
            if (at === null) return null;
            skyGrey(at.image.data, picture.width, picture.height, o);
            at.g.putImageData(at.image, 0, 0);
            return at.canvas.convertToBlob({ type: 'image/png' });
        },
        shadows(px, W, H, mask) {
            cleanShadows(px, W, H, mask);
            return px;
        },
        // (the probe's rainSound, its numbers): 15 seconds of pink-ish noise per ear (its own seed, so the same every time) with about
        // 180 short ticks a second like drops, its last 0.1 s faded into its start (a seamless loop), brought to one loudness. The
        // probe's 4 s loop came round so often that, heard without the gusts and the thunder over it, the same drops were heard again
        // and again (owner 2026-12-14); 15 s is about 5.8 MB of samples.
        hiss(rate) {
            const secs = 15;
            const n = Math.round(rate * secs);
            const lap = Math.round(rate * 0.1);
            return [0, 1].map((ear) => {
                let seed = 0x2545f491 + ear * 7919;
                const rnd = (): number => {
                    seed ^= seed << 13;
                    seed ^= seed >>> 17;
                    seed ^= seed << 5;
                    return (seed >>> 0) / 4294967296;
                };
                const raw = new Float32Array(n + lap);
                let b0 = 0;
                let b1 = 0;
                let b2 = 0;
                for (let i = 0; i < raw.length; i++) {
                    const w = rnd() * 2 - 1;
                    b0 = 0.99765 * b0 + w * 0.099046;
                    b1 = 0.963 * b1 + w * 0.2965164;
                    b2 = 0.57 * b2 + w * 1.0526913;
                    raw[i] = b0 + b1 + b2 + w * 0.1848;
                }
                for (let k = 0; k < secs * 180; k++) {
                    const at = Math.floor(rnd() * raw.length);
                    const amp = 0.6 + 3 * rnd() ** 3;
                    const len = Math.round(rate * (0.002 + 0.005 * rnd()));
                    for (let j = 0; j < len && at + j < raw.length; j++) raw[at + j] += (rnd() * 2 - 1) * amp * Math.exp(-j / (len / 4));
                }
                const out = raw.slice(0, n);
                for (let i = 0; i < lap; i++) {
                    const t = i / lap;
                    out[i] = raw[n + i] * Math.cos((t * Math.PI) / 2) + raw[i] * Math.sin((t * Math.PI) / 2);
                }
                let sum = 0;
                for (let i = 0; i < n; i++) sum += out[i] * out[i];
                const scale = 0.12 / Math.sqrt(sum / n || 1);
                for (let i = 0; i < n; i++) out[i] *= scale;
                return out;
            });
        },
    };
}

// The worker's whole script: the steps' own text, and an answer to one job.
export const workerText = (): string =>
    `const steps = (${pictureSteps.toString()})();
onmessage = async (event) => {
    try {
        postMessage({ made: await steps[event.data.kind](...event.data.args) });
    } catch (error) {
        postMessage({ error: String(error) });
    }
};`;

type StepName = keyof PictureSteps;
type StepArgs<K extends StepName> = Parameters<PictureSteps[K]>;
type StepMade<K extends StepName> = Awaited<ReturnType<PictureSteps[K]>>;

// For the owner's console checks (__kaspLobby.state): what was made at this start, where, and how long it took.
export const picturesMade: Array<{ readonly kind: string; readonly where: 'worker' | 'page'; readonly ms: number }> = [];

// One job in a worker of its own, ended when it answers (its memory, a few hundred MB for the big wall, goes with it).
function inWorker<K extends StepName>(kind: K, args: StepArgs<K>): Promise<StepMade<K>> {
    return new Promise((resolve, reject) => {
        const address = URL.createObjectURL(new Blob([workerText()], { type: 'text/javascript' }));
        const worker = new Worker(address);
        const end = (): void => {
            worker.terminate();
            URL.revokeObjectURL(address);
        };
        worker.onmessage = (event: MessageEvent<{ readonly made: StepMade<K> } | { readonly error: string }>) => {
            end();
            if ('made' in event.data) resolve(event.data.made);
            else reject(new Error(event.data.error));
        };
        worker.onerror = () => {
            end();
            reject(new Error('the picture worker did not start'));
        };
        worker.postMessage({ kind, args });
    });
}

// The picture made in a worker; on the page when the worker cannot do it.
export async function makePicture<K extends StepName>(kind: K, ...args: StepArgs<K>): Promise<StepMade<K>> {
    const started = performance.now();
    const note = (where: 'worker' | 'page'): void => {
        picturesMade.push({ kind, where, ms: Math.round(performance.now() - started) });
    };
    try {
        const made = await inWorker(kind, args);
        note('worker');
        return made;
    } catch {
        const step = pictureSteps()[kind] as unknown as (...values: StepArgs<K>) => ReturnType<PictureSteps[K]>;
        const made = (await step(...args)) as StepMade<K>;
        note('page');
        return made;
    }
}
