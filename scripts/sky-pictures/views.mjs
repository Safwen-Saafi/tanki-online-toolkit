// The first view of the Containers screen, for views.py to draw: the background as the 3D draws it in its first moment, without a
// container, taken from the extension's own room (src/containers_3d_room.ts) with a stand-in for the graphics card. The space and the
// eclipse look have one a kind, the fluid look one a kind and game colour, as its walls take that colour.
import { build } from 'esbuild';

// 2.4 times as wide as high: a 21:9 screen is filled too, any other one shows its middle (glass_containers.css, .kasp-cn-first)
export const WIDE = 3456;
export const HIGH = 1440;

export async function firstViews(root) {
    const bundle = await build({
        stdin: { contents: "export * from './src/containers_3d_room.ts'; export * from './src/container_kinds.ts';", resolveDir: root },
        bundle: true,
        format: 'esm',
        write: false,
        logLevel: 'silent',
    });
    globalThis.document = { createElement: () => ({ getContext: () => null }), createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
    // a ready picture is handed on as the name of its file
    globalThis.fetch = async (address) => ({ ok: true, blob: async () => address });
    globalThis.createImageBitmap = async (name) => ({ name, close() {} });
    const { buildRoom, CONTAINER_KINDS, CONTAINERS_LOOKS, ROOM_HUES, viewFile } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].contents).toString('base64')}`);

    const plain = (value) => {
        if (typeof value === 'number') return value;
        if (Array.isArray(value)) return value.flatMap(plain);
        if (value?.isTexture) return { files: [value.image].flat().map((one) => one?.name ?? null) };
        return value?.toArray ? value.toArray() : null;
    };
    const shapes = [];
    const views = [];
    for (const look of CONTAINERS_LOOKS) {
        for (const kind of CONTAINER_KINDS) {
            for (const hue of look === 'fluid' ? ROOM_HUES : [null]) {
                let stage = null;
                let eye = null;
                const drawn = [];
                const renderer = {
                    capabilities: { getMaxAnisotropy: () => 1 },
                    shadowMap: {},
                    xr: {},
                    coordinateSystem: 2000, // WebGL's
                    getDrawingBufferSize: (size) => size.set(WIDE, HIGH),
                    getRenderTarget: () => null,
                    getActiveCubeFace: () => 0,
                    getActiveMipmapLevel: () => 0,
                    setRenderTarget() {},
                    clear() {},
                    initTexture() {},
                    compileAsync: async () => {},
                    render(scene, camera) {
                        if (!stage?.scenes.includes(scene)) return;
                        drawn.push(scene);
                        camera.updateMatrixWorld(true);
                        eye = { projection: camera.projectionMatrix.toArray(), view: camera.matrixWorld.clone().invert().toArray() };
                    },
                };
                stage = buildRoom(renderer, '', { hue, look, first: kind });
                await stage.ready;
                stage.size(WIDE, HIGH);
                stage.arrive(kind);
                stage.move(0, kind);
                stage.render(0, new Map(), () => false);
                const parts = drawn.flatMap((scene) => [...scene.children].sort((a, b) => a.renderOrder - b.renderOrder)).filter((part) => part.visible).map((part) => {
                    part.updateMatrixWorld(true);
                    const { uniforms, vertexShader, fragmentShader, blending, transparent } = part.material;
                    const { attributes, index } = part.geometry;
                    shapes.push({ attributes: Object.fromEntries(Object.entries(attributes).map(([name, { itemSize, array }]) => [name, { size: itemSize, list: [...array] }])), corners: index ? [...index.array] : null });
                    const values = Object.fromEntries(Object.entries(uniforms).map(([name, { value }]) => [name, plain(value)]));
                    return { points: part.isPoints === true, shape: shapes.length - 1, vertexShader, fragmentShader, blending, transparent, values: { ...values, modelMatrix: part.matrixWorld.toArray(), projectionMatrix: eye.projection, viewMatrix: eye.view } };
                });
                views.push({ file: viewFile(look, kind, hue), parts });
            }
        }
    }
    return { wide: WIDE, high: HIGH, shapes, views };
}
