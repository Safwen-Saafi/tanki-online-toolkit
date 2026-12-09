// Shaders built ahead (src/modules/core/shader_warm.ts, build-plan 36): a program the game builds on a screen is written to a
// journal, and on the screen's next drawing context it is built ahead and handed over, so the game's own build is skipped and every
// call about the game's program goes to the one built ahead. The source file is bundled here with esbuild (nothing written) and run
// in Node with a stand-in drawing context that writes down every call that reaches it, a stand-in canvas, and a small in-memory
// IndexedDB. Each "page load" gets fresh stand-ins and a fresh copy of the script; only the IndexedDB store is kept between loads,
// as the browser keeps it.
import { test, mock, before, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERTEX_SHADER = 0x8b31;
const FRAGMENT_SHADER = 0x8b30;
const LINK_STATUS = 0x8b82;
const ATTACHED_SHADERS = 0x8b85;
const COMPLETION_STATUS_KHR = 0x91b1;
const DAY = 24 * 3600 * 1000;

let code;
let loads = 0;
let lines;

before(async () => {
    // the script keeps console.log as it finds it when it starts, so it is routed to this test before any load
    console.log = (...args) => lines.push(args.join(' '));
    console.warn = () => {};
    const built = await build({ entryPoints: [path.join(ROOT, 'src/modules/core/shader_warm.ts')], bundle: true, format: 'esm', write: false });
    code = built.outputFiles[0].text;
});

beforeEach(() => {
    lines = [];
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 100 * DAY });
});

afterEach(() => {
    mock.timers.reset();
});

// lets the stand-in IndexedDB's answers (microtasks) and the script's awaits run
async function settle() {
    for (let i = 0; i < 20; i++) await new Promise((resolve) => setImmediate(resolve));
}

// The browser's IndexedDB as far as the script uses it, over one Map of saved records (h -> record), kept between page loads.
function standInIndexedDB(disk) {
    return {
        open(_name, version) {
            const request = {};
            queueMicrotask(() => {
                const db = {
                    objectStoreNames: { contains: () => disk.stores > 0 },
                    deleteObjectStore() {
                        disk.records.clear();
                        disk.stores = 0;
                    },
                    createObjectStore() {
                        disk.stores = 1;
                    },
                    transaction() {
                        const tx = {
                            objectStore: () => ({
                                getAll() {
                                    const r = {};
                                    queueMicrotask(() => {
                                        r.result = [...disk.records.values()].map((e) => ({ ...e }));
                                        r.onsuccess?.();
                                    });
                                    return r;
                                },
                                put(record) {
                                    disk.records.set(record.h, { ...record });
                                },
                                delete(h) {
                                    disk.records.delete(h);
                                },
                            }),
                        };
                        queueMicrotask(() => queueMicrotask(() => tx.oncomplete?.()));
                        return tx;
                    },
                    close() {},
                };
                request.result = db;
                if (disk.version < version) {
                    disk.version = version;
                    request.onupgradeneeded?.();
                }
                request.onsuccess?.();
            });
            return request;
        },
    };
}

// One page load: fresh stand-ins for the canvas and the drawing context, then a fresh copy of the script. Every call that reaches
// the stand-in context (the "graphics side") is written to `calls` as [name, ...arguments].
async function loadPage(disk, { shaderSwitch = true, gameFile = 'https://example.test/main.aaaa.js' } = {}) {
    const calls = [];
    let made = 0;
    class WebGL2RenderingContext {
        constructor(canvas) {
            this.canvas = canvas;
        }
    }
    const methods = {
        createShader: (type) => ({ shader: ++made, type }),
        createProgram: () => ({ program: ++made }),
        getProgramParameter: (_program, pname) => (pname === COMPLETION_STATUS_KHR || pname === LINK_STATUS ? true : 0),
        getUniformLocation: (_program, name) => ({ location: name }),
        getExtension: (name) => (name === 'KHR_parallel_shader_compile' ? {} : null),
        isContextLost: () => false,
        getContextAttributes: () => ({ alpha: false }),
    };
    const quiet = [
        'shaderSource', 'compileShader', 'attachShader', 'detachShader', 'bindAttribLocation', 'linkProgram', 'useProgram', 'deleteShader',
        'deleteProgram', 'transformFeedbackVaryings', 'getActiveAttrib', 'getActiveUniform', 'getAttribLocation', 'getProgramInfoLog',
        'getUniform', 'validateProgram', 'getFragDataLocation', 'getUniformBlockIndex', 'getActiveUniformBlockParameter',
        'getActiveUniformBlockName', 'uniformBlockBinding', 'getUniformIndices', 'getActiveUniforms', 'getTransformFeedbackVarying',
    ];
    for (const name of [...Object.keys(methods), ...quiet]) {
        WebGL2RenderingContext.prototype[name] = function (...args) {
            calls.push([name, ...args]);
            return methods[name]?.(...args);
        };
    }
    class HTMLCanvasElement {
        constructor(classes, parent = null) {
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
        // what the browser does when the graphics side loses or gives back the context
        fire(type) {
            for (const listener of this.listeners.get(type) ?? []) listener({ type });
        }
    }
    HTMLCanvasElement.prototype.getContext = function (type) {
        return type === 'webgl2' ? new WebGL2RenderingContext(this) : null;
    };
    globalThis.WebGL2RenderingContext = WebGL2RenderingContext;
    globalThis.HTMLCanvasElement = HTMLCanvasElement;
    globalThis.indexedDB = standInIndexedDB(disk);
    globalThis.window = globalThis;
    globalThis.__kaspPage = { isOn: (key) => !(key === 'kasp_battlespeed' && !shaderSwitch) };
    // the game build, as the injector records the game file's address
    globalThis.__kaspInjector = { hooks: [], patchMs: null, original: false, caughtBy: 'network rule', gameFile };
    // a new address for each load, so Node runs the script again
    await import(`data:text/javascript;base64,${Buffer.from(`${code}\n// load ${++loads}`).toString('base64')}`);
    await settle();
    // a canvas of the game's: its own classes, inside a box of its own classes
    const canvas = (classes, boxClasses) => new HTMLCanvasElement(classes, { classList: boxClasses, parentElement: null });
    return { calls, canvas };
}

// What the game does to build a program: two shaders compiled, a program, both attached, attribute numbers, link, then the link
// status asked.
function gameBuild(gl, vs, fs, binds = { position: 0 }) {
    const vertex = gl.createShader(VERTEX_SHADER);
    gl.shaderSource(vertex, vs);
    gl.compileShader(vertex);
    const fragment = gl.createShader(FRAGMENT_SHADER);
    gl.shaderSource(fragment, fs);
    gl.compileShader(fragment);
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    for (const [name, at] of Object.entries(binds)) gl.bindAttribLocation(program, at, name);
    gl.linkProgram(program);
    gl.getProgramParameter(program, LINK_STATUS);
    return program;
}

const linked = (calls) => calls.filter((c) => c[0] === 'linkProgram').map((c) => c[1]);
const freshDisk = () => ({ records: new Map(), stores: 0, version: 0 });

test("a program the game built is built ahead on the screen's next context and handed over", async () => {
    const page = await loadPage(freshDisk());
    const first = page.canvas(['ksc-11'], ['GameScreen']).getContext('webgl2');
    const own = gameBuild(first, 'vertex A', 'fragment A');
    assert.deepEqual(linked(page.calls), [own], 'with nothing saved, the game builds its own program');

    page.calls.length = 0;
    // the same screen again: a new ksc- number, the same box
    const second = page.canvas(['ksc-12', '-visible'], ['GameScreen']).getContext('webgl2');
    const [ahead] = linked(page.calls);
    assert.ok(ahead !== undefined, 'the saved program is built ahead as soon as the context is made');

    page.calls.length = 0;
    const game = gameBuild(second, 'vertex A', 'fragment A');
    assert.deepEqual(linked(page.calls), [], "the game's own build is skipped");
    second.useProgram(game);
    second.getUniformLocation(game, 'tint');
    second.getProgramParameter(game, ATTACHED_SHADERS);
    const to = (name) => page.calls.find((c) => c[0] === name)?.[1];
    assert.equal(to('useProgram'), ahead, 'drawing uses the program built ahead');
    assert.equal(to('getUniformLocation'), ahead, 'its uniforms are asked of the program built ahead');
    assert.equal(page.calls.filter((c) => c[0] === 'getProgramParameter').at(-1)[1], game, "the shaders attached stay the game's program's own");
});

test('a program the journal does not hold is built by the game as before', async () => {
    const page = await loadPage(freshDisk());
    gameBuild(page.canvas([], ['GameScreen']).getContext('webgl2'), 'vertex A', 'fragment A');
    const second = page.canvas([], ['GameScreen']).getContext('webgl2');
    page.calls.length = 0;
    const other = gameBuild(second, 'vertex B', 'fragment B');
    assert.deepEqual(linked(page.calls), [other]);
    page.calls.length = 0;
    // the same texts with another attribute number are another program too
    const moved = gameBuild(second, 'vertex A', 'fragment A', { position: 3 });
    assert.deepEqual(linked(page.calls), [moved]);
});

test("another screen's programs are not built ahead", async () => {
    const page = await loadPage(freshDisk());
    gameBuild(page.canvas([], ['LobbyScreen']).getContext('webgl2'), 'vertex A', 'fragment A');
    page.calls.length = 0;
    const garage = page.canvas([], ['GarageScreen']).getContext('webgl2');
    assert.deepEqual(linked(page.calls), [], 'nothing built ahead on a screen with nothing saved');
    const game = gameBuild(garage, 'vertex A', 'fragment A');
    assert.deepEqual(linked(page.calls), [game]);
});

test('the journal is saved and read again on the next page load', async () => {
    const disk = freshDisk();
    const page = await loadPage(disk);
    gameBuild(page.canvas([], ['GameScreen']).getContext('webgl2'), 'vertex A', 'fragment A');
    mock.timers.tick(3000);
    await settle();
    assert.equal(disk.records.size, 1, 'the program is in the saved journal');
    const [saved] = disk.records.values();
    assert.equal(saved.tag, 'GameScreen|solid');
    assert.equal(saved.vs, 'vertex A');
    assert.equal(saved.binds, '0:position');
    assert.equal(saved.game, 'https://example.test/main.aaaa.js', 'saved with the game build it was learned on');

    const next = await loadPage(disk);
    const gl = next.canvas([], ['GameScreen']).getContext('webgl2');
    const [ahead] = linked(next.calls);
    assert.ok(ahead !== undefined, 'built ahead from the saved journal');
    next.calls.length = 0;
    const game = gameBuild(gl, 'vertex A', 'fragment A');
    assert.deepEqual(linked(next.calls), []);
    gl.useProgram(game);
    assert.equal(next.calls.find((c) => c[0] === 'useProgram')[1], ahead);
});

test('a program not built for 14 days leaves the journal', async () => {
    const disk = freshDisk();
    const page = await loadPage(disk);
    gameBuild(page.canvas([], ['GameScreen']).getContext('webgl2'), 'vertex A', 'fragment A');
    mock.timers.tick(3000);
    await settle();
    // 15 days later
    mock.timers.setTime(Date.now() + 15 * DAY);
    const next = await loadPage(disk);
    next.canvas([], ['GameScreen']).getContext('webgl2');
    assert.deepEqual(linked(next.calls), [], 'nothing built ahead from an old program');
    mock.timers.tick(3000);
    await settle();
    assert.equal(disk.records.size, 0, 'the old program is deleted from the saved journal');
});

test('with the switch off a context is left as the game made it', async () => {
    const page = await loadPage(freshDisk(), { shaderSwitch: false });
    const gl = page.canvas([], ['GameScreen']).getContext('webgl2');
    assert.deepEqual(Object.getOwnPropertyNames(gl), ['canvas'], 'no call of the context is wrapped');
    const game = gameBuild(gl, 'vertex A', 'fragment A');
    assert.deepEqual(linked(page.calls), [game]);
});

test('a canvas that is not on the page is left alone', async () => {
    const page = await loadPage(freshDisk());
    const probe = page.canvas([], ['GameScreen']);
    probe.isConnected = false;
    assert.deepEqual(Object.getOwnPropertyNames(probe.getContext('webgl2')), ['canvas']);
});

test('a program learned on another game build is not built ahead, and moves to the new build when the game builds it', async () => {
    const disk = freshDisk();
    const before = await loadPage(disk, { gameFile: 'https://example.test/main.old.js' });
    gameBuild(before.canvas([], ['GameScreen']).getContext('webgl2'), 'vertex A', 'fragment A');
    mock.timers.tick(3000);
    await settle();

    // the game updated: the old build's program is not built ahead
    const updated = await loadPage(disk, { gameFile: 'https://example.test/main.new.js' });
    const gl = updated.canvas([], ['GameScreen']).getContext('webgl2');
    assert.deepEqual(linked(updated.calls), [], "nothing built ahead from the old build's journal");
    const own = gameBuild(gl, 'vertex A', 'fragment A');
    assert.deepEqual(linked(updated.calls), [own], 'the game builds it itself');
    mock.timers.tick(3000);
    await settle();
    assert.equal([...disk.records.values()][0].game, 'https://example.test/main.new.js', 'the new build still uses it, so it moves over');

    const next = await loadPage(disk, { gameFile: 'https://example.test/main.new.js' });
    next.canvas([], ['GameScreen']).getContext('webgl2');
    assert.equal(linked(next.calls).length, 1, 'built ahead again on the new build');
});

test('a screen keeps its 400 newest programs in the journal', async () => {
    const disk = freshDisk();
    const page = await loadPage(disk);
    const gl = page.canvas([], ['GameScreen']).getContext('webgl2');
    // the first one is saved on its own, so the limit has to delete it from the saved journal, not only from memory
    gameBuild(gl, 'vertex 0', 'fragment A');
    mock.timers.tick(3000);
    await settle();
    assert.ok([...disk.records.values()].some((r) => r.vs === 'vertex 0'), 'the first one is saved');
    for (let i = 1; i <= 400; i++) {
        gameBuild(gl, `vertex ${i}`, 'fragment A');
        mock.timers.tick(1);
    }
    mock.timers.tick(3000);
    await settle();
    const saved = [...disk.records.values()].map((r) => r.vs);
    assert.equal(saved.length, 400);
    assert.ok(!saved.includes('vertex 0'), 'the one used longest ago went');
    assert.ok(saved.includes('vertex 1') && saved.includes('vertex 400'), 'the others and the newest stay');
});

test('after a lost context the saved programs are built ahead again', async () => {
    const disk = freshDisk();
    const first = await loadPage(disk);
    gameBuild(first.canvas([], ['GameScreen']).getContext('webgl2'), 'vertex A', 'fragment A');
    mock.timers.tick(3000);
    await settle();

    const page = await loadPage(disk);
    const canvas = page.canvas([], ['GameScreen']);
    const gl = canvas.getContext('webgl2');
    assert.equal(linked(page.calls).length, 1, 'built ahead when the context is made');
    canvas.fire('webglcontextlost');
    page.calls.length = 0;
    canvas.fire('webglcontextrestored');
    const [again] = linked(page.calls);
    assert.ok(again !== undefined, 'built ahead again once the context is back');
    page.calls.length = 0;
    const game = gameBuild(gl, 'vertex A', 'fragment A');
    assert.deepEqual(linked(page.calls), [], "the game's own build is skipped");
    gl.useProgram(game);
    assert.equal(page.calls.find((c) => c[0] === 'useProgram')[1], again, 'drawing uses the one built after the context came back');
});
