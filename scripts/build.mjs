// Builds the extension's four scripts with esbuild (npm run build runs it after tsc has checked the types):
// - js/injector.js: src/injector.ts alone, first in the page's world (it must start before the game's script tag appears, and the
//   game update check and the tests run it alone);
// - js/page.js: the other page-world files, in the order of the import lines in src/page.ts;
// - js/content.js: the extension-world files, in the order of src/content.ts;
// - js/game_file.js: src/game_file.ts alone, the small file the network rule runs in the game's main file's place (build-plan 34h).
// The code stays readable (not squashed), and each script gets a source map, so DevTools names the source file and line.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'extension', 'js');

// Emptied first, so no script of an older build is left in the folder or the zip.
fs.rmSync(OUT, { recursive: true, force: true });

try {
    await build({
        absWorkingDir: ROOT,
        entryPoints: { injector: 'src/injector.ts', page: 'src/page.ts', content: 'src/content.ts', game_file: 'src/game_file.ts' },
        outdir: OUT,
        bundle: true,
        format: 'iife',
        target: 'chrome139',
        minify: false,
        sourcemap: 'linked',
        logLevel: 'warning',
    });
} catch {
    // esbuild has already printed what went wrong
    process.exit(1);
}
console.log('[build] wrote extension/js: injector.js, page.js, content.js, game_file.js');
