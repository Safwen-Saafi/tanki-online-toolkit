// MAIN-world content script: the owner's console command __kaspStatus() (build-plan 34e). Typed in the game's console, it prints
// what the injector did to the game's code (window.__kaspInjector: the hooks that went in, how long patching took, whether the game
// runs from its original file), every saved kasp_ setting (a setting not listed is at its default), and this world's feature
// boxes. Then it posts kasp:status, and the extension's world prints its own boxes in the same console (core/status_reply.ts), so
// no state is copied between the worlds.
import { describeBoxes } from './box';

// A page-world feature's own line in the status, asked when the status is printed. Handed over because this file starts first.
const lines: (() => string)[] = [];
export function addStatusLine(line: () => string): void {
    lines.push(line);
}

(function () {
    'use strict';

    const LOG = '[KI-test][status]';
    // a long saved value (a loading screen's picture) is cut to this many letters
    const SHOWN_LETTERS = 40;
    // The game empties the page's console functions when it runs; this file runs before it.
    const log = console.log.bind(console);

    const shown = (value: string): string =>
        value.length > SHOWN_LETTERS ? `${value.slice(0, SHOWN_LETTERS)}... (${value.length} letters)` : value;

    function savedSettings(): string[] {
        const saved: string[] = [];
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key !== null && key.startsWith('kasp_')) saved.push(`  ${key} = ${shown(localStorage.getItem(key) ?? '')}`);
            }
        } catch {
            return ['  (the storage cannot be read)'];
        }
        return saved.sort();
    }

    window.__kaspStatus = (): void => {
        const record = window.__kaspInjector;
        log(
            `${LOG} the game's code: ` +
                (record === undefined
                    ? 'no record, the injector did not run'
                    : `hooks: ${record.hooks.length > 0 ? record.hooks.join(', ') : 'none'}; ` +
                      `patching took ${record.patchMs === null ? '(not done yet)' : `${record.patchMs} ms`}; ` +
                      (record.original ? 'the game runs from its original file, without our edits' : 'the game runs with our edits') +
                      `; the game file was caught by: ${record.caughtBy ?? 'nothing yet'}`),
        );
        const saved = savedSettings();
        log(`${LOG} saved settings (${saved.length}; a setting not listed is at its default):\n${saved.join('\n')}`);
        for (const line of lines) log(`${LOG} ${line()}`);
        log(`${LOG} page world boxes: ${describeBoxes()}`);
        window.postMessage({ type: 'kasp:status' }, window.location.origin);
    };
})();
