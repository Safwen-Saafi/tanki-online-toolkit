// Leaving the 3D Containers screen lets its scene go. three.js draws every Sprite with one shape that lives as long as the page, and each
// renderer leaves a listener on it that holds the whole scene (found 2026-12-22: about 550 MB stayed after every visit).
import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { ROOT } from './page.mjs';
import { standInBrowser } from './webgl.mjs';

const bundle = await build({ stdin: { contents: "export { openContainers } from './src/containers_3d.ts'; export { Sprite } from 'three';", resolveDir: ROOT }, bundle: true, format: 'esm', write: false, logLevel: 'silent' });

test('a left scene leaves no listener on the shape every Sprite shares', async (t) => {
    standInBrowser(t, {}, { fetch: async () => ({ ok: true, blob: async () => null }), createImageBitmap: async () => ({ width: 8, height: 8, close() {} }) });
    const { openContainers, Sprite } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].contents).toString('base64')}`);
    const shared = new Sprite().geometry;
    // as a renderer that draws a Sprite does (three.js, WebGLGeometries)
    let told = 0;
    const listener = () => {
        told++;
        shared.removeEventListener('dispose', listener);
    };
    shared.addEventListener('dispose', listener);
    const scene = openContainers('https://none.invalid/', () => {}, () => {}, { hue: null, look: 'eclipse', first: 'common' }, () => {});
    await scene.ready; // as the loader does before it can leave
    scene.free();
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(told, 1, 'freeing the scene must free the shape all Sprites share');
});
