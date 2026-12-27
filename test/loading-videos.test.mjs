// The player's loading videos (src/modules/screens/loading_videos.ts): a loading screen is never empty while its video is ready (owner
// 2026-12-25: the game's colour, which is behind it, flashed through). The source file is bundled here with esbuild (nothing written)
// and run on a small stand-in page with a video that does only what the test tells it. What the browser really draws is checked by hand.
import { test, before, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT, openPage } from './page.mjs';

class El extends EventTarget {
    constructor(tag = 'div') {
        super();
        Object.assign(this, { tag, style: {}, children: [], parentElement: null, textContent: '' });
    }
    get isConnected() {
        return this === document.documentElement || (this.parentElement?.isConnected ?? false);
    }
    setAttribute() {}
    removeAttribute() {}
    remove() {
        const siblings = this.parentElement?.children;
        siblings?.splice(siblings.indexOf(this), 1);
        this.parentElement = null;
    }
    appendChild(node) {
        node.remove();
        this.children.push(node);
        node.parentElement = this;
    }
    prepend(...nodes) {
        for (const node of nodes.reverse()) {
            node.remove();
            this.children.unshift(node);
            node.parentElement = this;
        }
    }
}
class Video extends El {
    currentTime = 0;
    readyState = 0;
    videoWidth = 1920;
    videoHeight = 1080;
    loads = [];
    load() {
        this.loads.push(this.src);
    }
    removeAttribute(name) {
        delete this[name];
    }
    pause() {}
    play() {
        this.playing = true;
        return Promise.resolve();
    }
}
class Canvas extends El {
    drawn = [];
    getContext() {
        return { drawImage: (video) => this.drawn.push(video.currentTime) };
    }
}

let code;
let video;
let still;
let screen;
let battle;
const document = { documentElement: null, createElement: null, querySelector: () => screen };
const say = (detail) => globalThis.window.dispatchEvent(new CustomEvent('kasp:loading-screen', { detail }));
const openScreen = () => {
    screen = new El();
    document.documentElement.appendChild(screen);
};
// as the game does it: the screen says closed, then leaves the page with all that is in it
const closeScreen = (name = 'battle') => {
    say(`${name} closed`);
    screen.remove();
    screen = null;
};

// the battle's screen on the page, or off it
const inBattle = (on) => {
    battle.on = on;
    for (const action of battle.actions) action(on);
};

before(async () => {
    const stubs = {
        '../core/battle': 'export const kaspBattle = globalThis.battleStub;',
        './loading_screens': "export const kaspLoadingScreens = { videoFirst: (key) => key === globalThis.videoKey };",
        './loading_videos_store': "export const getLoadingVideo = async () => ({ blob: {}, name: 'mine.mp4' });",
    };
    const plugin = {
        name: 'stubs',
        setup(b) {
            b.onResolve({ filter: /(loading_(screens|videos_store)|core\/battle)$/ }, (args) => ({ path: args.path, namespace: 'stub' }));
            b.onLoad({ filter: /.*/, namespace: 'stub' }, (args) => ({ contents: stubs[args.path] }));
        },
    };
    const built = await build({
        entryPoints: [path.join(ROOT, 'src/modules/screens/loading_videos.ts')], bundle: true, format: 'esm', write: false, plugins: [plugin],
    });
    code = built.outputFiles[0].text;
});

let run = 0;
async function start() {
    // a new address each time, so each test has the script started anew
    await import(`data:text/javascript;base64,${Buffer.from(`${code}\n// ${++run}`).toString('base64')}`);
    await new Promise((resolve) => setImmediate(resolve));
    video.readyState = 4;
    video.dispatchEvent(new Event('loadeddata'));
}
beforeEach(async () => {
    const window = new EventTarget();
    document.documentElement = new El('html');
    document.createElement = (tag) => {
        if (tag === 'video') return (video = new Video(tag));
        if (tag === 'canvas') return (still = new Canvas(tag));
        return new El(tag);
    };
    Object.assign(globalThis, { window, document, HTMLElement: El, HTMLMediaElement: { HAVE_CURRENT_DATA: 2 } });
    URL.createObjectURL = () => 'blob:mine';
    screen = null;
    battle = { on: false, actions: [], isOn: () => battle.on, onChange: (action) => battle.actions.push(action) };
    globalThis.battleStub = battle;
    mock.timers.enable({ apis: ['setTimeout'] });
    globalThis.videoKey = 'battle';
    await start();
});

afterEach(() => mock.timers.reset());

test('the video is in the screen, over its still picture, before the open event is over', () => {
    assert.deepEqual(still.drawn, [0], 'the still is drawn ahead, when the video is ready');
    openScreen();
    say('battle open');
    assert.deepEqual(screen.children, [still, video]);
    assert.equal(video.playing, true);
});

test('a screen made anew has the video at once, going on from where it was, over a still of that moment', () => {
    openScreen();
    say('battle open');
    video.currentTime = 4.2;
    closeScreen();
    openScreen();
    say('battle open');
    assert.deepEqual(screen.children, [still, video]);
    assert.equal(still.drawn.at(-1), 4.2);
    video.dispatchEvent(new Event('pause'));
    assert.equal(video.currentTime, 4.2, 'a pause told late does not send it back to its start');
});

test('after its screen closed the video goes back to its start, and the still for the next time with it', () => {
    openScreen();
    say('battle open');
    video.currentTime = 4.2;
    closeScreen();
    video.dispatchEvent(new Event('pause'));
    assert.equal(video.currentTime, 0);
    video.dispatchEvent(new Event('seeked'));
    openScreen();
    say('battle open');
    assert.equal(still.drawn.at(-1), 0);
});

test('the still stays while the video has no picture', () => {
    video.currentTime = 9;
    video.readyState = 1;
    openScreen();
    say('battle open');
    assert.deepEqual(still.drawn, [0]);
    assert.deepEqual(screen.children, [still, video]);
});

// Video memory, 2026-12-26: the two videos, kept ready through a battle, held 60 to 70 MB of it.
test("in a battle the big screen's video is let go, and it is loaded again when the battle ends", () => {
    openScreen();
    say('battle open');
    inBattle(true);
    mock.timers.tick(60_000);
    assert.equal(video.src, 'blob:mine', 'its loading screen still stands');
    closeScreen();
    mock.timers.tick(1000);
    assert.equal(video.src, 'blob:mine', 'the game may open the screen once more right away');
    mock.timers.tick(5000);
    assert.equal(video.src, undefined);
    assert.equal(video.loads.at(-1), undefined, 'told to let its file go');
    inBattle(false);
    assert.deepEqual([video.src, video.loads.at(-1)], ['blob:mine', 'blob:mine']);
});

test('a big screen that opens while its video is let go has the still at once and the video starting over it', () => {
    inBattle(true);
    mock.timers.tick(5000);
    assert.equal(video.src, undefined);
    video.readyState = 0;
    video.playing = false;
    openScreen();
    say('battle open');
    assert.deepEqual(screen.children, [still, video]);
    assert.deepEqual([video.src, video.playing], ['blob:mine', true]);
    assert.deepEqual(still.drawn, [0]);
    mock.timers.tick(60_000);
    assert.equal(video.src, 'blob:mine', 'not let go while its screen is open');
});

test('a screen that opens again right away in a battle keeps its video, and a lobby always does', () => {
    openScreen();
    say('battle open');
    inBattle(true);
    closeScreen();
    mock.timers.tick(1000);
    openScreen();
    say('battle open');
    mock.timers.tick(60_000);
    assert.equal(video.src, 'blob:mine');
    inBattle(false);
    closeScreen();
    mock.timers.tick(60_000);
    assert.equal(video.src, 'blob:mine');
    assert.equal(video.loads.length, 1, 'never loaded again');
});

// Audit 2026-12-26, F-108: it shows once, when the page starts, and was kept through every battle.
test("the start screen's video is let go in a battle too, and is there again after it", async () => {
    globalThis.videoKey = 'start';
    await start();
    openScreen();
    say('start open');
    assert.deepEqual([screen.children, video.playing], [[still, video], true]);
    closeScreen('start');
    mock.timers.tick(60_000);
    assert.equal(video.src, 'blob:mine', 'kept outside a battle');
    inBattle(true);
    mock.timers.tick(5000);
    assert.deepEqual([video.src, video.loads.at(-1)], [undefined, undefined]);
    inBattle(false);
    assert.deepEqual([video.src, video.loads.at(-1)], ['blob:mine', 'blob:mine']);
});

// Audit 2026-12-26, F-109: it was ready once, so its rule hides the game's own picture; without this the screen would stay empty.
test("a video that fails when it is loaded again after a battle gives its screen back to the game's own picture", (t) => {
    const said = t.mock.method(console, 'warn', () => {});
    const freed = t.mock.method(URL, 'revokeObjectURL', () => {});
    const rule = () => document.documentElement.children.find((one) => one.id === 'kasp-loading-videos').textContent;
    inBattle(true);
    mock.timers.tick(5000);
    assert.match(rule(), /background: none/, "its rule stays in the battle, over the game's picture");
    inBattle(false);
    assert.equal(video.src, 'blob:mine');
    video.dispatchEvent(new Event('error'));
    assert.equal(rule(), '');
    assert.deepEqual(freed.mock.calls.map((call) => call.arguments), [['blob:mine']]);
    assert.equal(said.mock.callCount(), 1);
    openScreen();
    say('battle open');
    assert.deepEqual(screen.children, [], 'neither the video nor its still');
});

test("the small screen's video stays ready in a battle: the garage opens it there", async () => {
    globalThis.videoKey = 'plain';
    await start();
    inBattle(true);
    mock.timers.tick(60_000);
    assert.equal(video.src, 'blob:mine');
    openScreen();
    say('plain open');
    assert.deepEqual(screen.children, [still, video]);
    assert.equal(video.loads.length, 1);
});

test('the injector tells a screen inside the game call itself, each change once', async () => {
    const { page, posted } = await openPage();
    const told = [];
    page.CustomEvent = CustomEvent;
    page.dispatchEvent = (event) => told.push(`${event.type}: ${event.detail}`);
    page.__kaspLoadingScreen('battle', true);
    assert.deepEqual(told, ['kasp:loading-screen: battle open']);
    page.__kaspLoadingScreen('battle', true);
    page.__kaspLoadingScreen('other', true);
    page.__kaspLoadingScreen('battle', false);
    assert.deepEqual(told, ['kasp:loading-screen: battle open', 'kasp:loading-screen: battle closed']);
    assert.ok(!posted.some((message) => message.type === 'kasp:loading-screen'), 'not as a message, which arrives late');
});
