// MAIN-world content script: the graphics call filter (build-plan 37a, record in blueprint/context/battle-performance.md).
// On every draw the game tells the graphics side things it already knows: it binds the mesh's vertex array, draws, and binds "no
// vertex array" again, so the next draw of the same mesh binds it once more. Each call goes from the page into Chrome's graphics
// layer. This script sits on each drawing context the game makes for a canvas on the page and skips the calls that change nothing,
// so the graphics side ends up in exactly the state the game asked for, with fewer calls on the page's main thread.
// Vertex arrays: an unbind is held back instead of sent. The next bind of the same array cancels it (both calls skipped); a bind of
// another array is sent as usual (it replaces the binding anyway), unless it is one the context refuses (deleted, or made before
// the context was lost), which keeps the old binding: the unbind is then sent first. A held-back unbind is sent first before anything that reads or
// changes what the bound array holds, or draws with it, so every draw and every answer is the one the game would get without this
// script. A bind of the array already bound is skipped.
// Textures: the game sets the active texture unit and binds each texture again on every draw. A unit already active, and a texture
// already bound to that unit and target, are skipped. A unit the context does not have is sent and makes the active unit unknown;
// a texture bound then is sent and makes its target unknown on every unit (it went to the real active unit, whichever it is). A
// target not known here is sent as it is.
// Uniforms: the game sets each of a program's uniforms before every draw, mostly to the value it already holds. A value belongs to
// its program and its uniform (one memory per program and name, whatever location object the game asked for it with), and a call
// is skipped only when it sets exactly the numbers last set (compared with Object.is) by the same kind of call, through a location
// of the program in use, from that program's latest link. Anything else is sent; a call that cannot be written down for sure (its
// program not known to be in use, a location from an older link, a lost context) makes that uniform unknown. A link or delete of a
// program makes all its uniforms unknown. A uniform reached by an element of an array (u[2]) is never skipped and makes the whole
// array unknown; a call with WebGL2's offset or length, and the uniform calls the game does not use, are sent and make it unknown.
// What the script remembers is only what it saw sent through the context. From the moment the context is lost until it is given
// back, nothing is remembered and every call is sent (the game may bind again in its own "given back" handler, before this script
// hears of it); a context given back starts from nothing known.
// The switch kasp_battlespeed (all the battle speed-ups, one switch since 37g) is read when a context is made, so a change applies
// from the next screen.
// The wrappers on a context are not in the feature's box: once an unbind is held back, the context must keep answering for it. The
// box holds only the lost and given back listeners.
// The wrappers run hundreds of times a frame: no closure, array or try per call; each passes on exactly the arguments it takes.
import { startBox } from './box';

const LOG = '[KI-test][gl-filter]';
const log = console.log.bind(console);
const SWITCH = 'kasp_battlespeed';
const ELEMENT_ARRAY_BUFFER = 0x8893;
const ELEMENT_ARRAY_BUFFER_BINDING = 0x8895;
const VERTEX_ARRAY_BINDING = 0x85b5;
const TEXTURE0 = 0x84c0;
const TEXTURE_2D = 0x0de1;
const TEXTURE_CUBE_MAP = 0x8513;
const TEXTURE_3D = 0x806f;
const TEXTURE_2D_ARRAY = 0x8c1a;
const MAX_COMBINED_TEXTURE_IMAGE_UNITS = 0x8b4d;
// the four texture targets, each a place of its own on every unit
const TARGETS = 4;

// the calls that read or change the bound vertex array's contents, or draw with it, by how many arguments they take: a held-back
// unbind is sent before each
const ARRAY_USERS: readonly (readonly [string, number])[] = [
    ['enableVertexAttribArray', 1], ['disableVertexAttribArray', 1],
    ['vertexAttribDivisor', 2], ['getVertexAttrib', 2], ['getVertexAttribOffset', 2],
    ['drawArrays', 3],
    ['drawElements', 4], ['drawArraysInstanced', 4],
    ['drawElementsInstanced', 5], ['vertexAttribIPointer', 5],
    ['vertexAttribPointer', 6], ['drawRangeElements', 6],
];
// the buffer calls that act on the element buffer when given its target (the bound array's own); their other targets are left alone
const BUFFER_USERS = ['bufferData', 'bufferSubData', 'getBufferSubData', 'getBufferParameter'] as const;

type Loose = (this: WebGL2RenderingContext, ...args: unknown[]) => unknown;

// A program as the filter knows it: its link count (a link or delete makes everything older unknown) and its uniforms by name.
interface ProgramState {
    life: number;
    readonly slots: Map<string, Slot>;
}

// One uniform of a program: the program's life its value was written down in (-1: not known), the kind of call (1 to 8, the game's
// eight uniform calls in order) and its numbers (a to d, or v for a list).
interface Slot {
    readonly program: ProgramState;
    readonly element: boolean;
    readonly arrayName: string;
    life: number;
    kind: number;
    a: unknown;
    b: unknown;
    c: unknown;
    d: unknown;
    v: Float64Array | null;
}

// what the filter puts on each location object the game is given: its uniform and the program's life when it was asked for
interface Tagged {
    readonly kaspSlot?: Slot;
    readonly kaspLife?: number;
}

// the uniform calls the game does not use: sent as they come, and the uniform they set becomes unknown
const OTHER_UNIFORM_CALLS = [
    'uniform1fv', 'uniform2fv', 'uniform4fv', 'uniform1iv', 'uniform2iv', 'uniform3iv', 'uniform4iv', 'uniform2i', 'uniform3i', 'uniform4i',
    'uniform1ui', 'uniform2ui', 'uniform3ui', 'uniform4ui', 'uniform1uiv', 'uniform2uiv', 'uniform3uiv', 'uniform4uiv', 'uniformMatrix2fv',
    'uniformMatrix2x3fv', 'uniformMatrix2x4fv', 'uniformMatrix3x2fv', 'uniformMatrix3x4fv', 'uniformMatrix4x2fv', 'uniformMatrix4x3fv',
] as const;

(function () {
    'use strict';

    const filtered = new WeakSet<WebGL2RenderingContext>();
    const box = startBox('gl-filter', () => {});

    function put(gl: WebGL2RenderingContext, name: string, value: unknown): void {
        Object.defineProperty(gl, name, { value, writable: true, configurable: true, enumerable: false });
    }

    function filter(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement): void {
        filtered.add(gl);
        // the context's methods as they are now (the shader hand-over's own where it put them), called by the wrappers
        const loose = gl as unknown as Record<string, Loose>;

        // ---- vertex arrays ----

        // what the graphics side has bound (UNKNOWN: not known, the next call is sent), and whether an unbind is held back
        const UNKNOWN = {};
        let bound: WebGLVertexArrayObject | null | object = null;
        let held = false;
        // the context is lost: every call is sent, nothing is remembered
        let lost = false;
        // the arrays made in this life of the context (the life it has now: a lost context starts a new one), not deleted since:
        // the context refuses a bind of any other array and keeps the one bound before
        let life = 0;
        const born = new WeakMap<WebGLVertexArrayObject, number>();
        const bindArray = gl.bindVertexArray;
        const createArray = gl.createVertexArray;
        put(gl, 'createVertexArray', function (): WebGLVertexArrayObject | null {
            const array = createArray.call(gl);
            if (array !== null) born.set(array, life);
            return array;
        });

        function sendUnbind(): void {
            held = false;
            bound = lost ? UNKNOWN : null;
            bindArray.call(gl, null);
        }

        for (const [name, count] of ARRAY_USERS) {
            const original = loose[name];
            if (typeof original !== 'function') continue;
            put(gl, name, sendFirst(original, count));
        }

        // a held-back unbind sent first, then the call with exactly the arguments it takes
        function sendFirst(original: Loose, count: number): unknown {
            switch (count) {
                case 1:
                    return function (a: unknown): unknown {
                        if (held) sendUnbind();
                        return original.call(gl, a);
                    };
                case 2:
                    return function (a: unknown, b: unknown): unknown {
                        if (held) sendUnbind();
                        return original.call(gl, a, b);
                    };
                case 3:
                    return function (a: unknown, b: unknown, c: unknown): unknown {
                        if (held) sendUnbind();
                        return original.call(gl, a, b, c);
                    };
                case 4:
                    return function (a: unknown, b: unknown, c: unknown, d: unknown): unknown {
                        if (held) sendUnbind();
                        return original.call(gl, a, b, c, d);
                    };
                case 5:
                    return function (a: unknown, b: unknown, c: unknown, d: unknown, e: unknown): unknown {
                        if (held) sendUnbind();
                        return original.call(gl, a, b, c, d, e);
                    };
                default:
                    return function (a: unknown, b: unknown, c: unknown, d: unknown, e: unknown, f: unknown): unknown {
                        if (held) sendUnbind();
                        return original.call(gl, a, b, c, d, e, f);
                    };
            }
        }

        // the element buffer binding is the bound array's own; the array buffer binding is the context's
        const bindBuffer = gl.bindBuffer;
        put(gl, 'bindBuffer', function (target: number, buffer: WebGLBuffer | null): void {
            if (held && target === ELEMENT_ARRAY_BUFFER) sendUnbind();
            bindBuffer.call(gl, target, buffer);
        });
        // these take a varying number of arguments (and some have forms told apart by it), so they are passed on as they came; none
        // runs for every draw
        for (const name of BUFFER_USERS) {
            const original = loose[name];
            if (typeof original !== 'function') continue;
            put(gl, name, function (target: unknown, ...rest: unknown[]): unknown {
                if (held && target === ELEMENT_ARRAY_BUFFER) sendUnbind();
                return original.call(gl, target, ...rest);
            });
        }
        const copyBuffer = loose['copyBufferSubData'];
        if (typeof copyBuffer === 'function') {
            put(gl, 'copyBufferSubData', function (from: unknown, to: unknown, fromAt: unknown, toAt: unknown, size: unknown): unknown {
                if (held && (from === ELEMENT_ARRAY_BUFFER || to === ELEMENT_ARRAY_BUFFER)) sendUnbind();
                return copyBuffer.call(gl, from, to, fromAt, toAt, size);
            });
        }
        // a deleted buffer leaves the bound array's bindings
        const deleteBuffer = gl.deleteBuffer;
        put(gl, 'deleteBuffer', function (buffer: WebGLBuffer | null): void {
            if (held) sendUnbind();
            deleteBuffer.call(gl, buffer);
        });
        // deleting the bound array binds "no array"; the array written down may be one the context refused (a deleted one), so
        // what is bound after is not known
        const deleteArray = gl.deleteVertexArray;
        put(gl, 'deleteVertexArray', function (array: WebGLVertexArrayObject | null): void {
            if (held) sendUnbind();
            deleteArray.call(gl, array);
            if (array !== null) born.delete(array);
            if (array !== null && array === bound) bound = UNKNOWN;
        });
        // which array is bound: "none" while an unbind is held back, answered here; the element buffer: the unbind is sent first
        const getParameter = gl.getParameter;
        put(gl, 'getParameter', function (name: number): unknown {
            if (held) {
                if (name === VERTEX_ARRAY_BINDING) return null;
                if (name === ELEMENT_ARRAY_BUFFER_BINDING) sendUnbind();
            }
            return getParameter.call(gl, name);
        });

        // ---- textures ----

        // each unit's texture on each target, by place (unit number x 4 + target), UNKNOWN where not known; the active unit's first
        // place, -1 when not known. The context's own unit count, read once: a unit past it is refused by the context.
        const units = Number(getParameter.call(gl, MAX_COMBINED_TEXTURE_IMAGE_UNITS)) || 0;
        const textures: unknown[] = new Array<unknown>(units * TARGETS).fill(UNKNOWN);
        let unitAt = -1;
        const activeTexture = gl.activeTexture;
        const bindTexture = gl.bindTexture;
        put(gl, 'activeTexture', function (unit: number): void {
            const at = (unit - TEXTURE0) * TARGETS;
            if (at === unitAt) {
                return;
            }
            activeTexture.call(gl, unit);
            unitAt = !lost && Number.isInteger(at) && at >= 0 && at < textures.length ? at : -1;
        });
        put(gl, 'bindTexture', function (target: number, texture: WebGLTexture | null): void {
            const next = texture ?? null;
            const kind = target === TEXTURE_2D ? 0 : target === TEXTURE_CUBE_MAP ? 1 : target === TEXTURE_3D ? 2 : target === TEXTURE_2D_ARRAY ? 3 : -1;
            if (unitAt < 0 || kind < 0) {
                bindTexture.call(gl, target, next);
                // the unit it went to is not known here: that target is unknown on every unit
                if (kind >= 0) for (let i = kind; i < textures.length; i += TARGETS) textures[i] = UNKNOWN;
                return;
            }
            // What is written down is the texture asked for, even when the context refuses it (a deleted texture, or one of another
            // target): the same call is then refused again the same way, and any other is sent. So a deleted texture needs nothing
            // here: it can never be bound again, and a place that still names it only skips a bind the context would refuse.
            if (textures[unitAt + kind] === next) {
                return;
            }
            bindTexture.call(gl, target, next);
            textures[unitAt + kind] = next;
        });

        // ---- uniforms ----

        const programs = new WeakMap<WebGLProgram, ProgramState>();
        // the program in use (UNKNOWN: not known, nothing is skipped or written down)
        let using: ProgramState | null | object = null;

        function programState(program: WebGLProgram): ProgramState {
            let state = programs.get(program);
            if (state === undefined) programs.set(program, (state = { life: 0, slots: new Map() }));
            return state;
        }
        // the uniform a location reaches, when a call through it can be skipped or written down for sure
        function sure(location: unknown): Slot | null {
            if (location === null || typeof location !== 'object') return null;
            const slot = (location as Tagged).kaspSlot;
            if (slot === undefined || slot.program !== using || (location as Tagged).kaspLife !== slot.program.life) return null;
            return slot;
        }
        // after a call was sent: a uniform written down, or made unknown (an element of an array makes the whole array unknown)
        function note(location: unknown, slot: Slot | null): boolean {
            if (slot !== null && !slot.element) return true;
            const reached = location !== null && typeof location === 'object' ? (location as Tagged).kaspSlot : undefined;
            if (reached !== undefined) {
                reached.life = -1;
                if (reached.element) {
                    const array = reached.program.slots.get(reached.arrayName);
                    if (array !== undefined) array.life = -1;
                }
            }
            return false;
        }
        function sameList(kept: Float64Array | null, data: ArrayLike<number>): boolean {
            if (kept === null || kept.length !== data.length) return false;
            for (let i = 0; i < kept.length; i++) if (!Object.is(kept[i], data[i])) return false;
            return true;
        }
        function keepList(slot: Slot, data: ArrayLike<number>): void {
            if (slot.v === null || slot.v.length !== data.length) slot.v = new Float64Array(data.length);
            for (let i = 0; i < data.length; i++) slot.v[i] = data[i] as number;
        }

        const getLocation = gl.getUniformLocation;
        put(gl, 'getUniformLocation', function (program: WebGLProgram, name: string): WebGLUniformLocation | null {
            const location = getLocation.call(gl, program, name);
            if (location === null || typeof program !== 'object' || program === null) return location;
            const state = programState(program);
            // u and u[0] are the same uniform
            const key = String(name).endsWith('[0]') ? String(name).slice(0, -3) : String(name);
            let slot = state.slots.get(key);
            if (slot === undefined) {
                const at = key.indexOf('[');
                slot = { program: state, element: at >= 0, arrayName: at >= 0 ? key.slice(0, at) : key, life: -1, kind: 0, a: 0, b: 0, c: 0, d: 0, v: null };
                state.slots.set(key, slot);
            }
            Object.defineProperty(location, 'kaspSlot', { value: slot, writable: true, configurable: true, enumerable: false });
            Object.defineProperty(location, 'kaspLife', { value: state.life, writable: true, configurable: true, enumerable: false });
            return location;
        });
        const useProgram = gl.useProgram;
        put(gl, 'useProgram', function (program: WebGLProgram | null): void {
            useProgram.call(gl, program);
            using = lost || (program !== null && typeof program !== 'object') ? UNKNOWN : program === null ? null : programState(program);
        });
        const linkProgram = gl.linkProgram;
        put(gl, 'linkProgram', function (program: WebGLProgram): void {
            linkProgram.call(gl, program);
            if (typeof program === 'object' && program !== null) programState(program).life++;
        });
        const deleteProgram = gl.deleteProgram;
        put(gl, 'deleteProgram', function (program: WebGLProgram | null): void {
            deleteProgram.call(gl, program);
            if (typeof program === 'object' && program !== null) programState(program).life++;
        });

        const uniform1i = gl.uniform1i;
        put(gl, 'uniform1i', function (location: WebGLUniformLocation | null, x: number): void {
            const slot = sure(location);
            if (slot !== null && slot.life === slot.program.life && slot.kind === 1 && Object.is(slot.a, x)) {
                return;
            }
            uniform1i.call(gl, location, x);
            if (note(location, slot) && slot !== null) {
                slot.life = slot.program.life;
                slot.kind = 1;
                slot.a = x;
            }
        });
        const uniform1f = gl.uniform1f;
        put(gl, 'uniform1f', function (location: WebGLUniformLocation | null, x: number): void {
            const slot = sure(location);
            if (slot !== null && slot.life === slot.program.life && slot.kind === 2 && Object.is(slot.a, x)) {
                return;
            }
            uniform1f.call(gl, location, x);
            if (note(location, slot) && slot !== null) {
                slot.life = slot.program.life;
                slot.kind = 2;
                slot.a = x;
            }
        });
        const uniform2f = gl.uniform2f;
        put(gl, 'uniform2f', function (location: WebGLUniformLocation | null, x: number, y: number): void {
            const slot = sure(location);
            if (slot !== null && slot.life === slot.program.life && slot.kind === 3 && Object.is(slot.a, x) && Object.is(slot.b, y)) {
                return;
            }
            uniform2f.call(gl, location, x, y);
            if (note(location, slot) && slot !== null) {
                slot.life = slot.program.life;
                slot.kind = 3;
                slot.a = x;
                slot.b = y;
            }
        });
        const uniform3f = gl.uniform3f;
        put(gl, 'uniform3f', function (location: WebGLUniformLocation | null, x: number, y: number, z: number): void {
            const slot = sure(location);
            if (slot !== null && slot.life === slot.program.life && slot.kind === 4 && Object.is(slot.a, x) && Object.is(slot.b, y) && Object.is(slot.c, z)) {
                return;
            }
            uniform3f.call(gl, location, x, y, z);
            if (note(location, slot) && slot !== null) {
                slot.life = slot.program.life;
                slot.kind = 4;
                slot.a = x;
                slot.b = y;
                slot.c = z;
            }
        });
        const uniform4f = gl.uniform4f;
        put(gl, 'uniform4f', function (location: WebGLUniformLocation | null, x: number, y: number, z: number, w: number): void {
            const slot = sure(location);
            if (
                slot !== null && slot.life === slot.program.life && slot.kind === 5 &&
                Object.is(slot.a, x) && Object.is(slot.b, y) && Object.is(slot.c, z) && Object.is(slot.d, w)
            ) {
                return;
            }
            uniform4f.call(gl, location, x, y, z, w);
            if (note(location, slot) && slot !== null) {
                slot.life = slot.program.life;
                slot.kind = 5;
                slot.a = x;
                slot.b = y;
                slot.c = z;
                slot.d = w;
            }
        });
        // the list calls: kind 6 (uniform3fv), 7 and 8 (the matrices, with their transpose flag); a call with an offset or a length,
        // or a list that is not an array, is sent as it came and makes the uniform unknown
        const lists: readonly (readonly [string, number, boolean])[] = [['uniform3fv', 6, false], ['uniformMatrix3fv', 7, true], ['uniformMatrix4fv', 8, true]];
        for (const [name, kind, matrix] of lists) {
            const original = loose[name];
            if (typeof original !== 'function') continue;
            const send = (location: unknown, flag: unknown, data: unknown, at: unknown, length: unknown): void => {
                if (matrix) {
                    if (length !== undefined) original.call(gl, location, flag, data, at, length);
                    else if (at !== undefined) original.call(gl, location, flag, data, at);
                    else original.call(gl, location, flag, data);
                } else if (length !== undefined) original.call(gl, location, data, at, length);
                else if (at !== undefined) original.call(gl, location, data, at);
                else original.call(gl, location, data);
            };
            const filtered = function (location: unknown, flag: unknown, data: unknown, at: unknown, length: unknown): void {
                const list = typeof data === 'object' && data !== null && typeof (data as ArrayLike<number>).length === 'number' ? (data as ArrayLike<number>) : null;
                const slot = at === undefined && length === undefined && list !== null ? sure(location) : null;
                if (slot !== null && list !== null && slot.life === slot.program.life && slot.kind === kind && Object.is(slot.a, flag) && sameList(slot.v, list)) {
                    return;
                }
                send(location, flag, data, at, length);
                if (note(location, slot) && slot !== null && list !== null) {
                    slot.life = slot.program.life;
                    slot.kind = kind;
                    slot.a = flag;
                    keepList(slot, list);
                }
            };
            put(
                gl,
                name,
                matrix
                    ? filtered
                    : function (location: unknown, data: unknown, at: unknown, length: unknown): void {
                          filtered(location, undefined, data, at, length);
                      },
            );
        }
        for (const name of OTHER_UNIFORM_CALLS) {
            const original = loose[name];
            if (typeof original !== 'function') continue;
            put(gl, name, function (location: unknown, ...rest: unknown[]): unknown {
                note(location, null);
                return original.call(gl, location, ...rest);
            });
        }

        // put on last: no unbind is held back before every call that sends it is in place
        put(gl, 'bindVertexArray', function (array: WebGLVertexArrayObject | null): void {
            const next = array ?? null;
            if (next === bound) {
                // the array already bound: nothing to send, and a held-back unbind is cancelled
                held = false;
                return;
            }
            if (next === null && bound !== UNKNOWN) {
                held = true;
                return;
            }
            // another array: sent, and it replaces a held-back unbind, unless the context refuses it (the unbind is then sent first,
            // and what stays bound is not known here)
            const alive = next === null || born.get(next) === life;
            if (held && !alive) sendUnbind();
            held = false;
            bound = lost || !alive ? UNKNOWN : next;
            bindArray.call(gl, next);
        });

        // a lost context, and one given back, start from what the graphics side has, which is not known here
        function forget(): void {
            life++;
            held = false;
            bound = UNKNOWN;
            unitAt = -1;
            textures.fill(UNKNOWN);
            using = UNKNOWN;
        }
        box.onElement(canvas, 'webglcontextlost', () => {
            lost = true;
            forget();
        });
        box.onElement(canvas, 'webglcontextrestored', () => {
            lost = false;
            forget();
        });
    }

    // The page's getContext: a WebGL2 context made for a canvas on the page, with the switch on, is filtered from its start, before
    // the game has it. It wraps the getContext before it (the shader hand-over's), so its methods sit on top of that one's.
    const before = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]): RenderingContext | null {
        const context = (before as (...a: unknown[]) => RenderingContext | null).apply(this, args);
        if (args[0] === 'webgl2' && context instanceof WebGL2RenderingContext && !filtered.has(context) && this.isConnected) {
            try {
                if (box.on() && window.__kaspPage?.isOn(SWITCH) !== false) filter(context, this);
            } catch (e: unknown) {
                log(`${LOG} could not filter this context: ${e instanceof Error ? e.message : String(e)}`);
            }
        }
        return context;
    } as typeof HTMLCanvasElement.prototype.getContext;
})();
