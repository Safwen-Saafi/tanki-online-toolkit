// What the lobby's tests share: src/modules/lobby/lobby.ts, bundled with esbuild (nothing written) and run in Node with a made-up scene
// whose names are the names' own keys, a graphics card that only counts, a silent sound, and the lobby's real files. Not a test file
// itself: the check runs only test/*.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HANGARS = path.join(ROOT, 'extension', 'hangars');
const BASE = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/hangars/';
const FOLDER = 'https://s.eu.tankionline.com/0/1';
const bundle = async (file) =>
    (await build({ entryPoints: [path.join(ROOT, 'src/modules/lobby', file)], bundle: true, format: 'esm', write: false })).outputFiles[0].text;
const code = bundle('lobby.ts');
export const load = (text) => import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`);
// (the looks' file also writes its list on <html>, for the settings)
globalThis.document = { documentElement: { setAttribute() {} } };
const { kaspLobbyLooks } = await load(await bundle('lobby_looks.ts'));
export const { kaspLobbyPrograms, kaspLightPrograms, kaspLightShadow } = await load(await bundle('lobby_presets.ts'));
export const LOOKS = kaspLobbyLooks.map((look) => look.value);
export const SEASONAL = ['halloween', 'christmas'];
export const isSquare = (look) => look.startsWith('new-year-2027');

class Card {}
// a canvas of the game's, on the screen whose box has this class name
class Canvas {
    constructor(screen) {
        this.closest = (selector) => (selector.includes(screen) ? {} : null);
    }
}
// a graphics context that takes every call: `drawn` counts the draws, `linked` the programs built, `used` holds the ones drawn with;
// (each with its shaders' `text`); done = whether the card has finished them; screen = the game's screen its canvas is on
export function card(screen) {
    const seen = { drawn: 0, waits: 0, linked: 0, used: new Set(), done: true, sent: [], lost: 0, told: new Map(), fail: false, halves: true, sizes: [], empty: [] };
    let bound = {};
    const answers = {
        canvas: screen === undefined ? undefined : new Canvas(screen),
        drawingBufferWidth: 100,
        drawingBufferHeight: 100,
        isContextLost: () => false,
        getExtension: () => ({ loseContext: () => void seen.lost++ }),
        getProgramParameter: (_program, name) => (name === 0x91b1 ? seen.done : true),
        // a blend setting is one the browser asks the card for, and waits
        getParameter: (name) => ((seen.waits += name === 'BLEND_SRC_RGB' ? 1 : 0), /BINDING|PROGRAM/.test(name) ? null : name === 'VIEWPORT' ? new Int32Array([0, 0, 100, 100]) : name === 'COLOR_WRITEMASK' ? [true, true, true, true] : 16),
        // sizes = the empty pictures it was asked for, empty = the same ones with what each was told (its `size`, TEXTURE_WRAP_S and so on)
        bindTexture: (_kind, texture) => void (bound = texture ?? {}),
        texParameteri: (_kind, name, how) => void (bound[name] = how),
        texStorage2D: (_kind, _levels, _format, width, height) => {
            bound.size = `${width}x${height}`;
            seen.sizes.push(bound.size);
            seen.empty.push(bound);
        },
        checkFramebufferStatus: () => (seen.halves || seen.sizes.at(-1) !== '50x50' ? 'FRAMEBUFFER_COMPLETE' : 'FRAMEBUFFER_UNSUPPORTED'),
        getError: () => 0,
        createShader: () => ({}),
        shaderSource: (shader, text) => void (shader.text = text),
        attachShader: (program, shader) => void (program.text = (program.text ?? '') + shader.text),
        linkProgram: () => void seen.linked++,
        useProgram: (program) => void (program !== null && seen.used.add(program)),
        // told = the last four numbers sent under each name
        getUniformLocation: (_program, name) => ({ name }),
        uniform4f: (place, ...numbers) => void (place !== null && seen.told.set(place.name, numbers)),
        uniform4fv: (place, numbers) => void (place !== null && seen.told.set(place.name, [...numbers])),
        texImage2D: (...given) => void seen.sent.push(given.at(-1)?.name),
        drawArrays: () => {
            if (seen.fail) throw new Error('the card gave up');
            seen.drawn++;
        },
        drawArraysInstanced: () => void seen.drawn++,
        drawElements: () => void seen.drawn++,
    };
    const gl = new Proxy(new Card(), {
        get: (own, key) => (typeof key !== 'string' ? own[key] : key in answers ? answers[key] : /^TEXTURE\d$/.test(key) ? 0 : /^[A-Z0-9_]+$/.test(key) ? key : () => ({})),
    });
    return { gl, seen };
}

// the lobby's own timers must not keep Node running after the tests
const stop = globalThis.clearTimeout;
export const { setTimeout: later, setInterval: every } = globalThis;
// a clock that can be put forward: a slow PC without the wait
let ahead = 0;
export const forward = (ms) => void (ahead += ms);
const clock = performance.now.bind(performance);
// held = only `ahead` moves it, for the tests that measure how far things go in a picture: a pause of a busy computer counted as a long
// picture. The next lobby opened lets it go again.
let held = null;
performance.now = () => (held ?? clock()) + ahead;
export const holdClock = () => void (held = clock());
export const point = (x, y, z) => ({ x, y, z });
const colour = () => ({ red: 1, green: 1, blue: 1, alpha: 1, colourSet() {} });
const kids = (list) => ({ size: () => list.length, at: (i) => list[i] });
function piece(name, lo, hi) {
    const node = { nodeName: name, shown: true, setShown: (on) => (node.shown = on), children: kids([]), position: point(0, 0, 0) };
    node.bounds = () => ({ x0: lo[0], y0: lo[1], z0: lo[2], x1: hi[0], y1: hi[1], z1: hi[2] });
    return node;
}
const hangar = () => [
    piece('room0', [-1430, -1902, -23], [1220, 1163, 1478]),
    piece('floor0', [-1370, -1827, 0], [974, 1163, 0]),
    piece('bg0', [-4773, -11618, -1517], [2086, -1874, 2406]),
    piece('Sky0', [-7045, -15416, -1414], [2890, -9680, 6662]),
];
const square = () => [
    piece('wall', [-4000, -4000, 0], [4000, 4000, 2000]),
    piece('gsky', [-9000, -9000, 0], [9000, 9000, 6000]),
    piece('floor', [-4000, -4000, 0], [4000, 4000, 10]),
    piece('tnk_base', [-372, -370, 0], [372, 374, 25]),
];
// every name the lobby asks for is its own key, so the scene below reads like the code
const NAMES = Object.fromEntries(
    ['cam', 'target', 'base', 'platform', 'cameraComponent', 'wobble', 'breathTime', 'lightDir', 'lampSpeed', 'x', 'y', 'z', 'rotation', 'fov', 'world', 'renderer', 'lighting', 'ambient', 'key', 'keyColour', 'keyStrength', 'colourSet', 'red', 'green', 'blue', 'alpha', 'state', 'shadowsOn', 'sharpness', 'setSharpness', 'setShadows', 'shadow', 'shadowCopy'].map((k) => [k, k]),
);
const PASS = {
    ...Object.fromEntries(['frame', 'glHolder', 'glContext', 'viewProjection', 'root', 'worldCamera', 'nodeName', 'setShown', 'children', 'size', 'at', 'bounds', 'position'].map((k) => [k, k])),
    boxMin: ['x0', 'y0', 'z0'],
    boxMax: ['x1', 'y1', 'z1'],
};

// The browser's sound, silent: `played` = every sound started ({ node, from, seconds } the part of it played, in seconds, and { start, end } in ms of the made-up clock, a stopped one ending
// when it is told to; a loop never), `made` = the sound lists made in the page, `suspended` = how often the sound was put to sleep.
// A recording is as long as the real file (read from the file's last page), at 100 samples a second.
const RATE = 100;
function soundStand(audio) {
    // a knob stands at once where it is told to go
    const knob = (value) => {
        const to = (v) => void (one.value = v);
        const one = { value, cancelScheduledValues() {}, setValueAtTime: to, setTargetAtTime: to, linearRampToValueAtTime: to };
        return one;
    };
    const samples = (ears, length, fill) => {
        const lists = Array.from({ length: ears }, () => new Float32Array(length).fill(fill));
        return { numberOfChannels: ears, length, sampleRate: RATE, duration: length / RATE, getChannelData: (ear) => lists[ear], copyToChannel: (from, ear) => lists[ear].set(from) };
    };
    const node = (more) => ({ connect() {}, ...more });
    return class {
        state = 'running';
        sampleRate = RATE;
        destination = {};
        get currentTime() {
            return performance.now() / 1000;
        }
        resume = async () => void (this.state = 'running');
        suspend = async () => void ((this.state = 'suspended'), audio.suspended++);
        decodeAudioData = async (data) => {
            const file = Buffer.from(data);
            const page = file.lastIndexOf('OggS');
            const seconds = page < 0 ? 10 : Number(file.readBigInt64LE(page + 6)) / 48000;
            return samples(2, Math.round(seconds * RATE), 0.1);
        };
        createBuffer = (ears, length) => (audio.made++, samples(ears, length, 0));
        createGain = () => node({ gain: knob(1) });
        createBiquadFilter = () => node({ frequency: knob(350), Q: knob(1) });
        createStereoPanner = () => node({ pan: knob(0) });
        createDelay = () => node({ delayTime: knob(0) });
        createDynamicsCompressor = () => node({ threshold: knob(0), knee: knob(0), ratio: knob(1), attack: knob(0), release: knob(0) });
        createBufferSource = () => {
            const own = node({ buffer: null, loop: false, loopStart: 0, loopEnd: 0, onended: null, playbackRate: knob(1), addEventListener() {} });
            own.start = (_when, from = 0, seconds = own.buffer.duration - from) => void audio.played.push({ node: own, from, seconds, start: performance.now(), end: own.loop ? Infinity : performance.now() + seconds * 1000 });
            own.stop = (when = performance.now() / 1000) => {
                const one = audio.played.find((p) => p.node === own);
                one.end = Math.min(one.end, when * 1000);
            };
            return own;
        };
    };
}

let opened = 0;
// The page with this look picked, and the lobby just opened, its hangar still loading. picture() is one lobby picture: the lobby's
// tick, the game adding what it has loaded (`between`), then the game's draw; it gives what the game drew with. adding, drawing = how
// many ms the game takes for each; tick = false: a picture of the same 3D with the lobby gone.
// own = the card of our own small context (its programs' `done` as given), null = the browser gives none; hangar = the normal hangar's
// files come too (the bundled Halloween hangar's stand in for them); quick = the lobby's own waits are cut to a few ms; drone = the
// drone flies; search = the battle search's camera is on; forgot = a program taken off the look's own list; sounds = the lobby's volume is
// up (click() is the first click they wait for), what they did is in `audio`; timed = the page's timers go by the made-up clock only,
// which run() moves; fails = how many times a file (by its name) cannot be downloaded before it can; light = the light version is on;
// shadows = the player's own shadows setting in the game; halves = the card can draw into a picture of ours half the screen's size.
export async function openLobby(look, { done = true, season = true, own = null, hangar: normal = false, quick = false, drone = false, search = false, forgot = null, sounds = false, timed = false, fails = {}, light = false, shadows = true, halves = true } = {}) {
    held = null;
    const { gl, seen } = card();
    Object.assign(seen, { done, halves });
    const attributes = new Map([['data-kasp-hangar-base', BASE], ['data-kasp-hangar-folder', FOLDER]]);
    const asked = { season };
    const downloads = [];
    const bitmaps = [];
    const audio = sounds ? { played: [], made: 0, suspended: 0 } : null;
    const timers = new Set();
    const book = (action, ms, again, given) => {
        const timer = { at: performance.now() + ms, ms, again, run: () => action(...given) };
        timers.add(timer);
        return timer;
    };
    const heard = new Map();
    let inBattle = true;
    const stand = {
        window: globalThis,
        WebGL2RenderingContext: Card,
        Element: Canvas,
        innerWidth: 1600,
        innerHeight: 900,
        addEventListener: (kind, listener) => void heard.set(kind, listener),
        removeEventListener() {},
        MutationObserver: class {
            observe() {}
            disconnect() {}
        },
        document: {
            documentElement: {
                getAttribute: (name) => attributes.get(name) ?? null,
                setAttribute: (name, value) => attributes.set(name, String(value)),
                hasAttribute: (name) => attributes.has(name),
                removeAttribute: (name) => attributes.delete(name),
            },
            hasFocus: () => true,
            hidden: false,
            getElementsByClassName: (name) => ({ length: name === 'BattleComponentStyle-canvasContainer' && !inBattle ? 0 : 1 }),
            addEventListener: (kind, listener) => void heard.set(kind, listener),
            removeEventListener() {},
        },
        // (the wall is the big one: 4096 x 4096)
        createImageBitmap: async (from, ...given) => {
            const size = given.at(-1)?.resizeWidth ?? (from.name === 'gar1.webp' ? 4096 : 1);
            const one = { width: size, height: size, closed: false, close: () => void (one.closed = true), name: from.name };
            bitmaps.push(one);
            return one;
        },
        AudioContext: sounds ? soundStand(audio) : undefined,
        OffscreenCanvas: own === null ? undefined : class { getContext = () => own.gl; },
        // the season's own files when they may come; everything else (the normal hangar's) stays on its way
        fetch: (address) => {
            const wanted = decodeURIComponent(String(address).split('/').at(-1));
            downloads.push(wanted);
            if (fails[wanted] > 0) {
                fails[wanted]--;
                return Promise.reject(new TypeError('Failed to fetch'));
            }
            if (normal && String(address).startsWith(FOLDER)) {
                const name = String(address).slice(FOLDER.length + 1);
                const data = fs.readFileSync(path.join(HANGARS, `halloween2024-${name}`));
                return Promise.resolve({ ok: true, arrayBuffer: async () => new Uint8Array(data).buffer, blob: async () => ({ name }) });
            }
            const file = String(address).startsWith(BASE) ? path.join(HANGARS, decodeURIComponent(String(address).slice(BASE.length))) : null;
            return file !== null && asked.season && fs.existsSync(file) ? Promise.resolve(new Response(fs.readFileSync(file))) : new Promise(() => {});
        },
        setTimeout: (action, ms, ...given) => (timed ? book(action, ms, false, given) : later(action, quick ? Math.min(ms, 4) : ms, ...given).unref()),
        setInterval: (action, ms, ...given) => (timed ? book(action, ms, true, given) : every(action, ms, ...given).unref()),
        ...(timed ? { clearTimeout: (timer) => timers.delete(timer), clearInterval: (timer) => timers.delete(timer) } : { clearTimeout: stop, clearInterval: stop }),
        __kaspPage: { isOn: (key) => key === 'kasp_lobby' || (search && key === 'kasp_searchcamera') || (light && key === 'kasp_lobbylight'), choice: (key) => (key === 'kasp_lobby_look' ? look : null), volume: () => (sounds ? 1 : 0), language: () => 'EN' },
        __kaspRequests: { fetch: () => new Promise(() => {}), hangar: null },
        __kaspGraphics: { gl, made: null },
    };
    for (const [name, value] of Object.entries(stand)) Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
    let script = await code;
    if (forgot !== null) {
        const [list] = new RegExp(`"${look}": \\w+\\(.*\\),?`).exec(script);
        assert.ok(list.includes(`"${forgot}"`), `${forgot} is not on the list of ${look}`);
        script = script.replace(list, list.replace(`, "${forgot}"`, ''));
    }
    await load(`${script}\n// lobby ${++opened}`);
    const lobby = globalThis.__kaspLobby;
    const scene = [];
    const camera = { viewProjection: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), position: point(0, 500, 200) };
    const drawnWith = [];
    const litWith = [];
    let system = null;
    let slow = 0;
    // the game's own shadow: nine numbers, in the order its copy takes them
    const shadow = { s0: 2048, s1: 1000, s2: 3000, s3: 0.9, s4: 0.001, s5: 2, s6: 12, s7: 7, s8: 8, shadowCopy: (...numbers) => ({ numbers }) };
    const renderer = {
        lighting: { ambient: colour(), key: { keyColour: colour(), keyStrength: 1 } },
        state: { shadowsOn: shadows, sharpness: 1 },
        setSharpness: (sharpness) => void (renderer.state.sharpness = sharpness),
        setShadows: (on) => void (renderer.state.shadowsOn = on),
        shadow,
        glHolder: { glContext: gl },
        frame: () => {
            ahead += slow;
            drawnWith.push(scene.filter((node) => node.shown).map((node) => node.nodeName));
            litWith.push({ from: [system.lightDir.x, system.lightDir.y, system.lightDir.z], strength: renderer.lighting.key.keyStrength, shadow: renderer.shadow === shadow ? "the game's" : renderer.shadow.numbers });
        },
    };
    const world = { renderer: () => renderer, root: { children: kids(scene) }, worldCamera: camera };
    system = {
        cam: point(0, 600, 200), target: point(0, 0, 100), base: point(0, 0, 0), wobble: point(0, 0, 0), breathTime: 0, lightDir: point(0, 0, -1), lampSpeed: 1, dronePlace: point(300, 0, 200),
        platform: { rotation: point(0, 0, 0) }, cameraComponent: { fov: 1 }, world: () => world,
    };
    lobby.start({ ...NAMES, shadowFields: [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `s${i}`), pass: PASS, ...(drone ? { drone: { home: 'dronePlace', place: 'place', pressed: 'pressed', grabbed: 'grabbed', mesh: 'mesh' } } : {}) });
    return {
        lobby,
        gl,
        system,
        // what the game's drawing is set to: its shadows and its sharpness
        game: renderer.state,
        mouse: (clientX, clientY) => heard.get('mousemove')({ clientX, clientY }),
        // to another tab, and back
        tab(hidden) {
            stand.document.hidden = hidden;
            heard.get('visibilitychange')?.();
        },
        // the battle's screen off the page, and on it
        battleGone: () => void (inBattle = false),
        battleComes: () => void (inBattle = true),
        click: () => heard.get('pointerdown')({}),
        downloads,
        bitmaps,
        audio,
        // `ms` of the made-up clock, its timers run on time; every `each` ms a picture (pictures = false: the lobby is not drawn)
        run(ms, { each = 200, pictures = true } = {}) {
            for (const end = performance.now() + ms; performance.now() < end; ) {
                ahead += each;
                for (const timer of [...timers].sort((a, b) => a.at - b.at)) {
                    if (timer.at > performance.now() || !timers.delete(timer)) continue;
                    if (timer.again) timers.add(Object.assign(timer, { at: performance.now() + timer.ms }));
                    timer.run();
                }
                for (const one of audio?.played ?? []) if (!one.over && performance.now() >= one.end) ((one.over = true), one.node.onended?.());
                if (pictures) this.picture();
            }
        },
        searching: (on) => heard.get('animationstart')({ animationName: on ? 'kasp-search-on' : 'kasp-search-off' }),
        // the game's own tick, `step` seconds after its last one: our part, then its breathing as its own code works it out, from the clock
        // it adds the whole step to. Gives where the camera and the drone are then.
        gameTick(step) {
            ahead += step * 1000;
            lobby.frame(system, step);
            const time = (system.breathTime += step);
            Object.assign(system.wobble, point(30 * Math.sin(0.3 * time), 30 * Math.sin(0.1 * time + 0.3), 30 * Math.sin(0.2 * time + 0.6)));
            const { cam, wobble, dronePlace } = system;
            return { camera: [cam.x + wobble.x, cam.y + wobble.y, cam.z + wobble.z], drone: [dronePlace.x, dronePlace.y, dronePlace.z] };
        },
        seen,
        picture(between = () => {}, { adding = 0, drawing = 0, tick = true } = {}) {
            const before = seen.drawn;
            if (tick) lobby.frame(system);
            between();
            ahead += adding;
            slow = drawing;
            renderer.frame({}, camera);
            return { game: drawnWith.at(-1), light: litWith.at(-1), ours: seen.drawn - before };
        },
        loadRoom: () => scene.push(...hangar()),
        load: () => scene.push(...(isSquare(look) ? square() : hangar())),
    };
}
export const settle = () => new Promise((resolve) => later(resolve, 60));
// waits until it is so, a few seconds at most (a busy computer's timers come late); the check after it says what was wrong
export async function until(so) {
    for (const end = clock() + 5000; !so() && clock() < end; ) await new Promise((resolve) => later(resolve, 5));
}
