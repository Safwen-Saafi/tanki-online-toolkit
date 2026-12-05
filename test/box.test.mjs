// The feature box (src/modules/core/box.ts, build-plan 34e): 3 errors within 10 seconds switch a feature off and undo what its box
// made, newest first. The source file is bundled here with esbuild (nothing written) and run in Node, with Node's own fake timers
// for the clock, a plain EventTarget, and a small stand-in for MutationObserver, the one browser part Node lacks.
import { test, mock, before, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let startBox;
let boxes;
let warnings;

class StandInObserver {
    static made = [];
    constructor(action) {
        this.action = action;
        this.watching = false;
        StandInObserver.made.push(this);
    }
    observe() {
        this.watching = true;
    }
    disconnect() {
        this.watching = false;
        log?.push('observer');
    }
    // what the browser does on a page change, for the test
    fire(records = []) {
        if (this.watching) this.action(records);
    }
}
let log;
const sink = { warn: () => {}, error: () => {} };

// a target that writes each removed listener down, so the undo order can be read
class LoggedTarget extends EventTarget {
    removeEventListener(type, handler, options) {
        log?.push(`listener ${type}`);
        super.removeEventListener(type, handler, options);
    }
}

before(async () => {
    // box.ts keeps the console functions it finds when it starts, so they are routed to this test before it is loaded
    console.warn = (...args) => sink.warn(...args);
    console.error = (...args) => sink.error(...args);
    const built = await build({ entryPoints: [path.join(ROOT, 'src/modules/core/box.ts')], bundle: true, format: 'esm', write: false });
    const code = built.outputFiles[0].text;
    ({ startBox, boxes } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`));
    globalThis.MutationObserver = StandInObserver;
    globalThis.requestAnimationFrame = (action) => setTimeout(() => action(Date.now()), 16);
    globalThis.cancelAnimationFrame = (handle) => clearTimeout(handle);
});

beforeEach(() => {
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 0 });
    warnings = [];
    sink.error = () => {};
    sink.warn = (line) => warnings.push(String(line));
    log = [];
});

afterEach(() => {
    mock.timers.reset();
    mock.restoreAll();
});

const throwing = () => {
    throw new Error('broken on purpose');
};
const stateOf = (name) => boxes().find((b) => b.name === name);

test('3 errors within 10 seconds switch the box off and undo what it made, newest first', () => {
    const target = new LoggedTarget();
    let ticks = 0;
    let heard = 0;
    const box = startBox('three-errors', (b) => {
        b.onOff(() => log.push('first clean-up'));
        b.interval(() => ticks++, 100);
        b.listen(target, 'ping', () => {
            heard++;
            throwing();
        });
        b.observe({}, {}, () => {});
        b.onOff(() => log.push('last clean-up'));
    });
    const observer = StandInObserver.made.at(-1);
    assert.equal(observer.watching, true);
    target.dispatchEvent(new Event('ping'));
    mock.timers.tick(4000);
    target.dispatchEvent(new Event('ping'));
    mock.timers.tick(4000);
    assert.equal(box.on(), true);
    target.dispatchEvent(new Event('ping'));
    assert.equal(box.on(), false);
    assert.deepEqual(log, ['last clean-up', 'observer', 'listener ping', 'first clean-up']);
    assert.equal(observer.watching, false);
    const ticksAtOff = ticks;
    mock.timers.tick(1000);
    target.dispatchEvent(new Event('ping'));
    assert.equal(ticks, ticksAtOff, 'the interval still ran');
    assert.equal(heard, 3, 'the listener still ran');
    assert.ok(warnings.some((line) => line.includes('three-errors switched off') && line.includes('broken on purpose')), warnings.join('\n'));
});

test('3 errors spread over more than 10 seconds leave the box on', () => {
    const box = startBox('slow-errors', () => {});
    const broken = box.guard(throwing);
    broken();
    mock.timers.tick(6000);
    broken();
    mock.timers.tick(6000);
    broken();
    assert.equal(box.on(), true);
    assert.equal(stateOf('slow-errors').errors, 3);
});

test('a throw while starting switches the box off at once', () => {
    let cleaned = false;
    const box = startBox('bad-start', (b) => {
        b.onOff(() => {
            cleaned = true;
        });
        throwing();
    });
    assert.equal(box.on(), false);
    assert.equal(cleaned, true);
    assert.deepEqual(stateOf('bad-start'), { name: 'bad-start', on: false, errors: 1, lastError: 'broken on purpose' });
});

test('a rejected async action counts as an error', async () => {
    const box = startBox('async-errors', () => {});
    const broken = box.guard(async () => {
        throw new Error('async break');
    });
    broken();
    broken();
    broken();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(box.on(), false);
    assert.equal(stateOf('async-errors').lastError, 'async break');
});

test('once off, guarded callbacks and the box timers do nothing', () => {
    let runs = 0;
    const box = startBox('silent-after', () => {});
    const counted = box.guard(() => runs++);
    const broken = box.guard(throwing);
    broken();
    broken();
    broken();
    assert.equal(box.on(), false);
    counted();
    box.timeout(() => runs++, 10);
    box.frame(() => runs++);
    mock.timers.tick(100);
    assert.equal(runs, 0);
});

test('a cleared timeout never runs, and a box with no errors reports itself on', () => {
    let runs = 0;
    const box = startBox('clean-box', (b) => {
        const id = b.timeout(() => runs++, 50);
        b.clear(id);
        b.timeout(() => runs++, 50);
    });
    mock.timers.tick(100);
    assert.equal(runs, 1);
    assert.equal(box.on(), true);
    assert.deepEqual(stateOf('clean-box'), { name: 'clean-box', on: true, errors: 0, lastError: null });
});

test('a removed listener no longer runs, and going off does not remove it again', () => {
    const target = new LoggedTarget();
    let heard = 0;
    let remove;
    const box = startBox('removed-listener', (b) => {
        remove = b.listen(target, 'ping', () => heard++);
        b.listen(target, 'pong', throwing);
    });
    target.dispatchEvent(new Event('ping'));
    remove();
    remove();
    target.dispatchEvent(new Event('ping'));
    assert.equal(heard, 1);
    assert.deepEqual(log, ['listener ping']);
    log.length = 0;
    for (let i = 0; i < 3; i++) target.dispatchEvent(new Event('pong'));
    assert.equal(box.on(), false);
    assert.deepEqual(log, ['listener pong']);
});

test('an observer from box.observer waits to be started, counts its errors, and is disconnected on off', () => {
    let seen = 0;
    let observer;
    const box = startBox('started-later', (b) => {
        observer = b.observer(() => {
            seen++;
            throwing();
        });
    });
    assert.equal(observer.watching, false);
    observer.fire();
    assert.equal(seen, 0);
    observer.observe();
    observer.fire();
    observer.disconnect();
    observer.observe();
    observer.fire();
    log.length = 0;
    observer.fire();
    assert.equal(seen, 3);
    assert.equal(box.on(), false);
    assert.deepEqual(log, ['observer']);
    assert.equal(observer.watching, false);
});

test('a box.onElement listener counts its errors, is silent once off, and is not taken off by the box', () => {
    const target = new LoggedTarget();
    let heard = 0;
    const box = startBox('element-listener', (b) => {
        b.onElement(target, 'ping', () => {
            heard++;
            throwing();
        });
    });
    for (let i = 0; i < 3; i++) target.dispatchEvent(new Event('ping'));
    assert.equal(box.on(), false);
    assert.deepEqual(log, [], 'the box took the listener off');
    target.dispatchEvent(new Event('ping'));
    assert.equal(heard, 3);
});

test('a box.hook gives the fallback when it throws, counts the error, and gives the fallback once off', () => {
    let calls = 0;
    let hook;
    const box = startBox('value-hook', (b) => {
        hook = b.hook(
            (n) => {
                calls++;
                if (n < 0) throwing();
                return n * 2;
            },
            (n) => `game ${n}`,
        );
    });
    assert.equal(hook(3), 6);
    assert.equal(hook(-1), 'game -1');
    assert.equal(stateOf('value-hook').errors, 1);
    hook(-2);
    hook(-3);
    assert.equal(box.on(), false);
    assert.equal(hook(5), 'game 5');
    assert.equal(calls, 4, 'the action ran once the box was off');
});

test('box.sleep ends after its time, and still ends when the box goes off first', async () => {
    let first = false;
    let second = false;
    let broken;
    const box = startBox('sleeping', (b) => {
        b.sleep(100).then(() => (first = true));
        broken = b.guard(throwing);
    });
    mock.timers.tick(99);
    await Promise.resolve();
    assert.equal(first, false);
    mock.timers.tick(1);
    await Promise.resolve();
    assert.equal(first, true);
    box.sleep(5000).then(() => (second = true));
    broken();
    broken();
    broken();
    assert.equal(box.on(), false);
    await Promise.resolve();
    assert.equal(second, true, 'a sleep hung when the box went off');
    let third = false;
    await box.sleep(5000).then(() => (third = true));
    assert.equal(third, true);
});
