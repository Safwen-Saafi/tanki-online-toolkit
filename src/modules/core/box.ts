// Both worlds' feature box (build-plan 34e). src/page.ts and src/content.ts each start this file first, so each built script has
// its own copy and each world its own boxes. A feature runs inside a box: the box makes its timers, frames, listeners and
// observers, and runs every action of it through a catch. 3 errors within 10 seconds switch the feature off: everything the box
// made is undone, newest first, the feature's own clean-ups run, and from then on every callback it handed out does nothing, until
// the page is reloaded. A throw while the feature starts switches it off at once, since a half-started feature cannot be trusted.
// The box knows nothing of the game. boxes() is read by the status command (core/status.ts, core/status_reply.ts).
const LOG = '[KI-test][box]';
const LIMIT = 3;
const WINDOW_MS = 10_000;
// The game empties the page's console functions when it runs; both entries start this file before it, so the real ones are kept.
const warn = console.warn.bind(console);
const error = console.error.bind(console);

export interface KaspBoxState {
    readonly name: string;
    readonly on: boolean;
    readonly errors: number;
    readonly lastError: string | null;
}

export interface KaspBox {
    readonly name: string;
    readonly on: () => boolean;
    readonly timeout: (action: () => void, ms: number) => number;
    readonly interval: (action: () => void, ms: number) => number;
    // a timeout, interval or frame of this box, by the number the box gave it
    readonly clear: (id: number) => void;
    readonly frame: (action: (time: number) => void) => number;
    // gives back a remover: it takes the listener off at once (a second call does nothing)
    readonly listen: <E extends Event = Event>(
        target: EventTarget,
        type: string,
        action: (event: E) => void,
        options?: AddEventListenerOptions | boolean,
    ) => () => void;
    readonly observe: (target: Node, options: MutationObserverInit, action: (records: MutationRecord[]) => void) => MutationObserver;
    // an observer not watching yet, for a feature that starts and stops it itself; the box disconnects it when it goes off
    readonly observer: (action: (records: MutationRecord[]) => void) => MutationObserver;
    // a listener on an element the feature makes and throws away: run through the catch, silent once the box is off, and not kept, so
    // a thrown-away element is not held; an element's event types give their own event kind, as addEventListener does
    readonly onElement: {
        <K extends keyof HTMLElementEventMap>(
            target: HTMLElement,
            type: K,
            action: (event: HTMLElementEventMap[K]) => void,
            options?: AddEventListenerOptions | boolean,
        ): void;
        <E extends Event = Event>(target: EventTarget, type: string, action: (event: E) => void, options?: AddEventListenerOptions | boolean): void;
    };
    // for a callback handed to something else (a switch or message service): run through the catch, silent once the box is off
    readonly guard: <A extends unknown[]>(action: (...args: A) => unknown) => (...args: A) => void;
    // for a function the game's code calls and reads an answer from: run through the catch; when it throws, or once the box is off,
    // the answer is fallback's, called with the same arguments. The fallback is the game's own answer and does no work of its own.
    readonly hook: <A extends unknown[], R>(action: (...args: A) => R, fallback: (...args: A) => R) => (...args: A) => R;
    // a pause inside an async step, on the box's own timer; it always ends, at once when the box is off or goes off first, so a step
    // waiting on it never hangs
    readonly sleep: (ms: number) => Promise<void>;
    // the feature's own clean-up (an attribute, a stylesheet), run when the box goes off
    readonly onOff: (undo: () => void) => void;
}

interface BoxRecord {
    readonly name: string;
    on: boolean;
    errors: number;
    lastError: string | null;
}

const all: BoxRecord[] = [];

export function boxes(): readonly KaspBoxState[] {
    return all.map((r) => ({ name: r.name, on: r.on, errors: r.errors, lastError: r.lastError }));
}

// One line for the status command: each box, on or off, with its error count and last error.
export function describeBoxes(): string {
    if (all.length === 0) return 'none';
    return all
        .map((r) => `${r.name} ${r.on ? 'on' : 'OFF'}` + (r.errors > 0 ? ` (${r.errors} errors, last: ${r.lastError ?? '?'})` : ''))
        .join('; ');
}

export function startBox(name: string, start: (box: KaspBox) => void): KaspBox {
    const record: BoxRecord = { name, on: true, errors: 0, lastError: null };
    all.push(record);
    // what the box made, by its own number, in the order made; each entry undoes itself
    const made = new Map<number, () => void>();
    let next = 0;
    const errorTimes: number[] = [];

    function switchOff(reason: string): void {
        if (!record.on) return;
        record.on = false;
        const undo = [...made.values()].reverse();
        made.clear();
        for (const step of undo) {
            try {
                step();
            } catch (e: unknown) {
                error(`${LOG} ${name}: an undo step failed:`, e);
            }
        }
        warn(`${LOG} ${name} switched off (${reason}); last error: ${record.lastError ?? 'none'}`);
    }

    function fail(e: unknown): void {
        if (!record.on) return;
        record.errors++;
        record.lastError = e instanceof Error ? e.message : String(e);
        error(`${LOG} ${name}:`, e);
        const now = Date.now();
        errorTimes.push(now);
        while (errorTimes.length > 0 && now - (errorTimes[0] ?? now) > WINDOW_MS) errorTimes.shift();
        if (errorTimes.length >= LIMIT) switchOff(`${LIMIT} errors in ${WINDOW_MS / 1000} seconds`);
    }

    function call<A extends unknown[]>(action: (...args: A) => unknown, args: A): void {
        if (!record.on) return;
        try {
            const result = action(...args);
            if (result instanceof Promise) result.catch(fail);
        } catch (e: unknown) {
            fail(e);
        }
    }

    function keep(undo: () => void): number {
        next++;
        made.set(next, undo);
        return next;
    }

    // undoes one thing the box made, early, and forgets it, so going off does not undo it again
    function drop(id: number): void {
        const undo = made.get(id);
        if (undo === undefined) return;
        made.delete(id);
        undo();
    }

    const box: KaspBox = {
        name,
        on: () => record.on,
        timeout(action, ms) {
            if (!record.on) return 0;
            const id = keep(() => clearTimeout(handle));
            const handle = setTimeout(() => {
                made.delete(id);
                call(action, []);
            }, ms);
            return id;
        },
        interval(action, ms) {
            if (!record.on) return 0;
            const handle = setInterval(() => call(action, []), ms);
            return keep(() => clearInterval(handle));
        },
        clear: drop,
        frame(action) {
            if (!record.on) return 0;
            const id = keep(() => cancelAnimationFrame(handle));
            const handle = requestAnimationFrame((time) => {
                made.delete(id);
                call(action, [time]);
            });
            return id;
        },
        listen(target, type, action, options) {
            if (!record.on) return () => {};
            const handler = (event: Event): void => call(action as (event: Event) => void, [event]);
            target.addEventListener(type, handler, options);
            const id = keep(() => target.removeEventListener(type, handler, options));
            return () => drop(id);
        },
        observe(target, options, action) {
            const observer = new MutationObserver((records) => call(action, [records]));
            if (!record.on) return observer;
            observer.observe(target, options);
            keep(() => observer.disconnect());
            return observer;
        },
        onElement(target: EventTarget, type: string, action: (event: never) => void, options?: AddEventListenerOptions | boolean): void {
            if (!record.on) return;
            target.addEventListener(type, (event) => call(action as (event: Event) => void, [event]), options);
        },
        observer(action) {
            const observer = new MutationObserver((records) => call(action, [records]));
            if (record.on) keep(() => observer.disconnect());
            return observer;
        },
        guard(action) {
            return (...args) => call(action, args);
        },
        hook(action, fallback) {
            return (...args) => {
                if (!record.on) return fallback(...args);
                try {
                    return action(...args);
                } catch (e: unknown) {
                    fail(e);
                    return fallback(...args);
                }
            };
        },
        sleep(ms) {
            return new Promise<void>((resolve) => {
                if (!record.on) {
                    resolve();
                    return;
                }
                const id = keep(() => {
                    clearTimeout(handle);
                    resolve();
                });
                const handle = setTimeout(() => {
                    made.delete(id);
                    resolve();
                }, ms);
            });
        },
        onOff(undo) {
            if (record.on) keep(undo);
        },
    };

    try {
        const result: unknown = start(box);
        if (result instanceof Promise) {
            result.catch((e: unknown) => {
                fail(e);
                switchOff('it failed while starting');
            });
        }
    } catch (e: unknown) {
        fail(e);
        switchOff('it failed while starting');
    }
    return box;
}
