// The graphics call filter (src/modules/core/gl_filter.ts, build-plan 37a): calls that change nothing are skipped, and the graphics
// side ends up in exactly the state the game asked for. The source file is bundled here with esbuild (nothing written) and run in
// Node on a stand-in drawing context that keeps the state a real one keeps (the bound vertex array and what each array holds, the
// buffers and their contents, the active texture unit and each unit's textures and their contents, the programs, the one in use and
// each one's uniform values) and counts every call that reaches it. The same seeded random call lists run once on a bare context
// and once through the filter: every draw must see the same state, every question get the same answer, and fewer calls must reach
// the graphics side. Each check is also run on a copy of the filter with a mistake planted in it, which it must catch.
import { test, mock, before, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARRAY_BUFFER = 0x8892;
const ELEMENT_ARRAY_BUFFER = 0x8893;
const ELEMENT_ARRAY_BUFFER_BINDING = 0x8895;
const VERTEX_ARRAY_BINDING = 0x85b5;
const VIEWPORT = 0x0ba2;
const TEXTURE0 = 0x84c0;
const TEXTURE_2D = 0x0de1;
const TEXTURE_CUBE_MAP = 0x8513;
const ACTIVE_TEXTURE = 0x84e0;
const TEXTURE_BINDING_2D = 0x8069;
const MAX_COMBINED_TEXTURE_IMAGE_UNITS = 0x8b4d;
const UNITS = 32;
// each program's uniforms and how many elements each has: a number, a list of three vectors, a matrix
const UNIFORMS = { a: 1, v: 3, m: 1 };
// numbers of each kind, few, so the same ones come back often
const NUMBERS = [0, 1, 0.5, -0, NaN];
const DRAWS = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements'];

let code;
let loads = 0;
let lines;

before(async () => {
    console.log = (...args) => lines.push(args.join(' '));
    console.warn = () => {};
    const built = await build({ entryPoints: [path.join(ROOT, 'src/modules/core/gl_filter.ts')], bundle: true, format: 'esm', write: false });
    code = built.outputFiles[0].text;
});

beforeEach(() => {
    lines = [];
    mock.timers.enable({ apis: ['setTimeout'] });
});

afterEach(() => {
    mock.timers.reset();
});

// A seeded random number source, so both runs of a list make the same calls.
function seeded(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// The graphics side, as far as vertex arrays and buffers go. A deleted object or a lost context makes a call do nothing, as in a
// real context; a restored context starts from its defaults with every old object gone.
function standInMethods() {
    const fresh = () => ({ id: 0, element: null, attribs: new Map() });
    const state = (gl) => {
        if (gl.st === undefined) {
            gl.st = { sent: new Map(), lost: false, made: 0, home: fresh(), records: new Map(), contents: new Map(), gone: new WeakSet(), draws: [], all: [] };
            gl.st.vao = gl.st.home;
            gl.st.array = null;
            gl.st.unit = TEXTURE0;
            gl.st.texBound = new Map();
            gl.st.kinds = new Map();
            gl.st.progs = new Map();
            gl.st.current = null;
        }
        return gl.st;
    };
    const id = (o) => (o === null || o === undefined ? null : (o.vao ?? o.buf ?? o.tex ?? o.prog));
    // a number as text that keeps -0 and NaN apart
    const exact = (n) => (Object.is(n, -0) ? '-0' : Number.isNaN(n) ? 'NaN' : String(n));
    // a uniform call: refused unless its program is in use and its location is from the program's latest link; a list call sets
    // as many elements as its numbers fill, up to the uniform's end
    const setUniform = (st, loc, kind, numbers, size) => {
        if (loc === null || loc === undefined) return;
        const rec = st.progs.get(loc.p);
        if (st.current !== loc.p || loc.gen !== rec.gen) return;
        const count = Math.max(1, Math.floor(numbers.length / size));
        for (let e = 0; e < count && loc.idx + e < UNIFORMS[loc.base]; e++) {
            rec.values.set(`${loc.base}|${loc.idx + e}`, `${kind}:${numbers.slice(e * size, e * size + size).map(exact).join(',')}`);
        }
    };
    const part = (data, at, length) => [...data].slice(at ?? 0, length === undefined || length === 0 ? undefined : (at ?? 0) + length);
    const live = (st, o) => o !== null && o !== undefined && !st.gone.has(o);
    const attrib = (st, i) => {
        let a = st.vao.attribs.get(i);
        if (a === undefined) st.vao.attribs.set(i, (a = { ptr: null, on: false, divisor: 0 }));
        return a;
    };
    const target = (st, t) => (t === ELEMENT_ARRAY_BUFFER ? st.vao.element : t === ARRAY_BUFFER ? st.array : null);
    // what a draw sees: the bound array, its element buffer and contents, each attribute's pointer, buffer contents, on/off, divisor
    const seen = (st) =>
        JSON.stringify({
            vao: st.vao.id,
            element: id(st.vao.element),
            elementData: st.vao.element === null ? null : (st.contents.get(st.vao.element) ?? null),
            attribs: [...st.vao.attribs.entries()]
                .sort((x, y) => x[0] - y[0])
                .map(([i, a]) => [i, a.ptr === null ? null : [id(a.ptr[0]), ...a.ptr.slice(1)], a.ptr === null || a.ptr[0] === null ? null : (st.contents.get(a.ptr[0]) ?? null), a.on, a.divisor]),
            unit: st.unit,
            program: id(st.current),
            uniforms: st.current === null ? null : [...st.progs.get(st.current).values].sort(),
            // each of the first units' textures on the two targets the lists use, and their contents
            textures: [0, 1, 2, 3].flatMap((u) =>
                [TEXTURE_2D, TEXTURE_CUBE_MAP].map((t) => {
                    const tex = st.texBound.get(`${TEXTURE0 + u}|${t}`) ?? null;
                    return [id(tex), tex === null ? null : (st.contents.get(tex) ?? null)];
                }),
            ),
        });
    const m = {
        createVertexArray(st) {
            const v = { vao: ++st.made };
            st.records.set(v, { id: v.vao, element: null, attribs: new Map() });
            st.all.push(v);
            return v;
        },
        createBuffer(st) {
            const b = { buf: ++st.made };
            st.all.push(b);
            return b;
        },
        createProgram(st) {
            const p = { prog: ++st.made };
            st.progs.set(p, { gen: 0, linked: false, values: new Map() });
            st.all.push(p);
            return p;
        },
        linkProgram(st, p) {
            if (!live(st, p)) return;
            const rec = st.progs.get(p);
            rec.gen++;
            rec.linked = true;
            rec.values.clear();
        },
        // a deleted program stays in use until another is used (as in a context)
        deleteProgram(st, p) {
            if (live(st, p)) st.gone.add(p);
        },
        useProgram(st, p) {
            if (p === null) st.current = null;
            else if (live(st, p) && st.progs.get(p).linked) st.current = p;
        },
        getUniformLocation(st, p, name) {
            const rec = st.progs.get(p);
            const m = /^([avm])(?:\[(\d)\])?$/.exec(name);
            if (!live(st, p) || rec === undefined || !rec.linked || m === null || Number(m[2] ?? 0) >= UNIFORMS[m[1]]) return null;
            return { loc: ++st.made, p, gen: rec.gen, base: m[1], idx: Number(m[2] ?? 0) };
        },
        getUniform(st, p, loc) {
            return st.progs.get(p)?.values.get(`${loc?.base}|${loc?.idx}`) ?? null;
        },
        uniform1i(st, loc, x) {
            setUniform(st, loc, 'i', [x], 1);
        },
        uniform1f(st, loc, x) {
            setUniform(st, loc, 'f', [x], 1);
        },
        uniform2f(st, loc, x, y) {
            setUniform(st, loc, 'f2', [x, y], 2);
        },
        uniform3f(st, loc, x, y, z) {
            setUniform(st, loc, 'f3', [x, y, z], 3);
        },
        uniform4f(st, loc, x, y, z, w) {
            setUniform(st, loc, 'f4', [x, y, z, w], 4);
        },
        uniform3fv(st, loc, data, at, length) {
            setUniform(st, loc, 'f3', part(data, at, length), 3);
        },
        uniform4fv(st, loc, data) {
            setUniform(st, loc, 'f4', [...data], 4);
        },
        uniformMatrix3fv(st, loc, t, data, at, length) {
            setUniform(st, loc, `m3${t}`, part(data, at, length), 9);
        },
        uniformMatrix4fv(st, loc, t, data, at, length) {
            setUniform(st, loc, `m4${t}`, part(data, at, length), 16);
        },
        createTexture(st) {
            const t = { tex: ++st.made };
            st.all.push(t);
            return t;
        },
        // a unit the context does not have is refused
        activeTexture(st, u) {
            if (u >= TEXTURE0 && u < TEXTURE0 + UNITS) st.unit = u;
        },
        // a deleted texture, or one first bound to another target, is refused
        bindTexture(st, t, tex) {
            if (tex !== null && tex !== undefined) {
                if (!live(st, tex)) return;
                const was = st.kinds.get(tex);
                if (was !== undefined && was !== t) return;
                st.kinds.set(tex, t);
            }
            st.texBound.set(`${st.unit}|${t}`, tex ?? null);
        },
        // as in a context: it leaves every unit it was bound to
        deleteTexture(st, tex) {
            if (!live(st, tex)) return;
            st.gone.add(tex);
            st.contents.delete(tex);
            for (const [k, v] of st.texBound) if (v === tex) st.texBound.set(k, null);
        },
        texImage2D(st, t, data) {
            const tex = st.texBound.get(`${st.unit}|${t}`) ?? null;
            if (tex !== null) st.contents.set(tex, [...data]);
        },
        bindVertexArray(st, v) {
            if (v === null || v === undefined) st.vao = st.home;
            else if (live(st, v)) st.vao = st.records.get(v);
        },
        deleteVertexArray(st, v) {
            if (!live(st, v)) return;
            st.gone.add(v);
            if (st.vao === st.records.get(v)) st.vao = st.home;
        },
        bindBuffer(st, t, b) {
            if (b !== null && !live(st, b)) return;
            if (t === ELEMENT_ARRAY_BUFFER) st.vao.element = b;
            else if (t === ARRAY_BUFFER) st.array = b;
        },
        deleteBuffer(st, b) {
            if (!live(st, b)) return;
            st.gone.add(b);
            st.contents.delete(b);
            // as in a context: it leaves the context's binding and the bound array's bindings only
            if (st.array === b) st.array = null;
            if (st.vao.element === b) st.vao.element = null;
            for (const a of st.vao.attribs.values()) if (a.ptr !== null && a.ptr[0] === b) a.ptr = [null, ...a.ptr.slice(1)];
        },
        bufferData(st, t, data) {
            const b = target(st, t);
            if (b !== null) st.contents.set(b, [...data]);
        },
        bufferSubData(st, t, at, data) {
            const b = target(st, t);
            if (b !== null) st.contents.set(b, [...(st.contents.get(b) ?? []).slice(0, at), ...data]);
        },
        copyBufferSubData(st, from, to) {
            const f = target(st, from);
            const b = target(st, to);
            if (f !== null && b !== null) st.contents.set(b, [...(st.contents.get(f) ?? [])]);
        },
        getBufferSubData(st, t, _at, dst) {
            const b = target(st, t);
            dst[0] = b === null ? -1 : (st.contents.get(b)?.[0] ?? -2);
        },
        getBufferParameter(st, t) {
            const b = target(st, t);
            return b === null ? null : (st.contents.get(b)?.length ?? 0);
        },
        vertexAttribPointer(st, i, size, type, norm, stride, offset) {
            attrib(st, i).ptr = [st.array, 'f', size, type, norm, stride, offset];
        },
        vertexAttribIPointer(st, i, size, type, stride, offset) {
            attrib(st, i).ptr = [st.array, 'i', size, type, stride, offset];
        },
        enableVertexAttribArray(st, i) {
            attrib(st, i).on = true;
        },
        disableVertexAttribArray(st, i) {
            attrib(st, i).on = false;
        },
        vertexAttribDivisor(st, i, d) {
            attrib(st, i).divisor = d;
        },
        getVertexAttrib(st, i) {
            const a = st.vao.attribs.get(i);
            return a === undefined ? null : `${id(a.ptr?.[0] ?? null)}|${a.on}|${a.divisor}`;
        },
        getVertexAttribOffset(st, i) {
            return st.vao.attribs.get(i)?.ptr?.at(-1) ?? 0;
        },
        getParameter(st, p) {
            if (p === VERTEX_ARRAY_BINDING) return st.vao === st.home ? null : [...st.records].find((r) => r[1] === st.vao)[0];
            if (p === ELEMENT_ARRAY_BUFFER_BINDING) return st.vao.element;
            if (p === ACTIVE_TEXTURE) return st.unit;
            if (p === TEXTURE_BINDING_2D) return st.texBound.get(`${st.unit}|${TEXTURE_2D}`) ?? null;
            if (p === MAX_COMBINED_TEXTURE_IMAGE_UNITS) return UNITS;
            return p;
        },
    };
    for (const name of DRAWS) {
        m[name] = (st) => {
            st.draws.push(seen(st));
        };
    }
    const methods = {};
    for (const [name, run] of Object.entries(m)) {
        methods[name] = function (...args) {
            const st = state(this);
            st.sent.set(name, (st.sent.get(name) ?? 0) + 1);
            // a lost context does nothing and answers nothing
            if (st.lost) return name.startsWith('create') ? { lostObject: true } : null;
            return run(st, ...args);
        };
    }
    return { methods, fresh };
}

// One page load: fresh stand-ins for the canvas and the drawing context, then a fresh copy of the script (with a planted mistake,
// when given one: a piece of the built code and what replaces it).
async function loadPage({ filterSwitch = true, plant = null } = {}) {
    const { methods, fresh } = standInMethods();
    class WebGL2RenderingContext {
        constructor(canvas) {
            this.canvas = canvas;
        }
    }
    Object.assign(WebGL2RenderingContext.prototype, methods);
    class HTMLCanvasElement {
        constructor(connected = true) {
            this.isConnected = connected;
            this.listeners = new Map();
        }
        addEventListener(type, listener) {
            this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
        }
        removeEventListener(type, listener) {
            this.listeners.set(type, (this.listeners.get(type) ?? []).filter((l) => l !== listener));
        }
        fire(type) {
            for (const listener of this.listeners.get(type) ?? []) listener({ type });
        }
    }
    HTMLCanvasElement.prototype.getContext = function (type) {
        if (type !== 'webgl2') return null;
        this.context ??= new WebGL2RenderingContext(this);
        return this.context;
    };
    globalThis.WebGL2RenderingContext = WebGL2RenderingContext;
    globalThis.HTMLCanvasElement = HTMLCanvasElement;
    globalThis.window = globalThis;
    globalThis.__kaspPage = { isOn: (key) => !(key === 'kasp_battlespeed' && !filterSwitch) };
    let source = code;
    if (plant !== null) {
        assert.equal(source.split(plant[0]).length, 2, `the planted mistake's place is in the built filter once: ${plant[0]}`);
        source = source.replace(plant[0], plant[1]);
    }
    await import(`data:text/javascript;base64,${Buffer.from(`${source}\n// load ${++loads}`).toString('base64')}`);
    // what the graphics side does when it loses a context and gives it back: everything gone, defaults again
    const lose = (canvas) => {
        canvas.context.st.lost = true;
        canvas.fire('webglcontextlost');
    };
    const restore = (canvas) => {
        const st = canvas.context.st;
        st.lost = false;
        for (const o of st.all) st.gone.add(o);
        st.home = fresh();
        st.vao = st.home;
        st.array = null;
        st.unit = TEXTURE0;
        st.texBound = new Map();
        st.current = null;
        canvas.fire('webglcontextrestored');
    };
    return { canvas: (connected) => new HTMLCanvasElement(connected), lose, restore };
}

// A game-like run of random calls on a context: mostly bind, draw, unbind, mixed with everything else that touches vertex arrays and
// buffers, deletes, questions, and now and then a lost and given back context. What every draw saw and every answer are returned.
function play(page, seed, steps, { restoreFirst = false } = {}) {
    const random = seeded(seed);
    const pick = (list) => list[Math.floor(random() * list.length)];
    const canvas = page.canvas(true);
    const answers = [];
    // the game's own handler, put on the canvas before it asks for the context (as a game may): it makes an array at once, sets it
    // up and unbinds it, before the filter hears the context is back
    if (restoreFirst) {
        canvas.addEventListener('webglcontextrestored', () => {
            if (!made) return;
            gl.bindVertexArray(gl.createVertexArray());
            gl.enableVertexAttribArray(0);
            gl.bindVertexArray(null);
            gl.activeTexture(TEXTURE0 + 1);
            gl.bindTexture(TEXTURE_2D, gl.createTexture());
            const p = gl.createProgram();
            gl.linkProgram(p);
            gl.useProgram(p);
            gl.uniform1f(gl.getUniformLocation(p, 'a'), 1);
        });
    }
    const gl = canvas.getContext('webgl2');
    let arrays = [];
    let buffers = [];
    let textures = [];
    // deleted objects, which the game may still bind or delete again (the context refuses or ignores it)
    const dead = { arrays: [], textures: [] };
    // the game's programs, each with the locations it asked for (some twice, some of one element), and locations from older links
    let programs = [];
    const stale = [];
    const ask = (p) => {
        const at = (name) => gl.getUniformLocation(p, name);
        // the values the game sets for this program on most draws (a material's own numbers)
        const own = { a: number(), v: Array.from({ length: 9 }, number), m: matrix() };
        return { p, own, a: at('a'), a2: at('a'), v: at('v'), v0: at('v[0]'), v1: at('v[1]'), m: at('m') };
    };
    const newProgram = () => {
        const p = gl.createProgram();
        gl.linkProgram(p);
        return ask(p);
    };
    let inUse = null;
    const number = () => pick(NUMBERS);
    const matrix = () => Float32Array.from({ length: 16 }, (_, i) => (i % 5 === 0 ? 1 : random() < 0.9 ? 0 : number()));
    // the game's uniforms before a draw: the program in use's (now and then another one's, which the context refuses), mostly the
    // program's own values, sometimes new ones
    const setUniforms = () => {
        const u = inUse === null || random() < 0.05 ? pick(programs) : inUse;
        const same = random() < 0.8;
        const q = random();
        if (q < 0.25) gl.uniform1f(pick([u.a, u.a2]), same ? u.own.a : number());
        else if (q < 0.3) gl.uniform1i(u.a, Math.floor(random() * 2));
        else if (q < 0.35) gl.uniform2f(u.a, number(), number());
        else if (q < 0.4) gl.uniform4f(u.a2, number(), number(), number(), number());
        else if (q < 0.55) gl.uniform3f(pick([u.v, u.v0]), ...(same ? u.own.v.slice(0, 3) : [number(), number(), number()]));
        else if (q < 0.75) gl.uniform3fv(u.v, same ? u.own.v : Array.from({ length: pick([3, 6, 9]) }, number));
        else if (q < 0.8) gl.uniformMatrix3fv(u.m, false, Float32Array.from({ length: 9 }, () => (random() < 0.8 ? 0 : number())));
        else gl.uniformMatrix4fv(u.m, false, same ? u.own.m : matrix());
    };
    let made = false;
    const make = () => {
        arrays = [gl.createVertexArray(), gl.createVertexArray(), gl.createVertexArray()];
        buffers = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer(), gl.createBuffer()];
        textures = [gl.createTexture(), gl.createTexture(), gl.createTexture(), gl.createTexture(), gl.createTexture()];
        programs = [newProgram(), newProgram(), newProgram()];
        inUse = null;
        made = true;
    };
    // the game's texture set before a draw: the unit, then the texture
    const setTexture = () => {
        gl.activeTexture(TEXTURE0 + Math.floor(random() * 4));
        gl.bindTexture(TEXTURE_2D, pick([...textures, textures[0], textures[1]]));
    };
    make();
    const name = (o) => (o === null || o === undefined ? null : JSON.stringify(o));
    for (let step = 0; step < steps; step++) {
        const r = random();
        const t = random() < 0.5 ? ELEMENT_ARRAY_BUFFER : ARRAY_BUFFER;
        if (random() < 0.2) {
            // uniforms: programs used, linked again, deleted; locations from an older link; an element of the list; an offset; a
            // call the game does not use; questions
            const q = random();
            const k = Math.floor(random() * programs.length);
            if (q < 0.4) setUniforms();
            else if (q < 0.55) {
                inUse = pick([...programs, null]);
                gl.useProgram(inUse === null ? null : inUse.p);
            } else if (q < 0.6) {
                stale.push(programs[k]);
                gl.linkProgram(programs[k].p);
                if (random() < 0.7) programs[k] = ask(programs[k].p);
            } else if (q < 0.63) {
                gl.deleteProgram(programs[k].p);
                stale.push(programs[k]);
                programs[k] = newProgram();
            } else if (q < 0.68 && stale.length > 0) gl.uniform1f(pick(stale).a, number());
            else if (q < 0.74) gl.uniform3f((inUse ?? programs[k]).v1, ...(random() < 0.5 ? (inUse ?? programs[k]).own.v.slice(3, 6) : [number(), number(), number()]));
            else if (q < 0.78) gl.uniform3fv((inUse ?? programs[k]).v, [number(), number(), number(), number(), number(), number()], 3, 3);
            else if (q < 0.82) gl.uniform4fv((inUse ?? programs[k]).a, [number(), number(), number(), number()]);
            else if (inUse !== null) answers.push(['getUniform', gl.getUniform(inUse.p, pick([inUse.a, inUse.v, inUse.v1, inUse.m]))]);
        } else if (random() < 0.25) {
            // textures: units (one the context does not have, now and then), binds on two targets, contents, deletes, questions
            const q = random();
            const k = Math.floor(random() * textures.length);
            if (q < 0.3) gl.activeTexture(TEXTURE0 + Math.floor(random() * 4));
            else if (q < 0.32) gl.activeTexture(TEXTURE0 + UNITS + 8);
            else if (q < 0.6) gl.bindTexture(pick([TEXTURE_2D, TEXTURE_2D, TEXTURE_CUBE_MAP]), pick([...textures, null]));
            else if (q < 0.7) gl.texImage2D(pick([TEXTURE_2D, TEXTURE_CUBE_MAP]), [step, k]);
            else if (q < 0.76) {
                gl.deleteTexture(textures[k]);
                dead.textures.push(textures[k]);
                textures[k] = gl.createTexture();
            } else if (q < 0.77 && dead.textures.length > 0) gl.bindTexture(pick([TEXTURE_2D, TEXTURE_CUBE_MAP]), pick(dead.textures));
            else if (q < 0.78 && dead.textures.length > 0) gl.deleteTexture(pick(dead.textures));
            else if (q < 0.9) answers.push(['getParameter', name(gl.getParameter(pick([ACTIVE_TEXTURE, TEXTURE_BINDING_2D])))]);
            else setTexture();
        } else if (r < 0.4) {
            // the game's draw: bind, the textures, draw, unbind
            gl.bindVertexArray(pick(arrays));
            setTexture();
            if (random() < 0.5) setTexture();
            setUniforms();
            if (random() < 0.7) setUniforms();
            if (random() < 0.5) setUniforms();
            gl[pick(DRAWS)](4, 6, 5123, 0, 1, 0);
            gl.bindVertexArray(null);
        } else if (r < 0.46) gl.bindVertexArray(pick([...arrays, null]));
        else if (r < 0.5) gl[pick(DRAWS)](4, 6, 5123, 0, 1, 0);
        else if (r < 0.55) gl.bindBuffer(t, pick([...buffers, null]));
        else if (r < 0.59) gl.bufferData(t, [Math.floor(random() * 100), step], 35044);
        else if (r < 0.61) gl.bufferSubData(t, 1, [step]);
        else if (r < 0.62) gl.copyBufferSubData(pick([ARRAY_BUFFER, ELEMENT_ARRAY_BUFFER]), t, 0, 0, 4);
        else if (r < 0.63) {
            const dst = [0];
            gl.getBufferSubData(t, 0, dst);
            answers.push(['getBufferSubData', dst[0]]);
        } else if (r < 0.64) answers.push(['getBufferParameter', gl.getBufferParameter(t, 0x8764)]);
        else if (r < 0.68) gl.vertexAttribPointer(Math.floor(random() * 3), 3, 5126, false, 12, step % 7);
        else if (r < 0.69) gl.vertexAttribIPointer(Math.floor(random() * 3), 1, 5125, 4, 0);
        else if (r < 0.72) gl.enableVertexAttribArray(Math.floor(random() * 3));
        else if (r < 0.74) gl.disableVertexAttribArray(Math.floor(random() * 3));
        else if (r < 0.75) gl.vertexAttribDivisor(Math.floor(random() * 3), step % 2);
        else if (r < 0.77) answers.push(['getVertexAttrib', gl.getVertexAttrib(Math.floor(random() * 3), 0x889f)]);
        else if (r < 0.78) answers.push(['getVertexAttribOffset', gl.getVertexAttribOffset(Math.floor(random() * 3), 0x8645)]);
        else if (r < 0.84) answers.push(['getParameter', name(gl.getParameter(pick([VERTEX_ARRAY_BINDING, ELEMENT_ARRAY_BUFFER_BINDING, VIEWPORT])))]);
        else if (r < 0.86) {
            const k = Math.floor(random() * arrays.length);
            gl.deleteVertexArray(arrays[k]);
            dead.arrays.push(arrays[k]);
            arrays[k] = gl.createVertexArray();
        } else if (r < 0.865 && dead.arrays.length > 0) gl.bindVertexArray(pick(dead.arrays));
        else if (r < 0.87 && dead.arrays.length > 0) gl.deleteVertexArray(pick(dead.arrays));
        else if (r < 0.9) {
            const k = Math.floor(random() * buffers.length);
            gl.deleteBuffer(buffers[k]);
            buffers[k] = gl.createBuffer();
        } else if (r < 0.9015) {
            // the context is lost; the game goes on calling for a while, then it is given back and the game makes its objects again
            page.lose(canvas);
            gl.bindVertexArray(arrays[0]);
            setTexture();
            gl.useProgram(programs[0].p);
            setUniforms();
            gl.drawArrays(4, 0, 3);
            gl.bindVertexArray(null);
            page.restore(canvas);
            make();
        }
    }
    return { st: gl.st, answers };
}

const CASES = 40;
const STEPS = 2500;

// Both runs of every list: the same draws and answers, and fewer binds sent through the filter.
async function compare({ plant = null, restoreFirst = false } = {}) {
    const differences = [];
    let bareBinds = 0;
    let filteredBinds = 0;
    let bareTextures = 0;
    let filteredTextures = 0;
    const uniformCalls = (st) => [...st.sent].filter(([n]) => n.startsWith('uniform')).reduce((sum, [, c]) => sum + c, 0);
    let bareUniforms = 0;
    let filteredUniforms = 0;
    for (let n = 1; n <= CASES; n++) {
        const bare = play(await loadPage({ filterSwitch: false }), n, STEPS, { restoreFirst });
        const filtered = play(await loadPage({ plant }), n, STEPS, { restoreFirst });
        bareBinds += bare.st.sent.get('bindVertexArray') ?? 0;
        filteredBinds += filtered.st.sent.get('bindVertexArray') ?? 0;
        bareTextures += (bare.st.sent.get('bindTexture') ?? 0) + (bare.st.sent.get('activeTexture') ?? 0);
        filteredTextures += (filtered.st.sent.get('bindTexture') ?? 0) + (filtered.st.sent.get('activeTexture') ?? 0);
        bareUniforms += uniformCalls(bare.st);
        filteredUniforms += uniformCalls(filtered.st);
        const draw = bare.st.draws.findIndex((d, i) => d !== filtered.st.draws[i]);
        if (draw !== -1 || bare.st.draws.length !== filtered.st.draws.length) differences.push(`list ${n}: draw ${draw}`);
        else if (JSON.stringify(bare.answers) !== JSON.stringify(filtered.answers)) differences.push(`list ${n}: an answer`);
    }
    return { differences, bareBinds, filteredBinds, bareTextures, filteredTextures, bareUniforms, filteredUniforms };
}

test('every draw sees the same state and every question gets the same answer, with fewer array, texture and uniform calls sent', async () => {
    const { differences, bareBinds, filteredBinds, bareTextures, filteredTextures, bareUniforms, filteredUniforms } = await compare();
    assert.deepEqual(differences, []);
    assert.ok(filteredBinds < bareBinds * 0.75, `array binds sent: ${filteredBinds} through the filter, ${bareBinds} bare`);
    assert.ok(filteredTextures < bareTextures * 0.9, `texture calls sent: ${filteredTextures} through the filter, ${bareTextures} bare`);
    assert.ok(filteredUniforms < bareUniforms * 0.9, `uniform calls sent: ${filteredUniforms} through the filter, ${bareUniforms} bare`);
});

test('the same when the game binds again in its own "given back" handler, before the filter hears of it', async () => {
    const { differences } = await compare({ restoreFirst: true });
    assert.deepEqual(differences, []);
});

test('the checks catch a held-back unbind not sent before an attribute pointer', async () => {
    const { differences } = await compare({ plant: ['["vertexAttribPointer", 6]', '["vertexAttribPointerX", 6]'] });
    assert.ok(differences.length > 0);
});

test('the checks catch a held-back unbind not sent before an element buffer write', async () => {
    const { differences } = await compare({ plant: ['"bufferData", ', '"bufferDataX", '] });
    assert.ok(differences.length > 0);
});

test('the checks catch binds remembered while the context is lost', async () => {
    const { differences } = await compare({ plant: ['bound = lost || !alive ? UNKNOWN : next;', 'bound = !alive ? UNKNOWN : next;'], restoreFirst: true });
    assert.ok(differences.length > 0);
});

test('the checks catch a bind the context refuses (a deleted array) taken for one it makes', async () => {
    const { differences } = await compare({ plant: ['const alive = next === null || born.get(next) === life;', 'const alive = true;'] });
    assert.ok(differences.length > 0);
});

test('the checks catch a unit the context does not have remembered as the active one', async () => {
    const { differences } = await compare({ plant: ['unitAt = !lost && Number.isInteger(at) && at >= 0 && at < textures.length ? at : -1;', 'unitAt = at;'] });
    assert.ok(differences.length > 0);
});

test('the checks catch a program linked again whose uniforms stay remembered', async () => {
    const { differences } = await compare({ plant: ['linkProgram.call(gl, program);\n      if (typeof program === "object" && program !== null) programState(program).life++;', 'linkProgram.call(gl, program);'] });
    assert.ok(differences.length > 0);
});

test('the checks catch a uniform remembered for a program not in use', async () => {
    const { differences } = await compare({ plant: ['slot.program !== using || ', ''] });
    assert.ok(differences.length > 0);
});

test('the checks catch a list kept after one of its elements was set on its own', async () => {
    const { differences } = await compare({ plant: ['if (array !== void 0) array.life = -1;', 'void 0;'] });
    assert.ok(differences.length > 0);
});

test('with the switch off, or on a canvas not on the page, the context is left alone', async () => {
    const off = await loadPage({ filterSwitch: false });
    assert.deepEqual(Object.keys(Object.getOwnPropertyDescriptors(off.canvas(true).getContext('webgl2'))).filter((k) => k !== 'canvas'), []);
    const page = await loadPage();
    assert.deepEqual(Object.keys(Object.getOwnPropertyDescriptors(page.canvas(false).getContext('webgl2'))).filter((k) => k !== 'canvas'), []);
    assert.ok(Object.getOwnPropertyNames(page.canvas(true).getContext('webgl2')).includes('bindVertexArray'));
});

test('a bind repeated every draw is sent once, and the filter writes nothing to the console', async () => {
    const page = await loadPage();
    const gl = page.canvas(true).getContext('webgl2');
    const array = gl.createVertexArray();
    const texture = gl.createTexture();
    for (let i = 0; i < 10; i++) {
        gl.bindVertexArray(array);
        gl.activeTexture(TEXTURE0);
        gl.bindTexture(TEXTURE_2D, texture);
        gl.drawElements(4, 6, 5123, 0);
        gl.bindVertexArray(null);
    }
    mock.timers.tick(120000);
    assert.deepEqual(lines, []);
    // the first bind of each is sent; the active unit is not known at first, so it is sent once too
    assert.equal(gl.st.sent.get('bindVertexArray'), 1);
    assert.equal(gl.st.sent.get('activeTexture'), 1);
    assert.equal(gl.st.sent.get('bindTexture'), 1);
});
