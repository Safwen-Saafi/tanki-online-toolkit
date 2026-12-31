// The game update check's engine: runs the extension's own built injector on a game bundle, offline in Node, the way the page
// does, and says which of its changes went into the game's code and what it warned about. Nothing in the extension changes for
// this: the injector is loaded as it ships, and a stand-in browser answers it. Node 18 or later; part 5 (drawing.mjs) reads the
// game's code with TypeScript's parser, a dev dependency of the repo (npm install).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';
import { compareDrawing, drawingReportLines } from './drawing.mjs';

// What the injector prints and how it finds the game's bundle (src/injector.ts). If one of these changes there, change it here
// in the same commit: the injector's notes in coding-standards.md say so.
const LOG_PREFIX = '[KI-test][injector]';
const HOOKS_LINE = 'hooks added to the game: ';
const BUNDLE_HOST = 'https://s.eu.tankionline.com';
// The address suffix the injector's own download of the game's file carries, past the network rule (build-plan 34h); src/injector.ts
// and src/game_file.ts write the same text.
const ORIGINAL = '?kasp-original';
const PAGE_URL = 'https://tankionline.com/play/';
const PAGE_ORIGIN = 'https://tankionline.com';
const WAIT_MS = 60000;
// The first line of the injector's patched game code (its safety net): it runs only if the whole edited file compiles.
const MARK_LINE = 'window.__kaspGameRan=1;';

// The update check's storage. Every switch is on when its key is missing, so it has no keys, except where nothing chosen means no
// edit: a game colour, and a layout of the battle screen (src/hud_choices.ts) that puts every HUD edit in, but for those of a full theme.
// A new HUD edit needs a part here that asks for it.
const STORAGE = {
    kasp_theme: 'pink',
    kasp_hud: JSON.stringify({
        v: 1,
        parts: {
            radar: { place: { at: 'right', x: -24, y: 0, size: 70 } },
            repair: { solid: 50 },
            health: { off: true, colours: { fill: '#ff4fd8', rest: '#2b105280' } },
            grenade: { signs: { key: { off: true }, count: { size: 150 } }, colours: { key: '#ff4fd8', letter: '#ffffff', count: '#ff4fd880', wait: '#ff4fd8', icon: '#ff4fd8' } },
            nuclear: { solid: 50, colours: { count: '#ff4fd8', ring: '#ff4fd8', ground: '#ff4fd800' } },
            turret: { colours: { icon: '#ff4fd8' } },
            hull: { colours: { icon: '#ff4fd8' } },
            emoji: { solid: 50, colours: { key: '#ff4fd8', letter: '#ff4fd8', icon: '#ff4fd8', ground: '#ff4fd8' } },
            overdrive: { solid: 50, colours: { key: '#ff4fd8', ring: '#ff4fd8', rest: '#ff4fd8', percent: '#ff4fd8', ground: '#ff4fd8' } },
            reload: { solid: 50, colours: { fill: '#ff4fd8', rest: '#2b105280' } },
            effects: { place: { at: 'left', x: 24, y: 0, size: 150 }, colours: { ring: '#ff4fd8', harm: '#ff4fd880', ground: '#ff4fd8' } },
            scoreBlue: { solid: 50, colours: { ground: '#ff4fd8' } },
            barRed: { colours: { ground: '#ff4fd8' } },
            clock: { solid: 50, colours: { text: '#ff4fd880' } },
            log: { place: { at: 'left', x: 24, y: 0, size: 100 }, solid: 50, colours: { mark: '#ff4fd8' } },
            chat: { place: { at: 'left', x: 24, y: 0, size: 150 }, solid: 50, colours: { text: '#ff4fd880', system: '#ff4fd880' } },
            fund: { solid: 50, colours: { text: '#ff4fd8', ground: '#ff4fd880' } },
            lock: { place: { at: 'middle', x: 0, y: 0, size: 150 }, solid: 50, colours: { target: '#ff4fd8', ring: '#ff4fd8', rest: '#2b105280' }, designs: { gauss: 'claws' } },
            magnum: { solid: 50, colours: { angle: '#ff4fd8', power: '#ff4fd8', rest: '#2b105280', text: '#ff4fd880' }, designs: { gauges: 'dials' } },
            alert: { place: { at: 'right', x: -24, y: 0, size: 150 }, solid: 50, colours: { icon: '#2b1052', ground: '#ff4fd880' } },
            destroy: { place: { at: 'top', x: 0, y: 0, size: 150 }, solid: 50, colours: { stripes: '#ff4fd8', glow: '#2b105280' } },
            teams: { colours: { allies: '#ff4fd8', enemies: '#40e0d0' } },
        },
    }),
};
// ... and for its second run, one of the full themes, which sets the player's own colours aside: one layout cannot ask for both. All of
// them make the same edits. Its pictures' address is the one the extension's other world writes on the page (hangar_files_base.ts).
const THEMED = { ...STORAGE, kasp_hud: JSON.stringify({ v: 1, parts: { theme: { designs: { screen: 'demonic' } } } }) };
const HUD_BASE = `chrome-extension://${'a'.repeat(32)}/hud_editor/`;

// A stand-in for anything the injector reaches that this file does not answer on purpose: every property is another stand-in,
// a call or `new` gives one back, and it reads as an empty text. It is never a promise (no `then`) and never iterates anything,
// so the injector's own code takes its "not there" paths quietly instead of throwing.
function standIn() {
    const children = new Map();
    const target = function () {};
    return new Proxy(target, {
        get(t, key) {
            if (key === 'then') return undefined;
            if (key === Symbol.toPrimitive) return () => '';
            if (key === Symbol.iterator) return function* () {};
            if (typeof key === 'symbol') return undefined;
            if (key === 'prototype' || key === 'length' || key === 'name') {
                if (!children.has(key)) children.set(key, key === 'prototype' ? standIn() : key === 'length' ? 0 : '');
                return children.get(key);
            }
            if (Object.prototype.hasOwnProperty.call(t, key)) return t[key];
            if (!children.has(key)) children.set(key, standIn());
            return children.get(key);
        },
        set(t, key, value) {
            children.set(key, value);
            return true;
        },
        apply: () => standIn(),
        construct: () => standIn(),
    });
}

// An object with the parts that matter written out, and a stand-in behind it for everything else.
function withStandIn(own) {
    const rest = standIn();
    return new Proxy(own, {
        get: (t, key) => (key in t ? t[key] : rest[key]),
        has: () => true,
    });
}

function sentence(args) {
    return args.map((a) => (a instanceof Error ? a.message : typeof a === 'string' ? a : String(a))).join(' ');
}

// The hooks line is "a, b, game-colour (12 colours, 3 kept styles), c": split on the commas outside brackets.
function readHooks(line) {
    const list = line.slice(line.indexOf(HOOKS_LINE) + HOOKS_LINE.length);
    return list.split(/, (?![^(]*\))/).map((s) => s.trim()).filter(Boolean);
}

// The stand-in storage: the saved keys given, or one that throws on every read, as a browser's does when storage is blocked.
function storageOf(saved) {
    if (saved === 'throws') {
        const blocked = () => {
            throw new Error('the storage cannot be read');
        };
        return withStandIn({ getItem: blocked, key: blocked, setItem: blocked, removeItem: blocked, length: 1 });
    }
    return withStandIn({
        getItem: (key) => (Object.prototype.hasOwnProperty.call(saved, key) ? String(saved[key]) : null),
        length: Object.keys(saved).length,
        key: (index) => Object.keys(saved)[index] ?? null,
        setItem() {},
        removeItem() {},
    });
}

// Starts the built injector in the stand-in page with the given storage, the way the page does at document_start. Never throws:
// a run that went wrong (a fault of the stand-in, never of the game) is in `failed`.
// - page: the page's window, to read what the injector put on it (__kaspPage, __kaspSendKill and the rest);
// - lines: what it printed, as { log, warn, error };
// - posted: every message it posted, copied the way the browser copies a posted message;
// - send(data): delivers a message to the page from the page itself, the way the extension's own scripts post one;
// - giveBundle(name, text): gives the injector the game's bundle address, once, as js/game_file.js does in the page (the network
//   rule runs it in the bundle's place, build-plan 34h), and resolves with the bundle's result (below).
// An inline script the injector adds is compiled first, as a browser does. With scripts 'run' it then runs in the page; with
// 'compile' (the update check: the 10 MB game is never run) only its first line runs, and only when that line is the injector's
// mark (MARK_LINE), so the injector sees that a good file started.
function startInjector(injectorPath, storage, scripts = 'compile') {
    const injector = fs.readFileSync(injectorPath, 'utf8');
    const lines = { log: [], warn: [], error: [] };
    const posted = [];
    const listeners = [];
    let patchedCode = null;
    const added = [];
    let finish;
    const done = new Promise((resolve) => {
        finish = resolve;
    });

    const capture = (kind) => (...args) => {
        const text = sentence(args);
        lines[kind].push(text);
    };
    const console = { log: capture('log'), warn: capture('warn'), error: capture('error'), info() {}, debug() {} };

    class HTMLScriptElement {
        constructor(src = '') {
            this.src = src;
            this.type = '';
            this.textContent = '';
        }
        remove() {}
    }
    // The page's elements, as far as the old pictures part reads them: their attributes, and listeners that never fire. Made for
    // each run, since the injector replaces the page's own setAttribute with its hook.
    class Element {
        constructor() {
            this.attributes = new Map();
        }
        setAttribute(name, value) {
            this.attributes.set(String(name).toLowerCase(), String(value));
        }
        getAttribute(name) {
            return this.attributes.get(String(name).toLowerCase()) ?? null;
        }
        hasAttribute(name) {
            return this.attributes.has(String(name).toLowerCase());
        }
        removeAttribute(name) {
            this.attributes.delete(String(name).toLowerCase());
        }
        addEventListener() {}
        removeEventListener() {}
    }
    class HTMLImageElement extends Element {}
    // <html>, with real attributes, so the marks the injector puts on it can be read.
    const documentElement = withStandIn(new Element());
    // A script that does not compile never runs, and an error thrown by one stops only that script, as in a browser.
    const runAdded = (text) => {
        let compiled;
        try {
            compiled = new vm.Script(text, { filename: 'game.js' });
        } catch {
            return;
        }
        try {
            if (scripts === 'run') compiled.runInContext(context);
            else if (text.startsWith(MARK_LINE + '\n')) vm.runInContext(MARK_LINE, context);
        } catch {
            // an uncaught error of the game's own code
        }
    };
    // The injector puts the patched code on a script element it appends, then empties it; the code is taken at the append.
    const appendChild = (node) => {
        if (node instanceof HTMLScriptElement) {
            if (node.src !== '') {
                added.push({ src: node.src });
            } else {
                added.push({ text: node.textContent });
                if (patchedCode === null && node.textContent !== '') patchedCode = node.textContent;
                runAdded(node.textContent);
            }
            finish();
        }
        return node;
    };
    const document = withStandIn({
        documentElement,
        head: withStandIn({ appendChild }),
        scripts: [],
        createElement: (tag) => (String(tag).toLowerCase() === 'script' ? new HTMLScriptElement() : standIn()),
    });

    // Only the injector's other parts make observers, and nothing here changes what they watch.
    class MutationObserver {
        observe() {}
        disconnect() {}
        takeRecords() {
            return [];
        }
    }

    // The one bundle the page asks for: its address and text are set by giveBundle; the injector downloads it with ORIGINAL added.
    const bundle = { url: null, text: '' };
    const fetch = async (url) => {
        if (bundle.url !== null && String(url) === bundle.url + ORIGINAL) return { ok: true, status: 200, text: async () => bundle.text };
        return { ok: false, status: 404, text: async () => '', json: async () => null };
    };

    const localStorage = storageOf(storage);

    const context = vm.createContext({
        console,
        document,
        MutationObserver,
        HTMLScriptElement,
        Element,
        HTMLImageElement,
        performance,
        // A browser's URL, which a vm page does not have: the old pictures part reads every address with it.
        URL,
        fetch,
        localStorage,
        sessionStorage: localStorage,
        location: withStandIn({ href: PAGE_URL, origin: PAGE_ORIGIN, hostname: 'tankionline.com', protocol: 'https:' }),
        // The injector's own one-shot timers never need to run for this check.
        setTimeout: () => 0,
        clearTimeout() {},
        setInterval: () => 0,
        clearInterval() {},
        // Only the page's messages are answered; any other event is noted and never fires.
        postMessage: (message) => {
            posted.push(structuredClone(message));
        },
        addEventListener: (type, listener) => {
            listeners.push({ type, listener });
        },
        removeEventListener: (type, listener) => {
            const at = listeners.findIndex((entry) => entry.type === type && entry.listener === listener);
            if (at >= 0) listeners.splice(at, 1);
        },
    });
    // Any browser name the injector reads that is not given above (HTMLImageElement, XMLHttpRequest, CSS, chrome and so on) is
    // found on the global's prototype, as a stand-in. The real JavaScript built-ins are the global's own and are found first.
    vm.runInContext('(fallback) => { Object.setPrototypeOf(globalThis, fallback); globalThis.window = globalThis; globalThis.self = globalThis; }', context)(
        new Proxy({}, { has: (t, key) => typeof key === 'string', get: (t, key) => (typeof key === 'string' ? standIn() : undefined) }),
    );

    const reason = (e) => (e instanceof Error ? e.message : String(e));
    let failed = null;
    try {
        vm.runInContext(injector, context, { filename: 'injector.js' });
        if (typeof context.window.__kaspGameFile !== 'function') failed = 'the injector did not set up window.__kaspGameFile for the game bundle';
    } catch (e) {
        failed = reason(e);
    }

    // A bundle's result: the hooks that went in, the injector's warnings and errors (its prefix taken off), and the patched code;
    // `failed` is set when the run itself went wrong.
    function resultOf(runFailed) {
        const strip = (text) => (text.startsWith(LOG_PREFIX) ? text.slice(LOG_PREFIX.length).trim() : text);
        const result = { hooked: [], warnings: lines.warn.map(strip), errors: lines.error.map(strip), patchedCode, scripts: [...added], failed: runFailed };
        const hooksLine = lines.log.find((line) => line.includes(HOOKS_LINE));
        if (hooksLine !== undefined) result.hooked = readHooks(hooksLine);
        if (result.failed === null && result.patchedCode === null) {
            // The injector gave the page the bundle's address instead of patched code: its download or its patch failed.
            result.failed = 'the injector did not patch the bundle' + (result.warnings.length > 0 ? `: ${result.warnings.at(-1)}` : '');
        }
        return result;
    }

    let given = false;
    async function giveBundle(name, text) {
        if (failed !== null) return resultOf(failed);
        if (given) return resultOf('a bundle was already given; the injector catches only one');
        given = true;
        // The network rule sends only an address of the form main.<hash>.js to js/game_file.js.
        if (!/^main\.[\w.-]+\.js$/.test(name)) return resultOf(`"${name}" is not a game bundle name (main.<hash>.js)`);
        bundle.url = `${BUNDLE_HOST}/static/js/${name}`;
        bundle.text = text;
        let runFailed = null;
        const timer = setTimeout(() => {
            runFailed = `the injector did not finish within ${WAIT_MS / 1000} s`;
            finish();
        }, WAIT_MS);
        try {
            // What the page does: the network rule runs js/game_file.js in the bundle's place, which gives the injector its address.
            context.window.__kaspGameFile(bundle.url);
            await done;
        } catch (e) {
            runFailed = reason(e);
        } finally {
            clearTimeout(timer);
        }
        return resultOf(runFailed);
    }

    function send(data) {
        for (const { type, listener } of [...listeners]) {
            if (type === 'message') listener({ type: 'message', data, source: context.window, origin: PAGE_ORIGIN });
        }
    }

    return { page: context.window, lines, posted, send, giveBundle, failed };
}

// The injector started in the stand-in page for a test, with the saved keys given (`storage: 'throws'` for a storage that
// cannot be read; `scripts: 'run'` runs the scripts it adds). Throws when it did not start; see startInjector for what it gives.
export async function loadInjector(injectorPath, { storage = {}, scripts = 'compile' } = {}) {
    const run = startInjector(injectorPath, storage, scripts);
    if (run.failed !== null) throw new Error(`the injector did not start in the stand-in: ${run.failed}`);
    return run;
}

// Runs the built injector on one bundle's text with the update check's storage, twice: with every edit but a full theme's, and with a
// theme on. Resolves with the hooks that went in and the injector's warnings and errors, each once, and the patched code of both runs;
// `failed` is set when a run itself went wrong, which is a fault of this check (a stand-in that is missing something), never of the game.
export async function runInjector(injectorPath, bundleText, bundleName) {
    const run = async (storage) => {
        const started = startInjector(injectorPath, storage);
        started.page.document.documentElement.setAttribute('data-kasp-hud-base', HUD_BASE);
        return started.giveBundle(bundleName, bundleText);
    };
    const [own, themed] = [await run(STORAGE), await run(THEMED)];
    const names = new Set(own.hooked.map(hookName));
    return {
        ...own,
        hooked: [...own.hooked, ...themed.hooked.filter((hook) => !names.has(hookName(hook)))],
        warnings: [...new Set([...own.warnings, ...themed.warnings])],
        errors: [...new Set([...own.errors, ...themed.errors])],
        themedCode: themed.patchedCode,
        failed: own.failed ?? themed.failed,
    };
}

// ---- the game's current bundle ----

// A plain browser name, and nothing about the owner. Only the play page and the bundle address written in it are fetched.
const DOWNLOAD_HEADERS = { 'User-Agent': 'Mozilla/5.0' };
const DOWNLOAD_MS = 60000;
const BUNDLE_ADDRESS = /(?:https:\/\/[a-z0-9.-]+\.tankionline\.com)?\/static\/js\/(main\.[0-9a-f]+\.js)/;

// Thrown for a problem the owner can act on; its message is shown as it is, with no stack trace.
export class Plain extends Error {}

async function download(url, what) {
    let res;
    try {
        res = await fetch(url, { headers: DOWNLOAD_HEADERS, signal: AbortSignal.timeout(DOWNLOAD_MS) });
    } catch {
        throw new Plain(`Could not download ${what} (${url}). Is the internet on? Try again in a minute.`);
    }
    if (!res.ok) throw new Plain(`Could not download ${what} (${url}): the server answered ${res.status}. Try again in a minute.`);
    return res.text();
}

// Finds the bundle the play page loads today: its file name (main.<hash>.js) and full address.
export async function currentBundleAddress() {
    const page = await download(PAGE_URL, 'the game\'s play page');
    const found = BUNDLE_ADDRESS.exec(page);
    if (found === null) throw new Plain(`The play page (${PAGE_URL}) has no main.<hash>.js address in it: the game changed how it loads. Check the page by hand.`);
    const url = found[0].startsWith('/') ? new URL(found[0], BUNDLE_HOST).href : found[0];
    return { name: found[1], url };
}

// Downloads the bundle into the folder, unless that file is already there. Returns its path.
export async function fetchBundle(folder, { name, url }) {
    const file = path.join(folder, name);
    if (fs.existsSync(file) && fs.statSync(file).size > 0) return file;
    const text = await download(url, 'the game bundle');
    fs.mkdirSync(folder, { recursive: true });
    // Written beside it first, so a download cut halfway never leaves a broken bundle under its real name.
    fs.writeFileSync(file + '.part', text);
    fs.renameSync(file + '.part', file);
    return file;
}

// ---- the known-good bundle ----

const GOOD_CODE = 'known-good.js';
const GOOD_NOTE = 'known-good.json';

// The bundle last saved as working, or null when none is saved yet.
export function knownGood(folder) {
    const code = path.join(folder, GOOD_CODE);
    const note = path.join(folder, GOOD_NOTE);
    if (!fs.existsSync(code) || !fs.existsSync(note)) return null;
    try {
        const { name, savedAt } = JSON.parse(fs.readFileSync(note, 'utf8'));
        if (typeof name !== 'string' || typeof savedAt !== 'string') return null;
        return { file: code, name, savedAt };
    } catch {
        return null;
    }
}

export function saveKnownGood(folder, bundleFile) {
    fs.mkdirSync(folder, { recursive: true });
    fs.copyFileSync(bundleFile, path.join(folder, GOOD_CODE));
    const note = { name: path.basename(bundleFile), savedAt: new Date().toISOString() };
    fs.writeFileSync(path.join(folder, GOOD_NOTE), JSON.stringify(note, null, 4) + '\n');
    return note;
}

// ---- reading our own code ----

// Every hook name the injector can add, read from its source so no list is kept by hand: the `label: '...'` of its class hooks, the
// name in each `addGroup('...')` of patchBundle (build-plan 34g; for `game-colour (12 colours, ...)` only the name), and the name
// beside each `patch...` in its lists of the battle screen's pictures and of a theme's edits.
export function sourceHooks(injectorSourcePath) {
    const source = fs.readFileSync(injectorSourcePath, 'utf8');
    const names = new Set();
    for (const m of source.matchAll(/label: '([\w-]+)'|(?<![\w$.])addGroup\([`'"]([\w-]+)|\['([\w-]+)', patch\w+\(/g)) names.add(m[1] ?? m[2] ?? m[3]);
    return [...names];
}

// A hook as the injector prints it, without what follows its name: "game-colour (162 colours, 2 kept styles)" is "game-colour".
export function hookName(hook) {
    return hook.replace(/ \(.*\)$/, '');
}

// ---- the patched code still parses ----

// Node's own syntax check on the patched bundle, from a temp file that is always deleted. Null when it parses, else the reason.
export function syntaxProblem(code) {
    const file = path.join(os.tmpdir(), `game-update-check-${process.pid}-${Date.now()}.js`);
    fs.writeFileSync(file, code);
    try {
        const run = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
        if (run.status === 0) return null;
        return (run.stderr || run.stdout || 'node --check failed').split(file).join('patched bundle').trim().split('\n').slice(0, 6).join('\n');
    } finally {
        fs.rmSync(file, { force: true });
    }
}

// ---- the game's class names we use ----

const CLASS_NAME = /\b([A-Z][A-Za-z0-9]*Style)-([A-Za-z0-9_-]+)/g;

export function filesUnder(folder, ending) {
    if (!fs.existsSync(folder)) return [];
    return fs.readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith(ending))
        .map((entry) => path.join(entry.parentPath ?? entry.path, entry.name));
}

// Every game class name our code and stylesheets use ("GarageCommonStyle-garageContainer"), read from the files each time so no
// list is kept by hand, sorted.
export function ourClassNames(root) {
    const files = [...filesUnder(path.join(root, 'src'), '.ts'), ...filesUnder(path.join(root, 'extension', 'styles'), '.css')];
    const names = new Set();
    for (const file of files) for (const m of fs.readFileSync(file, 'utf8').matchAll(CLASS_NAME)) names.add(m[0]);
    return [...names].sort();
}

// The game builds a class name at run time from two texts, the style's name and the key ("GarageCommonStyle" and
// "garageContainer"), so the name itself is never in the bundle: each half is looked for as a quoted text on its own. A
// half-name our selectors match on ("...Style-block-") is looked for without its last dash.
export function classNameIn(bundleText, className) {
    const at = className.indexOf('-');
    const style = className.slice(0, at);
    const key = className.slice(at + 1).replace(/-+$/, '');
    return bundleText.includes(`"${style}"`) && bundleText.includes(`"${key}"`);
}

// ---- the comparison ----

// Runs the injector on a bundle file; the bundle's real name is passed on, since the network rule only takes an address of the form
// main.<hash>.js. A run that went wrong is a fault of this check, never of the game.
export async function runOnFile(injectorPath, file, name) {
    const run = await runInjector(injectorPath, fs.readFileSync(file, 'utf8'), name);
    if (run.failed !== null) throw new Plain(`The check itself failed on ${name} (not the game): ${run.failed}`);
    return run;
}

// What changed between the known-good run and the new one, as data for the command line and the menu alike. `good` and
// `goodText` are null when no known-good bundle is saved yet: the hooks are then compared with every hook in our source, and
// a class name counts as gone when the new bundle lacks it.
//   hooks:      count (went in now), against ('good' or 'source'), missing, neverIn (missing on both), changed ({ name, before, now })
//   warnings:   the warning and error lines that are new
//   code:       null when the patched bundle parses, else the reason
//   classNames: count (used by our code and styles), gone, neverIn (in neither bundle)
//   drawing:    part 5, compareDrawing in drawing.mjs: skipped, count, changed (the groups of game code drawn differently)
//   blocking:   how many of parts 1 to 4 broke (missing hooks, new warnings, the code, gone class names); any of them stops the
//               bundle from being kept as the known-good one
//   broken:     blocking plus every changed drawing group (owner, 2026-12-04: a changed drawing counts as broken, so a move like
//               that day's can never slip); a drawing change goes away only when the new bundle is kept as the known-good one
export function compare({ root, now, good, nowText, goodText }) {
    const nowNames = new Set(now.hooked.map(hookName));
    const fromSource = sourceHooks(path.join(root, 'src', 'injector.ts'));
    const expected = good !== null ? good.hooked.map(hookName) : fromSource;
    const hooks = {
        count: now.hooked.length,
        against: good !== null ? 'good' : 'source',
        missing: expected.filter((name) => !nowNames.has(name)),
        neverIn: good === null ? [] : fromSource.filter((name) => !nowNames.has(name) && !good.hooked.some((h) => hookName(h) === name)),
        changed: [],
    };
    if (good !== null) {
        for (const hook of now.hooked) {
            const before = good.hooked.find((h) => hookName(h) === hookName(hook));
            if (before !== undefined && before !== hook) {
                hooks.changed.push({ name: hookName(hook), before: before.slice(hookName(before).length).trim(), now: hook.slice(hookName(hook).length).trim() });
            }
        }
    }

    const seen = new Set(good !== null ? [...good.warnings, ...good.errors] : []);
    const warnings = [...now.warnings, ...now.errors].filter((line) => !seen.has(line));

    const code = syntaxProblem(now.patchedCode) ?? syntaxProblem(now.themedCode);

    const names = ourClassNames(root);
    const classNames = {
        count: names.length,
        gone: names.filter((name) => !classNameIn(nowText, name) && (goodText === null || classNameIn(goodText, name))),
        neverIn: goodText === null ? [] : names.filter((name) => !classNameIn(nowText, name) && !classNameIn(goodText, name)),
    };

    const drawing = compareDrawing({ root, nowText, goodText });

    const blocking = hooks.missing.length + warnings.length + (code === null ? 0 : 1) + classNames.gone.length;
    const broken = blocking + drawing.changed.length;
    return { hooks, warnings, code, classNames, drawing, blocking, broken };
}

// The file that holds every game class name our code uses (build-plan 34i), each under a key: `garage: 'GarageCommonStyle-...',`.
const GAME_CLASSES_FILE = path.join('src', 'game_classes.ts');

// Where our code and stylesheets use a class name: { file (from the repo root, with / between folders), line, key? }. The code
// writes a name once, in src/game_classes.ts, and uses it by its key, so each use of that key (GAME_CLASS.<key>) is listed too,
// with the key: otherwise the report would point only at the one line of that file.
export function classNameUsers(root, className) {
    const files = [...filesUnder(path.join(root, 'src'), '.ts'), ...filesUnder(path.join(root, 'extension', 'styles'), '.css')];
    const relative = (file) => path.relative(root, file).split(path.sep).join('/');
    const users = [];
    for (const file of files) {
        fs.readFileSync(file, 'utf8').split('\n').forEach((text, at) => {
            for (const m of text.matchAll(CLASS_NAME)) {
                if (m[0] === className) {
                    users.push({ file: relative(file), line: at + 1 });
                    break;
                }
            }
        });
    }
    const classesFile = path.join(root, GAME_CLASSES_FILE);
    if (!fs.existsSync(classesFile)) return users;
    const entry = fs.readFileSync(classesFile, 'utf8').split('\n').find((text) => text.trim().endsWith(`: '${className}',`));
    if (entry === undefined) return users;
    const key = entry.trim().split(':')[0];
    const use = new RegExp(`\\bGAME_CLASS\\.${key}(?![\\w$])`);
    for (const file of files.filter((name) => name.endsWith('.ts') && name !== classesFile)) {
        fs.readFileSync(file, 'utf8').split('\n').forEach((text, at) => {
            if (use.test(text)) users.push({ file: relative(file), line: at + 1, key });
        });
    }
    return users;
}

// ---- the report as text ----

export const BLIND_SPOT =
    'This check reads code only. It cannot see page layout, how things look, the game\'s card data, the hangar files or sounds, so look at the game too.';

// The whole report as lines of plain text: what check.mjs prints and what every check saves in reports/, so the coding agent can
// read it later. `good` is the known-good note ({ name, savedAt }) or null; `injector` is set only when another one was used.
export function reportLines({ root, name, good, result, sameAsGood, injector = null }) {
    const { hooks, warnings, code, classNames } = result;
    const hasGood = good !== null;
    const out = [];
    const list = (lines) => lines.forEach((text) => out.push(`   - ${text}`));

    out.push(
        hasGood
            ? `Checking ${name} against the known-good ${good.name} (saved ${good.savedAt.slice(0, 10)}).`
            : `Checking ${name}. No known-good bundle is saved yet, so it is checked against the hooks in src/injector.ts.`,
    );
    if (sameAsGood) out.push('The game has not changed since the known-good bundle.');
    if (injector !== null) out.push(`Injector: ${injector}`);

    out.push('', `1. Hooks: ${hooks.count} went in.`);
    if (hooks.missing.length === 0) {
        out.push(hasGood ? '   None missing: every hook that went in on the known-good bundle went in now.' : '   None missing: every hook in src/injector.ts went in.');
    } else {
        out.push(hasGood ? '   Went in on the known-good bundle, MISSING now:' : '   In src/injector.ts, MISSING now:');
        list(hooks.missing);
    }
    if (hooks.neverIn.length > 0) {
        out.push('   Missing on both bundles (not a game change, but worth a look):');
        list(hooks.neverIn);
    }
    for (const change of hooks.changed) out.push(`   ${change.name}: "${change.before}" before, "${change.now}" now.`);

    out.push('', `2. Warnings: ${warnings.length === 0 ? 'none new.' : `${warnings.length} new:`}`);
    list(warnings);

    out.push('', `3. Valid code: ${code === null ? 'the patched bundle parses.' : 'the patched bundle does NOT parse:'}`);
    if (code !== null) list(code.split('\n'));

    out.push('', `4. Class names: ${classNames.count} used by our code and styles, ${classNames.gone.length === 0 ? 'none gone.' : `${classNames.gone.length} gone:`}`);
    for (const gone of classNames.gone) {
        out.push(`   - ${gone}`);
        for (const user of classNameUsers(root, gone)) out.push(`       used in ${user.file}:${user.line}${user.key === undefined ? '' : ` (GAME_CLASS.${user.key})`}`);
    }
    if (classNames.neverIn.length > 0) {
        out.push('   Not in either bundle (not a game change, but worth a look):');
        list(classNames.neverIn);
    }

    out.push('', ...drawingReportLines(result.drawing));

    const broken = result.broken;
    out.push('', broken === 0 ? 'Nothing broke that this check can see.' : `${broken} thing${broken === 1 ? '' : 's'} broke.`, BLIND_SPOT);
    return out;
}

// Saves a report as reports/<date> <time> <bundle>.txt (local time, gitignored) and returns its path.
export function saveReport(folder, name, lines) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
    fs.mkdirSync(folder, { recursive: true });
    const file = path.join(folder, `${stamp} ${name}.txt`);
    const head = [`Game update check, ${stamp.slice(0, 10)} ${stamp.slice(11).replace(/-/g, ':')}`, ''];
    fs.writeFileSync(file, [...head, ...lines].join('\n') + '\n');
    return file;
}
