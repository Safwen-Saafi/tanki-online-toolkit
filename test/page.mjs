// What the page tests share: where the built injector is, and the stand-in page it runs in (the game update check's own, in
// scripts/game-update-check/lib.mjs). Not a test file itself: the check runs only test/*.test.mjs.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadInjector } from '../scripts/game-update-check/lib.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const INJECTOR = path.join(ROOT, 'extension', 'js', 'injector.js');

// The built injector started in a stand-in page with these saved keys (`'throws'`: a storage that cannot be read). With
// `{ scripts: 'run' }` the scripts it adds run in the page, as in a browser (for tiny made-up game files only).
export function openPage(storage = {}, { scripts = 'compile' } = {}) {
    return loadInjector(INJECTOR, { storage, scripts });
}
