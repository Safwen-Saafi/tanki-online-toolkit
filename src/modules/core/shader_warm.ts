// MAIN-world content script: shaders built ahead (build-plan 36, record in blueprint/context/battle-performance.md).
// The first time the game draws a new kind of object or effect, it builds that one's shader program (the small program the
// graphics card draws it with) and waits until the graphics side has finished it: 0.8 to 2.2 s each in the owner's first trace,
// the whole game frozen meanwhile, 4 times in the first 15 s of a battle, the last one when an effect first showed. Every screen
// (lobby, garage, battle) gets a new canvas and so a new drawing context, and a program belongs to its context, so it happens again
// on every visit.
// This script keeps a journal of the programs each screen built: their two shader texts and attribute numbers, in the page's own
// IndexedDB. As soon as the game makes a screen's drawing context, that screen's journal programs start building in the background
// (KHR_parallel_shader_compile, so nothing waits for them), the ones needed first last time first, a few at a time so they never
// take every processor core. When the game then builds a program the journal holds, it gets the one built ahead instead of building
// it again: the same texts and attribute numbers, linked fresh and never used, so it answers every question and draws exactly as
// the game's own would. The game's program object is kept (its shaders stay attached to it); every call that reads or uses a program
// is passed on to the one built ahead. A program the journal does not hold is built by the game as before and learned for next time.
// Each program is saved with the game's build it was learned on (the game file's address), and only the current build's are built
// ahead (audit F-75); entries saved before that have no build and are dropped when the journal is read.
// The switch kasp_battlespeed (all the battle speed-ups, one switch since 37g) is read when a context is made, so a change applies
// from the next screen.
// The hand-over layer on a context (the calls passed on) is not in the feature's box: once a program has been handed over, every
// call about it must keep going to the one built ahead, or that object would stop drawing. The rest (building ahead, the journal,
// the counts) is in the box, and a failure there only means no more building ahead.
// The canvases this applies to are the ones on the page: the game's own probes of the graphics card use canvases it never shows.
import { startBox } from './box';

const LOG = '[KI-test][shaders]';
const log = console.log.bind(console);
const SWITCH = 'kasp_battlespeed';
const DB_NAME = 'kasp-shader-journal';
const STORE = 'programs';
// a program not used for this long leaves the journal (a game update changes its shaders)
const KEEP_MS = 14 * 24 * 3600 * 1000;
// the most programs one screen keeps in the journal; past it, the one used longest ago goes
const MAX_PER_SCREEN = 400;
// how often the programs being built are asked whether they are done, to start the next ones
const POLL_MS = 100;
// the journal is written this long after its last change, in one go
const SAVE_MS = 3000;
// a screen's counts are written to the console this long after it opens
const REPORT_MS = 30000;
// a wait for a program longer than this is written to the console
const SLOW_MS = 100;
const VERTEX_SHADER = 0x8b31;
const FRAGMENT_SHADER = 0x8b30;
const LINK_STATUS = 0x8b82;
const DELETE_STATUS = 0x8b80;
const ATTACHED_SHADERS = 0x8b85;
const COMPLETION_STATUS_KHR = 0x91b1;
// programs built ahead at once: half the processor's cores, 2 to 6
const IN_FLIGHT = Math.max(2, Math.min(6, Math.floor((navigator.hardwareConcurrency || 4) / 2)));

// One program of the journal: h is its screen and key, the key a hash of the rest; game the game file's address it was last
// built on; n the most copies one context built; at when it was first needed after the context was made, the last time (ms);
// seen when it was last built (Date.now()).
interface Entry {
    readonly h: string;
    readonly tag: string;
    readonly key: string;
    readonly vs: string;
    readonly fs: string;
    readonly binds: string;
    game: string;
    n: number;
    at: number;
    seen: number;
}

interface Program {
    readonly vs: string;
    readonly fs: string;
    readonly binds: string;
    readonly key: string;
}

// A screen's context: its journal programs not started yet (copies left of each), the ones started and not handed out yet, the
// ones being built, how many of each key the game built here, and the counts for the report.
interface Screen {
    readonly gl: WebGL2RenderingContext;
    readonly tag: string;
    born: number;
    queue: { entry: Entry; copies: number }[];
    readonly ready: Map<string, { entry: Entry; programs: WebGLProgram[] }>;
    inFlight: WebGLProgram[];
    readonly linked: Map<string, number>;
    polling: boolean;
    ahead: number;
    aheadWait: number;
    own: number;
    ownWait: number;
    learned: number;
}

type Loose = (this: WebGL2RenderingContext, ...args: unknown[]) => unknown;

(function () {
    'use strict';

    const proto = WebGL2RenderingContext.prototype;
    const loose = proto as unknown as Record<string, Loose>;
    const nativeGetContext = HTMLCanvasElement.prototype.getContext;

    // what the script knows of each shader and program the game makes on a context it looks after
    const shaderType = new WeakMap<WebGLShader, number>();
    const shaderText = new WeakMap<WebGLShader, string>();
    // the text a shader was last compiled from (what a link uses, even if its text was changed since)
    const compiledText = new WeakMap<WebGLShader, string>();
    const attached = new WeakMap<WebGLProgram, WebGLShader[]>();
    const binds = new WeakMap<WebGLProgram, Map<string, number>>();
    // programs with transform feedback varyings: never handed over (the journal does not keep them)
    const unusual = new WeakSet<WebGLProgram>();
    // the game's program -> the one built ahead it was given
    const aheadOf = new WeakMap<WebGLProgram, WebGLProgram>();
    // programs built ahead that are deleted (never asked anything again)
    const gone = new WeakSet<WebGLProgram>();
    const looked = new WeakSet<WebGL2RenderingContext>();

    // the journal by screen, then by key; null until read
    let journal: Map<string, Map<string, Entry>> | null = null;
    let reading: Promise<void> | null = null;
    const dirty = new Set<Entry>();
    const dropped = new Set<string>();
    let saveTimer = 0;
    const waiting: Screen[] = [];

    const box = startBox('shader-warm', () => {});

    // ---- the journal (the page's IndexedDB) ----

    function openDb(): Promise<IDBDatabase> {
        return new Promise((resolve, reject) => {
            // version 2: screens named without the game's ksc- numbers; the first version's programs were saved under names that
            // never came back, so they are all dropped
            const open = indexedDB.open(DB_NAME, 2);
            open.onupgradeneeded = () => {
                const db = open.result;
                if (db.objectStoreNames.contains(STORE)) db.deleteObjectStore(STORE);
                db.createObjectStore(STORE, { keyPath: 'h' });
            };
            open.onsuccess = () => resolve(open.result);
            open.onerror = () => reject(open.error ?? new Error('IndexedDB did not open'));
        });
    }

    function isEntry(value: unknown): value is Entry {
        if (typeof value !== 'object' || value === null) return false;
        const v = value as Record<string, unknown>;
        return (
            typeof v['h'] === 'string' && typeof v['tag'] === 'string' && typeof v['key'] === 'string' && typeof v['vs'] === 'string' &&
            typeof v['fs'] === 'string' && typeof v['binds'] === 'string' && typeof v['game'] === 'string' && typeof v['n'] === 'number' && typeof v['at'] === 'number' &&
            typeof v['seen'] === 'number'
        );
    }

    function readJournal(): Promise<void> {
        if (reading !== null) return reading;
        reading = (async () => {
            const found = new Map<string, Map<string, Entry>>();
            try {
                const db = await openDb();
                const all = await new Promise<unknown[]>((resolve, reject) => {
                    const req = db.transaction(STORE).objectStore(STORE).getAll();
                    req.onsuccess = () => resolve(req.result as unknown[]);
                    req.onerror = () => reject(req.error ?? new Error('IndexedDB did not read'));
                });
                const now = Date.now();
                for (const value of all) {
                    if (!isEntry(value) || now - value.seen > KEEP_MS) {
                        if (isObjectWithH(value)) dropped.add(value.h);
                        continue;
                    }
                    let screen = found.get(value.tag);
                    if (screen === undefined) found.set(value.tag, (screen = new Map()));
                    screen.set(value.key, value);
                }
                db.close();
            } catch (e: unknown) {
                log(`${LOG} the journal could not be read (${e instanceof Error ? e.message : String(e)}): nothing is built ahead this time`);
            }
            journal = found;
            if (dropped.size > 0) scheduleSave();
            for (const screen of waiting.splice(0)) box.guard(() => fillQueue(screen))();
        })();
        return reading;
    }

    function isObjectWithH(value: unknown): value is { h: string } {
        return typeof value === 'object' && value !== null && typeof (value as Record<string, unknown>)['h'] === 'string';
    }

    function scheduleSave(): void {
        if (saveTimer !== 0) box.clear(saveTimer);
        saveTimer = box.timeout(() => {
            saveTimer = 0;
            void save();
        }, SAVE_MS);
    }

    async function save(): Promise<void> {
        const puts = [...dirty];
        const deletes = [...dropped];
        dirty.clear();
        dropped.clear();
        if (puts.length === 0 && deletes.length === 0) return;
        try {
            const db = await openDb();
            await new Promise<void>((resolve, reject) => {
                const tx = db.transaction(STORE, 'readwrite');
                const store = tx.objectStore(STORE);
                for (const h of deletes) store.delete(h);
                for (const entry of puts) store.put({ ...entry });
                tx.oncomplete = () => resolve();
                tx.onerror = () => reject(tx.error ?? new Error('IndexedDB did not write'));
            });
            db.close();
        } catch (e: unknown) {
            log(`${LOG} the journal could not be saved (${e instanceof Error ? e.message : String(e)})`);
        }
    }

    function screenJournal(tag: string): Map<string, Entry> {
        const all = journal ?? new Map<string, Map<string, Entry>>();
        journal = all;
        let entries = all.get(tag);
        if (entries === undefined) all.set(tag, (entries = new Map()));
        return entries;
    }

    // the game's build: its main file's address, as the injector got it ('' when it came another way)
    function gameBuild(): string {
        return window.__kaspInjector?.gameFile ?? '';
    }

    // A program the game built on a screen: added to the journal, or its copies, first use and last use brought up to date (and
    // its build, when it was learned on an older one: the new build still uses it).
    function note(screen: Screen, program: Program, count: number): void {
        if (journal === null) return;
        const entries = screenJournal(screen.tag);
        const at = Math.round(performance.now() - screen.born);
        let entry = entries.get(program.key);
        if (entry !== undefined && (entry.vs !== program.vs || entry.fs !== program.fs || entry.binds !== program.binds)) return;
        if (entry === undefined) {
            entry = { h: `${screen.tag}\n${program.key}`, tag: screen.tag, key: program.key, vs: program.vs, fs: program.fs, binds: program.binds, game: gameBuild(), n: count, at, seen: Date.now() };
            entries.set(program.key, entry);
            screen.learned++;
            if (entries.size > MAX_PER_SCREEN) {
                let oldest: Entry | null = null;
                for (const e of entries.values()) if (oldest === null || e.seen < oldest.seen) oldest = e;
                if (oldest !== null) {
                    entries.delete(oldest.key);
                    dirty.delete(oldest);
                    dropped.add(oldest.h);
                }
            }
        } else {
            const game = gameBuild();
            if (entry.game !== game) {
                // the first time on a new build: its copies are counted again
                entry.game = game;
                entry.n = count;
            }
            entry.n = Math.max(entry.n, count);
            if (count === 1) entry.at = at;
            entry.seen = Date.now();
        }
        dirty.add(entry);
        scheduleSave();
    }

    // ---- building ahead ----

    // Builds one journal program on a context, with the original calls (the hand-over layer does not see it): compile, attach,
    // attribute numbers, link. Nothing asks whether it is done, so nothing waits.
    function buildAhead(gl: WebGL2RenderingContext, entry: Entry): WebGLProgram | null {
        const program = proto.createProgram.call(gl);
        const vs = proto.createShader.call(gl, VERTEX_SHADER);
        const fs = proto.createShader.call(gl, FRAGMENT_SHADER);
        if (program === null || vs === null || fs === null) return null;
        proto.shaderSource.call(gl, vs, entry.vs);
        proto.compileShader.call(gl, vs);
        proto.shaderSource.call(gl, fs, entry.fs);
        proto.compileShader.call(gl, fs);
        proto.attachShader.call(gl, program, vs);
        proto.attachShader.call(gl, program, fs);
        if (entry.binds !== '') {
            for (const bind of entry.binds.split(',')) {
                const at = bind.indexOf(':');
                proto.bindAttribLocation.call(gl, program, Number(bind.slice(0, at)), bind.slice(at + 1));
            }
        }
        proto.linkProgram.call(gl, program);
        // marked for deletion: they go with the program
        proto.deleteShader.call(gl, vs);
        proto.deleteShader.call(gl, fs);
        return program;
    }

    function startOne(screen: Screen): boolean {
        const next = screen.queue[0];
        if (next === undefined) return false;
        next.copies--;
        if (next.copies <= 0) screen.queue.shift();
        const program = buildAhead(screen.gl, next.entry);
        if (program === null) return true;
        let ready = screen.ready.get(next.entry.key);
        if (ready === undefined) screen.ready.set(next.entry.key, (ready = { entry: next.entry, programs: [] }));
        ready.programs.push(program);
        screen.inFlight.push(program);
        return true;
    }

    // Drops the finished ones from the programs being built and starts the next ones, then looks again a little later, until every
    // journal program is started. Each question is a round trip to the graphics side, so they are asked oldest first and the asking
    // stops at the first one not done (they finish about in the order they were started).
    function pump(screen: Screen): void {
        screen.polling = false;
        if (screen.gl.isContextLost() || screen.queue.length === 0) return;
        while (screen.inFlight.length > 0) {
            const oldest = screen.inFlight[0];
            if (oldest !== undefined && !gone.has(oldest) && proto.getProgramParameter.call(screen.gl, oldest, COMPLETION_STATUS_KHR) !== true) break;
            screen.inFlight.shift();
        }
        while (screen.inFlight.length < IN_FLIGHT && startOne(screen)) {
            // started
        }
        if (screen.queue.length > 0) {
            screen.polling = true;
            box.timeout(() => pump(screen), POLL_MS);
        }
    }

    // The screen's journal programs of the game's current build it has not built yet, the ones needed first last time first, then
    // the first few started. A program learned on an older build is not built ahead: after a game update it may never be asked
    // for again, and building it would only make the needed ones wait (audit F-75). It is moved over when the game builds it, and
    // otherwise leaves the journal after 14 days, or sooner when the screen's 400 are full (the oldest go first).
    function fillQueue(screen: Screen): void {
        if (journal === null) return;
        const game = gameBuild();
        const entries = [...(journal.get(screen.tag)?.values() ?? [])].filter((e) => e.game === game).sort((a, b) => a.at - b.at);
        screen.queue = [];
        let copies = 0;
        for (const entry of entries) {
            const left = entry.n - (screen.linked.get(entry.key) ?? 0);
            if (left <= 0) continue;
            screen.queue.push({ entry, copies: left });
            copies += left;
        }
        log(
            screen.queue.length > 0
                ? `${LOG} screen "${screen.tag}": ${screen.queue.length} saved programs (${copies} copies) building ahead, ${IN_FLIGHT} at a time`
                : `${LOG} screen "${screen.tag}": nothing saved yet, its programs are learned now for next time`,
        );
        if (!screen.polling) pump(screen);
    }

    // A program the game links: one built ahead with the same texts and attribute numbers, or null. One the journal holds but
    // has not started yet is started now (it then takes as long as the game's own would).
    function take(screen: Screen, program: Program): WebGLProgram | null {
        let ready = screen.ready.get(program.key);
        if (ready === undefined || ready.programs.length === 0) {
            const queued = screen.queue.findIndex((q) => q.entry.key === program.key);
            if (queued < 0) return null;
            const [q] = screen.queue.splice(queued, 1);
            if (q === undefined) return null;
            screen.queue.unshift(q);
            startOne(screen);
            ready = screen.ready.get(program.key);
            if (ready === undefined) return null;
        }
        const e = ready.entry;
        if (e.vs !== program.vs || e.fs !== program.fs || e.binds !== program.binds) return null;
        return ready.programs.shift() ?? null;
    }

    // ---- the hand-over layer on a context ----

    // the two shaders and attribute numbers a program would be linked with, or null when it is not a plain pair
    function describe(program: WebGLProgram): Program | null {
        if (unusual.has(program)) return null;
        const shaders = attached.get(program);
        if (shaders === undefined || shaders.length !== 2) return null;
        let vs: string | undefined;
        let fs: string | undefined;
        for (const shader of shaders) {
            const text = compiledText.get(shader);
            const type = shaderType.get(shader);
            if (text === undefined) return null;
            if (type === VERTEX_SHADER) vs = text;
            else if (type === FRAGMENT_SHADER) fs = text;
        }
        if (vs === undefined || fs === undefined) return null;
        const bound = binds.get(program);
        const bindText =
            bound === undefined
                ? ''
                : [...bound]
                      .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
                      .map(([name, at]) => `${at}:${name}`)
                      .join(',');
        return { vs, fs, binds: bindText, key: hash(`${vs}\u0000${fs}\u0000${bindText}`) };
    }

    // cyrb53: a 53-bit hash, as 14 hex digits
    function hash(text: string): string {
        let h1 = 0xdeadbeef;
        let h2 = 0x41c6ce57;
        for (let i = 0; i < text.length; i++) {
            const ch = text.charCodeAt(i);
            h1 = Math.imul(h1 ^ ch, 2654435761);
            h2 = Math.imul(h2 ^ ch, 1597334677);
        }
        h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
        h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
        return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
    }

    const toAhead = (p: unknown): unknown => (typeof p === 'object' && p !== null ? (aheadOf.get(p as WebGLProgram) ?? p) : p);

    // every WebGL2 call that reads or uses a linked program, passed on to the one built ahead
    const READS = [
        'getActiveAttrib', 'getActiveUniform', 'getAttribLocation', 'getProgramInfoLog', 'getUniform', 'getUniformLocation', 'validateProgram',
        'getFragDataLocation', 'getUniformBlockIndex', 'getActiveUniformBlockParameter', 'getActiveUniformBlockName', 'uniformBlockBinding',
        'getUniformIndices', 'getActiveUniforms', 'getTransformFeedbackVarying',
    ] as const;

    function put(gl: WebGL2RenderingContext, name: string, value: unknown): void {
        Object.defineProperty(gl, name, { value, writable: true, configurable: true, enumerable: false });
    }

    // A screen's name, the same at every visit: the first of the game's style names on the canvas or the nearest box above it that
    // has one (never a ksc- number, new at every draw, nor a state class such as -visible), and whether its picture is see-through
    // (the lobby's is not, the garage's is), in case two screens share a box.
    function screenName(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext): string {
        const clear = gl.getContextAttributes()?.alpha === true ? 'clear' : 'solid';
        let element: Element | null = canvas;
        for (let depth = 0; element !== null && depth < 8; depth++, element = element.parentElement) {
            const name = [...element.classList].find((c) => !c.startsWith('ksc-') && !c.startsWith('-'));
            if (name !== undefined) return `${name}|${clear}`;
        }
        return `unnamed|${clear}`;
    }

    function lookAfter(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement): void {
        looked.add(gl);
        const tag = screenName(canvas, gl);
        const screen: Screen = {
            gl, tag, born: performance.now(), queue: [], ready: new Map(), inFlight: [], linked: new Map(), polling: false,
            ahead: 0, aheadWait: 0, own: 0, ownWait: 0, learned: 0,
        };

        put(gl, 'createShader', function (type: number): WebGLShader | null {
            const shader = proto.createShader.call(gl, type);
            if (shader !== null) shaderType.set(shader, type);
            return shader;
        });
        put(gl, 'shaderSource', function (shader: WebGLShader, text: string): void {
            proto.shaderSource.call(gl, shader, text);
            if (typeof shader === 'object' && shader !== null) shaderText.set(shader, String(text));
        });
        put(gl, 'compileShader', function (shader: WebGLShader): void {
            proto.compileShader.call(gl, shader);
            if (typeof shader === 'object' && shader !== null) compiledText.set(shader, shaderText.get(shader) ?? '');
        });
        put(gl, 'attachShader', function (program: WebGLProgram, shader: WebGLShader): void {
            proto.attachShader.call(gl, program, shader);
            if (typeof program !== 'object' || program === null || typeof shader !== 'object' || shader === null) return;
            const list = attached.get(program) ?? [];
            // as the context does it: a second shader of the same kind is refused
            const type = shaderType.get(shader);
            if (!list.includes(shader) && !list.some((s) => shaderType.get(s) === type)) list.push(shader);
            attached.set(program, list);
        });
        put(gl, 'detachShader', function (program: WebGLProgram, shader: WebGLShader): void {
            proto.detachShader.call(gl, program, shader);
            const list = typeof program === 'object' && program !== null ? attached.get(program) : undefined;
            if (list !== undefined) attached.set(program, list.filter((s) => s !== shader));
        });
        put(gl, 'bindAttribLocation', function (program: WebGLProgram, index: number, name: string): void {
            proto.bindAttribLocation.call(gl, program, index, name);
            if (typeof program !== 'object' || program === null) return;
            let map = binds.get(program);
            if (map === undefined) binds.set(program, (map = new Map()));
            map.set(String(name), Number(index));
        });
        put(gl, 'transformFeedbackVaryings', function (program: WebGLProgram, varyings: Iterable<string>, mode: number): void {
            proto.transformFeedbackVaryings.call(gl, program, varyings, mode);
            if (typeof program === 'object' && program !== null) unusual.add(program);
        });
        put(gl, 'linkProgram', function (program: WebGLProgram): void {
            if (typeof program !== 'object' || program === null) {
                proto.linkProgram.call(gl, program);
                return;
            }
            // linked again after a hand-over: it is the game's own program again
            const before = aheadOf.get(program);
            if (before !== undefined) {
                aheadOf.delete(program);
                gone.add(before);
                proto.deleteProgram.call(gl, before);
            }
            const described = box.on() ? describe(program) : null;
            let given: WebGLProgram | null = null;
            if (described !== null) {
                const count = (screen.linked.get(described.key) ?? 0) + 1;
                screen.linked.set(described.key, count);
                given = box.hook(take, () => null)(screen, described);
                box.guard(note)(screen, described, count);
            }
            if (given !== null) {
                aheadOf.set(program, given);
                return;
            }
            proto.linkProgram.call(gl, program);
        });
        put(gl, 'getProgramParameter', function (program: WebGLProgram, pname: number): unknown {
            const ahead = typeof program === 'object' && program !== null ? aheadOf.get(program) : undefined;
            // the shaders attached and the deletion mark are the game's program's own
            const target = ahead === undefined || pname === ATTACHED_SHADERS || pname === DELETE_STATUS ? program : ahead;
            if (pname !== LINK_STATUS) return proto.getProgramParameter.call(gl, target, pname);
            const start = performance.now();
            const answer: unknown = proto.getProgramParameter.call(gl, target, pname);
            const waited = performance.now() - start;
            if (ahead !== undefined) {
                screen.ahead++;
                screen.aheadWait += waited;
            } else {
                screen.own++;
                screen.ownWait += waited;
            }
            if (waited > SLOW_MS) log(`${LOG} waited ${Math.round(waited)} ms for a program (${ahead !== undefined ? 'built ahead' : "the game's own build"})`);
            return answer;
        });
        put(gl, 'useProgram', function (program: WebGLProgram | null): void {
            proto.useProgram.call(gl, program === null ? null : (aheadOf.get(program) ?? program));
        });
        put(gl, 'deleteProgram', function (program: WebGLProgram | null): void {
            const ahead = typeof program === 'object' && program !== null ? aheadOf.get(program) : undefined;
            if (ahead !== undefined && program !== null) {
                aheadOf.delete(program);
                gone.add(ahead);
                proto.deleteProgram.call(gl, ahead);
            }
            proto.deleteProgram.call(gl, program);
        });
        for (const name of READS) {
            const original = loose[name];
            if (typeof original !== 'function') continue;
            put(gl, name, function (program: unknown, ...rest: unknown[]): unknown {
                return original.call(gl, toAhead(program), ...rest);
            });
        }

        // a lost context loses every program: the game builds its own again, and the journal's are built ahead again
        box.onElement(canvas, 'webglcontextlost', () => {
            screen.queue = [];
            screen.ready.clear();
            screen.inFlight = [];
        });
        box.onElement(canvas, 'webglcontextrestored', () => {
            screen.born = performance.now();
            screen.linked.clear();
            startScreen(screen);
        });

        startScreen(screen);
        box.timeout(() => {
            log(
                `${LOG} screen "${tag}" after ${REPORT_MS / 1000} s: ${screen.ahead} programs handed over built ahead ` +
                    `(${Math.round(screen.aheadWait)} ms waited in all), ${screen.own} built by the game itself ` +
                    `(${Math.round(screen.ownWait)} ms waited in all), ${screen.learned} new ones learned`,
            );
        }, REPORT_MS);
    }

    function startScreen(screen: Screen): void {
        // without background building, building ahead would hold up the graphics side instead: then only the journal is kept
        if (screen.gl.getExtension('KHR_parallel_shader_compile') === null) {
            log(`${LOG} this browser cannot build shaders in the background: programs are only learned`);
            void readJournal();
            return;
        }
        if (journal !== null) fillQueue(screen);
        else {
            waiting.push(screen);
            void readJournal();
        }
    }

    // The page's getContext: a WebGL2 context made for a canvas on the page, with the switch on, is looked after from its start.
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]): RenderingContext | null {
        const context = (nativeGetContext as (...a: unknown[]) => RenderingContext | null).apply(this, args);
        if (args[0] === 'webgl2' && context instanceof WebGL2RenderingContext && !looked.has(context) && this.isConnected) {
            try {
                if (box.on() && window.__kaspPage?.isOn(SWITCH) !== false) lookAfter(context, this);
            } catch (e: unknown) {
                log(`${LOG} could not look after this context: ${e instanceof Error ? e.message : String(e)}`);
            }
        }
        return context;
    } as typeof HTMLCanvasElement.prototype.getContext;

    if (window.__kaspPage?.isOn(SWITCH) !== false) void readJournal();
})();
