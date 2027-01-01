// MAIN-world content script (build-plan 46a step 2e, see blueprint/context/lobby-restyle-research.md): the New Year 2027 square's
// four street lamps taken out of its model (object.a3d) into parts of their own as the game downloads it (hangar_files.ts answers
// the request with the made copy), so each one can be shortened, and taken away by lobby.ts (owner, 2026-12-18: the lamps too tall,
// their heads above the picture; "i just need to shorten them"). The lamps are welded into one model piece with the houses (its
// object "wall"), so each lamp is found by its shape: its post (a thin piece standing on the ground near the lamp's glow card), its
// lantern (a small piece high up near the card) and every other piece of the wall that stands above 180 along the line from the
// post to the lantern (the collar, the pole, the arm scrolls, the lantern, its snow and icicles). Each lamp becomes two parts:
// kasp_lampN_base (the post and the collar on it, 44 units across) and kasp_lampN_top (everything above: the pole, 20 across, and
// the head), each at the wall's place, down by what lower() was told (the look's numbers, lobby.ts): the top slid down into the post
// shortens the lamp like a telescope, its glow card (light1 to light4) down with it. The wall's own copy of those points is folded into the post's foot (nothing left to draw). The small white bulbs
// hung over the square (99 round pieces of the wall, no wire) are folded away the same way (owner, 2026-12-18: not wanted at all).
// Read on the way (nothing changed for them): the festive lights and the lit windows (SquareFestive), for lobby.ts's pass. Anything
// unexpected in the file: no edit (the game gets its own model). Nothing printed.
//
// The A3D file (version 3, the game's reader, found in the game's code by its "Not an A3D file." text): a header (4469569, the
// version, the root block's id 1 and its size = the rest of the file), then blocks of an id and a size: 2 = meshes (name, box min
// and max, radius = the farthest point's distance from the middle, the point count, the attributes: a type and its floats, type 1 =
// positions, 3 floats a point; then the triangle lists of 16-bit indices, padded to 4 bytes), 3 = nodes (name, position, rotation,
// scale; then every node's parent), 4 = materials, 5 = objects (mesh, node, a material for each triangle list). A text is its length
// and its letters, padded to 4 bytes. The new parts are added at the end of the meshes, nodes and objects, so every index already
// in the file stays right.

// The festive lights found in the model (46a step 2f), each list x, y, z and size (units) for each light, in the world: the bulbs
// painted on the string lights (garland: each bulb's middle found through the picture, see GARLAND_BULBS), the Christmas tree's
// baubles (its pieces under 120 units whose picture is the ornaments' corner of Xmas_tree_1024, u from 0.6, v to 0.16) and its star
// (the highest of those). The lit windows (2g), 12 numbers each: the glass's middle (x, y, z), half its width along the glass (x, y,
// z), half its height up the glass (x, y, z) and the way it faces, out of the house (x, y, z, one unit long). The moons (2h): the
// painted moon of each of the sky's panels (gsky, three flat panels with the same picture), its middle (x, y, z) and its radius. The
// sky's triangles (2i), 20 numbers each: its three corners (x, y, z, 0 each), then its corners' picture places (u0, v0, u1, v1, u2,
// v2, 0, 0), so the day sky can be laid on the same panels.
export interface SquareFestive {
    readonly garland: Float32Array;
    readonly baubles: Float32Array;
    readonly star: Float32Array;
    readonly windows: Float32Array;
    readonly moons: Float32Array;
    readonly sky: Float32Array;
}
// The bulbs painted on the string lights' picture (Flags_1024, 1024 pixels: its top band, read from the picture): each bulb's middle
// (u, v), and a bulb's size there (44 pixels).
const GARLAND_BULBS: ReadonlyArray<readonly [number, number]> = [
    [51.7, 46.4], [182.8, 130.7], [312.7, 49.8], [449.6, 127.3], [564.1, 46.8], [695.1, 131.9], [823.3, 49.5], [961.8, 130.2],
].map(([x, y]) => [x / 1024, y / 1024] as const);
const GARLAND_BULB = 44 / 1024;
// The lit windows painted on the houses' pictures (2g): each window's glass as a box in its picture (left, top, right, bottom, in the
// picture's pixels), read from the pictures: Wall_4096 (the square's houses, 13, two door panes among them; each box is used once in
// the model) and Outdoor_1024 (the far brick house, 2). Each window's place is found through the triangles that hold its middle.
const WINDOWS: ReadonlyArray<{ readonly object: string; readonly size: number; readonly boxes: ReadonlyArray<readonly [number, number, number, number]> }> = [
    {
        object: 'wall',
        size: 4096,
        boxes: [
            [1698, 390, 1818, 515], [1865, 385, 1895, 560], [1810, 622, 1925, 705], [2010, 655, 2070, 770], [2282, 1135, 2385, 1252],
            [2255, 1335, 2357, 1445], [48, 2785, 292, 2950], [48, 3058, 292, 3218], [400, 2820, 475, 2985], [595, 2820, 670, 2985],
            [768, 2872, 912, 3003], [1012, 2822, 1088, 2982], [64, 3507, 112, 3630],
        ],
    },
    { object: 'outdoor', size: 1024, boxes: [[260, 776, 313, 829], [385, 776, 438, 829]] },
];
// The moon painted in the sky's picture (sky1_1024, read from the picture: its bright disc's middle and radius, in its pixels).
const MOON = { u: 492.1 / 1024, v: 619.3 / 1024, r: 15 / 1024 };

export interface SquareModelSplit {
    // each lamp taken out (0 to 3 = light1 to light4) and how many pieces went into its base and its top
    // and its white glass globe (the round piece of its top, about 40 across: its middle x, y, z and radius, lowered with its top;
    // null if not found)
    readonly lamps: ReadonlyArray<{ readonly lamp: number; readonly base: number; readonly top: number; readonly globe: readonly number[] | null }>;
    // how many of the small white bulbs hung over the square were taken out
    readonly bulbs: number;
}

interface Mesh {
    readonly box: number;
    readonly count: number;
    readonly points: number;
    readonly attributes: ReadonlyArray<{ readonly type: number; readonly at: number }>;
    readonly lists: ReadonlyArray<readonly [number, number]>;
}
interface Node {
    readonly name: string;
    readonly at: readonly [number, number, number];
    readonly plain: boolean;
    // where its position, rotation and scale start (40 bytes)
    readonly body: number;
}
interface Block {
    readonly id: number;
    // its first byte after the id and size, and its end
    readonly body: number;
    readonly end: number;
}
interface Model {
    readonly blocks: Block[];
    readonly meshes: Mesh[];
    readonly nodes: Node[];
    readonly objects: Array<{ readonly mesh: number; readonly node: number; readonly materials: number[] }>;
    // where the node block's parents start
    readonly parents: number;
}

const SIZES: Readonly<Record<number, number>> = { 1: 3, 2: 2, 3: 3, 4: 2, 5: 4, 6: 3 };

function read(buffer: ArrayBuffer): Model | null {
    const view = new DataView(buffer);
    const bytes = new Uint8Array(buffer);
    let p = 0;
    const i32 = (): number => {
        const v = view.getInt32(p, true);
        p += 4;
        return v;
    };
    const f32 = (): number => {
        const v = view.getFloat32(p, true);
        p += 4;
        return v;
    };
    const text = (): string => {
        const n = i32();
        if (n < 0 || p + n > bytes.length) throw new Error('text');
        const s = String.fromCharCode(...bytes.subarray(p, p + n));
        p += Math.ceil(n / 4) * 4;
        return s.toLowerCase();
    };
    if (bytes.length < 16 || i32() !== 4469569 || (i32() & 65535) !== 3 || i32() !== 1 || i32() !== bytes.length - 16) return null;
    const blocks: Block[] = [];
    const meshes: Mesh[] = [];
    const nodes: Node[] = [];
    const objects: Model['objects'] = [];
    let parents = -1;
    while (bytes.length - p >= 8) {
        const id = i32();
        const size = i32();
        const end = p + size;
        if (size < 4 || end > bytes.length) return null;
        blocks.push({ id, body: p, end });
        if (id === 2) {
            const n = i32();
            for (let k = 0; k < n; k++) {
                text();
                const box = p;
                p += 28;
                const count = i32();
                const kinds = i32();
                let points = -1;
                const attributes: Array<{ type: number; at: number }> = [];
                for (let a = 0; a < kinds; a++) {
                    const type = i32();
                    const width = SIZES[type];
                    if (width === undefined) return null;
                    if (type === 1) points = p;
                    attributes.push({ type, at: p });
                    p += width * count * 4;
                }
                const lists: Array<readonly [number, number]> = [];
                const listCount = i32();
                for (let s = 0; s < listCount; s++) {
                    const ic = i32();
                    lists.push([p, ic]);
                    p += ic * 2 + (ic & 1 ? 2 : 0);
                }
                meshes.push({ box, count, points, attributes, lists });
            }
        } else if (id === 3) {
            const n = i32();
            for (let k = 0; k < n; k++) {
                const name = text();
                const body = p;
                const at: [number, number, number] = [f32(), f32(), f32()];
                const rot = [f32(), f32(), f32(), f32()];
                const scale = [f32(), f32(), f32()];
                const plain = Math.abs(rot[0]) < 1e-4 && Math.abs(rot[1]) < 1e-4 && Math.abs(rot[2]) < 1e-4 && scale.every((s) => Math.abs(s - 1) < 1e-4);
                nodes.push({ name, at, plain, body });
            }
            parents = p;
            p += 4 * n;
        } else if (id === 5) {
            const n = i32();
            for (let k = 0; k < n; k++) {
                const mesh = i32();
                const node = i32();
                const count = i32();
                const materials: number[] = [];
                for (let m = 0; m < count; m++) materials.push(i32());
                objects.push({ mesh, node, materials });
            }
        }
        if (p > end) return null;
        p = end;
    }
    // one of each block the split writes into, and the parents read
    if (parents < 0 || [2, 3, 5].some((id) => blocks.filter((b) => b.id === id).length !== 1)) return null;
    return { blocks, meshes, nodes, objects, parents };
}

// The bytes of a file being written: numbers and texts, little-endian, texts padded to 4.
class Bytes {
    private readonly parts: Uint8Array[] = [];
    length = 0;
    add(b: Uint8Array): void {
        this.parts.push(b);
        this.length += b.length;
    }
    i32(v: number): void {
        const b = new Uint8Array(4);
        new DataView(b.buffer).setInt32(0, v, true);
        this.add(b);
    }
    f32(v: number): void {
        const b = new Uint8Array(4);
        new DataView(b.buffer).setFloat32(0, v, true);
        this.add(b);
    }
    text(s: string): void {
        this.i32(s.length);
        const b = new Uint8Array(Math.ceil(s.length / 4) * 4);
        for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255;
        this.add(b);
    }
    join(): Uint8Array<ArrayBuffer> {
        const out = new Uint8Array(this.length);
        let at = 0;
        for (const b of this.parts) {
            out.set(b, at);
            at += b.length;
        }
        return out;
    }
}

type Triangle = readonly [number, number, number];
// One triangle list of a mesh: each triangle's three point numbers, as the file has them.
function* trianglesIn(view: DataView, [at, n]: readonly [number, number]): Generator<Triangle> {
    const corner = (t: number): number => view.getUint16(at + t * 2, true);
    for (let t = 0; t + 2 < n; t += 3) yield [corner(t), corner(t + 1), corner(t + 2)];
}
// Every triangle of a mesh, but one that names a point the mesh does not have.
function* trianglesOf(view: DataView, mesh: Mesh): Generator<Triangle> {
    for (const list of mesh.lists) for (const c of trianglesIn(view, list)) if (c.every((x) => x < mesh.count)) yield c;
}

interface Piece {
    readonly points: number[];
    readonly min: [number, number, number];
    readonly max: [number, number, number];
}
// A mesh's pieces: its points joined by a triangle or by standing at the same place (the picture's seams split points); pt = a
// point's place in the world. null when a triangle names a point the mesh does not have.
function piecesOf(view: DataView, mesh: Mesh, pt: (i: number, a: number) => number): Piece[] | null {
    const up = new Int32Array(mesh.count).map((_, i) => i);
    const root = (x: number): number => {
        let r = x;
        while (up[r] !== r) {
            up[r] = up[up[r]];
            r = up[r];
        }
        return r;
    };
    const join = (a: number, b: number): void => {
        const ra = root(a);
        const rb = root(b);
        if (ra !== rb) up[ra] = rb;
    };
    for (const list of mesh.lists) {
        for (const c of trianglesIn(view, list)) {
            if (c.some((x) => x >= mesh.count)) return null;
            join(c[0], c[1]);
            join(c[1], c[2]);
        }
    }
    const same = new Map<string, number>();
    for (let i = 0; i < mesh.count; i++) {
        const key = `${pt(i, 0).toFixed(2)},${pt(i, 1).toFixed(2)},${pt(i, 2).toFixed(2)}`;
        const was = same.get(key);
        if (was === undefined) same.set(key, i);
        else join(i, was);
    }
    const byRoot = new Map<number, Piece>();
    for (let i = 0; i < mesh.count; i++) {
        const r = root(i);
        let piece = byRoot.get(r);
        if (piece === undefined) {
            piece = { points: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
            byRoot.set(r, piece);
        }
        piece.points.push(i);
        for (let a = 0; a < 3; a++) {
            piece.min[a] = Math.min(piece.min[a], pt(i, a));
            piece.max[a] = Math.max(piece.max[a], pt(i, a));
        }
    }
    return [...byRoot.values()];
}
const sizeOf = (q: Piece): number => Math.max(q.max[0] - q.min[0], q.max[1] - q.min[1], q.max[2] - q.min[2]);
const middleOf = (q: Piece): [number, number, number] => [(q.min[0] + q.max[0]) / 2, (q.min[1] + q.max[1]) / 2, (q.min[2] + q.max[2]) / 2];

let last: SquareModelSplit | null = null;
let festive: SquareFestive | null = null;

// The made copy of the model, or null (not the square, no lamp found, or something unexpected: the game keeps its own).
function split(source: ArrayBuffer): ArrayBuffer | null {
    try {
        return splitOrThrow(source);
    } catch {
        return null;
    }
}
// The festive lights (see SquareFestive), read before anything is changed; wallPieces = the wall's pieces.
function festiveOf(model: Model, view: DataView): SquareFestive {
    const objectOf = (name: string): { mesh: Mesh; at: readonly number[] } | null => {
        const k = model.nodes.findIndex((q) => q.name === name);
        const o = model.objects.find((q) => q.node === k);
        const mesh = o !== undefined ? model.meshes[o.mesh] : undefined;
        const nd = model.nodes[k];
        return mesh !== undefined && nd !== undefined && mesh.points >= 0 && nd.plain ? { mesh, at: nd.at } : null;
    };
    // an object with a picture: its triangles, and a point's place in the world (P) and in its picture (T; size: the picture's pixels)
    const painted = (name: string, size = 1): { triangles: () => Generator<Triangle>; P: (i: number) => number[]; T: (i: number) => number[] } | null => {
        const o = objectOf(name);
        const uv = o?.mesh.attributes.find((a) => a.type === 2);
        if (o === null || uv === undefined) return null;
        const M = o.mesh;
        return {
            triangles: () => trianglesOf(view, M),
            P: (i) => [0, 1, 2].map((a) => view.getFloat32(M.points + (i * 3 + a) * 4, true) + (o.at[a] ?? 0)),
            T: (i) => [view.getFloat32(uv.at + i * 8, true) * size, view.getFloat32(uv.at + i * 8 + 4, true) * size],
        };
    };
    const list = (items: ReadonlyArray<readonly number[]>): Float32Array => Float32Array.from(items.flat());
    // the tree's baubles and star, by where their picture is
    const baubles: number[][] = [];
    let star: number[] = [];
    const tree = objectOf('xmas_tree');
    const treeUv = tree?.mesh.attributes.find((a) => a.type === 2);
    if (tree !== null && treeUv !== undefined) {
        const M = tree.mesh;
        const pieces = piecesOf(view, M, (i, a) => view.getFloat32(M.points + (i * 3 + a) * 4, true) + (tree.at[a] ?? 0)) ?? [];
        const uv = (i: number, a: number): number => view.getFloat32(treeUv.at + (i * 2 + a) * 4, true);
        const ornaments = pieces.filter((q) => sizeOf(q) < 120 && q.points.every((i) => uv(i, 0) >= 0.6 && uv(i, 1) <= 0.16));
        const top = ornaments.reduce<Piece | null>((best, q) => (best === null || q.max[2] > best.max[2] ? q : best), null);
        if (top !== null) {
            star = [...middleOf(top), sizeOf(top)];
            const m = middleOf(top);
            for (const q of ornaments) {
                const c = middleOf(q);
                if (q !== top && Math.hypot(c[0] - m[0], c[1] - m[1], c[2] - m[2]) > sizeOf(top)) baubles.push([...c, sizeOf(q)]);
            }
        }
    }
    // the garland's painted bulbs: in each triangle, the place of each bulb's middle in the picture, if the triangle holds it
    const garland: number[][] = [];
    const strings = painted('garland');
    if (strings !== null) {
        const { triangles, P, T } = strings;
        for (const c of triangles()) {
            const [p0, p1, p2] = c.map(P);
            const [t0, t1, t2] = c.map(T);
            const du1 = t1[0] - t0[0], dv1 = t1[1] - t0[1], du2 = t2[0] - t0[0], dv2 = t2[1] - t0[1];
            const det = du1 * dv2 - du2 * dv1;
            if (Math.abs(det) < 1e-9) continue;
            // how far one unit of v goes in the world (for the bulb's size)
            const perV = Math.hypot(...[0, 1, 2].map((a) => ((p1[a] - p0[a]) * -du2 + (p2[a] - p0[a]) * du1) / det));
            const uMin = Math.min(t0[0], t1[0], t2[0]);
            const uMax = Math.max(t0[0], t1[0], t2[0]);
            for (let r = Math.floor(uMin); r <= Math.floor(uMax); r++) {
                for (const [bu, bv] of GARLAND_BULBS) {
                    const du = r + bu - t0[0];
                    const dv = bv - t0[1];
                    const b1 = (du * dv2 - du2 * dv) / det;
                    const b2 = (du1 * dv - du * dv1) / det;
                    if (b1 < -1e-6 || b2 < -1e-6 || b1 + b2 > 1 + 1e-6) continue;
                    const w = [0, 1, 2].map((a) => p0[a] + (p1[a] - p0[a]) * b1 + (p2[a] - p0[a]) * b2);
                    if (garland.some((g) => Math.hypot(g[0] - w[0], g[1] - w[1], g[2] - w[2]) < 2)) continue;
                    garland.push([...w, perV * GARLAND_BULB]);
                }
            }
        }
    }
    // the lit windows: each box's middle, right edge and top edge placed through the triangle that holds its middle (the two
    // triangles of one pane give the same window: kept once)
    const windows: number[][] = [];
    for (const set of WINDOWS) {
        const o = painted(set.object, set.size);
        if (o === null) continue;
        const { triangles, P, T } = o;
        const middles = set.boxes.map(([x0, y0, x1, y1]) => [(x0 + x1) / 2, (y0 + y1) / 2]);
        for (const c of triangles()) {
            const [t0, t1, t2] = c.map(T);
            // most triangles hold no window's middle: left at once
            const uMin = Math.min(t0[0], t1[0], t2[0]), uMax = Math.max(t0[0], t1[0], t2[0]);
            const vMin = Math.min(t0[1], t1[1], t2[1]), vMax = Math.max(t0[1], t1[1], t2[1]);
            if (!middles.some(([u, v]) => u >= uMin && u <= uMax && v >= vMin && v <= vMax)) continue;
            const [p0, p1, p2] = c.map(P);
            const du1 = t1[0] - t0[0], dv1 = t1[1] - t0[1], du2 = t2[0] - t0[0], dv2 = t2[1] - t0[1];
            const det = du1 * dv2 - du2 * dv1;
            if (Math.abs(det) < 1e-6) continue;
            // a picture point's place on the triangle's plane (past its corners too), and whether the triangle holds it
            const place = (u: number, v: number, within: boolean): number[] | null => {
                const b1 = ((u - t0[0]) * dv2 - du2 * (v - t0[1])) / det;
                const b2 = (du1 * (v - t0[1]) - (u - t0[0]) * dv1) / det;
                if (within && (b1 < -1e-6 || b2 < -1e-6 || b1 + b2 > 1 + 1e-6)) return null;
                return [0, 1, 2].map((a) => p0[a] + (p1[a] - p0[a]) * b1 + (p2[a] - p0[a]) * b2);
            };
            const e1 = [0, 1, 2].map((a) => p1[a] - p0[a]);
            const e2 = [0, 1, 2].map((a) => p2[a] - p0[a]);
            const face = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
            const fl = Math.hypot(face[0], face[1], face[2]);
            if (fl < 1e-6) continue;
            for (const [x0, y0, x1, y1] of set.boxes) {
                const mid = place((x0 + x1) / 2, (y0 + y1) / 2, true);
                const right = place(x1, (y0 + y1) / 2, false);
                const top = place((x0 + x1) / 2, y0, false);
                if (mid === null || right === null || top === null || windows.some((w) => Math.hypot(w[0] - mid[0], w[1] - mid[1], w[2] - mid[2]) < 5)) continue;
                // across and up as they stand in the world (a pane laid sideways in the picture turned back), up rising
                let across = [0, 1, 2].map((a) => right[a] - mid[a]);
                let up = [0, 1, 2].map((a) => top[a] - mid[a]);
                if (Math.abs(across[2]) > Math.abs(up[2])) [across, up] = [up, across];
                if (up[2] < 0) up = up.map((x) => -x);
                windows.push([...mid, ...across, ...up, ...face.map((x) => x / fl)]);
            }
        }
    }
    // the moons: the moon's middle in each sky triangle that holds it, and how far its radius goes there
    const moons: number[][] = [];
    const skyTris: number[][] = [];
    const sky = painted('gsky');
    if (sky !== null) {
        const { triangles, P, T } = sky;
        for (const c of triangles()) {
            skyTris.push([...c.flatMap((i) => [...P(i), 0]), ...c.flatMap(T), 0, 0]);
            const [p0, p1, p2] = c.map(P);
            const [t0, t1, t2] = c.map(T);
            const du1 = t1[0] - t0[0], dv1 = t1[1] - t0[1], du2 = t2[0] - t0[0], dv2 = t2[1] - t0[1];
            const det = du1 * dv2 - du2 * dv1;
            if (Math.abs(det) < 1e-9) continue;
            const b1 = ((MOON.u - t0[0]) * dv2 - du2 * (MOON.v - t0[1])) / det;
            const b2 = (du1 * (MOON.v - t0[1]) - (MOON.u - t0[0]) * dv1) / det;
            if (b1 < -1e-6 || b2 < -1e-6 || b1 + b2 > 1 + 1e-6) continue;
            const w = [0, 1, 2].map((a) => p0[a] + (p1[a] - p0[a]) * b1 + (p2[a] - p0[a]) * b2);
            if (moons.some((m) => Math.hypot(m[0] - w[0], m[1] - w[1], m[2] - w[2]) < 10)) continue;
            // how far one unit of u goes in the world
            const perU = Math.hypot(...[0, 1, 2].map((a) => ((p1[a] - p0[a]) * dv2 - (p2[a] - p0[a]) * dv1) / det));
            moons.push([...w, perU * MOON.r]);
        }
    }
    return { garland: list(garland), baubles: list(baubles), star: Float32Array.from(star), windows: list(windows), moons: list(moons), sky: list(skyTris) };
}

// how far each lamp's top (with its glow card) and base go down in the model, lamp 1 to 4
let down: ReadonlyArray<{ readonly top: number; readonly base: number }> = [];

function splitOrThrow(source: ArrayBuffer): ArrayBuffer | null {
    const buffer = source.slice(0);
    const model = read(buffer);
    if (model === null) return null;
    const view = new DataView(buffer);
    const bytes = new Uint8Array(buffer);
    const node = (name: string): Node | undefined => model.nodes.find((q) => q.name === name);
    const objectOf = (name: string): { mesh: Mesh; node: Node; materials: number[] } | null => {
        const k = model.nodes.findIndex((q) => q.name === name);
        const o = model.objects.find((q) => q.node === k);
        const mesh = o !== undefined ? model.meshes[o.mesh] : undefined;
        const nd = model.nodes[k];
        return o !== undefined && mesh !== undefined && nd !== undefined && mesh.points >= 0 && nd.plain ? { mesh, node: nd, materials: o.materials } : null;
    };
    const wall = objectOf('wall');
    if (wall === null || node('room0') !== undefined || node('gsky') === undefined || node('kasp_lamp1_top') !== undefined) return null;
    const wallNode = model.nodes.indexOf(wall.node);

    // the wall's points in the world (its node's place added; its node is neither turned nor scaled)
    const W = wall.mesh;
    const pt = (i: number, a: number): number => view.getFloat32(W.points + (i * 3 + a) * 4, true) + wall.node.at[a];
    const found = piecesOf(view, W, pt);
    if (found === null) return null;
    const pieces = found;
    festive = festiveOf(model, view);
    // the small white bulbs hung over the square (the wall's round pieces under 10 units, 60 points, 646 to 677 high, no wire; the
    // lamps' 11.5 knobs are left out), taken out: each folded into its own middle (owner, 2026-12-18: "i dont need them at all")
    const bulbs = pieces.filter((q) => sizeOf(q) < 10 && q.min[2] > 300 && q.points.length >= 20);
    const thin = (q: Piece): boolean => q.max[0] - q.min[0] < 70 && q.max[1] - q.min[1] < 70;
    const middle = (q: Piece): [number, number] => [(q.min[0] + q.max[0]) / 2, (q.min[1] + q.max[1]) / 2];
    const nearest = (list: Piece[], c: readonly number[], within: number): Piece | null => {
        let best: Piece | null = null;
        let bestD = within;
        for (const q of list) {
            const m = middle(q);
            const d = Math.hypot(m[0] - c[0], m[1] - c[1]);
            if (d < bestD) {
                bestD = d;
                best = q;
            }
        }
        return best;
    };

    // each lamp's base and top, and its post's foot (where the wall's own copy is folded)
    const made: Array<{ name: string; points: number[]; down: number }> = [];
    const cards: Array<{ node: Node; down: number }> = [];
    const folds: Array<{ points: number[]; foot: readonly number[] }> = [];
    const lamps: Array<SquareModelSplit['lamps'][number]> = [];
    const taken = new Set<Piece>();
    for (let k = 0; k < 4; k++) {
        const card = objectOf(`light${k + 1}`);
        if (card === null) continue;
        const C = card.mesh;
        const mid = [0, 0, 0];
        for (let i = 0; i < C.count; i++) for (let a = 0; a < 3; a++) mid[a] += (view.getFloat32(C.points + (i * 3 + a) * 4, true) + card.node.at[a]) / C.count;
        const post = nearest(pieces.filter((q) => thin(q) && q.min[2] < 40 && q.max[2] - q.min[2] > 100 && q.max[2] - q.min[2] < 400), mid, 400);
        const lantern = nearest(pieces.filter((q) => thin(q) && q.min[2] > 450), mid, 150);
        if (post === null || lantern === null || taken.has(post)) continue;
        const P = middle(post);
        const H = middle(lantern);
        const L = Math.hypot(H[0] - P[0], H[1] - P[1]);
        if (L < 1) continue;
        const u = [(H[0] - P[0]) / L, (H[1] - P[1]) / L];
        const inside = (i: number): boolean => {
            const dx = pt(i, 0) - P[0];
            const dy = pt(i, 1) - P[1];
            const along = dx * u[0] + dy * u[1];
            return along >= -130 && along <= L + 45 && Math.abs(dx * u[1] - dy * u[0]) <= 75;
        };
        const own = pieces.filter((q) => !taken.has(q) && (q === post || (q.min[2] > 180 && q.points.every(inside))));
        // the base: the post and what sits on its top (the collar); the top: the rest (the pole runs from the collar up)
        const base = own.filter((q) => q === post || q.max[2] <= post.max[2] + 20);
        const top = own.filter((q) => !base.includes(q));
        if (!top.includes(lantern)) continue;
        for (const q of own) taken.add(q);
        const by = down[k] ?? { top: 0, base: 0 };
        made.push({ name: `kasp_lamp${k + 1}_base`, points: base.flatMap((q) => q.points), down: by.base });
        made.push({ name: `kasp_lamp${k + 1}_top`, points: top.flatMap((q) => q.points), down: by.top });
        cards.push({ node: card.node, down: by.top });
        folds.push({ points: own.flatMap((q) => q.points), foot: [P[0], P[1], post.min[2]] });
        // the globe: the top's round piece (every side 25 to 60 units, none more than 1.4 times another; its cap cuts its top, so
        // its middle is one radius over its bottom)
        const globe = top.find((q) => {
            const e = [0, 1, 2].map((a) => (q.max[a] ?? 0) - (q.min[a] ?? 0));
            return Math.min(...e) > 25 && Math.max(...e) < 60 && Math.max(...e) / Math.min(...e) < 1.4;
        });
        const gr = globe !== undefined ? (globe.max[0] - globe.min[0] + globe.max[1] - globe.min[1]) / 4 : 0;
        lamps.push({
            lamp: k,
            base: base.length,
            top: top.length,
            globe: globe !== undefined ? [(globe.min[0] + globe.max[0]) / 2, (globe.min[1] + globe.max[1]) / 2, globe.min[2] + gr - by.top, gr] : null,
        });
    }
    for (const q of bulbs) folds.push({ points: q.points, foot: middleOf(q) });
    if (made.length === 0 && bulbs.length === 0) return null;

    // the new meshes: each part's points with all their attributes (read before the fold), and the wall's triangles among them,
    // list by list (a list with none left out, with its material)
    const meshes = new Bytes();
    const parts: Array<{ name: string; materials: number[]; down: number }> = [];
    for (const part of made) {
        const index = new Map<number, number>();
        part.points.forEach((i, j) => index.set(i, j));
        const lists: number[][] = [];
        const materials: number[] = [];
        W.lists.forEach((from, s) => {
            const list: number[] = [];
            for (const corners of trianglesIn(view, from)) {
                const c = corners.map((i) => index.get(i));
                if (c[0] !== undefined && c[1] !== undefined && c[2] !== undefined) list.push(c[0], c[1], c[2]);
            }
            const material = wall.materials[s];
            if (list.length > 0 && material !== undefined) {
                lists.push(list);
                materials.push(material);
            }
        });
        if (lists.length === 0) return null;
        const min = [Infinity, Infinity, Infinity];
        const max = [-Infinity, -Infinity, -Infinity];
        let far = 0;
        for (const i of part.points) {
            const v = [0, 1, 2].map((a) => view.getFloat32(W.points + (i * 3 + a) * 4, true));
            for (let a = 0; a < 3; a++) {
                min[a] = Math.min(min[a], v[a]);
                max[a] = Math.max(max[a], v[a]);
            }
            far = Math.max(far, Math.hypot(v[0], v[1], v[2]));
        }
        meshes.text(part.name);
        for (const v of [...min, ...max, far]) meshes.f32(v);
        meshes.i32(part.points.length);
        meshes.i32(W.attributes.length);
        for (const { type, at } of W.attributes) {
            const width = (SIZES[type] ?? 0) * 4;
            meshes.i32(type);
            const floats = new Uint8Array(part.points.length * width);
            part.points.forEach((i, j) => floats.set(bytes.subarray(at + i * width, at + (i + 1) * width), j * width));
            meshes.add(floats);
        }
        meshes.i32(lists.length);
        for (const list of lists) {
            meshes.i32(list.length);
            const b = new Uint8Array(Math.ceil(list.length / 2) * 4);
            const v = new DataView(b.buffer);
            list.forEach((x, j) => v.setUint16(j * 2, x, true));
            meshes.add(b);
        }
        parts.push({ name: part.name, materials, down: part.down });
    }
    const madeMeshes = meshes.join();

    // the wall's own copy of the lamps folded into each post's foot (its triangles left with no size)
    for (const { points, foot } of folds) {
        for (const i of points) for (let a = 0; a < 3; a++) view.setFloat32(W.points + (i * 3 + a) * 4, (foot[a] ?? 0) - wall.node.at[a], true);
    }

    // a part's place is the wall's, down by its own (the height is its place's third number); each glow card down with its lamp's top
    const placed = (by: number): Uint8Array => {
        const body = bytes.slice(wall.node.body, wall.node.body + 40);
        new DataView(body.buffer).setFloat32(8, wall.node.at[2] - by, true);
        return body;
    };
    for (const card of cards) view.setFloat32(card.node.body + 8, card.node.at[2] - card.down, true);

    // the file again: the header with its new size, each block copied, the three with new entries at their ends
    const nMeshes = model.meshes.length;
    const nNodes = model.nodes.length;
    const nObjects = model.objects.length;
    const wallParent = view.getInt32(model.parents + wallNode * 4, true);
    const out = new Bytes();
    out.add(bytes.subarray(0, 16));
    let previous = 16;
    for (const block of model.blocks) {
        const head = block.body - 8;
        if (head > previous) out.add(bytes.subarray(previous, head));
        previous = block.end;
        const body = new Bytes();
        if (block.id === 2) {
            body.i32(nMeshes + parts.length);
            body.add(bytes.subarray(block.body + 4, block.end));
            body.add(madeMeshes);
        } else if (block.id === 3) {
            body.i32(nNodes + parts.length);
            body.add(bytes.subarray(block.body + 4, model.parents));
            for (const part of parts) {
                body.text(part.name);
                body.add(placed(part.down));
            }
            body.add(bytes.subarray(model.parents, model.parents + nNodes * 4));
            for (let k = 0; k < parts.length; k++) body.i32(wallParent);
            body.add(bytes.subarray(model.parents + nNodes * 4, block.end));
        } else if (block.id === 5) {
            body.i32(nObjects + parts.length);
            body.add(bytes.subarray(block.body + 4, block.end));
            parts.forEach((part, k) => {
                body.i32(nMeshes + k);
                body.i32(nNodes + k);
                body.i32(part.materials.length);
                for (const m of part.materials) body.i32(m);
            });
        } else body.add(bytes.subarray(block.body, block.end));
        out.i32(block.id);
        out.i32(body.length);
        out.add(body.join());
    }
    if (bytes.length > previous) out.add(bytes.subarray(previous));
    const file = out.join();
    new DataView(file.buffer).setInt32(12, file.length - 16, true);
    last = { lamps, bulbs: bulbs.length };
    return file.buffer;
}

export const kaspSquareModel = {
    split,
    // before the first split: how far each lamp goes down (lobby.ts, the picked look's numbers)
    lower(by: ReadonlyArray<{ readonly top: number; readonly base: number }>): void {
        down = by;
    },
    // the festive lights of the last model read in this page (null = none yet)
    festive: (): SquareFestive | null => festive,
    // the last split made in this page (null = none yet)
    last: (): SquareModelSplit | null => last,
    // the names of a model's drawn objects (the parts the game makes of it), none if it cannot be read
    names: (buffer: ArrayBuffer): string[] => {
        const model = read(buffer);
        if (model === null) return [];
        return model.objects.flatMap((o) => {
            const name = model.nodes[o.node]?.name;
            return name !== undefined && name !== '' ? [name] : [];
        });
    },
};
