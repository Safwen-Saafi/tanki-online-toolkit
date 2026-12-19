// Builds the extension's five scripts with esbuild (npm run build runs it after tsc has checked the types):
// - js/injector.js: src/injector.ts alone, first in the page's world (it must start before the game's main file runs, and the
//   game update check and the tests run it alone);
// - js/page.js: the other page-world files, in the order of the import lines in src/page.ts;
// - js/content.js: the extension-world files, in the order of src/content.ts;
// - js/game_file.js: src/game_file.ts alone, the small file the network rule runs in the game's main file's place (build-plan 34h);
// - js/containers_3d.js: src/containers_3d.ts with three.js in it, an ES module the page imports when the Containers screen first opens
//   (build-plan 47b).
// The code stays readable (not squashed), and each script gets a source map, so DevTools names the source file and line.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'extension', 'js');

// Emptied first, so no script of an older build is left in the folder or the zip.
fs.rmSync(OUT, { recursive: true, force: true });

const SHARED = { absWorkingDir: ROOT, outdir: OUT, bundle: true, target: 'chrome139', minify: false, sourcemap: 'linked', logLevel: 'warning' };

try {
    await Promise.all([
        build({
            ...SHARED,
            entryPoints: { injector: 'src/injector.ts', page: 'src/page.ts', content: 'src/content.ts', game_file: 'src/game_file.ts' },
            format: 'iife',
        }),
        build({ ...SHARED, entryPoints: { containers_3d: 'src/containers_3d.ts' }, format: 'esm' }),
    ]);
} catch {
    // esbuild has already printed what went wrong
    process.exit(1);
}
console.log('[build] wrote extension/js: injector.js, page.js, content.js, game_file.js, containers_3d.js');
