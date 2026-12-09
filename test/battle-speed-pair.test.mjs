// Shaders built ahead and the graphics call filter together, as they run in a battle (src/modules/core/shader_warm.ts, then
// src/modules/core/gl_filter.ts, in the page's order, both on the one switch kasp_battlespeed). The filter sits on top of the
// shader hand-over: useProgram and getUniformLocation go to the program built ahead, and a link can swap it, so the filter's memory
// of each program's uniforms is right only while every swap happens inside a link the filter sees. The two files are bundled here
// in that order with esbuild (nothing written) and run in Node on a stand-in drawing context that keeps each real program's uniform
// values. A seeded run of the game's calls (programs used, uniforms set, mostly to the values they hold, programs linked again)
// goes through one program handed over and one the game builds itself: at every draw, the program in use must hold exactly the
// values the game set since its program's last link, and fewer uniform calls must reach the graphics side than the game made.
import { test, mock, before, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERTEX_SHADER = 0x8b31;
const FRAGMENT_SHADER = 0x8b30;
const LINK_STATUS = 0x8b82;
const COMPLETION_STATUS_KHR = 0x91b1;
const MAX_COMBINED_TEXTURE_IMAGE_UNITS = 0x8b4d;
const DAY = 24 * 3600 * 1000;
// few numbers, so the same ones come back often
const NUMBERS = [0, 1, 0.5];

let code;
let loads = 0;
let lines;

before(async () => {
    console.log = (...args) => lines.push(args.join(' '));
    console.warn = () => {};
    const built = await build({
        stdin: { contents: "import './src/modules/core/shader_warm';\nimport './src/modules/core/gl_filter';\n", resolveDir: ROOT, loader: 'ts' },
        bundle: true,
        format: 'esm',
        write: false,
    });
    code = built.outputFiles[0].text;
});

beforeEach(() => {
    lines = [];
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 100 * DAY });
});

afterEach(() => {
    mock.timers.reset();
});

async function settle() {
    for (let i = 0; i < 20; i++) await new Promise((resolve) => setImmediate(resolve));
}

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

// An IndexedDB that holds nothing: the journal starts empty and what the script saves is dropped, so only the programs learned in
// this page load are built ahead.
const emptyIndexedDB = {
    open() {
        const request = {};
        queueMicrotask(() => {
            request.result = {
                objectStoreNames: { contains: () => true },
                transaction() {
                    const tx = {
                        objectStore: () => ({
                            getAll() {
                                const r = {};
                                queueMicrotask(() => {
                                    r.result = [];
                                    r.onsuccess?.();
                                });
                                return r;
                            },
                            put() {},
                            delete() {},
                        }),
                    };
                    queueMicrotask(() => queueMicrotask(() => tx.oncomplete?.()));
                    return tx;
                },
                close() {},
            };
            request.onsuccess?.();
        });
        return request;
    },
};

// One page load with a fresh copy of both scripts (with a planted mistake, when given one: a piece of the built code and what
// replaces it). The stand-in context keeps, for each program, its link count and its uniform values: a uniform call is refused
// unless its location's program is in use and from that program's latest link, as in a real context.
async function loadPage({ plant = null } = {}) {
    let made = 0;
    const st = { current: null, progs: new Map(), sent: new Map(), draws: [], located: new Set() };
    class WebGL2RenderingContext {
        constructor(canvas) {
            this.canvas = canvas;
        }
    }
    const set = (loc, text) => {
        if (loc === null || loc === undefined || st.current !== loc.p || st.progs.get(loc.p).gen !== loc.gen) return;
        st.progs.get(loc.p).values.set(loc.name, text);
    };
    const methods = {
        createShader: (type) => ({ shader: ++made, type }),
        createProgram: () => {
            const p = { program: ++made };
            st.progs.set(p, { gen: 0, values: new Map() });
            return p;
        },
        linkProgram: (p) => {
            const rec = st.progs.get(p);
            rec.gen++;
            rec.values.clear();
        },
        useProgram: (p) => {
            st.current = p;
        },
        getProgramParameter: (_program, pname) => (pname === COMPLETION_STATUS_KHR || pname === LINK_STATUS ? true : 0),
        getUniformLocation: (p, name) => {
            st.located.add(p);
            return { p, gen: st.progs.get(p).gen, name };
        },
        uniform1f: (loc, x) => set(loc, `f:${x}`),
        uniform3f: (loc, x, y, z) => set(loc, `f3:${x},${y},${z}`),
        uniformMatrix4fv: (loc, t, data) => set(loc, `m4${t}:${[...data].join(',')}`),
        drawArrays: () => {
            st.draws.push(st.current === null ? null : [...st.progs.get(st.current).values].sort().join(' '));
        },
        getParameter: (pname) => (pname === MAX_COMBINED_TEXTURE_IMAGE_UNITS ? 32 : null),
        getExtension: (name) => (name === 'KHR_parallel_shader_compile' ? {} : null),
        isContextLost: () => false,
        getContextAttributes: () => ({ alpha: false }),
    };
    const quiet = ['shaderSource', 'compileShader', 'attachShader', 'detachShader', 'bindAttribLocation', 'deleteShader', 'deleteProgram'];
    for (const name of [...Object.keys(methods), ...quiet]) {
        WebGL2RenderingContext.prototype[name] = function (...args) {
            st.sent.set(name, (st.sent.get(name) ?? 0) + 1);
            return methods[name]?.(...args);
        };
    }
    class HTMLCanvasElement {
        constructor(classes, parent) {
            this.classList = classes;
            this.parentElement = parent;
            this.isConnected = true;
            this.listeners = new Map();
        }
        addEventListener(type, listener) {
            this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
        }
        removeEventListener(type, listener) {
            this.listeners.set(type, (this.listeners.get(type) ?? []).filter((l) => l !== listener));
        }
    }
    HTMLCanvasElement.prototype.getContext = function (type) {
        return type === 'webgl2' ? new WebGL2RenderingContext(this) : null;
    };
    globalThis.WebGL2RenderingContext = WebGL2RenderingContext;
    globalThis.HTMLCanvasElement = HTMLCanvasElement;
    globalThis.indexedDB = emptyIndexedDB;
    globalThis.window = globalThis;
    globalThis.__kaspPage = { isOn: () => true };
    globalThis.__kaspInjector = { hooks: [], patchMs: null, original: false, caughtBy: 'network rule', gameFile: 'https://example.test/main.aaaa.js' };
    let source = code;
    if (plant !== null) {
        assert.equal(source.split(plant[0]).length, 2, `the planted mistake's place is in the built code once: ${plant[0]}`);
        source = source.replace(plant[0], plant[1]);
    }
    await import(`data:text/javascript;base64,${Buffer.from(`${source}\n// load ${++loads}`).toString('base64')}`);
    await settle();
    // the battle's canvas: the same screen each time (a new ksc- number, the same box)
    const canvas = (n) => new HTMLCanvasElement([`ksc-${n}`], { classList: ['BattleScreen'], parentElement: null });
    return { st, canvas };
}

// What the game does to build a program: two shaders compiled, a program, both attached, link, then the link status asked.
function gameBuild(gl, vs, fs) {
    const vertex = gl.createShader(VERTEX_SHADER);
    gl.shaderSource(vertex, vs);
    gl.compileShader(vertex);
    const fragment = gl.createShader(FRAGMENT_SHADER);
    gl.shaderSource(fragment, fs);
    gl.compileShader(fragment);
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.getProgramParameter(program, LINK_STATUS);
    return program;
}

// The game on a battle's context: program A was learned on the screen's first context, so it is handed over on the second; B is
// new and built by the game itself. Returns what every draw saw, what the game expected it to see, and the calls counted.
async function play(seed, { plant = null } = {}) {
    const page = await loadPage({ plant });
    gameBuild(page.canvas(1).getContext('webgl2'), 'vertex A', 'fragment A');
    const gl = page.canvas(2).getContext('webgl2');
    await settle();
    assert.ok(Object.getOwnPropertyNames(gl).includes('bindVertexArray'), 'the filter is on the context');
    const random = seeded(seed);
    const pick = (list) => list[Math.floor(random() * list.length)];
    const number = () => pick(NUMBERS);
    const ask = (game) => {
        game.locations = { a: gl.getUniformLocation(game.p, 'a'), v: gl.getUniformLocation(game.p, 'v'), m: gl.getUniformLocation(game.p, 'm') };
        game.values = new Map();
        game.own = { a: number(), v: [number(), number(), number()], m: Float32Array.from({ length: 16 }, (_, i) => (i % 5 === 0 ? 1 : 0)) };
    };
    const programs = [{ p: gameBuild(gl, 'vertex A', 'fragment A') }, { p: gameBuild(gl, 'vertex B', 'fragment B') }];
    for (const game of programs) ask(game);
    let inUse = null;
    let made = 0;
    const expected = [];
    for (let step = 0; step < 3000; step++) {
        const r = random();
        if (r < 0.15) {
            inUse = pick([...programs, null]);
            gl.useProgram(inUse === null ? null : inUse.p);
        } else if (r < 0.2) {
            // linked again while not in use (the game keeps its program in use and never links that one)
            const game = pick(programs.filter((g) => g !== inUse));
            gl.linkProgram(game.p);
            ask(game);
        } else if (r < 0.85) {
            if (inUse === null) continue;
            const same = random() < 0.8;
            const q = random();
            made++;
            if (q < 0.4) {
                const x = same ? inUse.own.a : number();
                gl.uniform1f(inUse.locations.a, x);
                inUse.values.set('a', `f:${x}`);
            } else if (q < 0.75) {
                const v = same ? inUse.own.v : [number(), number(), number()];
                gl.uniform3f(inUse.locations.v, ...v);
                inUse.values.set('v', `f3:${v.join(',')}`);
            } else {
                const m = same ? inUse.own.m : Float32Array.from({ length: 16 }, number);
                gl.uniformMatrix4fv(inUse.locations.m, false, m);
                inUse.values.set('m', `m4false:${[...m].join(',')}`);
            }
        } else {
            gl.drawArrays(4, 0, 3);
            expected.push(inUse === null ? null : [...inUse.values].sort().join(' '));
        }
    }
    const sent = ['uniform1f', 'uniform3f', 'uniformMatrix4fv'].reduce((sum, n) => sum + (page.st.sent.get(n) ?? 0), 0);
    const handedOver = [...page.st.located].some((p) => !programs.some((g) => g.p === p));
    return { seen: page.st.draws, expected, made, sent, handedOver };
}

test('a program handed over and one built by the game: every draw holds the values the game set, with fewer uniform calls sent', async () => {
    for (let seed = 1; seed <= 10; seed++) {
        const { seen, expected, made, sent, handedOver } = await play(seed);
        assert.ok(handedOver, `run ${seed}: program A went to the one built ahead`);
        assert.deepEqual(seen, expected, `run ${seed}: every draw holds the values the game set`);
        assert.ok(sent < made * 0.8, `run ${seed}: uniform calls sent: ${sent} of ${made}`);
    }
    mock.timers.tick(120000);
});

test('the check catches the filter keeping uniforms across a link of a handed-over program', async () => {
    const plant = ['linkProgram.call(gl, program);\n      if (typeof program === "object" && program !== null) programState(program).life++;', 'linkProgram.call(gl, program);'];
    let caught = false;
    for (let seed = 1; seed <= 10 && !caught; seed++) {
        const { seen, expected } = await play(seed, { plant });
        caught = JSON.stringify(seen) !== JSON.stringify(expected);
    }
    assert.ok(caught);
});
