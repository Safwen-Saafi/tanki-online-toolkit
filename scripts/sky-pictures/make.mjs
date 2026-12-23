// Draws the ready pictures of the Containers screen (its painted skies, its first planet, and its first view in each look) into
// extension/containers/ (README.md). Run by hand, only when its background itself changes.
//   node scripts/sky-pictures/make.mjs <python.exe with moderngl, numpy and pillow>
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { firstViews } from './views.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const python = process.argv[2];
if (python === undefined) {
    console.error('usage: node scripts/sky-pictures/make.mjs <python.exe>');
    process.exit(1);
}

const bundle = await build({
    stdin: { contents: "export * from './skies.mjs'; export { BoxGeometry, CubeCamera, Matrix4, WebGLCubeRenderTarget } from 'three';", resolveDir: HERE },
    bundle: true,
    format: 'esm',
    write: false,
    logLevel: 'silent',
});
const { BoxGeometry, CubeCamera, Matrix4, PLANET_PICTURES, SKIES, VERTEX, WebGLCubeRenderTarget } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].contents).toString('base64')}`);

// the six cameras of three.js itself, so every side has the order and the turn the extension's own painting had
const BOX = 60;
const eye = new CubeCamera(0.1, 2 * BOX, new WebGLCubeRenderTarget(8));
eye.coordinateSystem = 2000; // WebGL's
eye.updateCoordinateSystem();
eye.updateMatrixWorld(true);
const box = new BoxGeometry(BOX, BOX, BOX);
const order = {
    size: 1024,
    skies: SKIES,
    planets: PLANET_PICTURES,
    vertex: VERTEX,
    places: [...box.getAttribute('position').array],
    corners: [...box.index.array],
    sides: eye.children.map((side) => ({ projection: side.projectionMatrix.toArray(), view: new Matrix4().copy(side.matrixWorld).invert().toArray() })),
    folder: join(HERE, '../../extension/containers'),
};
const work = mkdtempSync(join(tmpdir(), 'sky-pictures-'));
function draw(script, what) {
    const file = join(work, `${script}.json`);
    writeFileSync(file, JSON.stringify(what));
    const { status } = spawnSync(python, ['-I', join(HERE, script), file], { stdio: 'inherit' });
    if (status !== 0) process.exit(status ?? 1);
}
draw('draw.py', order);
// the first views show the skies and the planet just drawn
draw('views.py', { ...(await firstViews(join(HERE, '../..'))), folder: order.folder });
